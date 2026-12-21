import { useEffect, useState } from 'react';
import { AlertTriangle, Calendar, RefreshCw, ShieldCheck } from 'lucide-react';
import type { TaxAdvisoryResponse } from '../types';

interface WatcherEvent {
  sourceName: string;
  url: string;
  checkedAt: string;
  status: string;
  note?: string;
}

export function ComplianceAndAiView({ advisory }: { advisory: TaxAdvisoryResponse }) {
  const [events, setEvents] = useState<WatcherEvent[]>([]);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    fetch('/api/watcher/status')
      .then((r) => r.json())
      .then((d) => setEvents(d.events || []))
      .catch(() => {});
  }, []);

  const runWatcher = async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/watcher/run', { method: 'POST' });
      const data = await res.json();
      setEvents(data.events || []);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-base font-bold text-slate-900">ITR Form Advisor & Compliance Alerts</h3>
          <div className="mt-3 flex items-center gap-3">
            <span className="rounded-xl bg-emerald-50 px-4 py-2 text-2xl font-extrabold text-emerald-700 ring-1 ring-emerald-200">
              {advisory.compliance.recommendedItrForm}
            </span>
            <ul className="space-y-0.5 text-xs text-slate-600">
              {advisory.compliance.itrReasons.map((r, i) => <li key={i}>• {r}</li>)}
            </ul>
          </div>
          <div className="mt-4 space-y-2">
            {advisory.compliance.alerts.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> No critical compliance red flags detected.
              </div>
            ) : (
              advisory.compliance.alerts.map((a, i) => (
                <div key={i} className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>{a}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
            <Calendar className="h-4 w-4 text-emerald-600" /> Tax Year Deadlines
          </h3>
          <div className="space-y-2">
            {advisory.compliance.deadlines.map((d, i) => (
              <div key={i} className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="font-mono font-bold text-emerald-700">{d.date}</span>
                <span className="text-slate-700">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">Official Government Rule Watcher (PR-Driven)</h3>
            <p className="text-xs text-slate-500">
              Polls `incometaxindia.gov.in`, `incometax.gov.in`, `indiabudget.gov.in` & `eci.gov.in` — drafts PR markdown diffs instead of silently altering live rules.
            </p>
          </div>
          <button
            onClick={runWatcher}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Checking Portals...' : 'Check Official Portals'}
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {events.length === 0 ? (
            <p className="text-xs text-slate-500">No baseline snapshot yet. Click "Check Official Portals" above.</p>
          ) : (
            events.map((e, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{e.sourceName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      e.status === 'CHANGED'
                        ? 'bg-amber-100 text-amber-800'
                        : e.status === 'UNREACHABLE'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {e.status}
                  </span>
                </div>
                {e.note && <p className="mt-1 text-[11px] text-slate-600">{e.note}</p>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
