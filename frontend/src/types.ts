export type Residency = 'ROR' | 'RNOR' | 'NR';
export type AgeBand = 'BELOW_60' | 'SENIOR_60_79' | 'SUPER_SENIOR_80_PLUS';
export type EmployerType = 'PRIVATE' | 'GOVERNMENT';
export type PaymentMode = 'NON_CASH' | 'CASH';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  provider: 'GOOGLE' | 'LOCAL';
  createdAt: string;
  lastLoginAt: string;
}

export interface PayslipExtractedFields {
  basicAndDa: number;
  hraReceived: number;
  specialAllowancesAndBonus: number;
  oneTimeBonus: number;
  ltaReceived: number;
  employerEpfContribution: number;
  employeeEpfContribution: number;
  employerNpsContribution: number;
  professionalTax: number;
  tds: number;
}

export interface SinglePayslipReport {
  fileName: string;
  monthLabel: string | null;
  status: 'OK' | 'EMPTY_TEXT' | 'PASSWORD_REQUIRED' | 'ERROR';
  warning?: string;
  extracted: PayslipExtractedFields;
  matchedLines: Array<{
    fieldKey: string;
    field: string;
    rawLine: string;
    detectedAmount: number;
    isOneTime?: boolean;
  }>;
  rawTextPreview: string;
}

export interface ParsedPayslipResult {
  filesProcessed: number;
  successfulFiles: number;
  periodDetected: 'MONTHLY' | 'ANNUAL';
  aggregationMode: 'SUM_EXACT' | 'ANNUALIZE_TO_12';
  multiplierApplied: number;
  extracted: PayslipExtractedFields;
  annualGrossTotal: number;
  formulaBreakdown: string;
  perFile: SinglePayslipReport[];
  rawTextPreview: string;
}

export interface TaxpayerProfile {
  taxYearKey: 'TY_2026_27' | 'FY_2025_26';
  profileName: string;
  residency: Residency;
  ageBand: AgeBand;
  employerType: EmployerType;
  isMetroCity: boolean;
  isHuf: boolean;
  isCompanyDirector: boolean;
  holdsUnlistedShares: boolean;
  hasForeignAssetsOrIncome: boolean;
  isBelatedReturn: boolean;
  previouslyOptedOutOfOldAsBusiness: boolean;
  isSpeciallyAbledTransportEligible: boolean;
  isAgniveer: boolean;
  salary: {
    basicAndDa: number;
    hraReceived: number;
    specialAllowancesAndBonus: number;
    ltaReceived: number;
    ltaEligibleSpent: number;
    otherExemptAllowances: number;
    officialPerksAndReimbursements: number;
    taxablePerquisites: number;
    employerEpfContribution: number;
    employerNpsContribution: number;
    employerSuperannuationContribution: number;
    employeeEpfContribution: number;
    professionalTax: number;
    rentPaidAnnual: number;
    familyPensionReceived: number;
    agniveerContribution: number;
    salaryArrearsRelief89: number;
  };
  household: {
    livesWithParentsInTheirProperty: boolean;
    parentAgeBand: AgeBand;
    parentOtherTaxableIncome: number;
    parentPropertyJointlyOwnedByBoth: boolean;
    hasRentalAgreement: boolean;
    monthlyBankTransferTrail: boolean;
    parentDeclaresRentInItr: boolean;
    hasParentPan: boolean;
  };
  houseProperty: {
    selfOccupiedCount: number;
    selfOccupiedHomeLoanInterest: number;
    isRepairLoanOnly: boolean;
    letOutGrossRent: number;
    letOutMunicipalTaxes: number;
    letOutHomeLoanInterest: number;
    preConstructionInterestInstallment: number;
    arrearsRentReceived: number;
    broughtForwardHpLoss: number;
  };
  capitalGains: {
    stcg111a: number;
    ltcg112a: number;
    propertyLtcgWithoutIndex: number;
    propertyLtcgWithIndex: number;
    propertyAcquiredBeforeJul23_2024: boolean;
    otherLtcg: number;
    slabCapitalGains: number;
    exemption54Or54FOr54EC: number;
    broughtForwardStcl: number;
    broughtForwardLtcl: number;
  };
  business: {
    hasBusinessOrFreelance: boolean;
    usePresumptive44ADA: boolean;
    grossReceipts44ADA: number;
    actualBusinessProfit: number;
    usePresumptive44AD: boolean;
    grossTurnover44ADDigital: number;
    grossTurnover44ADCash: number;
    intradaySpeculativeProfit: number;
    fnoNonSpeculativeProfit: number;
    sec80JjaaDeduction: number;
    broughtForwardBusinessLoss: number;
    gstRegistered: boolean;
  };
  otherSources: {
    savingsInterest: number;
    fdRdBondInterest: number;
    dividendIncome: number;
    dividendInterestExpense: number;
    taxableNonRelativeGifts: number;
    netAgriculturalIncome: number;
    vdaCryptoGain: number;
    vdaCryptoLoss: number;
    lotteryOrOnlineGaming: number;
  };
  deductions: {
    sec80C: number;
    sec80CCD1B: number;
    sec80DSelfAndFamily: number;
    sec80DParents: number;
    parentsAreSeniorCitizen: boolean;
    sec80DPreventiveCheckup: number;
    sec80DD: number;
    sec80DDSevere: boolean;
    sec80DDB: number;
    sec80DDBSeniorPatient: boolean;
    sec80U: number;
    sec80USevere: boolean;
    sec80E: number;
    sec80EEB: number;
    sec80GEligibleAmount: number;
    sec80GPaymentMode: PaymentMode;
    sec80GGPaidRentNoHra: number;
    sec80GGA: number;
    sec80GGAPaymentMode: PaymentMode;
    sec80GGC: number;
    sec80GGCPaymentMode: PaymentMode;
    sec80GGCPartyRegistered29A: boolean;
    sec80GGCHasValidReceiptAndBankTrail: boolean;
  };
  taxesPaid: {
    tds: number;
    tcs: number;
    advanceTax: number;
    selfAssessmentTax: number;
  };
  preferences: {
    spareInvestableCash: number;
    includeHighScrutinyStrategies: boolean;
  };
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
  heads: Record<string, number>;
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
  status: string;
  checklist: Array<{ item: string; passed: boolean }>;
  requiredDocs: string[];
  howToAvail?: string[];
  videoRef?: VideoRef;
  summary: string;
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
  compliance: {
    recommendedItrForm: 'ITR-1' | 'ITR-2' | 'ITR-3' | 'ITR-4';
    itrReasons: string[];
    scheduleAlRequired: boolean;
    scheduleFaRequired: boolean;
    gstAlert: boolean;
    advanceTaxRequired: boolean;
    oldRegimeAllowed: boolean;
    alerts: string[];
    deadlines: Array<{ date: string; label: string }>;
  };
  crossoverCurve: Array<{
    deductionsAdded: number;
    newRegimeTax: number;
    oldRegimeTax: number;
  }>;
}
