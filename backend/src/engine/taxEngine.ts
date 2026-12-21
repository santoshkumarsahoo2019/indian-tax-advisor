import { Decimal } from 'decimal.js';
import type {
  AuditLineItem,
  ComplianceSummary,
  RegimeResult,
  RulePack,
  SlabBracket,
  TaxpayerProfile
} from './types.js';

Decimal.set({ precision: 24, rounding: Decimal.ROUND_HALF_UP });

const ZERO = new Decimal(0);
const D = (v: number | string | Decimal | undefined): Decimal => {
  if (v instanceof Decimal) return v;
  if (v === undefined || v === null || Number.isNaN(Number(v))) return ZERO;
  return new Decimal(v);
};
const maxD = (...vals: Decimal[]): Decimal => vals.reduce((a, b) => (b.gt(a) ? b : a));
const minD = (...vals: Decimal[]): Decimal => vals.reduce((a, b) => (b.lt(a) ? b : a));
const clamp0 = (v: Decimal): Decimal => (v.gt(0) ? v : ZERO);
const roundInr = (v: Decimal): number => v.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();

export function computeSlabTax(income: Decimal, slabs: SlabBracket[]): Decimal {
  const taxable = clamp0(income);
  let tax = ZERO;
  for (const s of slabs) {
    const low = D(s.min);
    const high = s.max ? D(s.max) : null;
    const rate = D(s.rate);
    if (taxable.lte(low)) break;
    const upper = high ? minD(taxable, high) : taxable;
    tax = tax.plus(upper.minus(low).times(rate));
  }
  return tax;
}

export function computeHraExemption(profile: TaxpayerProfile): Decimal {
  const basic = D(profile.salary.basicAndDa);
  const hraReceived = D(profile.salary.hraReceived);
  const rentPaid = D(profile.salary.rentPaidAnnual);
  if (hraReceived.lte(0) || rentPaid.lte(0) || basic.lte(0)) return ZERO;
  const pct = profile.isMetroCity ? D('0.50') : D('0.40');
  const rentMinusTen = clamp0(rentPaid.minus(basic.times('0.10')));
  return minD(hraReceived, rentMinusTen, basic.times(pct));
}

function getSurchargeRate(totalIncome: Decimal, pack: RulePack, maxCap: Decimal): Decimal {
  let rate = ZERO;
  for (const tier of pack.surcharge_tiers) {
    const low = D(tier.min);
    const high = tier.max ? D(tier.max) : null;
    if (totalIncome.gt(low) && (high === null || totalIncome.lte(high))) {
      rate = D(tier.rate);
      break;
    }
  }
  return minD(rate, maxCap);
}

function computeSurchargeWithCap(
  normalTaxAfterRebate: Decimal,
  specialCappedTax: Decimal, // 111A, 112A, 112, dividends (15% surcharge cap)
  otherSpecialTax: Decimal, // VDA, lottery
  totalIncome: Decimal,
  pack: RulePack,
  maxRegimeCap: Decimal,
  specialCap: Decimal
): Decimal {
  const baseRate = getSurchargeRate(totalIncome, pack, maxRegimeCap);
  if (baseRate.lte(0)) return ZERO;
  const cappedSpecialRate = minD(baseRate, specialCap);
  return normalTaxAfterRebate
    .times(baseRate)
    .plus(specialCappedTax.times(cappedSpecialRate))
    .plus(otherSpecialTax.times(baseRate));
}

export function computeRegime(
  profile: TaxpayerProfile,
  pack: RulePack,
  regime: 'NEW' | 'OLD'
): RegimeResult {
  const isNew = regime === 'NEW';
  const cfg = isNew ? pack.new_regime : pack.old_regime;
  const cit = pack.citations;
  const warnings: string[] = [];
  const auditTrail: AuditLineItem[] = [];
  const deductionBreakdown: AuditLineItem[] = [];

  // Regime eligibility checks
  let eligible = true;
  let ineligibilityReason: string | undefined;
  if (!isNew && profile.isBelatedReturn) {
    eligible = false;
    ineligibilityReason = 'Old Tax Regime cannot be opted on a belated return filed after the ITR due date.';
    warnings.push(ineligibilityReason);
  }
  if (!isNew && profile.business.hasBusinessOrFreelance && profile.previouslyOptedOutOfOldAsBusiness) {
    eligible = false;
    ineligibilityReason = 'Business/profession taxpayers who switched to New Regime and opted back once cannot re-enter Old Regime (Form 10-IEA rule).';
    warnings.push(ineligibilityReason);
  }

  // ----- HEAD 1: SALARY & RETIREMENT -----
  const salaryGross = D(profile.salary.basicAndDa)
    .plus(profile.salary.hraReceived)
    .plus(profile.salary.specialAllowancesAndBonus)
    .plus(profile.salary.ltaReceived)
    .plus(profile.salary.otherExemptAllowances)
    .plus(profile.salary.officialPerksAndReimbursements)
    .plus(profile.salary.taxablePerquisites);

  let salaryExemptions = minD(
    D(profile.salary.officialPerksAndReimbursements),
    salaryGross
  );

  let hraExempt = ZERO;
  let ltaExempt = ZERO;
  let otherAllowExempt = ZERO;
  let profTax = ZERO;

  if (!isNew) {
    hraExempt = computeHraExemption(profile);
    ltaExempt = minD(D(profile.salary.ltaReceived), D(profile.salary.ltaEligibleSpent));
    otherAllowExempt = D(profile.salary.otherExemptAllowances);
    profTax = D(profile.salary.professionalTax);
    salaryExemptions = salaryExemptions.plus(hraExempt).plus(ltaExempt).plus(otherAllowExempt).plus(profTax);
    if (hraExempt.gt(0)) {
      auditTrail.push({
        label: 'HRA Exemption',
        amount: roundInr(hraExempt),
        citation2025: cit.hra.act_2025,
        citation1961: cit.hra.act_1961
      });
    }
    if (D(profile.salary.rentPaidAnnual).gt(D(pack.hra_landlord_pan_threshold)) && profile.household.livesWithParentsInTheirProperty && !profile.household.hasParentPan) {
      warnings.push('Rent exceeds ₹1,00,000/year: landlord (parent) PAN is mandatory for HRA claim.');
    }
  }

  const salaryAfterExempt = clamp0(salaryGross.minus(salaryExemptions));
  const salaryStdDed = salaryAfterExempt.gt(0) ? minD(salaryAfterExempt, D(cfg.standard_deduction)) : ZERO;
  const salaryNet = clamp0(salaryAfterExempt.minus(salaryStdDed));

  // Employer aggregate ₹7.5L cap warning
  const totalEmployerRetiral = D(profile.salary.employerEpfContribution)
    .plus(profile.salary.employerNpsContribution)
    .plus(profile.salary.employerSuperannuationContribution);
  if (totalEmployerRetiral.gt(D(pack.employer_aggregate_exempt_cap))) {
    warnings.push(
      `Combined Employer EPF + NPS + Superannuation (₹${roundInr(totalEmployerRetiral).toLocaleString('en-IN')}) exceeds ₹7,50,000/yr; excess is taxable as perquisite.`
    );
  }
  if (D(profile.salary.employeeEpfContribution).gt(D(pack.epf_employee_taxable_interest_threshold))) {
    warnings.push('Employee EPF contribution exceeds ₹2.5L/yr (₹5L if no employer contribution); interest on excess is taxable.');
  }

  // ----- HEAD 2: HOUSE PROPERTY -----
  if (profile.houseProperty.selfOccupiedCount > pack.self_occupied_max_count) {
    warnings.push(`You entered ${profile.houseProperty.selfOccupiedCount} self-occupied houses. Only ${pack.self_occupied_max_count} qualify for Nil Annual Value; extra houses are Deemed Let-Out.`);
  }

  let sopIncome = ZERO;
  if (!isNew && profile.houseProperty.selfOccupiedCount > 0) {
    const cap = profile.houseProperty.isRepairLoanOnly
      ? D(pack.sop_repair_interest_cap)
      : D(pack.sop_home_loan_interest_cap);
    const claimedSopInt = minD(
      D(profile.houseProperty.selfOccupiedHomeLoanInterest).plus(profile.houseProperty.preConstructionInterestInstallment),
      cap
    );
    sopIncome = claimedSopInt.neg();
  }

  const letOutNav = clamp0(
    D(profile.houseProperty.letOutGrossRent)
      .plus(profile.houseProperty.arrearsRentReceived)
      .minus(profile.houseProperty.letOutMunicipalTaxes)
  );
  const letOutStdDed = letOutNav.times('0.30');
  const letOutIncome =
    D(profile.houseProperty.letOutGrossRent).gt(0) ||
    D(profile.houseProperty.arrearsRentReceived).gt(0) ||
    D(profile.houseProperty.letOutHomeLoanInterest).gt(0)
      ? letOutNav.minus(letOutStdDed).minus(profile.houseProperty.letOutHomeLoanInterest)
      : ZERO;

  let hpRaw = sopIncome.plus(letOutIncome);
  let hpCarryFwd = D(profile.houseProperty.broughtForwardHpLoss);
  let hpTaxable = hpRaw;

  if (hpRaw.gt(0) && hpCarryFwd.gt(0)) {
    const offset = minD(hpRaw, hpCarryFwd);
    hpTaxable = hpRaw.minus(offset);
    hpCarryFwd = hpCarryFwd.minus(offset);
  } else if (hpRaw.lt(0)) {
    if (isNew) {
      // New regime cannot set off HP loss against other heads
      hpCarryFwd = hpCarryFwd.plus(hpRaw.abs());
      hpTaxable = ZERO;
    } else {
      const cap = D(pack.hp_loss_interhead_cap_old);
      const allowedLoss = minD(hpRaw.abs(), cap);
      const excessLoss = hpRaw.abs().minus(allowedLoss);
      hpCarryFwd = hpCarryFwd.plus(excessLoss);
      hpTaxable = allowedLoss.neg();
    }
  }

  // ----- HEAD 3: CAPITAL GAINS & LOSS SET-OFF MATRIX -----
  const ex54 = D(profile.capitalGains.exemption54Or54FOr54EC);
  const propertyRaw =
    profile.capitalGains.propertyAcquiredBeforeJul23_2024 && profile.residency !== 'NR'
      ? minD(
          D(profile.capitalGains.propertyLtcgWithoutIndex),
          D(profile.capitalGains.propertyLtcgWithIndex)
        )
      : D(profile.capitalGains.propertyLtcgWithoutIndex);

  const useIndexedProperty =
    profile.capitalGains.propertyAcquiredBeforeJul23_2024 &&
    profile.residency !== 'NR' &&
    D(profile.capitalGains.propertyLtcgWithIndex).gt(0) &&
    D(profile.capitalGains.propertyLtcgWithIndex)
      .times(pack.special_rates.property_ltcg_indexed_rate)
      .lt(D(profile.capitalGains.propertyLtcgWithoutIndex).times(pack.special_rates.ltcg_other_rate));

  let stcg111a = D(profile.capitalGains.stcg111a);
  let ltcg112a = D(profile.capitalGains.ltcg112a);
  let otherLtcg = clamp0(D(profile.capitalGains.otherLtcg).plus(propertyRaw).minus(ex54));
  let stclCarry = D(profile.capitalGains.broughtForwardStcl);
  let ltclCarry = D(profile.capitalGains.broughtForwardLtcl);

  // Intra-year current losses
  if (stcg111a.lt(0)) {
    stclCarry = stclCarry.plus(stcg111a.abs());
    stcg111a = ZERO;
  }
  if (ltcg112a.lt(0)) {
    ltclCarry = ltclCarry.plus(ltcg112a.abs());
    ltcg112a = ZERO;
  }

  // Set off STCL against STCG first, then LTCG
  const useStcl111a = minD(stclCarry, stcg111a);
  stcg111a = stcg111a.minus(useStcl111a);
  stclCarry = stclCarry.minus(useStcl111a);

  const useStclOtherLtcg = minD(stclCarry, otherLtcg);
  otherLtcg = otherLtcg.minus(useStclOtherLtcg);
  stclCarry = stclCarry.minus(useStclOtherLtcg);

  const useStcl112a = minD(stclCarry, ltcg112a);
  ltcg112a = ltcg112a.minus(useStcl112a);
  stclCarry = stclCarry.minus(useStcl112a);

  // Set off LTCL against LTCG ONLY (never STCG!)
  const useLtclOther = minD(ltclCarry, otherLtcg);
  otherLtcg = otherLtcg.minus(useLtclOther);
  ltclCarry = ltclCarry.minus(useLtclOther);

  const useLtcl112a = minD(ltclCarry, ltcg112a);
  ltcg112a = ltcg112a.minus(useLtcl112a);
  ltclCarry = ltclCarry.minus(useLtcl112a);

  const slabCg = D(profile.capitalGains.slabCapitalGains);

  // ----- HEAD 4: BUSINESS / PROFESSION / TRADING -----
  let bizProfit = ZERO;
  if (profile.business.usePresumptive44ADA) {
    bizProfit = bizProfit.plus(D(profile.business.grossReceipts44ADA).times(pack.presumptive.sec_44ada_rate));
    if (D(profile.business.grossReceipts44ADA).gt(D(pack.presumptive.sec_44ada_limit_digital))) {
      warnings.push('Gross professional receipts exceed ₹75L (44ADA limit): regular books & possible tax audit (44AB) apply.');
    }
  } else {
    bizProfit = bizProfit.plus(D(profile.business.actualBusinessProfit));
  }

  if (profile.business.usePresumptive44AD) {
    bizProfit = bizProfit
      .plus(D(profile.business.grossTurnover44ADDigital).times(pack.presumptive.sec_44ad_rate_digital))
      .plus(D(profile.business.grossTurnover44ADCash).times(pack.presumptive.sec_44ad_rate_cash));
  }

  // F&O non-speculative + Intraday speculative (no speculative loss set-off vs normal business)
  const intraday = D(profile.business.intradaySpeculativeProfit);
  if (intraday.gt(0)) bizProfit = bizProfit.plus(intraday);
  if (intraday.lt(0)) warnings.push('Intraday trading loss is speculative: can only be set off against speculative profit (carried forward 4 yrs).');
  bizProfit = bizProfit.plus(D(profile.business.fnoNonSpeculativeProfit));

  let bizCarryFwd = D(profile.business.broughtForwardBusinessLoss);
  if (bizProfit.lt(0)) {
    bizCarryFwd = bizCarryFwd.plus(bizProfit.abs());
    bizProfit = ZERO;
  } else if (bizCarryFwd.gt(0)) {
    const used = minD(bizProfit, bizCarryFwd);
    bizProfit = bizProfit.minus(used);
    bizCarryFwd = bizCarryFwd.minus(used);
  }

  // ----- HEAD 5: OTHER SOURCES & SPECIAL RATES -----
  const fpGross = D(profile.salary.familyPensionReceived);
  const fpDed = fpGross.gt(0)
    ? minD(fpGross.times(cfg.family_pension_rate), D(cfg.family_pension_cap))
    : ZERO;
  const familyPensionNet = clamp0(fpGross.minus(fpDed));

  const dividendGross = D(profile.otherSources.dividendIncome);
  const dividendIntDed = minD(
    D(profile.otherSources.dividendInterestExpense),
    dividendGross.times(pack.dividend_interest_expense_cap_rate)
  );
  const dividendNet = clamp0(dividendGross.minus(dividendIntDed));

  const taxableGifts = D(profile.otherSources.taxableNonRelativeGifts).gt(D(pack.gift_non_relative_threshold))
    ? D(profile.otherSources.taxableNonRelativeGifts)
    : ZERO;

  const otherSourcesNormal = D(profile.otherSources.savingsInterest)
    .plus(profile.otherSources.fdRdBondInterest)
    .plus(dividendNet)
    .plus(taxableGifts)
    .plus(familyPensionNet);

  const vdaGain = D(profile.otherSources.vdaCryptoGain);
  if (D(profile.otherSources.vdaCryptoLoss).gt(0)) {
    warnings.push('Crypto / VDA losses CANNOT be set off against any income — not even other VDA gains — and cannot be carried forward.');
  }
  const lotteryGain = D(profile.otherSources.lotteryOrOnlineGaming);

  // Gross Total Income (normal + special)
  const normalGtiRaw = salaryNet
    .plus(hpTaxable)
    .plus(slabCg)
    .plus(bizProfit)
    .plus(otherSourcesNormal);
  const normalGti = clamp0(normalGtiRaw);
  const specialGti = stcg111a.plus(ltcg112a).plus(otherLtcg).plus(vdaGain).plus(lotteryGain);
  const grossTotalIncome = normalGti.plus(specialGti);

  // ----- DEDUCTIONS (Chapter VI-A & Allowed Both-Regime) -----
  const addDed = (label: string, amt: Decimal, citKey: string, note?: string) => {
    if (amt.gt(0)) {
      deductionBreakdown.push({
        label,
        amount: roundInr(amt),
        citation2025: cit[citKey]?.act_2025,
        citation1961: cit[citKey]?.act_1961,
        note
      });
    }
  };

  let totalDeductions = ZERO;
  const maxNpsRate = isNew
    ? D(pack.new_regime.employer_nps_max_rate)
    : profile.employerType === 'GOVERNMENT'
      ? D(pack.old_regime.employer_nps_max_rate_govt)
      : D(pack.old_regime.employer_nps_max_rate_private);

  const empNpsDed = minD(
    D(profile.salary.employerNpsContribution),
    D(profile.salary.basicAndDa).times(maxNpsRate)
  );
  addDed('Employer NPS Contribution', empNpsDed, 'sec_80ccd_2', `Up to ${maxNpsRate.times(100).toFixed(0)}% of Basic+DA`);
  totalDeductions = totalDeductions.plus(empNpsDed);

  if (profile.isAgniveer) {
    const agniveerDed = D(profile.salary.agniveerContribution);
    addDed('Agniveer Corpus Fund', agniveerDed, 'sec_80cch');
    totalDeductions = totalDeductions.plus(agniveerDed);
  }

  const jjaaDed = D(profile.business.sec80JjaaDeduction);
  if (jjaaDed.gt(0)) {
    deductionBreakdown.push({ label: 'New Employee Deduction (80JJAA)', amount: roundInr(jjaaDed) });
    totalDeductions = totalDeductions.plus(jjaaDed);
  }

  if (!isNew) {
    const d80C = minD(D(profile.deductions.sec80C), D(pack.caps.sec_80c));
    addDed('80C Investments (EPF/PPF/ELSS/LIC/etc.)', d80C, 'sec_80c');

    const d80CCD1B = minD(D(profile.deductions.sec80CCD1B), D(pack.caps.sec_80ccd_1b));
    addDed('Self NPS Extra (80CCD(1B))', d80CCD1B, 'sec_80ccd_1b');

    const isSelfSenior = profile.ageBand !== 'BELOW_60';
    const dSelfCap = isSelfSenior ? D(pack.caps.sec_80d_self_senior) : D(pack.caps.sec_80d_self_below_60);
    const dParentsCap = profile.deductions.parentsAreSeniorCitizen
      ? D(pack.caps.sec_80d_parents_senior)
      : D(pack.caps.sec_80d_parents_below_60);
    const preventive = minD(D(profile.deductions.sec80DPreventiveCheckup), D(pack.caps.sec_80d_preventive));
    const dSelf = minD(D(profile.deductions.sec80DSelfAndFamily).plus(preventive), dSelfCap);
    const dParents = minD(D(profile.deductions.sec80DParents), dParentsCap);
    const d80D = dSelf.plus(dParents);
    addDed('Health Insurance & Preventive (80D)', d80D, 'sec_80d');

    const d80DD = D(profile.deductions.sec80DD).gt(0)
      ? (profile.deductions.sec80DDSevere ? D(pack.caps.sec_80dd_severe) : D(pack.caps.sec_80dd_normal))
      : ZERO;
    addDed('Disabled Dependent (80DD)', d80DD, 'sec_80dd');

    const d80DDB = minD(
      D(profile.deductions.sec80DDB),
      profile.deductions.sec80DDBSeniorPatient ? D(pack.caps.sec_80ddb_senior) : D(pack.caps.sec_80ddb_below_60)
    );
    addDed('Specified Diseases (80DDB)', d80DDB, 'sec_80ddb');

    const d80U = D(profile.deductions.sec80U).gt(0)
      ? (profile.deductions.sec80USevere ? D(pack.caps.sec_80u_severe) : D(pack.caps.sec_80u_normal))
      : ZERO;
    addDed('Self Disability (80U)', d80U, 'sec_80u');

    const d80E = D(profile.deductions.sec80E);
    addDed('Education Loan Interest (80E)', d80E, 'sec_80e');

    const d80EEB = minD(D(profile.deductions.sec80EEB), D(pack.caps.sec_80eeb));
    addDed('Legacy EV Loan Interest (80EEB)', d80EEB, 'sec_80eeb');

    // 80G cash cap
    let d80G = D(profile.deductions.sec80GEligibleAmount);
    if (profile.deductions.sec80GPaymentMode === 'CASH' && d80G.gt(D(pack.donation_80g_cash_cap))) {
      d80G = D(pack.donation_80g_cash_cap);
      warnings.push('Section 80G cash donation above ₹2,000 is disallowed; use non-cash mode (UPI/NEFT/cheque).');
    }
    addDed('Charitable Donations (80G)', d80G, 'sec_80g');

    // 80GG only if no HRA received
    let d80GG = ZERO;
    if (D(profile.salary.hraReceived).eq(0) && D(profile.deductions.sec80GGPaidRentNoHra).gt(0)) {
      const rentMinus10 = clamp0(D(profile.deductions.sec80GGPaidRentNoHra).minus(normalGti.times('0.10')));
      d80GG = minD(
        D(pack.caps.sec_80gg_monthly).times(12),
        normalGti.times(pack.caps.sec_80gg_income_rate),
        rentMinus10
      );
    }
    addDed('Rent Paid Without HRA (80GG)', d80GG, 'sec_80gg');

    // 80GGA non-business only, cash cap ₹2k
    let d80GGA = ZERO;
    if (!profile.business.hasBusinessOrFreelance) {
      d80GGA = D(profile.deductions.sec80GGA);
      if (profile.deductions.sec80GGAPaymentMode === 'CASH' && d80GGA.gt(D(pack.donation_80g_cash_cap))) {
        d80GGA = D(pack.donation_80g_cash_cap);
        warnings.push('Section 80GGA cash donation above ₹2,000 is disallowed.');
      }
    }
    addDed('Scientific Research / Rural Dev (80GGA)', d80GGA, 'sec_80gga');

    // 80GGC / Sec 137 Political party donations — 100% disallowed in CASH
    let d80GGC = ZERO;
    if (D(profile.deductions.sec80GGC).gt(0)) {
      if (profile.deductions.sec80GGCPaymentMode === 'CASH') {
        warnings.push('Political party donation (80GGC / Sec 137) paid in CASH is 100% DISALLOWED.');
      } else {
        d80GGC = D(profile.deductions.sec80GGC);
        warnings.push('High Scrutiny Alert: 80GGC / Sec 137 claims require active Sec 29A RPA 1951 registration, genuine unreturned donation, bank trail, and party PAN receipt.');
        if (!profile.deductions.sec80GGCPartyRegistered29A || !profile.deductions.sec80GGCHasValidReceiptAndBankTrail) {
          warnings.push('Incomplete 80GGC proof checklist: verify Sec 29A registration on eci.gov.in and preserve valid receipt + bank statement.');
        }
      }
    }
    addDed('Political Party / Electoral Trust (80GGC)', d80GGC, 'sec_80ggc', 'HIGH scrutiny risk');

    const dInterest = profile.ageBand === 'BELOW_60'
      ? minD(D(profile.otherSources.savingsInterest), D(pack.caps.sec_80tta))
      : minD(D(profile.otherSources.savingsInterest).plus(profile.otherSources.fdRdBondInterest), D(pack.caps.sec_80ttb));
    addDed(
      profile.ageBand === 'BELOW_60' ? 'Savings Interest (80TTA)' : 'Senior Citizen Interest (80TTB)',
      dInterest,
      profile.ageBand === 'BELOW_60' ? 'sec_80tta' : 'sec_80ttb'
    );

    totalDeductions = totalDeductions
      .plus(d80C)
      .plus(d80CCD1B)
      .plus(d80D)
      .plus(d80DD)
      .plus(d80DDB)
      .plus(d80U)
      .plus(d80E)
      .plus(d80EEB)
      .plus(d80G)
      .plus(d80GG)
      .plus(d80GGA)
      .plus(d80GGC)
      .plus(dInterest);
  }

  // Deductions can only reduce normal income (not special-rate capital gains / VDA / lottery)
  const appliedDeductions = minD(totalDeductions, normalGti);
  const taxableNormalIncome = clamp0(normalGti.minus(appliedDeductions));
  const taxableSpecialIncome = specialGti;
  const totalTaxableIncome = taxableNormalIncome.plus(taxableSpecialIncome);

  // ----- TAX ON SLAB + SPECIAL RATES -----
  const slabs: SlabBracket[] = isNew
    ? pack.new_regime.slabs
    : profile.ageBand === 'SUPER_SENIOR_80_PLUS'
      ? pack.old_regime.slabs_super_senior_80_plus
      : profile.ageBand === 'SENIOR_60_79'
        ? pack.old_regime.slabs_senior_60_79
        : pack.old_regime.slabs_below_60;

  // Agricultural income partial integration
  const netAgri = D(profile.otherSources.netAgriculturalIncome);
  const basicExempt = D(slabs[0].max ?? '0');
  let taxOnNormalIncome = computeSlabTax(taxableNormalIncome, slabs);
  if (netAgri.gt(5000) && taxableNormalIncome.gt(basicExempt)) {
    const taxWithAgri = computeSlabTax(taxableNormalIncome.plus(netAgri), slabs);
    const taxOnAgriPlusExempt = computeSlabTax(basicExempt.plus(netAgri), slabs);
    taxOnNormalIncome = clamp0(taxWithAgri.minus(taxOnAgriPlusExempt));
    auditTrail.push({
      label: 'Agricultural Income Partial Integration Applied',
      amount: roundInr(taxOnNormalIncome),
      note: 'Agri income stays exempt but raises marginal slab rate on non-agri income.'
    });
  }

  const taxOn111A = stcg111a.times(pack.special_rates.stcg_111a_rate);
  const ltcg112aTaxable = clamp0(ltcg112a.minus(pack.special_rates.ltcg_112a_exemption));
  const taxOn112A = ltcg112aTaxable.times(pack.special_rates.ltcg_112a_rate);
  const taxOnOtherLtcg = useIndexedProperty
    ? otherLtcg.times(pack.special_rates.property_ltcg_indexed_rate)
    : otherLtcg.times(pack.special_rates.ltcg_other_rate);
  const taxOnVda = vdaGain.times(pack.special_rates.vda_crypto_rate);
  const taxOnLottery = lotteryGain.times(pack.special_rates.lottery_gaming_rate);

  const taxBeforeRebate = taxOnNormalIncome
    .plus(taxOn111A)
    .plus(taxOn112A)
    .plus(taxOnOtherLtcg)
    .plus(taxOnVda)
    .plus(taxOnLottery);

  // ----- SECTION 87A REBATE + MARGINAL RELIEF (EXCLUDING SPECIAL-RATE INCOMES!) -----
  let rebate87A = ZERO;
  let marginalReliefRebate = ZERO;
  if (profile.residency !== 'NR') {
    const threshold = D(cfg.rebate_threshold);
    const maxRebate = D(cfg.rebate_max_amount);
    if (taxableNormalIncome.lte(threshold)) {
      rebate87A = minD(taxOnNormalIncome, maxRebate);
      if (taxableSpecialIncome.gt(0) && totalTaxableIncome.lte(threshold)) {
        warnings.push(
          'Section 87A Rebate Trap: Rebate wiped out tax on normal slab income, but special-rate income (111A/112A/112/VDA/lottery) is still fully taxed!'
        );
      }
    } else if (cfg.rebate_marginal_relief) {
      const excessOverThreshold = taxableNormalIncome.minus(threshold);
      if (taxOnNormalIncome.gt(excessOverThreshold)) {
        marginalReliefRebate = taxOnNormalIncome.minus(excessOverThreshold);
      }
    }
  }

  const normalTaxAfterRebate = clamp0(taxOnNormalIncome.minus(rebate87A).minus(marginalReliefRebate));
  const taxAfterRebate = normalTaxAfterRebate
    .plus(taxOn111A)
    .plus(taxOn112A)
    .plus(taxOnOtherLtcg)
    .plus(taxOnVda)
    .plus(taxOnLottery);

  // ----- SURCHARGE (WITH 15% CAP ON 111A/112A/112/DIVIDENDS & 25% NEW REGIME CAP) -----
  const dividendShareRatio = taxableNormalIncome.gt(0) ? minD(dividendNet.div(taxableNormalIncome), D(1)) : ZERO;
  const dividendNormalTax = normalTaxAfterRebate.times(dividendShareRatio);
  const nonDividendNormalTax = normalTaxAfterRebate.minus(dividendNormalTax);
  const surcharge = computeSurchargeWithCap(
    nonDividendNormalTax,
    taxOn111A.plus(taxOn112A).plus(taxOnOtherLtcg).plus(dividendNormalTax),
    taxOnVda.plus(taxOnLottery),
    totalTaxableIncome,
    pack,
    D(cfg.max_surcharge_rate),
    D(cfg.special_rate_max_surcharge)
  );

  // ----- CESS & RELIEF 89(1) -----
  const cess = taxAfterRebate.plus(surcharge).times(pack.cess_rate);
  const relief89 = D(profile.salary.salaryArrearsRelief89);
  const totalTaxLiability = clamp0(taxAfterRebate.plus(surcharge).plus(cess).minus(relief89));

  const amtWarning = !isNew && appliedDeductions.gt(D(pack.amt_threshold_old)) && profile.business.hasBusinessOrFreelance;
  if (amtWarning) {
    warnings.push('AMT Check: High deductions claimed with business/professional income under Old Regime may trigger Alternate Minimum Tax (18.5%).');
  }

  const taxesAlreadyPaid = D(profile.taxesPaid.tds)
    .plus(profile.taxesPaid.tcs)
    .plus(profile.taxesPaid.advanceTax)
    .plus(profile.taxesPaid.selfAssessmentTax);
  const netPayable = totalTaxLiability.minus(taxesAlreadyPaid);

  const effRate = grossTotalIncome.gt(0)
    ? totalTaxLiability.div(grossTotalIncome).times(100).toDecimalPlaces(2).toNumber()
    : 0;

  auditTrail.push(
    { label: 'Taxable Normal Slab Income', amount: roundInr(taxableNormalIncome) },
    { label: 'Normal Slab Tax', amount: roundInr(taxOnNormalIncome), citation2025: cit.rebate_87a.act_2025, citation1961: cit.rebate_87a.act_1961 },
    { label: 'Special-Rate Tax (111A/112A/112/VDA/Lottery)', amount: roundInr(taxOn111A.plus(taxOn112A).plus(taxOnOtherLtcg).plus(taxOnVda).plus(taxOnLottery)) },
    { label: 'Section 87A Rebate / Marginal Relief', amount: roundInr(rebate87A.plus(marginalReliefRebate).neg()) },
    { label: 'Surcharge', amount: roundInr(surcharge) },
    { label: 'Health & Education Cess (4%)', amount: roundInr(cess) }
  );

  return {
    regime,
    label: cfg.label,
    eligible,
    ineligibilityReason,
    heads: {
      salaryGross: roundInr(salaryGross),
      salaryExemptions: roundInr(salaryExemptions),
      salaryStandardDeduction: roundInr(salaryStdDed),
      salaryNet: roundInr(salaryNet),
      houseProperty: roundInr(hpTaxable),
      capitalGainsSlab: roundInr(slabCg),
      capitalGainsSpecial111A: roundInr(stcg111a),
      capitalGainsSpecial112A: roundInr(ltcg112a),
      capitalGainsSpecialOther: roundInr(otherLtcg),
      businessProfession: roundInr(bizProfit),
      otherSourcesNormal: roundInr(otherSourcesNormal),
      vdaCrypto: roundInr(vdaGain),
      lotteryGaming: roundInr(lotteryGain)
    },
    grossTotalIncome: roundInr(grossTotalIncome),
    totalDeductions: roundInr(appliedDeductions),
    deductionBreakdown,
    taxableNormalIncome: roundInr(taxableNormalIncome),
    taxableSpecialIncome: roundInr(taxableSpecialIncome),
    totalTaxableIncome: roundInr(totalTaxableIncome),
    taxOnNormalIncome: roundInr(taxOnNormalIncome),
    taxOn111A: roundInr(taxOn111A),
    taxOn112A: roundInr(taxOn112A),
    taxOnOtherLtcg: roundInr(taxOnOtherLtcg),
    taxOnVda: roundInr(taxOnVda),
    taxOnLottery: roundInr(taxOnLottery),
    taxBeforeRebate: roundInr(taxBeforeRebate),
    rebate87A: roundInr(rebate87A),
    marginalReliefRebate: roundInr(marginalReliefRebate),
    taxAfterRebate: roundInr(taxAfterRebate),
    surcharge: roundInr(surcharge),
    cess: roundInr(cess),
    relief89: roundInr(relief89),
    amtWarning,
    totalTaxLiability: roundInr(totalTaxLiability),
    effectiveTaxRatePct: effRate,
    taxesAlreadyPaid: roundInr(taxesAlreadyPaid),
    netTaxPayableOrRefund: roundInr(netPayable),
    carryForwardLosses: {
      houseProperty: roundInr(hpCarryFwd),
      stcl: roundInr(stclCarry),
      ltcl: roundInr(ltclCarry),
      business: roundInr(bizCarryFwd)
    },
    auditTrail,
    warnings
  };
}

/** Computes exact additional income tax borne by a parent on rent received (after 30% std ded) */
export function computeParentRentalTaxImpact(
  annualRent: number,
  parentOtherIncome: number,
  parentAgeBand: TaxpayerProfile['household']['parentAgeBand'],
  pack: RulePack
): number {
  if (annualRent <= 0) return 0;
  const taxableRent = D(annualRent).times('0.70');
  const baseSlabs = pack.new_regime.slabs;
  const oldSlabs =
    parentAgeBand === 'SUPER_SENIOR_80_PLUS'
      ? pack.old_regime.slabs_super_senior_80_plus
      : parentAgeBand === 'SENIOR_60_79'
        ? pack.old_regime.slabs_senior_60_79
        : pack.old_regime.slabs_below_60;

  // Parent chooses whichever regime yields lower tax
  const calcMin = (inc: Decimal): Decimal => {
    const newTaxRaw = computeSlabTax(inc, baseSlabs);
    const newAfterReb = inc.lte(pack.new_regime.rebate_threshold)
      ? clamp0(newTaxRaw.minus(pack.new_regime.rebate_max_amount))
      : newTaxRaw;
    const oldTaxRaw = computeSlabTax(inc, oldSlabs);
    const oldAfterReb = inc.lte(pack.old_regime.rebate_threshold)
      ? clamp0(oldTaxRaw.minus(pack.old_regime.rebate_max_amount))
      : oldTaxRaw;
    return minD(newAfterReb, oldAfterReb).times(D(1).plus(pack.cess_rate));
  };

  const before = calcMin(D(parentOtherIncome));
  const after = calcMin(D(parentOtherIncome).plus(taxableRent));
  return roundInr(clamp0(after.minus(before)));
}

export function buildComplianceSummary(
  profile: TaxpayerProfile,
  pack: RulePack,
  newRes: RegimeResult,
  oldRes: RegimeResult
): ComplianceSummary {
  const alerts: string[] = [];
  const itrReasons: string[] = [];

  const totalIncome = Math.max(newRes.grossTotalIncome, oldRes.grossTotalIncome);
  const hasCg =
    profile.capitalGains.stcg111a !== 0 ||
    profile.capitalGains.ltcg112a !== 0 ||
    profile.capitalGains.otherLtcg !== 0 ||
    profile.capitalGains.propertyLtcgWithoutIndex > 0 ||
    profile.capitalGains.slabCapitalGains > 0 ||
    profile.otherSources.vdaCryptoGain > 0;
  const hasBiz = profile.business.hasBusinessOrFreelance;
  const isPresumptiveOnly =
    hasBiz &&
    (profile.business.usePresumptive44ADA || profile.business.usePresumptive44AD) &&
    profile.business.actualBusinessProfit === 0 &&
    profile.business.intradaySpeculativeProfit === 0 &&
    profile.business.fnoNonSpeculativeProfit === 0;

  let recommendedItrForm: ComplianceSummary['recommendedItrForm'] = 'ITR-1';
  if (hasBiz && !isPresumptiveOnly) {
    recommendedItrForm = 'ITR-3';
    itrReasons.push('Regular business/profession books, intraday, or F&O trading require ITR-3.');
  } else if (
    profile.residency === 'NR' ||
    profile.residency === 'RNOR' ||
    profile.isCompanyDirector ||
    profile.holdsUnlistedShares ||
    profile.hasForeignAssetsOrIncome ||
    totalIncome > 5000000 ||
    profile.houseProperty.selfOccupiedCount > 1 ||
    hasCg
  ) {
    recommendedItrForm = 'ITR-2';
    if (hasCg) itrReasons.push('Capital gains or VDA/crypto income requires ITR-2.');
    if (profile.hasForeignAssetsOrIncome) itrReasons.push('Foreign assets/income requires Schedule FA in ITR-2.');
    if (profile.isCompanyDirector || profile.holdsUnlistedShares) itrReasons.push('Company directorship or unlisted shares require ITR-2.');
    if (totalIncome > 5000000) itrReasons.push('Total income above ₹50L exceeds ITR-1 ceiling.');
    if (profile.residency !== 'ROR') itrReasons.push('NR/RNOR residency requires ITR-2.');
  } else if (isPresumptiveOnly) {
    recommendedItrForm = 'ITR-4';
    itrReasons.push('Eligible presumptive income (44ADA/44AD) with total income ≤ ₹50L fits ITR-4.');
  } else {
    itrReasons.push('Resident salaried profile without capital gains, business, or foreign assets fits ITR-1 (Sahaj).');
  }

  const scheduleAlRequired = totalIncome > Number(pack.schedule_al_income_threshold);
  const scheduleFaRequired = profile.hasForeignAssetsOrIncome;
  const gstAlert =
    profile.business.hasBusinessOrFreelance &&
    !profile.business.gstRegistered &&
    Math.max(
      profile.business.grossReceipts44ADA,
      profile.business.grossTurnover44ADDigital + profile.business.grossTurnover44ADCash
    ) >= Number(pack.gst_services_threshold);

  const recommendedLiability =
    oldRes.eligible && oldRes.totalTaxLiability < newRes.totalTaxLiability
      ? oldRes.totalTaxLiability
      : newRes.totalTaxLiability;
  const netRemaining = recommendedLiability - newRes.taxesAlreadyPaid;
  const advanceTaxRequired = netRemaining >= 10000;

  if (scheduleAlRequired) alerts.push('Income > ₹50L: Schedule AL (Assets & Liabilities) disclosure is mandatory.');
  if (scheduleFaRequired) alerts.push('Foreign Assets / US RSUs / Foreign Accounts detected: Schedule FA is mandatory (Black Money Act penalty up to ₹10L/yr for non-disclosure!).');
  if (gstAlert) alerts.push('Freelance/service receipts ≥ ₹20L: verify GST registration threshold applicability (₹10L in special category states).');
  if (profile.isBelatedReturn) alerts.push('Belated return: Old Regime opt-in is barred and non-HP loss carry-forward is forfeited.');
  if (advanceTaxRequired) alerts.push('Estimated tax payable after TDS/TCS is ≥ ₹10,000: pay advance tax to avoid 234B/234C interest.');

  return {
    recommendedItrForm,
    itrReasons,
    scheduleAlRequired,
    scheduleFaRequired,
    gstAlert,
    advanceTaxRequired,
    oldRegimeAllowed: oldRes.eligible,
    alerts,
    deadlines: [
      { date: 'Jun 15', label: 'Advance Tax — 1st Installment (15%)' },
      { date: 'Sep 15', label: 'Advance Tax — 2nd Installment (45% cumulative)' },
      { date: 'Dec 15', label: 'Advance Tax — 3rd Installment (75% cumulative)' },
      { date: 'Mar 15', label: 'Advance Tax — 4th Installment (100%)' },
      { date: 'Mar 31', label: 'Tax-Saving Investment / Donation / Harvesting Cutoff' },
      { date: 'Jul 31', label: 'ITR Filing Due Date (Non-Audit Individuals)' }
    ]
  };
}
