import { describe, expect, it } from 'vitest';
import { TaxpayerProfileSchema, type TaxpayerProfile } from '../src/engine/types.js';
import { loadRulePack } from '../src/engine/ruleLoader.js';
import { computeParentRentalTaxImpact, computeRegime } from '../src/engine/taxEngine.js';
import { evaluateTaxAdvisory } from '../src/engine/optimizer.js';

const base = (overrides: Partial<TaxpayerProfile> = {}): TaxpayerProfile =>
  TaxpayerProfileSchema.parse(overrides);

const pack2026 = loadRulePack('TY_2026_27');
const pack2025 = loadRulePack('FY_2025_26');

describe('Dual-Regime Indian Tax Engine (Income-tax Act, 2025 & 1961)', () => {
  it('TY 2026-27 New Regime: ₹12,75,000 salaried pays ₹0 tax after ₹75k std ded & 87A rebate', () => {
    const p = base({
      salary: { basicAndDa: 1275000 }
    });
    const res = computeRegime(p, pack2026, 'NEW');
    expect(res.heads.salaryStandardDeduction).toBe(75000);
    expect(res.taxableNormalIncome).toBe(1200000);
    expect(res.taxOnNormalIncome).toBe(60000);
    expect(res.rebate87A).toBe(60000);
    expect(res.totalTaxLiability).toBe(0);
  });

  it('New Regime Marginal Relief: ₹12,10,000 normal taxable caps pre-cess tax at ₹10,000', () => {
    const p = base({
      salary: { basicAndDa: 1285000 }
    });
    const res = computeRegime(p, pack2026, 'NEW');
    expect(res.taxableNormalIncome).toBe(1210000);
    // Slab tax on 12.1L: 20k (4-8L) + 40k (8-12L) + 1.5k (10k * 15%) = 61,500
    // Excess over 12L = 10,000 -> marginal relief = 51,500 -> after rebate = 10,000 -> +4% cess = 10,400
    expect(res.taxOnNormalIncome).toBe(61500);
    expect(res.marginalReliefRebate).toBe(51500);
    expect(res.taxAfterRebate).toBe(10000);
    expect(res.cess).toBe(400);
    expect(res.totalTaxLiability).toBe(10400);
  });

  it('CRITICAL 87A Trap: total income ≤ ₹12L with STCG 111A still pays 20% + 4% cess on STCG', () => {
    const p = base({
      salary: { basicAndDa: 975000 }, // 9,00,000 net normal
      capitalGains: { stcg111a: 200000 } // Total = 11,00,000 < 12L
    });
    const res = computeRegime(p, pack2026, 'NEW');
    expect(res.taxableNormalIncome).toBe(900000);
    expect(res.rebate87A).toBe(res.taxOnNormalIncome);
    expect(res.taxOn111A).toBe(40000);
    expect(res.cess).toBe(1600);
    expect(res.totalTaxLiability).toBe(41600);
    expect(res.warnings.some((w) => w.includes('87A Rebate Trap'))).toBe(true);
  });

  it('LTCG 112A: ₹1.25L exempt, excess taxed at 12.5%', () => {
    const p = base({
      salary: { basicAndDa: 675000 },
      capitalGains: { ltcg112a: 325000 }
    });
    const res = computeRegime(p, pack2026, 'NEW');
    // (3,25,000 - 1,25,000) * 12.5% = 25,000 + 4% cess = 26,000
    expect(res.taxOn112A).toBe(25000);
    expect(res.totalTaxLiability).toBe(26000);
  });

  it('Capital Gains Loss Matrix: LTCL cannot offset STCG 111A, only LTCG', () => {
    const p = base({
      capitalGains: {
        stcg111a: 100000,
        ltcg112a: 200000,
        broughtForwardLtcl: 150000
      }
    });
    const res = computeRegime(p, pack2026, 'NEW');
    expect(res.heads.capitalGainsSpecial111A).toBe(100000); // untouched by LTCL!
    expect(res.heads.capitalGainsSpecial112A).toBe(50000); // 200k - 150k LTCL
    expect(res.carryForwardLosses.ltcl).toBe(0);
  });

  it('Employer NPS 80CCD(2): 14% private allowed under New Regime, 10% private under Old', () => {
    const p = base({
      employerType: 'PRIVATE',
      salary: { basicAndDa: 2000000, employerNpsContribution: 280000 } // exactly 14%
    });
    const newRes = computeRegime(p, pack2026, 'NEW');
    const oldRes = computeRegime(p, pack2026, 'OLD');
    expect(newRes.totalDeductions).toBe(280000);
    expect(oldRes.totalDeductions).toBe(200000);
  });

  it('HRA Paid to Parents: computes net household saving after parent tax', () => {
    const p = base({
      isMetroCity: true,
      salary: { basicAndDa: 1200000, hraReceived: 480000, specialAllowancesAndBonus: 500000, rentPaidAnnual: 420000 },
      household: {
        livesWithParentsInTheirProperty: true,
        parentAgeBand: 'SENIOR_60_79',
        parentOtherTaxableIncome: 0,
        hasRentalAgreement: true,
        monthlyBankTransferTrail: true,
        parentDeclaresRentInItr: true,
        hasParentPan: true
      }
    });
    const adv = evaluateTaxAdvisory(p, pack2026);
    expect(adv.hraParentTaxImpact).toBe(0); // Parent income below basic exemption / rebate
    expect(adv.hraParentHouseholdNetSaving).toBeGreaterThan(80000);
  });

  it('Parent Rental Tax Impact: non-zero when parent already in taxable slab', () => {
    const impact = computeParentRentalTaxImpact(480000, 1400000, 'SENIOR_60_79', pack2026);
    expect(impact).toBeGreaterThan(40000);
  });

  it('Political Party Donation (80GGC / Sec 137): 100% allowed non-cash in Old, 0% in cash, 0% in New', () => {
    const nonCash = base({
      salary: { basicAndDa: 2000000 },
      deductions: { sec80GGC: 200000, sec80GGCPaymentMode: 'NON_CASH', sec80GGCPartyRegistered29A: true, sec80GGCHasValidReceiptAndBankTrail: true }
    });
    const cash = base({
      salary: { basicAndDa: 2000000 },
      deductions: { sec80GGC: 200000, sec80GGCPaymentMode: 'CASH' }
    });
    expect(computeRegime(nonCash, pack2026, 'OLD').totalDeductions).toBe(200000);
    expect(computeRegime(nonCash, pack2026, 'NEW').totalDeductions).toBe(0);
    expect(computeRegime(cash, pack2026, 'OLD').totalDeductions).toBe(0);
    expect(computeRegime(cash, pack2026, 'OLD').warnings.some((w) => w.includes('100% DISALLOWED'))).toBe(true);
  });

  it('Section 80G cash donation capped at ₹2,000', () => {
    const p = base({
      salary: { basicAndDa: 1500000 },
      deductions: { sec80GEligibleAmount: 25000, sec80GPaymentMode: 'CASH' }
    });
    const res = computeRegime(p, pack2026, 'OLD');
    expect(res.totalDeductions).toBe(2000);
  });

  it('House Property: SOP interest disallowed in New, ₹2L cap in Old; HP loss carried forward in New', () => {
    const p = base({
      salary: { basicAndDa: 1800000 },
      houseProperty: { selfOccupiedCount: 2, selfOccupiedHomeLoanInterest: 320000 }
    });
    const newRes = computeRegime(p, pack2026, 'NEW');
    const oldRes = computeRegime(p, pack2026, 'OLD');
    expect(newRes.heads.houseProperty).toBe(0);
    expect(oldRes.heads.houseProperty).toBe(-200000);
    expect(oldRes.carryForwardLosses.houseProperty).toBe(0);
  });

  it('VDA / Crypto flat 30% with zero loss set-off', () => {
    const p = base({
      otherSources: { vdaCryptoGain: 100000, vdaCryptoLoss: 50000 }
    });
    const res = computeRegime(p, pack2026, 'NEW');
    expect(res.taxOnVda).toBe(30000);
    expect(res.totalTaxLiability).toBe(31200);
    expect(res.warnings.some((w) => w.includes('VDA losses CANNOT'))).toBe(true);
  });

  it('Family Pension standard deduction: ₹25k cap in New vs ₹15k cap in Old', () => {
    const p = base({ salary: { familyPensionReceived: 120000 } });
    expect(computeRegime(p, pack2026, 'NEW').heads.otherSourcesNormal).toBe(95000);
    expect(computeRegime(p, pack2026, 'OLD').heads.otherSourcesNormal).toBe(105000);
  });

  it('Belated return & Form 10-IEA lifetime switchback bar Old Regime', () => {
    const belated = base({ isBelatedReturn: true, salary: { basicAndDa: 1800000 } });
    expect(computeRegime(belated, pack2026, 'OLD').eligible).toBe(false);

    const bizSwitch = base({
      business: { hasBusinessOrFreelance: true, usePresumptive44ADA: true, grossReceipts44ADA: 2500000 },
      previouslyOptedOutOfOldAsBusiness: true
    });
    expect(computeRegime(bizSwitch, pack2026, 'OLD').eligible).toBe(false);
  });

  it('Surcharge caps: 25% max New Regime vs 37% Old Regime for > ₹5 Cr', () => {
    const p = base({ salary: { basicAndDa: 60000000 } });
    const newRes = computeRegime(p, pack2026, 'NEW');
    const oldRes = computeRegime(p, pack2026, 'OLD');
    expect(newRes.surcharge).toBeLessThan(oldRes.surcharge);
    expect(Math.round(newRes.surcharge / newRes.taxAfterRebate * 100)).toBe(25);
    expect(Math.round(oldRes.surcharge / oldRes.taxAfterRebate * 100)).toBe(37);
  });

  it('ITR Form Selector & Schedule FA / AL alerts', () => {
    const salaried = evaluateTaxAdvisory(base({ salary: { basicAndDa: 1200000 } }), pack2026);
    expect(salaried.compliance.recommendedItrForm).toBe('ITR-1');

    const withRsu = evaluateTaxAdvisory(base({ salary: { basicAndDa: 5500000 }, hasForeignAssetsOrIncome: true }), pack2026);
    expect(withRsu.compliance.recommendedItrForm).toBe('ITR-2');
    expect(withRsu.compliance.scheduleFaRequired).toBe(true);
    expect(withRsu.compliance.scheduleAlRequired).toBe(true);

    const freelancer = evaluateTaxAdvisory(base({ business: { hasBusinessOrFreelance: true, usePresumptive44ADA: true, grossReceipts44ADA: 3000000 } }), pack2026);
    expect(freelancer.compliance.recommendedItrForm).toBe('ITR-4');
    expect(freelancer.compliance.gstAlert).toBe(true);

    const fno = evaluateTaxAdvisory(base({ business: { hasBusinessOrFreelance: true, fnoNonSpeculativeProfit: 500000 } }), pack2026);
    expect(fno.compliance.recommendedItrForm).toBe('ITR-3');
  });

  it('Dual-Act Rule Pack support: TY 2026-27 (2025 Act) vs FY 2025-26 (1961 Act)', () => {
    expect(pack2026.act_primary).toBe('IT_ACT_2025');
    expect(pack2025.act_primary).toBe('IT_ACT_1961');
    const p = base({ salary: { basicAndDa: 1500000 } });
    expect(computeRegime(p, pack2026, 'NEW').totalTaxLiability).toBe(computeRegime(p, pack2025, 'NEW').totalTaxLiability);
  });

  it('Property LTCG pre-July-23-2024 picks lower tax between 12.5% unindexed vs 20% indexed', () => {
    const p = base({
      capitalGains: {
        propertyAcquiredBeforeJul23_2024: true,
        propertyLtcgWithoutIndex: 2000000, // 12.5% = 2.5L
        propertyLtcgWithIndex: 800000 // 20% = 1.6L -> cheaper!
      }
    });
    const res = computeRegime(p, pack2026, 'NEW');
    expect(res.taxOnOtherLtcg).toBe(160000);
  });

  it('Agricultural income partial integration raises tax above base slab', () => {
    const withoutAgri = computeRegime(base({ salary: { basicAndDa: 1600000 } }), pack2026, 'NEW');
    const withAgri = computeRegime(
      base({ salary: { basicAndDa: 1600000 }, otherSources: { netAgriculturalIncome: 500000 } }),
      pack2026,
      'NEW'
    );
    expect(withAgri.totalTaxLiability).toBeGreaterThan(withoutAgri.totalTaxLiability);
  });
});
