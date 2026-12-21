import { useState } from 'react';
import {
  AlertOctagon,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  ExternalLink,
  MessageSquare,
  PlayCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles
} from 'lucide-react';
import type { StrategyRecommendation, TaxAdvisoryResponse } from '../types';
import { inr } from '../lib/format';

const HOW_TO_EXECUTE: Record<string, string[]> = {
  'employer-nps-80ccd2': [
    'Open or confirm your NPS Tier-1 PRAN account.',
    'Ask HR/Payroll to route up to 14% of Basic+DA into Corporate NPS (watch ₹7.5L aggregate cap).',
    'Confirm deduction appears in Form 16 Part B under 80CCD(2) / Sec 124.'
  ],
  'hra-to-parents': [
    'Ensure parents own the house where you genuinely live (not spouse).',
    'Sign a written rental agreement specifying monthly rent.',
    'Transfer rent monthly via NEFT/UPI (no cash).',
    'Collect parent PAN (>₹1L/yr) and ensure parents declare rent in their ITR.'
  ],
  'sec-80c-123': [
    'Count existing EPF, home loan principal, tuition fees & term insurance first.',
    'Fill only remaining gap toward ₹1,50,000 before March 31.'
  ],
  'sec-80ccd1b': ['Contribute up to ₹50,000 to NPS Tier-1 before March 31 (Old Regime).'],
  'sec-80d-126': ['Pay health insurance via non-cash mode; keep senior parent medical bills up to ₹50k if uninsured.'],
  'sec-80ggc-137': [
    'Only claim genuine, unreturned donations to a Sec 29A registered party (verify on eci.gov.in).',
    'Pay strictly via non-cash mode; save PAN receipt + bank statement.'
  ],
  'ltcg-harvesting-112a': ['Realize up to ₹1,25,000 long-term equity gain before March 31 and buy back next day.'],
  'sec-80g-charity': ['Confirm 80G approval & Form 10BE; use non-cash mode above ₹2,000.']
};

export function ActionPlanView({
  userName,
  advisory,
  appliedIds,
  onToggleApplied,
  onAskAdvisor
}: {
  userName: string;
  advisory: TaxAdvisoryResponse;
  appliedIds: string[];
  onToggleApplied: (id: string) => void;
  onAskAdvisor: (prompt: string) => void;
}) {
  const [filter, setFilter] = useState<'ALL' | 'ZERO_CASH' | 'NEW' | 'OLD' | 'HIGH'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const winnerName = advisory.recommendedRegime === 'OLD' ? 'Old Tax Regime' : 'Default New Tax Regime';
  const optimizedBestTax = Math.min(advisory.newRegime.totalTaxLiability, advisory.oldRegime.totalTaxLiability);
  const appliedRecs = advisory.recommendations.filter((r) => appliedIds.includes(r.id));
  const projectedExtraSaving = advisory.totalExtraSavedWithTactics;

  const visible = advisory.recommendations.filter((r) => {
    if (filter === 'ZERO_CASH') return r.cashOutflow === 0;
    if (filter === 'NEW') return r.regime === 'NEW' || r.regime === 'BOTH';
    if (filter === 'OLD') return r.regime === 'OLD' || r.regime === 'BOTH';
    if (filter === 'HIGH') return r.scrutinyRisk === 'HIGH';
    return true;
  });

  const riskBadge = (risk: StrategyRecommendation['scrutinyRisk']) => {
    if (risk === 'LOW') return <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200"><ShieldCheck className="h-3 w-3" /> Low Risk</span>;
    if (risk === 'MEDIUM') return <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200"><ShieldAlert className="h-3 w-3" /> Medium Risk</span>;
    return <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200"><AlertOctagon className="h-3 w-3" /> High Scrutiny</span>;
  };

  return (
    <div className="space-y-6">
      {/* HERO VERDICT: WHICH REGIME SAVES YOU TAX & WHY */}
      <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-lg shadow-emerald-900/10 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-semibold text-white">
              <Award className="h-3.5 w-3.5" /> Final Recommendation for {userName} ({advisory.rulePack.taxYear})
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              {winnerName} saves you {inr(advisory.taxSavingsVsOtherRegime)}
            </h2>

            {advisory.regimeFlipped && (
              <div className="inline-flex items-center gap-2 rounded-xl bg-amber-300 px-3.5 py-1.5 text-xs font-extrabold text-slate-900 shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Applying your tactics FLIPPED your best regime: {advisory.baselineBestRegime} → {advisory.recommendedRegime}!
              </div>
            )}

            <div className="pt-2">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-100">
                Why {winnerName} Wins For You:
              </p>
              <ul className="space-y-1.5 text-sm text-emerald-50">
                {advisory.verdictReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-200" />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="grid w-full gap-3 sm:w-auto sm:min-w-[260px]">
            <div className={`rounded-2xl p-4 ${advisory.recommendedRegime === 'NEW' ? 'bg-white text-slate-900 shadow-md' : 'bg-white/15 text-white'}`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">New Tax Regime</p>
              <p className="mt-0.5 text-2xl font-extrabold">{inr(advisory.newRegime.totalTaxLiability)}</p>
              <p className="text-[11px] opacity-75">Effective rate: {advisory.newRegime.effectiveTaxRatePct}%</p>
            </div>
            <div className={`rounded-2xl p-4 ${advisory.recommendedRegime === 'OLD' ? 'bg-white text-slate-900 shadow-md' : 'bg-white/15 text-white'}`}>
              <p className="text-[11px] font-semibold uppercase tracking-wider opacity-75">Old Tax Regime</p>
              <p className="mt-0.5 text-2xl font-extrabold">{inr(advisory.oldRegime.totalTaxLiability)}</p>
              <p className="text-[11px] opacity-75">Effective rate: {advisory.oldRegime.effectiveTaxRatePct}%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Extra Savings Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
            <Sparkles className="h-3.5 w-3.5" /> Ways to Save Even More Tax
          </p>
          <p className="text-sm text-slate-700">
            {appliedRecs.length === 0
              ? 'Toggle tactics below — the tax engine recalculates your EXACT best regime & tax live.'
              : `${appliedRecs.length} tactic${appliedRecs.length > 1 ? 's' : ''} applied • Real recalculated extra saving: `}
            {appliedRecs.length > 0 && <strong className="text-emerald-700">{inr(projectedExtraSaving)}</strong>}
          </p>
        </div>
        <div className="flex gap-4 text-right text-xs">
          <div>
            <p className="text-slate-500">Before Tactics</p>
            <p className="text-base font-bold text-slate-900">{inr(advisory.baselineBestTax)}</p>
          </div>
          <div>
            <p className="text-emerald-700">Recalculated Tax</p>
            <p className="text-base font-bold text-emerald-700">{inr(optimizedBestTax)}</p>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {([
          ['ALL', 'All Legal Tactics'],
          ['ZERO_CASH', 'Zero Extra Cash'],
          ['NEW', 'New / Both Regimes'],
          ['OLD', 'Old Regime Only'],
          ['HIGH', 'High Scrutiny']
        ] as const).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === key
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Tactic Cards */}
      <div className="space-y-3">
        {visible.map((rec) => {
          const applied = appliedIds.includes(rec.id);
          const expanded = expandedId === rec.id;
          const steps = rec.howToAvail && rec.howToAvail.length > 0 ? rec.howToAvail : HOW_TO_EXECUTE[rec.id] || [];
          return (
            <div
              key={rec.id}
              className={`rounded-2xl border p-5 transition ${
                applied ? 'border-emerald-500 bg-emerald-50/40 shadow-sm' : 'border-slate-200 bg-white shadow-sm'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {rec.regime === 'BOTH' ? 'Both Regimes' : `${rec.regime} Regime`}
                    </span>
                    {riskBadge(rec.scrutinyRisk)}
                    <span className="text-[11px] text-slate-500">Due: {rec.deadline}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{rec.title}</h3>
                  <p className="text-xs leading-relaxed text-slate-600">{rec.summary}</p>
                </div>

                <div className="flex flex-col items-end gap-2">
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Net Household Saving</p>
                    <p className="text-2xl font-extrabold text-emerald-700">{inr(rec.householdNetSaving)}</p>
                  </div>
                  <button
                    onClick={() => onToggleApplied(rec.id)}
                    className={`rounded-xl px-4 py-1.5 text-xs font-bold transition ${
                      applied
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {applied ? '✓ Applied' : '+ Apply Tactic'}
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3">
                <button
                  onClick={() => setExpandedId(expanded ? null : rec.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-emerald-700"
                >
                  {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {expanded ? 'Hide' : 'How to execute & proof'}
                </button>
                <button
                  onClick={() => onAskAdvisor(`Explain "${rec.title}" clearly for my profile and tell me if it makes sense right now.`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> Ask AI Advisor
                </button>
                <span className="ml-auto text-[11px] text-slate-400">
                  {rec.citation2025} / {rec.citation1961}
                </span>
              </div>

              {expanded && (
                <div className="mt-3 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                  <div>
                    <p className="mb-2 text-xs font-bold text-slate-900">Step-by-Step Execution</p>
                    <ol className="list-decimal space-y-1.5 pl-4 text-xs text-slate-700">
                      {steps.map((s, idx) => <li key={idx}>{s}</li>)}
                    </ol>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-900">Readiness Checklist</p>
                    {rec.checklist.map((c, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                        {c.passed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        )}
                        <span>{c.item}</span>
                      </div>
                    ))}
                    <p className="pt-1 text-[11px] text-slate-600">
                      <strong>Proof to keep:</strong> {rec.requiredDocs.join(' • ')}
                    </p>
                    {rec.videoRef && (
                      <a
                        href={rec.videoRef.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs transition hover:border-rose-400 hover:bg-rose-50"
                      >
                        <PlayCircle className="h-5 w-5 shrink-0 text-rose-600" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-bold text-slate-900">{rec.videoRef.title}</p>
                          <p className="text-[10px] font-medium text-rose-700">Watch YouTube Reference • {rec.videoRef.channel}</p>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
