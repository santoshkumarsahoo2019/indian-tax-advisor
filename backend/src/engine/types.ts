import { z } from 'zod';

export const ResidencySchema = z.enum(['ROR', 'RNOR', 'NR']);
export const AgeBandSchema = z.enum(['BELOW_60', 'SENIOR_60_79', 'SUPER_SENIOR_80_PLUS']);
export const EmployerTypeSchema = z.enum(['PRIVATE', 'GOVERNMENT']);
export const ScrutinyRiskSchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export const RegimeChoiceSchema = z.enum(['NEW', 'OLD', 'BOTH']);
export const PaymentModeSchema = z.enum(['NON_CASH', 'CASH']);

const money = z.number().finite().min(0).default(0);
const signedMoney = z.number().finite().default(0);

export const ParentInfoSchema = z.object({
  livesWithParentsInTheirProperty: z.boolean().default(false),
  parentAgeBand: AgeBandSchema.default('SENIOR_60_79'),
  parentOtherTaxableIncome: money,
  parentPropertyJointlyOwnedByBoth: z.boolean().default(false),
  hasRentalAgreement: z.boolean().default(false),
  monthlyBankTransferTrail: z.boolean().default(false),
  parentDeclaresRentInItr: z.boolean().default(false),
  hasParentPan: z.boolean().default(false)
});

export const TaxpayerProfileSchema = z.object({
  taxYearKey: z.enum(['TY_2026_27', 'FY_2025_26']).default('TY_2026_27'),
  profileName: z.string().min(1).default('My Tax Plan'),
  residency: ResidencySchema.default('ROR'),
  ageBand: AgeBandSchema.default('BELOW_60'),
  employerType: EmployerTypeSchema.default('PRIVATE'),
  isMetroCity: z.boolean().default(true),
  isHuf: z.boolean().default(false),
  isCompanyDirector: z.boolean().default(false),
  holdsUnlistedShares: z.boolean().default(false),
  hasForeignAssetsOrIncome: z.boolean().default(false),
  isBelatedReturn: z.boolean().default(false),
  previouslyOptedOutOfOldAsBusiness: z.boolean().default(false),
  isSpeciallyAbledTransportEligible: z.boolean().default(false),
  isAgniveer: z.boolean().default(false),

  // Head 1: Salary & Retirement
  salary: z.object({
    basicAndDa: money,
    hraReceived: money,
    specialAllowancesAndBonus: money,
    ltaReceived: money,
    ltaEligibleSpent: money,
    otherExemptAllowances: money, // children edu, hostel, uniform, etc. (Old only)
    officialPerksAndReimbursements: money, // exempt in both if actual official
    taxablePerquisites: money, // RFA, car, concessional loan, ESOP/RSU perq
    employerEpfContribution: money,
    employerNpsContribution: money, // 80CCD(2)
    employerSuperannuationContribution: money,
    employeeEpfContribution: money,
    professionalTax: money,
    rentPaidAnnual: money,
    familyPensionReceived: money,
    agniveerContribution: money,
    salaryArrearsRelief89: money
  }).default({}),

  // Household & HRA to Parents
  household: ParentInfoSchema.default({}),

  // Head 2: House Property
  houseProperty: z.object({
    selfOccupiedCount: z.number().int().min(0).max(5).default(0),
    selfOccupiedHomeLoanInterest: money,
    isRepairLoanOnly: z.boolean().default(false),
    letOutGrossRent: money,
    letOutMunicipalTaxes: money,
    letOutHomeLoanInterest: money,
    preConstructionInterestInstallment: money,
    arrearsRentReceived: money,
    broughtForwardHpLoss: money
  }).default({}),

  // Head 3: Capital Gains
  capitalGains: z.object({
    stcg111a: signedMoney,
    ltcg112a: signedMoney,
    propertyLtcgWithoutIndex: money,
    propertyLtcgWithIndex: money,
    propertyAcquiredBeforeJul23_2024: z.boolean().default(false),
    otherLtcg: signedMoney,
    slabCapitalGains: money, // specified debt MF post Apr 2023 / MLD
    exemption54Or54FOr54EC: money,
    broughtForwardStcl: money,
    broughtForwardLtcl: money
  }).default({}),

  // Head 4: Business / Profession / Trading
  business: z.object({
    hasBusinessOrFreelance: z.boolean().default(false),
    usePresumptive44ADA: z.boolean().default(false),
    grossReceipts44ADA: money,
    actualBusinessProfit: signedMoney,
    usePresumptive44AD: z.boolean().default(false),
    grossTurnover44ADDigital: money,
    grossTurnover44ADCash: money,
    intradaySpeculativeProfit: signedMoney,
    fnoNonSpeculativeProfit: signedMoney,
    sec80JjaaDeduction: money,
    broughtForwardBusinessLoss: money,
    gstRegistered: z.boolean().default(false)
  }).default({}),

  // Head 5: Other Sources & Special Rates
  otherSources: z.object({
    savingsInterest: money,
    fdRdBondInterest: money,
    dividendIncome: money,
    dividendInterestExpense: money,
    taxableNonRelativeGifts: money,
    netAgriculturalIncome: money,
    vdaCryptoGain: money,
    vdaCryptoLoss: money, // tracked to enforce zero set-off!
    lotteryOrOnlineGaming: money
  }).default({}),

  // Chapter VI-A Deductions
  deductions: z.object({
    sec80C: money, // PPF, ELSS, EPF, SSY, LIC, tuition, home loan principal
    sec80CCD1B: money, // extra NPS self up to 50k
    sec80DSelfAndFamily: money,
    sec80DParents: money,
    parentsAreSeniorCitizen: z.boolean().default(true),
    sec80DPreventiveCheckup: money,
    sec80DD: money,
    sec80DDSevere: z.boolean().default(false),
    sec80DDB: money,
    sec80DDBSeniorPatient: z.boolean().default(false),
    sec80U: money,
    sec80USevere: z.boolean().default(false),
    sec80E: money, // Education loan interest
    sec80EEB: money, // Legacy EV loan
    sec80GEligibleAmount: money, // After 100%/50% & qualifying adjustments
    sec80GPaymentMode: PaymentModeSchema.default('NON_CASH'),
    sec80GGPaidRentNoHra: money,
    sec80GGA: money,
    sec80GGAPaymentMode: PaymentModeSchema.default('NON_CASH'),
    sec80GGC: money, // Political party / electoral trust
    sec80GGCPaymentMode: PaymentModeSchema.default('NON_CASH'),
    sec80GGCPartyRegistered29A: z.boolean().default(false),
    sec80GGCHasValidReceiptAndBankTrail: z.boolean().default(false)
  }).default({}),

  // Taxes Paid
  taxesPaid: z.object({
    tds: money,
    tcs: money,
    advanceTax: money,
    selfAssessmentTax: money
  }).default({}),

  // User Preferences
  preferences: z.object({
    spareInvestableCash: money,
    includeHighScrutinyStrategies: z.boolean().default(true)
  }).default({})
});

export type TaxpayerProfile = z.infer<typeof TaxpayerProfileSchema>;

export interface SlabBracket {
  min: string;
  max: string | null;
  rate: string;
}

export interface CitationPair {
  act_2025: string;
  act_1961: string;
}

export interface RulePack {
  version: string;
  tax_year: string;
  assessment_year_label: string;
  act_primary: 'IT_ACT_2025' | 'IT_ACT_1961';
  act_display: string;
  status: 'PROPOSED' | 'ENACTED';
  effective_from: string;
  effective_to: string;
  last_verified: string;
  sources: Array<{ name: string; url: string }>;
  cess_rate: string;
  employer_aggregate_exempt_cap: string;
  epf_employee_taxable_interest_threshold: string;
  epf_employee_no_employer_threshold: string;
  self_occupied_max_count: number;
  sop_home_loan_interest_cap: string;
  sop_repair_interest_cap: string;
  hp_loss_interhead_cap_old: string;
  dividend_interest_expense_cap_rate: string;
  gift_non_relative_threshold: string;
  schedule_al_income_threshold: string;
  hra_landlord_pan_threshold: string;
  donation_80g_cash_cap: string;
  minor_child_clubbing_exemption: string;
  amt_threshold_old: string;
  amt_rate_old: string;
  gst_services_threshold: string;
  new_regime: {
    label: string;
    standard_deduction: string;
    family_pension_cap: string;
    family_pension_rate: string;
    employer_nps_max_rate: string;
    rebate_threshold: string;
    rebate_max_amount: string;
    rebate_marginal_relief: boolean;
    rebate_excludes_special_rates: boolean;
    max_surcharge_rate: string;
    special_rate_max_surcharge: string;
    slabs: SlabBracket[];
  };
  old_regime: {
    label: string;
    standard_deduction: string;
    family_pension_cap: string;
    family_pension_rate: string;
    employer_nps_max_rate_private: string;
    employer_nps_max_rate_govt: string;
    rebate_threshold: string;
    rebate_max_amount: string;
    rebate_marginal_relief: boolean;
    rebate_excludes_special_rates: boolean;
    max_surcharge_rate: string;
    special_rate_max_surcharge: string;
    slabs_below_60: SlabBracket[];
    slabs_senior_60_79: SlabBracket[];
    slabs_super_senior_80_plus: SlabBracket[];
  };
  surcharge_tiers: SlabBracket[];
  special_rates: {
    stcg_111a_rate: string;
    ltcg_112a_rate: string;
    ltcg_112a_exemption: string;
    ltcg_other_rate: string;
    property_ltcg_indexed_rate: string;
    vda_crypto_rate: string;
    lottery_gaming_rate: string;
  };
  presumptive: {
    sec_44ada_rate: string;
    sec_44ada_limit_cash: string;
    sec_44ada_limit_digital: string;
    sec_44ad_rate_digital: string;
    sec_44ad_rate_cash: string;
    sec_44ad_limit_cash: string;
    sec_44ad_limit_digital: string;
  };
  caps: Record<string, string>;
  citations: Record<string, CitationPair>;
}

export interface AuditLineItem {
  label: string;
  amount: number;
  citation2025?: string;
  citation1961?: string;
  note?: string;
}

export interface RegimeResult {
  regime: 'NEW' | 'OLD';
  label: string;
  eligible: boolean;
  ineligibilityReason?: string;
  heads: {
    salaryGross: number;
    salaryExemptions: number;
    salaryStandardDeduction: number;
    salaryNet: number;
    houseProperty: number;
    capitalGainsSlab: number;
    capitalGainsSpecial111A: number;
    capitalGainsSpecial112A: number;
    capitalGainsSpecialOther: number;
    businessProfession: number;
    otherSourcesNormal: number;
    vdaCrypto: number;
    lotteryGaming: number;
  };
  grossTotalIncome: number;
  totalDeductions: number;
  deductionBreakdown: AuditLineItem[];
  taxableNormalIncome: number;
  taxableSpecialIncome: number;
  totalTaxableIncome: number;
  taxOnNormalIncome: number;
  taxOn111A: number;
  taxOn112A: number;
  taxOnOtherLtcg: number;
  taxOnVda: number;
  taxOnLottery: number;
  taxBeforeRebate: number;
  rebate87A: number;
  marginalReliefRebate: number;
  taxAfterRebate: number;
  surcharge: number;
  cess: number;
  relief89: number;
  amtWarning: boolean;
  totalTaxLiability: number;
  effectiveTaxRatePct: number;
  taxesAlreadyPaid: number;
  netTaxPayableOrRefund: number;
  carryForwardLosses: {
    houseProperty: number;
    stcl: number;
    ltcl: number;
    business: number;
  };
  auditTrail: AuditLineItem[];
  warnings: string[];
}

export interface VideoRef {
  title: string;
  channel: string;
  url: string;
}

export interface StrategyRecommendation {
  id: string;
  title: string;
  category: string;
  regime: 'NEW' | 'OLD' | 'BOTH';
  individualSaving: number;
  householdNetSaving: number;
  additionalParentTax: number;
  cashOutflow: number;
  lockInLabel: string;
  scrutinyRisk: 'LOW' | 'MEDIUM' | 'HIGH';
  scrutinyNote: string;
  citation2025: string;
  citation1961: string;
  deadline: string;
  status: 'ELIGIBLE_NOW' | 'PARTIALLY_UTILIZED' | 'ALREADY_MAXED' | 'NOT_BENEFICIAL' | 'HIGH_SCRUTINY_CHECK';
  checklist: Array<{ item: string; passed: boolean }>;
  requiredDocs: string[];
  howToAvail?: string[];
  videoRef?: VideoRef;
  summary: string;
}

export interface ComplianceSummary {
  recommendedItrForm: 'ITR-1' | 'ITR-2' | 'ITR-3' | 'ITR-4';
  itrReasons: string[];
  scheduleAlRequired: boolean;
  scheduleFaRequired: boolean;
  gstAlert: boolean;
  advanceTaxRequired: boolean;
  oldRegimeAllowed: boolean;
  alerts: string[];
  deadlines: Array<{ date: string; label: string }>;
}

export interface CrossoverPoint {
  deductionsAdded: number;
  newRegimeTax: number;
  oldRegimeTax: number;
}

export interface TaxAdvisoryResponse {
  rulePack: {
    version: string;
    taxYear: string;
    assessmentYearLabel: string;
    actDisplay: string;
    status: string;
    lastVerified: string;
    sources: Array<{ name: string; url: string }>;
  };
  newRegime: RegimeResult;
  oldRegime: RegimeResult;
  recommendedRegime: 'NEW' | 'OLD';
  taxSavingsVsOtherRegime: number;
  verdictReasons: string[];
  breakEvenDeductionsNeeded: number;
  appliedTacticIds: string[];
  appliedNotes: string[];
  regimeFlipped: boolean;
  baselineBestRegime: 'NEW' | 'OLD';
  baselineBestTax: number;
  totalExtraSavedWithTactics: number;
  hraParentHouseholdNetSaving: number;
  hraParentTaxImpact: number;
  optimalHraToParentsAnnual: number;
  recommendations: StrategyRecommendation[];
  compliance: ComplianceSummary;
  crossoverCurve: CrossoverPoint[];
}
