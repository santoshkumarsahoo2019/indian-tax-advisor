import { useState } from 'react';
import { AlertOctagon, CheckCircle2, Circle, FileText, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { StrategyRecommendation } from '../types';
import { inr } from '../lib/format';

export function TacticsView({ recommendations }: { recommendations: StrategyRecommendation[] }) {
  const [filter, setFilter] = useState<'ALL' | 'NEW' | 'OLD' | 'HIGH'>('ALL');

  const list = recommendations.filter((r) => {
    if (filter === 'NEW') return r.regime === 'NEW' || r.regime === 'BOTH';
    if (filter === 'OLD') return r.regime === 'OLD' || r.regime === 'BOTH';
    if (filter === 'HIGH') return r.scrutinyRisk === 'HIGH';
    return true;
  });

  const riskBadge = (risk: StrategyRecommendation['scrutinyRisk']) => {
    if (risk === 'LOW') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
          <ShieldCheck className="h-3 w-3" /> Low Scrutiny
        </span>
      );
    }
    if (risk === 'MEDIUM') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
          <ShieldAlert className="h-3 w-3" /> Medium Scrutiny
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
        <AlertOctagon className="h-3 w-3" /> High Scrutiny
      </span>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Legal Tax-Saving Tactics Playbook</h2>
          <p className="text-xs text-slate-400">
            Ranked by net household tax saving — every tactic shows exact regime, cash outflow, compliance checklist & dual-act citations.
          </p>
        </div>
        <div className="flex gap-1.5 rounded-xl border border-slate-800 bg-slate-900 p-1">
          {(['ALL', 'NEW', 'OLD', 'HIGH'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                filter === f ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {f === 'ALL' ? 'All Tactics' : f === 'NEW' ? 'New / Both' : f === 'OLD' ? 'Old / Both' : 'High Scrutiny'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {list.map((rec) => (
          <div
            key={rec.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/75 p-5 shadow-sm"
          >
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-indigo-300">
                  {rec.regime === 'BOTH' ? 'Both Regimes' : `${rec.regime} Regime`}
                </span>
                <span className="text-[11px] text-slate-400">{rec.category}</span>
                {riskBadge(rec.scrutinyRisk)}
              </div>

              <h3 className="text-base font-semibold text-white">{rec.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">{rec.summary}</p>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-center">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Net Household</p>
                  <p className="text-sm font-bold text-emerald-300">{inr(rec.householdNetSaving)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Cash Outflow</p>
                  <p className="text-sm font-semibold text-slate-100">{inr(rec.cashOutflow)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">Parent Tax</p>
                  <p className="text-sm font-semibold text-amber-300">{inr(rec.additionalParentTax)}</p>
                </div>
              </div>

              <div className="mt-3 space-y-1">
                <p className="text-[11px] font-medium text-slate-300">Compliance Checklist</p>
                {rec.checklist.map((c, i) => (
                  <div key={i} className="flex items-start gap-2 text-[11px] text-slate-400">
                    {c.passed ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    )}
                    <span>{c.item}</span>
                  </div>
                ))}
              </div>

              <p className="mt-3 rounded-lg border border-slate-800 bg-slate-950/50 p-2.5 text-[11px] text-slate-300">
                <strong className="text-slate-200">Compliance Note:</strong> {rec.scrutinyNote}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-emerald-400" />
                {rec.citation2025} • formerly {rec.citation1961}
              </span>
              <span>Due: {rec.deadline}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
