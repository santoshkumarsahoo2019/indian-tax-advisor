import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, ShieldCheck } from 'lucide-react';
import type { RegimeResult, TaxAdvisoryResponse } from '../types';
import { compactInr, inr } from '../lib/format';

function RegimeCard({ res, isWinner }: { res: RegimeResult; isWinner: boolean }) {
  const [showAudit, setShowAudit] = useState(false);

  return (
    <div
      className={`rounded-2xl border p-5 transition ${
        isWinner
          ? 'border-emerald-500 bg-emerald-50/40 shadow-md shadow-emerald-900/5'
          : 'border-slate-200 bg-white shadow-sm'
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            {res.regime === 'NEW' ? 'Default Regime' : 'Opt-In Regime'}
          </p>
          <h3 className="text-base font-bold text-slate-900">{res.label}</h3>
        </div>
        {isWinner && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white">
            <CheckCircle2 className="h-3.5 w-3.5" /> Winner
          </span>
        )}
        {!res.eligible && (
          <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-700">
            Not Eligible
          </span>
        )}
      </div>

      {!res.eligible && res.ineligibilityReason && (
        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">
          {res.ineligibilityReason}
        </div>
      )}

      <div className="mb-4 flex items-baseline justify-between border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs text-slate-500">Total Tax Liability (incl. 4% cess)</p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            {inr(res.totalTaxLiability)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-500">Effective Rate</p>
          <p className="text-lg font-bold text-emerald-700">{res.effectiveTaxRatePct}%</p>
        </div>
      </div>

      <dl className="space-y-1.5 text-xs">
        <div className="flex justify-between text-slate-600">
          <dt>Gross Total Income</dt>
          <dd className="font-semibold text-slate-900">{inr(res.grossTotalIncome)}</dd>
        </div>
        <div className="flex justify-between text-slate-600">
          <dt>Deductions Applied</dt>
          <dd className="font-semibold text-emerald-700">-{inr(res.totalDeductions)}</dd>
        </div>
        <div className="flex justify-between text-slate-600">
          <dt>Taxable Income (Normal + Special)</dt>
          <dd className="font-semibold text-slate-900">{inr(res.totalTaxableIncome)}</dd>
        </div>
        <div className="flex justify-between text-slate-600">
          <dt>87A Rebate / Marginal Relief</dt>
          <dd className="font-semibold text-emerald-700">-{inr(res.rebate87A + res.marginalReliefRebate)}</dd>
        </div>
        <div className="flex justify-between text-slate-600">
          <dt>Surcharge + Cess</dt>
          <dd className="font-semibold text-slate-900">{inr(res.surcharge + res.cess)}</dd>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-slate-800">
          <dt className="font-semibold">{res.netTaxPayableOrRefund >= 0 ? 'Balance Payable' : 'Estimated Refund'}</dt>
          <dd className={`font-bold ${res.netTaxPayableOrRefund >= 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
            {inr(Math.abs(res.netTaxPayableOrRefund))}
          </dd>
        </div>
      </dl>

      {res.warnings.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {res.warnings.slice(0, 3).map((w, idx) => (
            <div key={idx} className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11px] text-amber-800">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={() => setShowAudit(!showAudit)}
        className="mt-4 flex w-full items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
      >
        {showAudit ? 'Hide' : 'Show'} Calculation & Law Citations
        {showAudit ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {showAudit && (
        <div className="mt-3 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px]">
          <p className="font-bold text-slate-800">Audit Trail & Dual-Act Mapping</p>
          {res.deductionBreakdown.map((d, i) => (
            <div key={`ded-${i}`} className="flex items-center justify-between gap-2 text-slate-600">
              <span>
                {d.label}
                {d.citation2025 && (
                  <span className="ml-1 text-emerald-700">({d.citation2025} / {d.citation1961})</span>
                )}
              </span>
              <span className="shrink-0 font-mono font-semibold text-emerald-700">-{inr(d.amount)}</span>
            </div>
          ))}
          <div className="my-1 border-t border-slate-200" />
          {res.auditTrail.map((a, i) => (
            <div key={`aud-${i}`} className="flex items-center justify-between gap-2 text-slate-700">
              <span>{a.label}</span>
              <span className="shrink-0 font-mono font-semibold">{inr(a.amount)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ResultsDashboard({ advisory }: { advisory: TaxAdvisoryResponse }) {
  const barData = [
    {
      name: 'New Regime',
      SlabTax: advisory.newRegime.taxOnNormalIncome,
      SpecialTax:
        advisory.newRegime.taxOn111A +
        advisory.newRegime.taxOn112A +
        advisory.newRegime.taxOnOtherLtcg +
        advisory.newRegime.taxOnVda +
        advisory.newRegime.taxOnLottery,
      SurchargeCess: advisory.newRegime.surcharge + advisory.newRegime.cess
    },
    {
      name: 'Old Regime',
      SlabTax: advisory.oldRegime.taxOnNormalIncome,
      SpecialTax:
        advisory.oldRegime.taxOn111A +
        advisory.oldRegime.taxOn112A +
        advisory.oldRegime.taxOnOtherLtcg +
        advisory.oldRegime.taxOnVda +
        advisory.oldRegime.taxOnLottery,
      SurchargeCess: advisory.oldRegime.surcharge + advisory.oldRegime.cess
    }
  ];

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-semibold text-emerald-800">Best Regime ({advisory.rulePack.taxYear})</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-900">
            {advisory.recommendedRegime === 'OLD' ? 'Old Tax Regime' : 'New Tax Regime'}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">Saves {inr(advisory.taxSavingsVsOtherRegime)}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">HRA to Parents (Net Household)</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">{inr(advisory.hraParentHouseholdNetSaving)}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Optimal: {inr(advisory.optimalHraToParentsAnnual / 12)}/mo</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Recommended ITR Form</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700">{advisory.compliance.recommendedItrForm}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {advisory.compliance.scheduleFaRequired ? 'Schedule FA required' : advisory.compliance.scheduleAlRequired ? 'Schedule AL required' : 'Standard schedule'}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Active Rule Pack
          </div>
          <p className="mt-1 text-base font-extrabold text-slate-900">v{advisory.rulePack.version}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Verified {advisory.rulePack.lastVerified}</p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RegimeCard res={advisory.newRegime} isWinner={advisory.recommendedRegime === 'NEW'} />
        <RegimeCard res={advisory.oldRegime} isWinner={advisory.recommendedRegime === 'OLD'} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Tax Breakdown (New vs. Old)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#475569" fontSize={12} />
                <YAxis stroke="#475569" fontSize={11} tickFormatter={compactInr} />
                <Tooltip formatter={(val: number) => inr(val)} contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="SlabTax" name="Slab Tax" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar dataKey="SpecialTax" name="Special Rates" fill="#0d9488" radius={[4, 4, 0, 0]} />
                <Bar dataKey="SurchargeCess" name="Surcharge + Cess" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 text-sm font-bold text-slate-900">Regime Crossover Curve (Extra Old-Regime Deductions)</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={advisory.crossoverCurve}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="deductionsAdded" stroke="#475569" fontSize={11} tickFormatter={compactInr} />
                <YAxis stroke="#475569" fontSize={11} tickFormatter={compactInr} />
                <Tooltip
                  labelFormatter={(v) => `Extra deductions: ${inr(Number(v))}`}
                  formatter={(val: number) => inr(val)}
                  contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="newRegimeTax" name="New Regime Tax" stroke="#0f766e" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="oldRegimeTax" name="Old Regime Tax" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
