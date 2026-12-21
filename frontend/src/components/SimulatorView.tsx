import type { TaxAdvisoryResponse, TaxpayerProfile } from '../types';
import { inr } from '../lib/format';

function SliderRow({
  label,
  value,
  max,
  step = 5000,
  hint,
  onChange
}: {
  label: string;
  value: number;
  max: number;
  step?: number;
  hint?: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-800">{label}</span>
        <span className="font-mono font-bold text-emerald-700">{inr(value)}</span>
      </div>
      <input
        type="range"
        min={0}
        max={max}
        step={step}
        value={Math.min(value, max)}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-emerald-100 accent-emerald-600"
      />
      {hint && <p className="text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}

export function SimulatorView({
  profile,
  advisory,
  onChange
}: {
  profile: TaxpayerProfile;
  advisory: TaxAdvisoryResponse;
  onChange: (next: TaxpayerProfile) => void;
}) {
  const maxNps14 = Math.round(profile.salary.basicAndDa * 0.14);

  return (
    <div className="grid gap-5 lg:grid-cols-12">
      <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Interactive What-If Tax Simulator</h2>
          <p className="text-xs text-slate-500">
            Slide any lever to watch BOTH regimes and net household savings recalculate live.
          </p>
        </div>

        <SliderRow
          label="Annual Rent Paid (e.g., to Parents for HRA)"
          value={profile.salary.rentPaidAnnual}
          max={Math.max(720000, profile.salary.hraReceived + 200000)}
          step={12000}
          hint={`Optimal rent to parents: ${inr(advisory.optimalHraToParentsAnnual)}/yr • Parent extra tax: ${inr(advisory.hraParentTaxImpact)}`}
          onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, rentPaidAnnual: v } })}
        />

        <SliderRow
          label="Employer NPS Contribution — 80CCD(2)"
          value={profile.salary.employerNpsContribution}
          max={Math.max(200000, maxNps14)}
          step={5000}
          hint="Allowed in BOTH New Regime (up to 14%) and Old Regime (10% pvt / 14% govt)"
          onChange={(v) => onChange({ ...profile, salary: { ...profile.salary, employerNpsContribution: v } })}
        />

        <SliderRow
          label="80C / Sec 123 Investments (Old Regime)"
          value={profile.deductions.sec80C}
          max={150000}
          step={5000}
          onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80C: v } })}
        />

        <SliderRow
          label="80CCD(1B) Self NPS Extra (Old Regime)"
          value={profile.deductions.sec80CCD1B}
          max={50000}
          step={5000}
          onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80CCD1B: v } })}
        />

        <SliderRow
          label="80D Parents Health / Senior Medical (Old Regime)"
          value={profile.deductions.sec80DParents}
          max={50000}
          step={2500}
          onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80DParents: v } })}
        />

        <SliderRow
          label="80E Education Loan Interest (Old Regime)"
          value={profile.deductions.sec80E}
          max={300000}
          step={10000}
          onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80E: v } })}
        />

        <SliderRow
          label="80GGC / Sec 137 Non-Cash Political Donation (HIGH Scrutiny)"
          value={profile.deductions.sec80GGC}
          max={500000}
          step={10000}
          hint="Genuine non-cash donations to Sec 29A registered parties / electoral trusts only"
          onChange={(v) => onChange({ ...profile, deductions: { ...profile.deductions, sec80GGC: v, sec80GGCPaymentMode: 'NON_CASH' } })}
        />
      </div>

      <div className="lg:col-span-5">
        <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-600 to-teal-700 p-6 text-white shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">Live Verdict</p>
          <h3 className="mt-1 text-2xl font-extrabold">
            {advisory.recommendedRegime === 'OLD' ? 'Old Regime Wins' : 'New Regime Wins'}
          </h3>
          <p className="mt-1 text-sm text-emerald-50">
            Saves <strong>{inr(advisory.taxSavingsVsOtherRegime)}</strong> vs the other regime
          </p>

          <div className="mt-5 space-y-3">
            <div>
              <div className="mb-1 flex justify-between text-xs text-emerald-50">
                <span>New Regime Tax</span>
                <span className="font-mono font-bold">{inr(advisory.newRegime.totalTaxLiability)}</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full bg-white transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((advisory.newRegime.totalTaxLiability / Math.max(1, advisory.newRegime.totalTaxLiability, advisory.oldRegime.totalTaxLiability)) * 100))}%`
                  }}
                />
              </div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-emerald-50">
                <span>Old Regime Tax</span>
                <span className="font-mono font-bold">{inr(advisory.oldRegime.totalTaxLiability)}</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full bg-emerald-200 transition-all"
                  style={{
                    width: `${Math.min(100, Math.round((advisory.oldRegime.totalTaxLiability / Math.max(1, advisory.newRegime.totalTaxLiability, advisory.oldRegime.totalTaxLiability)) * 100))}%`
                  }}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 rounded-xl bg-white/15 p-3.5 text-xs">
            <div className="flex justify-between">
              <span className="text-emerald-50">Net Household HRA Saving:</span>
              <strong>{inr(advisory.hraParentHouseholdNetSaving)}</strong>
            </div>
            <div className="mt-1 flex justify-between">
              <span className="text-emerald-50">Extra Tax Borne by Parents:</span>
              <strong>{inr(advisory.hraParentTaxImpact)}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
