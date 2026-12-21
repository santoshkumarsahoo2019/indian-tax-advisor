import { useState } from 'react';
import type { AgeBand, EmployerType, PaymentMode, Residency, TaxpayerProfile } from '../types';
import { NumberInput, SectionCard, SelectField, Toggle } from './Field';

type GroupId = 'general' | 'salary' | 'parents' | 'hp' | 'cg' | 'biz' | 'ifos' | 'ded' | 'taxes';

const GROUPS: Array<{ id: GroupId; label: string }> = [
  { id: 'general', label: '1. Residency & Flags' },
  { id: 'salary', label: '2. Salary & NPS' },
  { id: 'parents', label: '3. HRA to Parents' },
  { id: 'hp', label: '4. House Property' },
  { id: 'cg', label: '5. Capital Gains' },
  { id: 'biz', label: '6. Freelance / F&O' },
  { id: 'ifos', label: '7. Other / Crypto' },
  { id: 'ded', label: '8. Deductions (80C–80GGC)' },
  { id: 'taxes', label: '9. TDS / Advance Tax' }
];

export function ProfileForm({
  profile,
  onChange
}: {
  profile: TaxpayerProfile;
  onChange: (next: TaxpayerProfile) => void;
}) {
  const [group, setGroup] = useState<GroupId>('salary');

  const patch = <K extends keyof TaxpayerProfile>(section: K, value: TaxpayerProfile[K]) => {
    onChange({ ...profile, [section]: value });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-1.5">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            onClick={() => setGroup(g.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              group === g.id
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {group === 'general' && (
        <SectionCard title="Taxpayer Profile, Residency & Compliance Flags" subtitle="Drives basic exemption slabs, ITR form selection, and regime eligibility.">
          <div className="grid gap-3 sm:grid-cols-3">
            <SelectField<Residency>
              label="Residency Status"
              value={profile.residency}
              onChange={(v) => patch('residency', v)}
              options={[
                { value: 'ROR', label: 'Resident (ROR)' },
                { value: 'RNOR', label: 'Resident Not Ordinarily (RNOR)' },
                { value: 'NR', label: 'Non-Resident (NRI)' }
              ]}
            />
            <SelectField<AgeBand>
              label="Age Band"
              value={profile.ageBand}
              onChange={(v) => patch('ageBand', v)}
              options={[
                { value: 'BELOW_60', label: 'Below 60 Years' },
                { value: 'SENIOR_60_79', label: 'Senior Citizen (60–79)' },
                { value: 'SUPER_SENIOR_80_PLUS', label: 'Super Senior (80+)' }
              ]}
            />
            <SelectField<EmployerType>
              label="Employer Type"
              value={profile.employerType}
              onChange={(v) => patch('employerType', v)}
              options={[
                { value: 'PRIVATE', label: 'Private Sector' },
                { value: 'GOVERNMENT', label: 'Central / State Govt' }
              ]}
            />
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <Toggle label="Living in Metro City (50% HRA)" hint="Mumbai, Delhi, Kolkata, Chennai" checked={profile.isMetroCity} onChange={(v) => patch('isMetroCity', v)} />
            <Toggle label="Foreign Assets / US RSUs / Foreign Bank" hint="Triggers Schedule FA (ITR-2)" checked={profile.hasForeignAssetsOrIncome} onChange={(v) => patch('hasForeignAssetsOrIncome', v)} />
            <Toggle label="Company Director / Unlisted Shares" hint="Requires ITR-2 or ITR-3" checked={profile.isCompanyDirector || profile.holdsUnlistedShares} onChange={(v) => onChange({ ...profile, isCompanyDirector: v, holdsUnlistedShares: v })} />
            <Toggle label="Belated Return (After Due Date)" hint="Bars Old Regime & loss carry-forward" checked={profile.isBelatedReturn} onChange={(v) => patch('isBelatedReturn', v)} />
            <Toggle label="Previously Opted Out (Form 10-IEA)" hint="Lifetime switchback bar for business" checked={profile.previouslyOptedOutOfOldAsBusiness} onChange={(v) => patch('previouslyOptedOutOfOldAsBusiness', v)} />
            <Toggle label="Show High-Scrutiny Legal Tactics (e.g. 80GGC)" hint="Includes explicit audit warnings" checked={profile.preferences.includeHighScrutinyStrategies} onChange={(v) => patch('preferences', { ...profile.preferences, includeHighScrutinyStrategies: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'salary' && (
        <SectionCard title="Income from Salaries & Employer Retirals" badge="Both Regimes">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput label="Basic Salary + DA (Annual)" value={profile.salary.basicAndDa} onChange={(v) => patch('salary', { ...profile.salary, basicAndDa: v })} />
            <NumberInput label="HRA Received" value={profile.salary.hraReceived} onChange={(v) => patch('salary', { ...profile.salary, hraReceived: v })} hint="Exempt in Old Regime only" />
            <NumberInput label="Special Allowance & Bonus" value={profile.salary.specialAllowancesAndBonus} onChange={(v) => patch('salary', { ...profile.salary, specialAllowancesAndBonus: v })} />
            <NumberInput label="Employer NPS — 80CCD(2)" value={profile.salary.employerNpsContribution} onChange={(v) => patch('salary', { ...profile.salary, employerNpsContribution: v })} hint="Up to 14% New Regime / 10% Pvt Old" />
            <NumberInput label="Annual Rent Paid" value={profile.salary.rentPaidAnnual} onChange={(v) => patch('salary', { ...profile.salary, rentPaidAnnual: v })} hint="For HRA (Old) — incl. parents" />
            <NumberInput label="Employer EPF Contribution" value={profile.salary.employerEpfContribution} onChange={(v) => patch('salary', { ...profile.salary, employerEpfContribution: v })} hint="Watch ₹7.5L aggregate cap" />
            <NumberInput label="Employee EPF Contribution" value={profile.salary.employeeEpfContribution} onChange={(v) => patch('salary', { ...profile.salary, employeeEpfContribution: v })} hint="Interest taxable if > ₹2.5L/yr" />
            <NumberInput label="Taxable Perquisites (RFA/Car/RSU)" value={profile.salary.taxablePerquisites} onChange={(v) => patch('salary', { ...profile.salary, taxablePerquisites: v })} />
            <NumberInput label="Official Reimbursements (Exempt Both)" value={profile.salary.officialPerksAndReimbursements} onChange={(v) => patch('salary', { ...profile.salary, officialPerksAndReimbursements: v })} />
            <NumberInput label="LTA Eligible Claim (Old Only)" value={profile.salary.ltaEligibleSpent} onChange={(v) => patch('salary', { ...profile.salary, ltaEligibleSpent: v, ltaReceived: Math.max(v, profile.salary.ltaReceived) })} />
            <NumberInput label="Professional Tax Paid (Old Only)" value={profile.salary.professionalTax} onChange={(v) => patch('salary', { ...profile.salary, professionalTax: v })} />
            <NumberInput label="Family Pension Received" value={profile.salary.familyPensionReceived} onChange={(v) => patch('salary', { ...profile.salary, familyPensionReceived: v })} hint="₹25k cap New / ₹15k Old" />
            <NumberInput label="Salary Arrears Relief (Sec 89(1))" value={profile.salary.salaryArrearsRelief89} onChange={(v) => patch('salary', { ...profile.salary, salaryArrearsRelief89: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'parents' && (
        <SectionCard title="Household Graph — Genuine Rent Paid to Parents (HRA)" subtitle="We compute net HOUSEHOLD tax saved after subtracting your parent's extra rental tax." badge="Old Regime Arbitrage">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SelectField<AgeBand>
              label="Parent Age Band"
              value={profile.household.parentAgeBand}
              onChange={(v) => patch('household', { ...profile.household, parentAgeBand: v })}
              options={[
                { value: 'BELOW_60', label: 'Below 60' },
                { value: 'SENIOR_60_79', label: 'Senior (60–79)' },
                { value: 'SUPER_SENIOR_80_PLUS', label: 'Super Senior (80+)' }
              ]}
            />
            <NumberInput label="Parent's Other Taxable Income" value={profile.household.parentOtherTaxableIncome} onChange={(v) => patch('household', { ...profile.household, parentOtherTaxableIncome: v })} hint="Pension / FD / Rent already earned" />
            <NumberInput label="Annual Rent Paid to Parents" value={profile.salary.rentPaidAnnual} onChange={(v) => patch('salary', { ...profile.salary, rentPaidAnnual: v })} />
          </div>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            <Toggle label="Living genuinely in parents-owned house" checked={profile.household.livesWithParentsInTheirProperty} onChange={(v) => patch('household', { ...profile.household, livesWithParentsInTheirProperty: v })} />
            <Toggle label="Jointly owned by Mother & Father (50/50)" hint="Splits rental income across both parents" checked={profile.household.parentPropertyJointlyOwnedByBoth} onChange={(v) => patch('household', { ...profile.household, parentPropertyJointlyOwnedByBoth: v })} />
            <Toggle label="Written Rental Agreement Signed" checked={profile.household.hasRentalAgreement} onChange={(v) => patch('household', { ...profile.household, hasRentalAgreement: v })} />
            <Toggle label="Monthly Bank / UPI Transfer Trail" checked={profile.household.monthlyBankTransferTrail} onChange={(v) => patch('household', { ...profile.household, monthlyBankTransferTrail: v })} />
            <Toggle label="Parent PAN Available (> ₹1L/yr)" checked={profile.household.hasParentPan} onChange={(v) => patch('household', { ...profile.household, hasParentPan: v })} />
            <Toggle label="Parents Declare Rent in Their ITR" checked={profile.household.parentDeclaresRentInItr} onChange={(v) => patch('household', { ...profile.household, parentDeclaresRentInItr: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'hp' && (
        <SectionCard title="Income from House Property" subtitle="Up to 2 self-occupied houses qualify for Nil annual value (3rd+ = Deemed Let-Out).">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput label="Self-Occupied Houses Count" prefix="" step={1} value={profile.houseProperty.selfOccupiedCount} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, selfOccupiedCount: v })} />
            <NumberInput label="SOP Home Loan Interest" value={profile.houseProperty.selfOccupiedHomeLoanInterest} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, selfOccupiedHomeLoanInterest: v })} hint="Max ₹2L Old only (₹30k repair)" />
            <NumberInput label="Pre-Construction Interest (1/5th)" value={profile.houseProperty.preConstructionInterestInstallment} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, preConstructionInterestInstallment: v })} />
            <NumberInput label="Let-Out Annual Rent Received" value={profile.houseProperty.letOutGrossRent} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, letOutGrossRent: v })} />
            <NumberInput label="Municipal Taxes Paid (Let-Out)" value={profile.houseProperty.letOutMunicipalTaxes} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, letOutMunicipalTaxes: v })} />
            <NumberInput label="Let-Out Home Loan Interest" value={profile.houseProperty.letOutHomeLoanInterest} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, letOutHomeLoanInterest: v })} hint="Allowed in BOTH regimes vs rent" />
            <NumberInput label="Arrears / Unrealized Rent Recovered" value={profile.houseProperty.arrearsRentReceived} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, arrearsRentReceived: v })} />
            <NumberInput label="Brought-Forward HP Loss" value={profile.houseProperty.broughtForwardHpLoss} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, broughtForwardHpLoss: v })} />
          </div>
          <div className="mt-3">
            <Toggle label="SOP loan is for repair/renovation only (₹30k cap)" checked={profile.houseProperty.isRepairLoanOnly} onChange={(v) => patch('houseProperty', { ...profile.houseProperty, isRepairLoanOnly: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'cg' && (
        <SectionCard title="Capital Gains & Loss Set-Off Matrix" subtitle="Special-rate gains (111A/112A/112) are NOT shielded by the Section 87A ₹12L rebate!">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput label="Equity STCG u/s 111A (20%)" value={profile.capitalGains.stcg111a} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, stcg111a: v })} />
            <NumberInput label="Equity LTCG u/s 112A (12.5% > ₹1.25L)" value={profile.capitalGains.ltcg112a} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, ltcg112a: v })} />
            <NumberInput label="Property LTCG (Without Index — 12.5%)" value={profile.capitalGains.propertyLtcgWithoutIndex} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, propertyLtcgWithoutIndex: v })} />
            <NumberInput label="Property LTCG (With Index — 20%)" value={profile.capitalGains.propertyLtcgWithIndex} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, propertyLtcgWithIndex: v })} hint="Pre-Jul 23, 2024: picks lower tax" />
            <NumberInput label="Other LTCG (Gold/Unlisted/Foreign)" value={profile.capitalGains.otherLtcg} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, otherLtcg: v })} />
            <NumberInput label="Specified Debt MF / MLD (Slab Rate)" value={profile.capitalGains.slabCapitalGains} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, slabCapitalGains: v })} />
            <NumberInput label="Exemption u/s 54 / 54F / 54EC" value={profile.capitalGains.exemption54Or54FOr54EC} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, exemption54Or54FOr54EC: v })} />
            <NumberInput label="Brought-Forward STCL" value={profile.capitalGains.broughtForwardStcl} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, broughtForwardStcl: v })} />
            <NumberInput label="Brought-Forward LTCL (LTCG only)" value={profile.capitalGains.broughtForwardLtcl} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, broughtForwardLtcl: v })} />
          </div>
          <div className="mt-3">
            <Toggle label="Property acquired BEFORE July 23, 2024 (indexation choice)" checked={profile.capitalGains.propertyAcquiredBeforeJul23_2024} onChange={(v) => patch('capitalGains', { ...profile.capitalGains, propertyAcquiredBeforeJul23_2024: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'biz' && (
        <SectionCard title="Freelance, Business, Intraday & F&O Trading" subtitle="Supports 44ADA (50%), 44AD (6%/8%), actual profit, and speculative vs non-speculative rules.">
          <div className="mb-3 grid gap-2.5 sm:grid-cols-3">
            <Toggle label="Has Freelance / Business / Trading" checked={profile.business.hasBusinessOrFreelance} onChange={(v) => patch('business', { ...profile.business, hasBusinessOrFreelance: v })} />
            <Toggle label="Use Presumptive 44ADA (50%)" checked={profile.business.usePresumptive44ADA} onChange={(v) => patch('business', { ...profile.business, usePresumptive44ADA: v, hasBusinessOrFreelance: v || profile.business.hasBusinessOrFreelance })} />
            <Toggle label="Use Presumptive 44AD (6%/8%)" checked={profile.business.usePresumptive44AD} onChange={(v) => patch('business', { ...profile.business, usePresumptive44AD: v, hasBusinessOrFreelance: v || profile.business.hasBusinessOrFreelance })} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput label="44ADA Gross Receipts (≤ ₹75L)" value={profile.business.grossReceipts44ADA} onChange={(v) => patch('business', { ...profile.business, grossReceipts44ADA: v })} />
            <NumberInput label="Actual Business Profit / Loss" value={profile.business.actualBusinessProfit} onChange={(v) => patch('business', { ...profile.business, actualBusinessProfit: v })} />
            <NumberInput label="44AD Digital Turnover (6%)" value={profile.business.grossTurnover44ADDigital} onChange={(v) => patch('business', { ...profile.business, grossTurnover44ADDigital: v })} />
            <NumberInput label="44AD Cash Turnover (8%)" value={profile.business.grossTurnover44ADCash} onChange={(v) => patch('business', { ...profile.business, grossTurnover44ADCash: v })} />
            <NumberInput label="Intraday Profit/Loss (Speculative)" value={profile.business.intradaySpeculativeProfit} onChange={(v) => patch('business', { ...profile.business, intradaySpeculativeProfit: v })} />
            <NumberInput label="F&O Profit/Loss (Non-Speculative)" value={profile.business.fnoNonSpeculativeProfit} onChange={(v) => patch('business', { ...profile.business, fnoNonSpeculativeProfit: v })} />
            <NumberInput label="80JJAA Deduction (Both Regimes)" value={profile.business.sec80JjaaDeduction} onChange={(v) => patch('business', { ...profile.business, sec80JjaaDeduction: v })} />
            <NumberInput label="Brought-Forward Business Loss" value={profile.business.broughtForwardBusinessLoss} onChange={(v) => patch('business', { ...profile.business, broughtForwardBusinessLoss: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'ifos' && (
        <SectionCard title="Other Sources, Agricultural Income, Crypto & Lottery" subtitle="VDA/Crypto & Lottery are taxed flat 30% with ZERO loss set-off and NO 87A rebate.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput label="Savings Account Interest" value={profile.otherSources.savingsInterest} onChange={(v) => patch('otherSources', { ...profile.otherSources, savingsInterest: v })} />
            <NumberInput label="FD / RD / Bond Interest" value={profile.otherSources.fdRdBondInterest} onChange={(v) => patch('otherSources', { ...profile.otherSources, fdRdBondInterest: v })} />
            <NumberInput label="Dividend Income" value={profile.otherSources.dividendIncome} onChange={(v) => patch('otherSources', { ...profile.otherSources, dividendIncome: v })} />
            <NumberInput label="Dividend Interest Expense (Max 20%)" value={profile.otherSources.dividendInterestExpense} onChange={(v) => patch('otherSources', { ...profile.otherSources, dividendInterestExpense: v })} />
            <NumberInput label="Non-Relative Gifts (> ₹50k Taxable)" value={profile.otherSources.taxableNonRelativeGifts} onChange={(v) => patch('otherSources', { ...profile.otherSources, taxableNonRelativeGifts: v })} />
            <NumberInput label="Net Agricultural Income (Partial Integ.)" value={profile.otherSources.netAgriculturalIncome} onChange={(v) => patch('otherSources', { ...profile.otherSources, netAgriculturalIncome: v })} />
            <NumberInput label="Crypto / VDA Gains (Flat 30%)" value={profile.otherSources.vdaCryptoGain} onChange={(v) => patch('otherSources', { ...profile.otherSources, vdaCryptoGain: v })} />
            <NumberInput label="Crypto / VDA Losses (No Set-Off!)" value={profile.otherSources.vdaCryptoLoss} onChange={(v) => patch('otherSources', { ...profile.otherSources, vdaCryptoLoss: v })} />
            <NumberInput label="Lottery / Online Gaming (Flat 30%)" value={profile.otherSources.lotteryOrOnlineGaming} onChange={(v) => patch('otherSources', { ...profile.otherSources, lotteryOrOnlineGaming: v })} />
          </div>
        </SectionCard>
      )}

      {group === 'ded' && (
        <SectionCard title="Chapter VI-A Deductions (Old Regime) & High-Scrutiny Donations" badge="2025 & 1961 Dual Mapped">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <NumberInput label="80C / Sec 123 (Max ₹1.5L)" value={profile.deductions.sec80C} onChange={(v) => patch('deductions', { ...profile.deductions, sec80C: v })} />
            <NumberInput label="80CCD(1B) Self NPS (Max ₹50k)" value={profile.deductions.sec80CCD1B} onChange={(v) => patch('deductions', { ...profile.deductions, sec80CCD1B: v })} />
            <NumberInput label="80D Self & Family" value={profile.deductions.sec80DSelfAndFamily} onChange={(v) => patch('deductions', { ...profile.deductions, sec80DSelfAndFamily: v })} />
            <NumberInput label="80D Parents Health / Medical" value={profile.deductions.sec80DParents} onChange={(v) => patch('deductions', { ...profile.deductions, sec80DParents: v })} />
            <NumberInput label="80D Preventive Checkup (Max ₹5k)" value={profile.deductions.sec80DPreventiveCheckup} onChange={(v) => patch('deductions', { ...profile.deductions, sec80DPreventiveCheckup: v })} />
            <NumberInput label="80E Education Loan Interest" value={profile.deductions.sec80E} onChange={(v) => patch('deductions', { ...profile.deductions, sec80E: v })} />
            <NumberInput label="80EEB Legacy EV Loan (Max ₹1.5L)" value={profile.deductions.sec80EEB} onChange={(v) => patch('deductions', { ...profile.deductions, sec80EEB: v })} />
            <NumberInput label="80GG Rent Paid (No HRA)" value={profile.deductions.sec80GGPaidRentNoHra} onChange={(v) => patch('deductions', { ...profile.deductions, sec80GGPaidRentNoHra: v })} />
            <NumberInput label="80G Eligible Charitable Donation" value={profile.deductions.sec80GEligibleAmount} onChange={(v) => patch('deductions', { ...profile.deductions, sec80GEligibleAmount: v })} />
            <SelectField<PaymentMode>
              label="80G Payment Mode (Cash cap ₹2k)"
              value={profile.deductions.sec80GPaymentMode}
              onChange={(v) => patch('deductions', { ...profile.deductions, sec80GPaymentMode: v })}
              options={[{ value: 'NON_CASH', label: 'Non-Cash (UPI/NEFT/Cheque)' }, { value: 'CASH', label: 'Cash (capped ₹2,000)' }]}
            />
            <NumberInput label="80GGA Research / Rural Dev" value={profile.deductions.sec80GGA} onChange={(v) => patch('deductions', { ...profile.deductions, sec80GGA: v })} />
            <NumberInput label="80DD Disabled Dependent (₹75k/1.25L)" value={profile.deductions.sec80DD} onChange={(v) => patch('deductions', { ...profile.deductions, sec80DD: v })} />
            <NumberInput label="80DDB Specified Disease (₹40k/1L)" value={profile.deductions.sec80DDB} onChange={(v) => patch('deductions', { ...profile.deductions, sec80DDB: v })} />
            <NumberInput label="80U Self Disability (₹75k/1.25L)" value={profile.deductions.sec80U} onChange={(v) => patch('deductions', { ...profile.deductions, sec80U: v })} />
          </div>

          <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3.5">
            <h4 className="mb-2 text-xs font-semibold text-amber-300">
              Political Party / Electoral Trust Donation — Sec 137 (2025) / formerly 80GGC (1961) • HIGH SCRUTINY
            </h4>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <NumberInput label="80GGC / Sec 137 Amount" value={profile.deductions.sec80GGC} onChange={(v) => patch('deductions', { ...profile.deductions, sec80GGC: v })} />
              <SelectField<PaymentMode>
                label="Payment Mode"
                value={profile.deductions.sec80GGCPaymentMode}
                onChange={(v) => patch('deductions', { ...profile.deductions, sec80GGCPaymentMode: v })}
                options={[{ value: 'NON_CASH', label: 'Non-Cash (Required)' }, { value: 'CASH', label: 'Cash (100% Disallowed!)' }]}
              />
              <Toggle label="Verified Sec 29A RPA 1951 Party" checked={profile.deductions.sec80GGCPartyRegistered29A} onChange={(v) => patch('deductions', { ...profile.deductions, sec80GGCPartyRegistered29A: v })} />
              <Toggle label="Valid PAN Receipt + Bank Trail" checked={profile.deductions.sec80GGCHasValidReceiptAndBankTrail} onChange={(v) => patch('deductions', { ...profile.deductions, sec80GGCHasValidReceiptAndBankTrail: v })} />
            </div>
          </div>
        </SectionCard>
      )}

      {group === 'taxes' && (
        <SectionCard title="Taxes Already Paid (TDS / TCS / Advance Tax)">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <NumberInput label="TDS Deducted (Form 16 / 16A)" value={profile.taxesPaid.tds} onChange={(v) => patch('taxesPaid', { ...profile.taxesPaid, tds: v })} />
            <NumberInput label="TCS Collected (LRS / Car / Tour)" value={profile.taxesPaid.tcs} onChange={(v) => patch('taxesPaid', { ...profile.taxesPaid, tcs: v })} />
            <NumberInput label="Advance Tax Paid" value={profile.taxesPaid.advanceTax} onChange={(v) => patch('taxesPaid', { ...profile.taxesPaid, advanceTax: v })} />
            <NumberInput label="Self-Assessment Tax Paid" value={profile.taxesPaid.selfAssessmentTax} onChange={(v) => patch('taxesPaid', { ...profile.taxesPaid, selfAssessmentTax: v })} />
          </div>
        </SectionCard>
      )}
    </div>
  );
}
