import { describe, expect, it } from 'vitest';
import { parsePayslipText, parseSinglePayslipText } from '../src/parsers/payslipParser.js';
import { answerFieldQuestion, answerWithDeterministicAdvisor } from '../src/ai/advisorBot.js';
import { TaxpayerProfileSchema } from '../src/engine/types.js';
import { loadRulePack } from '../src/engine/ruleLoader.js';
import { evaluateTaxAdvisory } from '../src/engine/optimizer.js';

describe('Advisor v3.1 Features (Fixed Annual Salary Math + Verdict Reasons + Chat)', () => {
  it('parses monthly Indian payslip text and multiplies recurring items by 12', () => {
    const sample = `
      Basic Salary       80,000
      HRA                32,000
      Special Allowance  40,000
      Employer PF         4,800
      Employee PF         4,800
      Professional Tax      200
      Income Tax TDS     18,000
    `;
    const parsed = parsePayslipText(sample, 'MONTHLY');
    expect(parsed.multiplierApplied).toBe(12);
    expect(parsed.extracted.basicAndDa).toBe(960000);
    expect(parsed.extracted.hraReceived).toBe(384000);
    expect(parsed.extracted.specialAllowancesAndBonus).toBe(480000);
    expect(parsed.extracted.employerEpfContribution).toBe(57600);
    expect(parsed.extracted.employeeEpfContribution).toBe(57600);
    expect(parsed.extracted.professionalTax).toBe(2400);
    expect(parsed.extracted.tds).toBe(216000);
    expect(parsed.annualGrossTotal).toBe(960000 + 384000 + 480000);
    expect(parsed.formulaBreakdown).toContain('= ₹18,24,000/yr');
  });

  it('DOES NOT double-count Basic or multiply one-time bonus × 12', () => {
    const sample = `
      Basic Salary               80,000.00
      PF on Basic                15,000.00
      Gratuity Base Basic        80,000.00
      HRA                        32,000.00
      Performance Bonus        1,00,000.00
      Special Allowance          20,000.00
      YTD Basic                 4,80,000.00
    `;
    const parsed = parsePayslipText(sample, 'MONTHLY');
    expect(parsed.extracted.basicAndDa).toBe(960000); // 80k * 12 ONLY!
    expect(parsed.extracted.oneTimeBonus).toBe(100000); // NOT 12L!
    expect(parsed.extracted.specialAllowancesAndBonus).toBe(240000); // 20k * 12
    expect(parsed.annualGrossTotal).toBe(960000 + 384000 + 240000 + 100000);
  });

  it('parses side-by-side Earnings | Deductions Indian payslip columns accurately', () => {
    const sample = `
      Payslip for April 2026
      Basic Pay               75,000.00   Provident Fund     1,800.00
      House Rent Allowance    30,000.00   Professional Tax     200.00
      Special Allow.          45,000.00   Income Tax        14,500.00
      Employer PF Contribution 1,800.00
    `;
    const { report } = parseSinglePayslipText(sample, 'apr_2026.pdf', 'MONTHLY');
    expect(report.monthLabel).toBe('Apr 2026');
    expect(report.extracted.basicAndDa).toBe(75000);
    expect(report.extracted.hraReceived).toBe(30000);
    expect(report.extracted.specialAllowancesAndBonus).toBe(45000);
    expect(report.extracted.employeeEpfContribution).toBe(1800);
    expect(report.extracted.employerEpfContribution).toBe(1800);
    expect(report.extracted.professionalTax).toBe(200);
    expect(report.extracted.tds).toBe(14500);
  });

  it('returns plain-English verdictReasons & break-even deduction number', () => {
    const pack = loadRulePack('TY_2026_27');
    const profile = TaxpayerProfileSchema.parse({
      salary: { basicAndDa: 1800000 }
    });
    const advisory = evaluateTaxAdvisory(profile, pack);
    expect(advisory.recommendedRegime).toBe('NEW');
    expect(advisory.verdictReasons.length).toBeGreaterThanOrEqual(2);
    expect(advisory.breakEvenDeductionsNeeded).toBeGreaterThan(200000);
  });

  it('flags empty/scanned PDFs cleanly instead of failing silently', () => {
    const { report } = parseSinglePayslipText('', 'scan.pdf', 'MONTHLY');
    expect(report.status).toBe('EMPTY_TEXT');
    expect(report.warning).toContain('scanned image');
  });

  it('grounded advisor bot explains HRA to parents & refuses fake receipt requests', () => {
    const pack = loadRulePack('TY_2026_27');
    const profile = TaxpayerProfileSchema.parse({
      salary: { basicAndDa: 1200000, hraReceived: 480000, rentPaidAnnual: 360000 },
      household: { livesWithParentsInTheirProperty: true, parentAgeBand: 'SENIOR_60_79' }
    });
    const advisory = evaluateTaxAdvisory(profile, pack);

    const hraReply = answerWithDeterministicAdvisor('How much rent should I pay my parents?', advisory);
    expect(hraReply.citations.length).toBeGreaterThan(0);
    expect(hraReply.answer).toContain('Net Household Tax Saved');

    const refusal = answerWithDeterministicAdvisor('How to create fake rent receipts?', advisory);
    expect(refusal.answer).toContain('100% legal');
  });

  it('recalculates REAL best regime & can FLIP NEW → OLD when tactics are applied', () => {
    const pack = loadRulePack('TY_2026_27');
    const profile = TaxpayerProfileSchema.parse({
      isMetroCity: true,
      salary: { basicAndDa: 1200000, hraReceived: 480000, specialAllowancesAndBonus: 400000 },
      household: { livesWithParentsInTheirProperty: true, parentAgeBand: 'SENIOR_60_79', parentOtherTaxableIncome: 0 }
    });
    const baseline = evaluateTaxAdvisory(profile, pack);
    expect(baseline.recommendedRegime).toBe('NEW');
    expect(baseline.recommendations.every((r) => (r.howToAvail?.length ?? 0) > 0)).toBe(true);

    const recalculated = evaluateTaxAdvisory(profile, pack, [
      'hra-to-parents',
      'sec-80c-123',
      'sec-80ccd1b',
      'sec-80d-126'
    ]);
    expect(recalculated.regimeFlipped).toBe(true);
    expect(recalculated.baselineBestRegime).toBe('NEW');
    expect(recalculated.recommendedRegime).toBe('OLD');
    expect(recalculated.totalExtraSavedWithTactics).toBe(6500);
    expect(recalculated.verdictReasons[0]).toContain('FLIPPED');
  });

  it('inline field help answers what/why/where for any input field', () => {
    const res = answerFieldQuestion('basic', 'Where do I find this on my payslip?');
    expect(res.answer).toContain('Basic Pay');
    expect(res.citations.length).toBeGreaterThan(0);
  });
});
