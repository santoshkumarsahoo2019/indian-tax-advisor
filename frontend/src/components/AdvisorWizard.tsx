import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardPaste,
  ExternalLink,
  FileUp,
  PlayCircle,
  Sparkles
} from 'lucide-react';
import type { AgeBand, EmployerType, ParsedPayslipResult, PaymentMode, Residency, TaxpayerProfile } from '../types';
import { NumberInput } from './Field';
import { InlineFieldChat } from './InlineFieldChat';
import { inr } from '../lib/format';
import type { TaxAdvisoryResponse } from '../types';

interface QuestionDef {
  id: string;
  section: string;
  title: string;
  subtitle?: string;
}

function ChoiceButtons<T extends string | boolean>({
  options,
  value,
  onSelect
}: {
  options: Array<{ value: T; label: string; desc?: string }>;
  value: T;
  onSelect: (val: T) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onSelect(opt.value)}
            className={`rounded-2xl border p-4 text-left transition ${
              active
                ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-100'
                : 'border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/30'
            }`}
          >
            <p className={`text-sm font-bold ${active ? 'text-emerald-800' : 'text-slate-900'}`}>
              {opt.label}
            </p>
            {opt.desc && <p className="mt-1 text-xs text-slate-500">{opt.desc}</p>}
          </button>
        );
      })}
    </div>
  );
}

export function AdvisorWizard({
  userName,
  profile,
  advisory,
  appliedIds,
  wizardIndex,
  onWizardIndexChange,
  onToggleApplied,
  onChange,
  onComplete
}: {
  userName: string;
  profile: TaxpayerProfile;
  advisory: TaxAdvisoryResponse | null;
  appliedIds: string[];
  wizardIndex: number;
  onWizardIndexChange: (idx: number) => void;
  onToggleApplied: (id: string) => void;
  onChange: (next: TaxpayerProfile) => void;
  onComplete: () => void;
}) {
  const index = wizardIndex;
  const setIndex = onWizardIndexChange;
  const [period, setPeriod] = useState<'MONTHLY' | 'ANNUAL'>('MONTHLY');
  const [aggregationMode, setAggregationMode] = useState<'ANNUALIZE_TO_12' | 'SUM_EXACT'>('ANNUALIZE_TO_12');
  const [pdfPassword, setPdfPassword] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pasteText, setPasteText] = useState('');
  const [showPaste, setShowPaste] = useState(false);
  const [showRawText, setShowRawText] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [parseResult, setParseResult] = useState<ParsedPayslipResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Branching single-question flow: ONLY asks relevant follow-up questions!
  const questions = useMemo<QuestionDef[]>(() => {
    const q: QuestionDef[] = [
      { id: 'taxYear', section: 'About You', title: `Hi ${userName}, which Tax Year are we planning?`, subtitle: 'India moved to the Income-tax Act, 2025 starting April 1, 2026.' },
      { id: 'ageBand', section: 'About You', title: 'What is your age group?', subtitle: 'Senior citizens get higher basic exemptions & health limits in Old Regime.' },
      { id: 'city', section: 'About You', title: 'Do you live in a Metro City?', subtitle: 'Mumbai, Delhi, Kolkata, or Chennai allow 50% HRA instead of 40%.' },
      { id: 'employer', section: 'About You', title: 'Where do you work?', subtitle: 'Used for Employer NPS 80CCD(2) cap (14% vs 10%).' },
      { id: 'residency', section: 'About You', title: 'What is your tax residency status?', subtitle: 'NRIs & RNORs have different 87A rebate and ITR form rules.' },
      { id: 'payslip', section: 'Salary', title: 'Upload your Payslip(s) or Form 16', subtitle: 'Select 1 to 12 PDFs — or skip and enter one number at a time. Parsed 100% locally.' },
      { id: 'basic', section: 'Salary', title: 'Confirm your Annual Basic Salary + DA', subtitle: 'Check carefully against your annual total.' },
      { id: 'hra', section: 'Salary', title: 'Annual House Rent Allowance (HRA) received?', subtitle: 'Leave 0 if your salary has no HRA component.' },
      { id: 'special', section: 'Salary', title: 'Annual Special Allowance & Bonus combined?', subtitle: 'Include variable pay / one-time bonus (exact annual amount, NOT ×12).' },
      { id: 'employerNps', section: 'Salary', title: 'Employer NPS contribution (80CCD(2))?', subtitle: 'Saves tax under BOTH New (up to 14%) and Old Regimes.' },
      { id: 'tds', section: 'Salary', title: 'Income Tax (TDS) already deducted?', subtitle: 'From your payslips / Form 16 / Form 26AS.' },
      { id: 'livesWithParents', section: 'Living & Family', title: 'Do you live with your parents in their owned house?', subtitle: 'If yes, we calculate net household tax savings from paying genuine rent to them.' },
      { id: 'rentPaid', section: 'Living & Family', title: profile.household.livesWithParentsInTheirProperty ? 'Annual rent paid to your parents?' : 'Annual rent paid to your landlord?', subtitle: 'Transfer monthly via bank/UPI. Parent PAN needed if > ₹1L/yr.' }
    ];

    if (profile.household.livesWithParentsInTheirProperty) {
      q.push(
        { id: 'parentIncome', section: 'Living & Family', title: "What is your parent's other annual income?", subtitle: 'Pension, FD interest, or other rent — so we subtract parent tax from your savings!' },
        { id: 'parentAge', section: 'Living & Family', title: "What is your parent's age group?", subtitle: 'Senior parents enjoy higher basic exemption under Old Regime.' }
      );
    }

    q.push(
      { id: 'hasHomeLoan', section: 'Home & Property', title: 'Annual self-occupied home loan interest paid?', subtitle: 'Up to ₹2,00,000 allowed under Old Regime (leave 0 if none).' },
      { id: 'letOutRent', section: 'Home & Property', title: 'Annual rent received from any let-out property?', subtitle: 'Leave 0 if you do not rent out a property.' },
      { id: 'sec80C', section: 'Investments', title: 'Total Section 80C investments this year?', subtitle: 'EPF + PPF + ELSS + LIC/Term + SSY + Kids Tuition + Home Loan Principal (capped at ₹1,50,000).' },
      { id: 'sec80CCD1B', section: 'Investments', title: 'Extra self NPS contribution (80CCD(1B))?', subtitle: 'Up to ₹50,000 over and above ₹1.5L 80C (Old Regime).' },
      { id: 'sec80DSelf', section: 'Health Cover', title: 'Health insurance for self, spouse & children (80D)?', subtitle: 'Up to ₹25,000 (₹50,000 if senior citizen).' },
      { id: 'sec80DParents', section: 'Health Cover', title: 'Health insurance / senior medical bills for parents (80D)?', subtitle: 'Up to ₹50,000 for senior citizen parents.' },
      { id: 'sec80E', section: 'Loans & Charity', title: 'Education loan interest paid (80E)?', subtitle: 'No upper limit for up to 8 years (Old Regime).' },
      { id: 'sec80G', section: 'Loans & Charity', title: 'Verified charitable donations (80G eligible)?', subtitle: 'Non-cash mode required for > ₹2,000.' },
      { id: 'sec80GGC', section: 'Loans & Charity', title: 'Political party / electoral trust donation (80GGC / Sec 137)?', subtitle: 'HIGH SCRUTINY: Strictly non-cash, genuine unreturned donation to Sec 29A party only.' },
      { id: 'interest', section: 'Other Income', title: 'Annual Savings + FD / RD interest received?', subtitle: 'From all bank accounts & deposits.' },
      { id: 'stcg', section: 'Investments & Gains', title: 'Short-term stock / equity MF gains (STCG 111A)?', subtitle: 'Taxed flat 20% — NOT covered by 87A ₹12L rebate!' },
      { id: 'ltcg', section: 'Investments & Gains', title: 'Long-term stock / equity MF gains (LTCG 112A)?', subtitle: 'First ₹1,25,000/yr exempt; excess taxed at 12.5%.' },
      { id: 'crypto', section: 'Investments & Gains', title: 'Crypto / VDA profit this year?', subtitle: 'Flat 30% tax; crypto losses cannot offset anything.' },
      { id: 'freelance', section: 'Business / Foreign', title: 'Freelance / consulting gross receipts (44ADA)?', subtitle: '50% deemed profit if eligible. Leave 0 if salaried only.' },
      { id: 'foreignAssets', section: 'Business / Foreign', title: 'Do you hold any Foreign Assets or US RSUs?', subtitle: 'Triggers mandatory Schedule FA disclosure in ITR-2.' },
      { id: 'chooseTactics', section: 'Before Verdict', title: 'Which legal tax-saving tactics can you apply?', subtitle: 'Check the tactics you can realistically do — we will RECALCULATE your exact best regime & why!' }
    );

    return q;
  }, [userName, profile.household.livesWithParentsInTheirProperty]);

  const safeIndex = Math.min(index, questions.length - 1);
  const current = questions[safeIndex];
  const progressPct = Math.round(((safeIndex + 1) / questions.length) * 100);

  const next = () => {
    if (safeIndex < questions.length - 1) setIndex(safeIndex + 1);
    else onComplete();
  };
  const back = () => setIndex(Math.max(0, safeIndex - 1));

  const applyParsedPayslip = (data: ParsedPayslipResult) => {
    setParseResult(data);
    const e = data.extracted;
    // FIXED: Cleanly replace values (no stale carryover!) and combine recurring allowances + EXACT one-time bonus (never ×12!)
    const totalSpecial = e.specialAllowancesAndBonus + e.oneTimeBonus;
    onChange({
      ...profile,
      salary: {
        ...profile.salary,
        basicAndDa: e.basicAndDa,
        hraReceived: e.hraReceived,
        specialAllowancesAndBonus: totalSpecial,
        ltaReceived: e.ltaReceived,
        employerEpfContribution: e.employerEpfContribution,
        employeeEpfContribution: e.employeeEpfContribution,
        employerNpsContribution: e.employerNpsContribution,
        professionalTax: e.professionalTax
      },
      deductions: {
        ...profile.deductions,
        sec80C: Math.max(profile.deductions.sec80C, e.employeeEpfContribution)
      },
      taxesPaid: {
        ...profile.taxesPaid,
        tds: e.tds
      }
    });
  };

  const parseFilesBatch = async (filesToParse: File[]) => {
    if (filesToParse.length === 0) return;
    setParsing(true);
    setParseError(null);
    try {
      const fd = new FormData();
      for (const f of filesToParse.slice(0, 12)) fd.append('files', f);
      fd.append('period', period);
      fd.append('aggregationMode', aggregationMode);
      if (pdfPassword.trim()) fd.append('password', pdfPassword.trim());

      const res = await fetch('/api/parse-payslip', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not parse PDF(s)');
      applyParsedPayslip(data as ParsedPayslipResult);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'PDF parsing failed.');
    } finally {
      setParsing(false);
    }
  };

  const handleAddFiles = async (fileList: FileList) => {
    const incoming = Array.from(fileList).filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (incoming.length === 0) {
      setParseError('Please select PDF payslip file(s).');
      return;
    }
    const merged = [...selectedFiles, ...incoming].slice(0, 12);
    setSelectedFiles(merged);
    await parseFilesBatch(merged);
  };

  const removeFile = async (fileIdx: number) => {
    const updated = selectedFiles.filter((_, i) => i !== fileIdx);
    setSelectedFiles(updated);
    if (updated.length > 0) await parseFilesBatch(updated);
    else setParseResult(null);
  };

  const handlePasteParse = async () => {
    if (!pasteText.trim()) return;
    setParsing(true);
    setParseError(null);
    try {
      const res = await fetch('/api/parse-payslip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: pasteText, period })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not parse text');
      applyParsedPayslip(data as ParsedPayslipResult);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Text parsing failed.');
    } finally {
      setParsing(false);
    }
  };

  const annualGrossNow =
    profile.salary.basicAndDa +
    profile.salary.hraReceived +
    profile.salary.specialAllowancesAndBonus +
    profile.salary.ltaReceived;

  return (
    <div className="mx-auto max-w-2xl py-4">
      {/* Progress Header */}
      <div className="mb-5 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold">
          <span className="text-emerald-700">
            {current.section} • Question {safeIndex + 1} of {questions.length}
          </span>
          <span className="text-slate-500">{progressPct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-emerald-100">
          <div
            className="h-full rounded-full bg-emerald-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Single-Question Card */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg shadow-emerald-950/5 sm:p-9">
        <h2 className="text-2xl font-extrabold leading-snug text-slate-900">
          {current.title}
        </h2>
        {current.subtitle && (
          <p className="mt-1.5 text-sm text-slate-500">{current.subtitle}</p>
        )}

        <div className="mt-6">
          {current.id === 'taxYear' && (
            <ChoiceButtons<'TY_2026_27' | 'FY_2025_26'>
              value={profile.taxYearKey}
              onSelect={(v) => { onChange({ ...profile, taxYearKey: v }); next(); }}
              options={[
                { value: 'TY_2026_27', label: 'TY 2026–27', desc: 'Income-tax Act, 2025 (Current year)' },
                { value: 'FY_2025_26', label: 'FY 2025–26', desc: 'Income-tax Act, 1961 (AY 2026–27)' }
              ]}
            />
          )}

          {current.id === 'ageBand' && (
            <ChoiceButtons<AgeBand>
              value={profile.ageBand}
              onSelect={(v) => { onChange({ ...profile, ageBand: v }); next(); }}
              options={[
                { value: 'BELOW_60', label: 'Under 60 years' },
                { value: 'SENIOR_60_79', label: 'Senior (60–79 years)' },
                { value: 'SUPER_SENIOR_80_PLUS', label: 'Super Senior (80+ years)' }
              ]}
            />
          )}

          {current.id === 'city' && (
            <ChoiceButtons<boolean>
              value={profile.isMetroCity}
              onSelect={(v) => { onChange({ ...profile, isMetroCity: v }); next(); }}
              options={[
                { value: true, label: 'Yes — Metro City', desc: 'Mumbai, Delhi, Kolkata, or Chennai (50% HRA)' },
                { value: false, label: 'No — Non-Metro City', desc: 'Bengaluru, Hyderabad, Pune, etc. (40% HRA)' }
              ]}
            />
          )}

          {current.id === 'employer' && (
            <ChoiceButtons<EmployerType>
              value={profile.employerType}
              onSelect={(v) => { onChange({ ...profile, employerType: v }); next(); }}
              options={[
                { value: 'PRIVATE', label: 'Private Sector / Startup / MNC', desc: '14% NPS New / 10% Old' },
                { value: 'GOVERNMENT', label: 'Central / State Government', desc: '14% NPS both regimes' }
              ]}
            />
          )}

          {current.id === 'residency' && (
            <ChoiceButtons<Residency>
              value={profile.residency}
              onSelect={(v) => { onChange({ ...profile, residency: v }); next(); }}
              options={[
                { value: 'ROR', label: 'Resident (India)', desc: 'Normal Indian resident taxpayer' },
                { value: 'RNOR', label: 'RNOR', desc: 'Returning NRI transitional status' },
                { value: 'NR', label: 'Non-Resident (NRI)' }
              ]}
            />
          )}

          {current.id === 'payslip' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex gap-1.5">
                  {(['MONTHLY', 'ANNUAL'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`rounded-lg px-3 py-1.5 font-semibold ${period === p ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}
                    >
                      {p === 'MONTHLY' ? 'Monthly Payslips' : 'Annual / Form 16'}
                    </button>
                  ))}
                </div>
                {period === 'MONTHLY' && (
                  <select
                    value={aggregationMode}
                    onChange={(e) => setAggregationMode(e.target.value as 'ANNUALIZE_TO_12' | 'SUM_EXACT')}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="ANNUALIZE_TO_12">Annualize recurring × 12</option>
                    <option value="SUM_EXACT">Sum exact uploaded months</option>
                  </select>
                )}
              </div>

              <input
                type="password"
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
                placeholder="Optional PDF password (if locked with PAN / DOB)"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600"
              />

              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 px-4 py-8 text-center transition hover:border-emerald-500 hover:bg-emerald-50">
                <FileUp className="mb-2 h-9 w-9 text-emerald-600" />
                <span className="text-sm font-bold text-slate-900">
                  {parsing ? 'Reading payslip(s) locally...' : 'Click to select 1 or up to 12 PDF payslips'}
                </span>
                <span className="mt-1 text-xs text-slate-500">
                  One-time bonus is kept exact (never ×12) • Double-counting prevented
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      handleAddFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
              </label>

              {selectedFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedFiles.map((f, i) => (
                    <span key={`${f.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800">
                      {f.name}
                      <button type="button" onClick={() => removeFile(i)} className="text-emerald-600 hover:text-rose-600">×</button>
                    </span>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowPaste(!showPaste)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
              >
                <ClipboardPaste className="h-3.5 w-3.5" /> {showPaste ? 'Hide paste box' : 'Or paste payslip text instead'}
              </button>

              {showPaste && (
                <div className="space-y-2">
                  <textarea
                    rows={4}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder="Paste lines from your payslip here..."
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs text-slate-900 outline-none focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={handlePasteParse}
                    disabled={parsing}
                    className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Extract Salary
                  </button>
                </div>
              )}

              {parseError && <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{parseError}</p>}

              {parseResult && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
                  <p className="font-bold text-emerald-900">
                    Annual Gross Breakdown ({parseResult.successfulFiles}/{parseResult.filesProcessed} PDFs read):
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-emerald-800">
                    {parseResult.formulaBreakdown}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-600">
                    Next steps let you confirm each number one by one so it's 100% exact.
                  </p>
                  {parseResult.perFile.some((p) => p.warning) && (
                    <div className="mt-2 space-y-1">
                      {parseResult.perFile.map((p, i) =>
                        p.warning ? (
                          <p key={i} className="text-[11px] text-amber-800">
                            ⚠ {p.fileName}: {p.warning}
                          </p>
                        ) : null
                      )}
                    </div>
                  )}
                  {parseResult.rawTextPreview && (
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => setShowRawText(!showRawText)}
                        className="text-[11px] font-semibold text-emerald-700 underline"
                      >
                        {showRawText ? 'Hide' : 'View'} Extracted Raw Text
                      </button>
                      {showRawText && (
                        <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2 font-mono text-[10px] text-slate-700">
                          {parseResult.rawTextPreview}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {current.id === 'basic' && (
            <div className="space-y-3">
              <NumberInput large autoFocus onEnter={next} value={profile.salary.basicAndDa} onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, basicAndDa: v } })} hint={`Annual Gross Salary so far: ${inr(annualGrossNow)}`} />
            </div>
          )}
          {current.id === 'hra' && (
            <NumberInput large autoFocus onEnter={next} value={profile.salary.hraReceived} onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, hraReceived: v } })} hint={`Annual Gross Salary so far: ${inr(annualGrossNow)}`} />
          )}
          {current.id === 'special' && (
            <NumberInput large autoFocus onEnter={next} value={profile.salary.specialAllowancesAndBonus} onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, specialAllowancesAndBonus: v } })} hint={`Updated Annual Gross Salary: ${inr(annualGrossNow)}`} />
          )}
          {current.id === 'employerNps' && (
            <NumberInput large autoFocus onEnter={next} value={profile.salary.employerNpsContribution} onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, employerNpsContribution: v } })} hint={`Max allowed in New Regime (14%): ${inr(profile.salary.basicAndDa * 0.14)}/yr`} />
          )}
          {current.id === 'tds' && (
            <NumberInput large autoFocus onEnter={next} value={profile.taxesPaid.tds} onChange={(v) => onChange({ ...profile, taxesPaid: { ...profile.taxesPaid, tds: v } })} />
          )}
          {current.id === 'livesWithParents' && (
            <ChoiceButtons<boolean>
              value={profile.household.livesWithParentsInTheirProperty}
              onSelect={(v) => { onChange({ ...profile, household: { ...profile.household, livesWithParentsInTheirProperty: v } }); next(); }}
              options={[
                { value: true, label: 'Yes — I live with my parents', desc: 'Unlocks HRA-to-Parents net household tax optimizer' },
                { value: false, label: 'No — rented flat / own home' }
              ]}
            />
          )}
          {current.id === 'rentPaid' && (
            <NumberInput large autoFocus onEnter={next} value={profile.salary.rentPaidAnnual} onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, rentPaidAnnual: v } })} hint={`That's ${inr(profile.salary.rentPaidAnnual / 12)}/month`} />
          )}
          {current.id === 'parentIncome' && (
            <NumberInput large autoFocus onEnter={next} value={profile.household.parentOtherTaxableIncome} onChange={(v) => onChange({ ...profile, household: { ...profile.household, parentOtherTaxableIncome: v } })} />
          )}
          {current.id === 'parentAge' && (
            <ChoiceButtons<AgeBand>
              value={profile.household.parentAgeBand}
              onSelect={(v) => { onChange({ ...profile, household: { ...profile.household, parentAgeBand: v } }); next(); }}
              options={[
                { value: 'BELOW_60', label: 'Under 60 years' },
                { value: 'SENIOR_60_79', label: 'Senior (60–79 years)' },
                { value: 'SUPER_SENIOR_80_PLUS', label: 'Super Senior (80+)' }
              ]}
            />
          )}
          {current.id === 'hasHomeLoan' && (
            <NumberInput large autoFocus onEnter={next} value={profile.houseProperty.selfOccupiedHomeLoanInterest} onChange={(v) => onChange({ ...profile, houseProperty: { ...profile.houseProperty, selfOccupiedHomeLoanInterest: v, selfOccupiedCount: v > 0 ? Math.max(1, profile.houseProperty.selfOccupiedCount) : profile.houseProperty.selfOccupiedCount } })} />
          )}
          {current.id === 'letOutRent' && (
            <NumberInput large autoFocus onEnter={next} value={profile.houseProperty.letOutGrossRent} onChange={(v) => onChange({ ...profile, houseProperty: { ...profile.houseProperty, letOutGrossRent: v } })} />
          )}
          {current.id === 'sec80C' && (
            <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80C} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80C: v } })} hint="Max deductible: ₹1,50,000 under Old Regime" />
          )}
          {current.id === 'sec80CCD1B' && (
            <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80CCD1B} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80CCD1B: v } })} hint="Max deductible: ₹50,000 under Old Regime" />
          )}
          {current.id === 'sec80DSelf' && (
            <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80DSelfAndFamily} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80DSelfAndFamily: v } })} />
          )}
          {current.id === 'sec80DParents' && (
            <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80DParents} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80DParents: v } })} />
          )}
          {current.id === 'sec80E' && (
            <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80E} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80E: v } })} />
          )}
          {current.id === 'sec80G' && (
            <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80GEligibleAmount} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80GEligibleAmount: v } })} />
          )}
          {current.id === 'sec80GGC' && (
            <div className="space-y-3">
              <NumberInput large autoFocus onEnter={next} value={profile.deductions.sec80GGC} onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80GGC: v } })} />
              <ChoiceButtons<PaymentMode>
                value={profile.deductions.sec80GGCPaymentMode}
                onSelect={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80GGCPaymentMode: v } })}
                options={[
                  { value: 'NON_CASH', label: 'Non-Cash (UPI/NEFT/Cheque)', desc: 'Required for Sec 137 / 80GGC' },
                  { value: 'CASH', label: 'Cash', desc: '100% DISALLOWED by law' }
                ]}
              />
            </div>
          )}
          {current.id === 'interest' && (
            <NumberInput large autoFocus onEnter={next} value={profile.otherSources.fdRdBondInterest} onChange={(v) => onChange({ ...profile, otherSources: { ...profile.otherSources, fdRdBondInterest: v } })} />
          )}
          {current.id === 'stcg' && (
            <NumberInput large autoFocus onEnter={next} value={profile.capitalGains.stcg111a} onChange={(v) => onChange({ ...profile, capitalGains: { ...profile.capitalGains, stcg111a: v } })} />
          )}
          {current.id === 'ltcg' && (
            <NumberInput large autoFocus onEnter={next} value={profile.capitalGains.ltcg112a} onChange={(v) => onChange({ ...profile, capitalGains: { ...profile.capitalGains, ltcg112a: v } })} />
          )}
          {current.id === 'crypto' && (
            <NumberInput large autoFocus onEnter={next} value={profile.otherSources.vdaCryptoGain} onChange={(v) => onChange({ ...profile, otherSources: { ...profile.otherSources, vdaCryptoGain: v } })} />
          )}
          {current.id === 'freelance' && (
            <NumberInput large autoFocus onEnter={next} value={profile.business.grossReceipts44ADA} onChange={(v) => onChange({ ...profile, business: { ...profile.business, grossReceipts44ADA: v, usePresumptive44ADA: v > 0, hasBusinessOrFreelance: v > 0 } })} />
          )}
          {current.id === 'foreignAssets' && (
            <ChoiceButtons<boolean>
              value={profile.hasForeignAssetsOrIncome}
              onSelect={(v) => { onChange({ ...profile, hasForeignAssetsOrIncome: v }); next(); }}
              options={[
                { value: false, label: 'No foreign assets / RSUs' },
                { value: true, label: 'Yes — I hold foreign assets / US RSUs', desc: 'Adds Schedule FA alert (ITR-2)' }
              ]}
            />
          )}

          {current.id === 'chooseTactics' && (
            <div className="space-y-3">
              {advisory && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  <strong>Live Preview:</strong> Best Regime right now is{' '}
                  <strong>{advisory.recommendedRegime === 'OLD' ? 'Old Regime' : 'New Regime'}</strong>{' '}
                  ({inr(Math.min(advisory.newRegime.totalTaxLiability, advisory.oldRegime.totalTaxLiability))} tax)
                  {advisory.totalExtraSavedWithTactics > 0 && (
                    <> • Selected tactics save an extra <strong>{inr(advisory.totalExtraSavedWithTactics)}</strong>!</>
                  )}
                </div>
              )}

              {(advisory?.recommendations || []).map((rec) => {
                const checked = appliedIds.includes(rec.id);
                return (
                  <div
                    key={rec.id}
                    className={`rounded-2xl border p-4 transition ${
                      checked ? 'border-emerald-500 bg-emerald-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleApplied(rec.id)}
                        className="mt-1 h-4 w-4 accent-emerald-600"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">{rec.title}</span>
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                            Saves ~{inr(rec.householdNetSaving)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                          {rec.regime === 'BOTH' ? 'Both Regimes' : `${rec.regime} Regime`} • Scrutiny: {rec.scrutinyRisk} • Cash needed: {inr(rec.cashOutflow)}
                        </p>
                        {rec.howToAvail && rec.howToAvail.length > 0 && (
                          <div className="mt-2 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                            <div>
                              <p className="mb-1 text-[11px] font-bold text-slate-800">How to avail:</p>
                              <ol className="list-decimal space-y-1 pl-4 text-[11px] text-slate-700">
                                {rec.howToAvail.map((step, idx) => (
                                  <li key={idx}>{step}</li>
                                ))}
                              </ol>
                            </div>
                            {rec.videoRef && (
                              <a
                                href={rec.videoRef.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] transition hover:border-rose-400 hover:bg-rose-50"
                              >
                                <PlayCircle className="h-4 w-4 shrink-0 text-rose-600" />
                                <span className="truncate font-semibold text-slate-900">{rec.videoRef.title}</span>
                                <span className="shrink-0 text-[10px] font-medium text-rose-600">• {rec.videoRef.channel}</span>
                                <ExternalLink className="ml-auto h-3 w-3 shrink-0 text-rose-500" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </label>
                  </div>
                );
              })}
            </div>
          )}

          {/* INLINE Q&A CHAT RIGHT UNDER EVERY INPUT FIELD! */}
          {current.id !== 'chooseTactics' && (
            <InlineFieldChat fieldId={current.id} profile={profile} />
          )}
        </div>

        {/* Footer Controls */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
          <button
            type="button"
            onClick={back}
            disabled={safeIndex === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <div className="flex items-center gap-2">
            {safeIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={next}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Continue <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-emerald-700"
              >
                <Sparkles className="h-4 w-4" /> Show Which Regime Saves Me Tax!
              </button>
            )}
          </div>
        </div>
      </div>

      <p className="mt-3 text-center text-[11px] text-slate-400">
        Tip: press <strong>Enter</strong> to move to the next question quickly.
      </p>
    </div>
  );
}
