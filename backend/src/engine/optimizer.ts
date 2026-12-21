import {
  buildComplianceSummary,
  computeParentRentalTaxImpact,
  computeRegime
} from './taxEngine.js';
import { applyTacticsToProfile, attachHowToAvail } from './tacticSimulator.js';
import type {
  CrossoverPoint,
  RulePack,
  StrategyRecommendation,
  TaxAdvisoryResponse,
  TaxpayerProfile
} from './types.js';

function cloneProfile(p: TaxpayerProfile): TaxpayerProfile {
  return JSON.parse(JSON.stringify(p)) as TaxpayerProfile;
}

export function evaluateTaxAdvisory(
  profile: TaxpayerProfile,
  pack: RulePack,
  appliedTacticIds: string[] = [],
  _isBaselinePass = false
): TaxAdvisoryResponse {
  const newRegime = computeRegime(profile, pack, 'NEW');
  const oldRegime = computeRegime(profile, pack, 'OLD');
  const cit = pack.citations;

  const recommendedRegime: 'NEW' | 'OLD' =
    oldRegime.eligible && oldRegime.totalTaxLiability < newRegime.totalTaxLiability ? 'OLD' : 'NEW';
  const taxSavingsVsOtherRegime = Math.abs(newRegime.totalTaxLiability - oldRegime.totalTaxLiability);

  const recommendations: StrategyRecommendation[] = [];

  // 1. Employer NPS (80CCD(2)) — BOTH regimes (huge New Regime lever!)
  const maxNewNps = Math.round(profile.salary.basicAndDa * Number(pack.new_regime.employer_nps_max_rate));
  const remainingNps = Math.max(0, maxNewNps - profile.salary.employerNpsContribution);
  if (profile.salary.basicAndDa > 0) {
    const sim = cloneProfile(profile);
    sim.salary.employerNpsContribution = maxNewNps;
    const simNew = computeRegime(sim, pack, 'NEW');
    const simOld = computeRegime(sim, pack, 'OLD');
    const savingNew = Math.max(0, newRegime.totalTaxLiability - simNew.totalTaxLiability);
    const savingOld = Math.max(0, oldRegime.totalTaxLiability - simOld.totalTaxLiability);
    const bestSave = Math.max(savingNew, savingOld);

    recommendations.push({
      id: 'employer-nps-80ccd2',
      title: 'Employer NPS Restructuring (up to 14% of Basic+DA)',
      category: 'Salary Structuring',
      regime: 'BOTH',
      individualSaving: bestSave,
      householdNetSaving: bestSave,
      additionalParentTax: 0,
      cashOutflow: remainingNps,
      lockInLabel: 'Locked till age 60 (partial withdrawals allowed)',
      scrutinyRisk: 'LOW',
      scrutinyNote: 'Explicitly permitted under BOTH New and Old Regimes when routed via employer payroll.',
      citation2025: cit.sec_80ccd_2.act_2025,
      citation1961: cit.sec_80ccd_2.act_1961,
      deadline: 'Before employer payroll cutoff / Mar 31',
      status: remainingNps === 0 ? 'ALREADY_MAXED' : bestSave > 0 ? 'ELIGIBLE_NOW' : 'NOT_BENEFICIAL',
      checklist: [
        { item: 'Employer offers Corporate NPS opt-in', passed: profile.salary.basicAndDa > 0 },
        { item: 'Combined Employer EPF + NPS + Superannuation ≤ ₹7.5L', passed: profile.salary.employerEpfContribution + maxNewNps + profile.salary.employerSuperannuationContribution <= 750000 }
      ],
      requiredDocs: ['Revised CTC / payroll letter', 'PRAN & NPS Tier-1 statement'],
      summary: `Channeling up to ₹${maxNewNps.toLocaleString('en-IN')}/yr via employer NPS saves up to ₹${savingNew.toLocaleString('en-IN')} in New Regime (₹${savingOld.toLocaleString('en-IN')} in Old Regime).`
    });
  }

  // 2. HRA Paid to Parents (Old Regime + Net Household Tax Arbitrage!)
  let optimalHraToParentsAnnual = 0;
  let hraParentHouseholdNetSaving = 0;
  let hraParentTaxImpact = 0;

  if (profile.salary.hraReceived > 0 && profile.salary.basicAndDa > 0) {
    const pct = profile.isMetroCity ? 0.5 : 0.4;
    const maxUsefulRent = Math.min(
      profile.salary.hraReceived + profile.salary.basicAndDa * 0.1,
      profile.salary.basicAndDa * (pct + 0.1)
    );
    const parentMult = profile.household.parentPropertyJointlyOwnedByBoth ? 2 : 1;

    const simZero = cloneProfile(profile);
    simZero.salary.rentPaidAnnual = 0;
    const zeroOld = computeRegime(simZero, pack, 'OLD');

    // Sweep rent amounts vs rent=0 to find true total household-optimal legal rent
    let bestNet = 0;
    let bestRent = 0;
    let bestParentTax = 0;
    const step = 12000;
    for (let rent = 0; rent <= maxUsefulRent; rent += step) {
      const sim = cloneProfile(profile);
      sim.salary.rentPaidAnnual = rent;
      const simOld = computeRegime(sim, pack, 'OLD');
      const taxpayerSaved = zeroOld.totalTaxLiability - simOld.totalTaxLiability;
      const parentTax = computeParentRentalTaxImpact(
        rent / parentMult,
        profile.household.parentOtherTaxableIncome,
        profile.household.parentAgeBand,
        pack
      ) * parentMult;
      const net = taxpayerSaved - parentTax;
      if (net > bestNet) {
        bestNet = net;
        bestRent = rent;
        bestParentTax = parentTax;
      }
    }

    optimalHraToParentsAnnual = Math.round(bestRent);
    hraParentTaxImpact = Math.round(bestParentTax);
    hraParentHouseholdNetSaving = Math.max(0, Math.round(bestNet));

    const currentParentTax = computeParentRentalTaxImpact(
      profile.salary.rentPaidAnnual / parentMult,
      profile.household.parentOtherTaxableIncome,
      profile.household.parentAgeBand,
      pack
    ) * parentMult;
    const currentIndividualSaving = Math.max(0, zeroOld.totalTaxLiability - oldRegime.totalTaxLiability);
    const individualGainToOpt = Math.max(0, bestNet + bestParentTax);

    recommendations.push({
      id: 'hra-to-parents',
      title: 'Pay Genuine Rent to Parents for HRA (Household Net Optimized)',
      category: 'HRA & Family Arbitrage',
      regime: 'OLD',
      individualSaving: Math.round(individualGainToOpt > currentIndividualSaving ? individualGainToOpt : currentIndividualSaving),
      householdNetSaving: hraParentHouseholdNetSaving,
      additionalParentTax: hraParentTaxImpact,
      cashOutflow: 0, // stays inside family!
      lockInLabel: 'No lock-in (monthly rent transfer)',
      scrutinyRisk: 'MEDIUM',
      scrutinyNote: 'Allowed legally ONLY when parents own the property, you genuinely live there, rent is paid monthly via bank/UPI, and parents declare rental income in their ITR.',
      citation2025: cit.hra.act_2025,
      citation1961: cit.hra.act_1961,
      deadline: 'Monthly throughout TY; proof before employer cutoff',
      status: !profile.household.livesWithParentsInTheirProperty
        ? 'NOT_BENEFICIAL'
        : hraParentHouseholdNetSaving > 0
          ? 'ELIGIBLE_NOW'
          : 'NOT_BENEFICIAL',
      checklist: [
        { item: 'Living genuinely in parents-owned house (not spouse)', passed: profile.household.livesWithParentsInTheirProperty },
        { item: 'Written rental agreement executed', passed: profile.household.hasRentalAgreement },
        { item: 'Monthly bank / UPI transfer trail (no cash)', passed: profile.household.monthlyBankTransferTrail },
        { item: 'Parent PAN collected (mandatory if rent > ₹1L/yr)', passed: optimalHraToParentsAnnual <= 100000 || profile.household.hasParentPan },
        { item: 'Parents declare rental income in their ITR', passed: profile.household.parentDeclaresRentInItr }
      ],
      requiredDocs: ['Registered/stamped Rental Agreement', 'Monthly rent receipts', 'Bank/UPI transfer statements', 'Parent PAN & ITR declaring rent'],
      summary: `Optimal rent to parents: ₹${Math.round(optimalHraToParentsAnnual / 12).toLocaleString('en-IN')}/mo (₹${optimalHraToParentsAnnual.toLocaleString('en-IN')}/yr). After parent's estimated tax of ₹${hraParentTaxImpact.toLocaleString('en-IN')}, your net household saving is ₹${hraParentHouseholdNetSaving.toLocaleString('en-IN')} under Old Regime (current rent adds ₹${Math.round(currentParentTax).toLocaleString('en-IN')} parent tax).`
    });
  }

  // 3. Section 80C / Sec 123 (Old Regime)
  const cap80C = Number(pack.caps.sec_80c);
  const rem80C = Math.max(0, cap80C - profile.deductions.sec80C);
  if (rem80C > 0 || profile.deductions.sec80C > 0) {
    const sim = cloneProfile(profile);
    sim.deductions.sec80C = cap80C;
    const simOld = computeRegime(sim, pack, 'OLD');
    const save = Math.max(0, oldRegime.totalTaxLiability - simOld.totalTaxLiability);
    recommendations.push({
      id: 'sec-80c-123',
      title: 'Max Out 80C / Sec 123 (ELSS, PPF, EPF, SSY, Term Life)',
      category: 'Investments & Retirement',
      regime: 'OLD',
      individualSaving: save,
      householdNetSaving: save,
      additionalParentTax: 0,
      cashOutflow: rem80C,
      lockInLabel: '3 yrs (ELSS) to 15 yrs (PPF)',
      scrutinyRisk: 'LOW',
      scrutinyNote: 'Prioritize existing EPF, children tuition fees & home loan principal before locking fresh cash.',
      citation2025: cit.sec_80c.act_2025,
      citation1961: cit.sec_80c.act_1961,
      deadline: 'Mar 31',
      status: rem80C === 0 ? 'ALREADY_MAXED' : 'PARTIALLY_UTILIZED',
      checklist: [{ item: 'Remaining ₹1.5L headroom available', passed: rem80C > 0 }],
      requiredDocs: ['ELSS / PPF / LIC / Tuition fee / Home loan principal certificates'],
      summary: `Adding ₹${rem80C.toLocaleString('en-IN')} completes the ₹1.5L cap and saves ₹${save.toLocaleString('en-IN')} under Old Regime.`
    });
  }

  // 4. Section 80CCD(1B) Extra ₹50,000 NPS (Old Regime)
  const cap1B = Number(pack.caps.sec_80ccd_1b);
  const rem1B = Math.max(0, cap1B - profile.deductions.sec80CCD1B);
  {
    const sim = cloneProfile(profile);
    sim.deductions.sec80CCD1B = cap1B;
    const save = Math.max(0, oldRegime.totalTaxLiability - computeRegime(sim, pack, 'OLD').totalTaxLiability);
    recommendations.push({
      id: 'sec-80ccd1b',
      title: 'Additional Self NPS Contribution (₹50,000 over 80C)',
      category: 'Investments & Retirement',
      regime: 'OLD',
      individualSaving: save,
      householdNetSaving: save,
      additionalParentTax: 0,
      cashOutflow: rem1B,
      lockInLabel: 'Locked till age 60',
      scrutinyRisk: 'LOW',
      scrutinyNote: 'Straightforward Tier-1 NPS receipt trail.',
      citation2025: cit.sec_80ccd_1b.act_2025,
      citation1961: cit.sec_80ccd_1b.act_1961,
      deadline: 'Mar 31',
      status: rem1B === 0 ? 'ALREADY_MAXED' : 'ELIGIBLE_NOW',
      checklist: [{ item: 'NPS Tier-1 account active', passed: true }],
      requiredDocs: ['NPS contribution receipt (Tier-1)'],
      summary: `Investing ₹${rem1B.toLocaleString('en-IN')} extra in NPS Tier-1 saves ₹${save.toLocaleString('en-IN')} under Old Regime.`
    });
  }

  // 5. Section 80D / Sec 126 Health Insurance (Self + Senior Parents)
  const selfCap = profile.ageBand === 'BELOW_60' ? 25000 : 50000;
  const parCap = profile.deductions.parentsAreSeniorCitizen ? 50000 : 25000;
  const remSelf = Math.max(0, selfCap - profile.deductions.sec80DSelfAndFamily - Math.min(5000, profile.deductions.sec80DPreventiveCheckup));
  const remPar = Math.max(0, parCap - profile.deductions.sec80DParents);
  {
    const sim = cloneProfile(profile);
    sim.deductions.sec80DSelfAndFamily = selfCap;
    sim.deductions.sec80DParents = parCap;
    const save = Math.max(0, oldRegime.totalTaxLiability - computeRegime(sim, pack, 'OLD').totalTaxLiability);
    recommendations.push({
      id: 'sec-80d-126',
      title: 'Health Insurance & Senior Parent Medical Spend (80D / Sec 126)',
      category: 'Health & Protection',
      regime: 'OLD',
      individualSaving: save,
      householdNetSaving: save,
      additionalParentTax: 0,
      cashOutflow: remSelf + remPar,
      lockInLabel: 'Annual policy (essential protection)',
      scrutinyRisk: 'LOW',
      scrutinyNote: 'Premium must be paid non-cash (preventive health checkup ≤ ₹5,000 may be cash). Uninsured senior parents can claim actual medical bills up to ₹50k.',
      citation2025: cit.sec_80d.act_2025,
      citation1961: cit.sec_80d.act_1961,
      deadline: 'Mar 31',
      status: remSelf + remPar === 0 ? 'ALREADY_MAXED' : 'ELIGIBLE_NOW',
      checklist: [
        { item: 'Non-cash premium payment mode', passed: true },
        { item: 'Senior citizen parents medical coverage checked', passed: profile.deductions.sec80DParents > 0 }
      ],
      requiredDocs: ['80D tax certificates from insurer', 'Senior parent medical invoices & bank proof (if uninsured)'],
      summary: `Up to ₹${(remSelf + remPar).toLocaleString('en-IN')} unused 80D headroom can save ₹${save.toLocaleString('en-IN')} under Old Regime.`
    });
  }

  // 6. Political Party / Electoral Trust Donation (80GGC / Sec 137) — High Scrutiny Warning!
  if (profile.preferences.includeHighScrutinyStrategies) {
    const sampleDonation = profile.deductions.sec80GGC > 0 ? profile.deductions.sec80GGC : Math.min(200000, Math.max(50000, Math.round(oldRegime.taxableNormalIncome * 0.1)));
    const sim = cloneProfile(profile);
    sim.deductions.sec80GGC = sampleDonation;
    sim.deductions.sec80GGCPaymentMode = 'NON_CASH';
    const save = Math.max(0, oldRegime.totalTaxLiability - computeRegime(sim, pack, 'OLD').totalTaxLiability);
    recommendations.push({
      id: 'sec-80ggc-137',
      title: 'Political Party / Electoral Trust Donation (80GGC / Sec 137)',
      category: 'Donations (High Scrutiny)',
      regime: 'OLD',
      individualSaving: save,
      householdNetSaving: save,
      additionalParentTax: 0,
      cashOutflow: profile.deductions.sec80GGC > 0 ? 0 : sampleDonation,
      lockInLabel: 'Irrevocable non-cash donation (100% outflow!)',
      scrutinyRisk: 'HIGH',
      scrutinyNote: 'HIGH CBDT SCRUTINY: Claim ONLY for genuine, unreturned donations to a political party actively registered u/s 29A of RPA 1951 or an approved electoral trust. Cash is 100% disallowed; circular/fake claims attract severe notices & 200% penalties.',
      citation2025: cit.sec_80ggc.act_2025,
      citation1961: cit.sec_80ggc.act_1961,
      deadline: 'Mar 31',
      status: 'HIGH_SCRUTINY_CHECK',
      checklist: [
        { item: 'Payment mode strictly NON-CASH (UPI/NEFT/cheque/card)', passed: profile.deductions.sec80GGCPaymentMode === 'NON_CASH' },
        { item: 'Party verified registered u/s 29A RPA 1951 on eci.gov.in', passed: profile.deductions.sec80GGCPartyRegistered29A },
        { item: 'Receipt contains party PAN, reg. no., address & bank txn ref', passed: profile.deductions.sec80GGCHasValidReceiptAndBankTrail }
      ],
      requiredDocs: ['Official donation receipt with PAN & Sec 29A reg no.', 'Bank statement matching transaction date & amount', 'ECI registration verification screenshot'],
      summary: `Note: A genuine ₹${sampleDonation.toLocaleString('en-IN')} donation saves ~₹${save.toLocaleString('en-IN')} in tax (you still spend the net ₹${Math.max(0, sampleDonation - save).toLocaleString('en-IN')}) — only beneficial if you genuinely intend to donate and satisfy every compliance check.`
    });
  }

  // 7. LTCG ₹1.25L Tax-Gain Harvesting (BOTH Regimes!)
  const ltcgEx = Number(pack.special_rates.ltcg_112a_exemption);
  const unusedLtcg = Math.max(0, ltcgEx - Math.max(0, profile.capitalGains.ltcg112a));
  if (unusedLtcg > 0) {
    const potentialSave = Math.round(unusedLtcg * Number(pack.special_rates.ltcg_112a_rate));
    recommendations.push({
      id: 'ltcg-harvesting-112a',
      title: 'Annual ₹1.25L Equity LTCG Tax-Gain Harvesting',
      category: 'Capital Gains Optimization',
      regime: 'BOTH',
      individualSaving: potentialSave,
      householdNetSaving: potentialSave,
      additionalParentTax: 0,
      cashOutflow: 0,
      lockInLabel: 'Sell & buy back next day (only brokerage/STT cost)',
      scrutinyRisk: 'LOW',
      scrutinyNote: 'Completely legal step-up in cost basis across BOTH regimes every Tax Year.',
      citation2025: cit.cg_112a.act_2025,
      citation1961: cit.cg_112a.act_1961,
      deadline: 'Before last trading day of March',
      status: 'ELIGIBLE_NOW',
      checklist: [{ item: 'Unrealized long-term equity / equity MF gains available', passed: true }],
      requiredDocs: ['Broker Capital Gains Statement & Contract Notes'],
      summary: `You have ₹${unusedLtcg.toLocaleString('en-IN')} unused annual LTCG exemption; harvesting it locks in up to ₹${potentialSave.toLocaleString('en-IN')} in future tax savings.`
    });
  }

  // 8. 80G Verified Charitable Donation
  recommendations.push({
    id: 'sec-80g-charity',
    title: 'Verified Charitable Donations (80G / Sec 133)',
    category: 'Donations',
    regime: 'OLD',
    individualSaving: Math.round(Math.min(20000, profile.deductions.sec80GEligibleAmount || 20000) * 0.3),
    householdNetSaving: Math.round(Math.min(20000, profile.deductions.sec80GEligibleAmount || 20000) * 0.3),
    additionalParentTax: 0,
    cashOutflow: profile.deductions.sec80GEligibleAmount > 0 ? 0 : 20000,
    lockInLabel: 'Irrevocable donation',
    scrutinyRisk: 'MEDIUM',
    scrutinyNote: 'Cash donations above ₹2,000 are disallowed. Confirm donee files Form 10BD and issues Form 10BE.',
    citation2025: cit.sec_80g.act_2025,
    citation1961: cit.sec_80g.act_1961,
    deadline: 'Mar 31',
    status: profile.deductions.sec80GEligibleAmount > 0 ? 'PARTIALLY_UTILIZED' : 'ELIGIBLE_NOW',
    checklist: [
      { item: 'Non-cash payment for amount > ₹2,000', passed: profile.deductions.sec80GPaymentMode === 'NON_CASH' }
    ],
    requiredDocs: ['Form 10BE certificate', 'Donation receipt with 80G URN', 'Bank transfer proof'],
    summary: 'Supports 50% or 100% deductions (with or without 10% adjusted income cap) under Old Regime.'
  });

  // Sort by net household saving desc, putting low/medium risk high-ROI first
  recommendations.sort((a, b) => b.householdNetSaving - a.householdNetSaving);

  // Crossover curve (adding extra Old-Regime deductions from 0 to ₹6L)
  const crossoverCurve: CrossoverPoint[] = [];
  for (let extra = 0; extra <= 600000; extra += 50000) {
    const sim = cloneProfile(profile);
    // Add simulated legal deductions/exemptions under Old Regime via 80E/80G/80C stack
    sim.deductions.sec80E = (sim.deductions.sec80E || 0) + extra;
    const simOld = computeRegime(sim, pack, 'OLD');
    crossoverCurve.push({
      deductionsAdded: extra,
      newRegimeTax: newRegime.totalTaxLiability,
      oldRegimeTax: simOld.totalTaxLiability
    });
  }

  // Deterministic Break-Even Extra Deductions needed for Old Regime to beat New Regime
  let breakEvenDeductionsNeeded = 0;
  if (recommendedRegime === 'NEW' && oldRegime.eligible) {
    for (let extra = 0; extra <= 1500000; extra += 10000) {
      const sim = cloneProfile(profile);
      sim.deductions.sec80E = (sim.deductions.sec80E || 0) + extra;
      if (computeRegime(sim, pack, 'OLD').totalTaxLiability < newRegime.totalTaxLiability) {
        breakEvenDeductionsNeeded = extra;
        break;
      }
    }
  }

  // Plain-English "Why This Regime Saves You Tax" reasons!
  const fmtR = (n: number) => `₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;
  const verdictReasons: string[] = [];
  if (!oldRegime.eligible && oldRegime.ineligibilityReason) {
    verdictReasons.push(`Old Tax Regime is not eligible: ${oldRegime.ineligibilityReason}`);
  }
  if (recommendedRegime === 'NEW') {
    verdictReasons.push(
      `New Regime saves you ${fmtR(taxSavingsVsOtherRegime)} vs Old Regime (${fmtR(newRegime.totalTaxLiability)} vs ${fmtR(oldRegime.totalTaxLiability)}).`
    );
    verdictReasons.push(
      `Broader New Regime slabs (0% up to ₹4L, 5–25% till ₹24L) + ₹75,000 standard deduction (+₹25,000 over Old) lower your tax automatically.`
    );
    if (newRegime.rebate87A > 0) {
      verdictReasons.push(
        `Section 87A rebate wiped out ${fmtR(newRegime.rebate87A)} of normal slab tax under New Regime.`
      );
    }
    if (oldRegime.totalDeductions + oldRegime.heads.salaryExemptions > 0) {
      verdictReasons.push(
        `Your current Old Regime exemptions & deductions (${fmtR(oldRegime.totalDeductions + oldRegime.heads.salaryExemptions)}) are not yet high enough to beat New Regime.`
      );
    }
    if (breakEvenDeductionsNeeded > 0) {
      verdictReasons.push(
        `Break-even insight: you would need roughly ${fmtR(breakEvenDeductionsNeeded)} in additional Old-Regime deductions/HRA before Old Regime overtakes New Regime.`
      );
    }
  } else {
    verdictReasons.push(
      `Old Regime saves you ${fmtR(taxSavingsVsOtherRegime)} vs New Regime (${fmtR(oldRegime.totalTaxLiability)} vs ${fmtR(newRegime.totalTaxLiability)}).`
    );
    verdictReasons.push(
      `Your eligible Old Regime exemptions (${fmtR(oldRegime.heads.salaryExemptions)}) and deductions (${fmtR(oldRegime.totalDeductions)}) outweigh New Regime's lower slab rates.`
    );
    if (hraParentHouseholdNetSaving > 0 && profile.household.livesWithParentsInTheirProperty) {
      verdictReasons.push(
        `HRA rent paid to parents contributes ~${fmtR(hraParentHouseholdNetSaving)} in net household tax savings (after parent's tax).`
      );
    }
    if (oldRegime.heads.houseProperty < 0) {
      verdictReasons.push(
        `Self-occupied home loan interest reduced taxable income by ${fmtR(oldRegime.heads.houseProperty)} (disallowed in New Regime).`
      );
    }
  }
  if (newRegime.taxOn111A + newRegime.taxOn112A + newRegime.taxOnVda > 0) {
    verdictReasons.push(
      `Note: special-rate tax on capital gains/crypto (${fmtR(newRegime.taxOn111A + newRegime.taxOn112A + newRegime.taxOnVda)}) applies under BOTH regimes and is NOT covered by 87A rebate.`
    );
  }

  const compliance = buildComplianceSummary(profile, pack, newRegime, oldRegime);
  const enrichedRecs = attachHowToAvail(recommendations);

  // If tactics are selected, run the REAL deterministic engine on the modified profile!
  if (!_isBaselinePass && appliedTacticIds.length > 0) {
    const baselineBestTax = Math.min(
      oldRegime.eligible ? oldRegime.totalTaxLiability : Infinity,
      newRegime.totalTaxLiability
    );
    const baselineBestRegime = recommendedRegime;
    const { modified, appliedNotes } = applyTacticsToProfile(
      profile,
      appliedTacticIds,
      pack,
      optimalHraToParentsAnnual
    );
    const recalculated = evaluateTaxAdvisory(modified, pack, [], true);
    const newBestTax = Math.min(
      recalculated.oldRegime.eligible ? recalculated.oldRegime.totalTaxLiability : Infinity,
      recalculated.newRegime.totalTaxLiability
    );
    const totalExtraSavedWithTactics = Math.max(0, baselineBestTax - newBestTax);
    const regimeFlipped = recalculated.recommendedRegime !== baselineBestRegime;

    const flipReason = regimeFlipped
      ? [`Applying your selected tactics FLIPPED the winning regime from ${baselineBestRegime} → ${recalculated.recommendedRegime}!`]
      : [];

    return {
      ...recalculated,
      // Keep recommendation cards anchored to baseline so toggles don't disappear or zero-out unexpectedly
      recommendations: enrichedRecs,
      appliedTacticIds,
      appliedNotes,
      regimeFlipped,
      baselineBestRegime,
      baselineBestTax,
      totalExtraSavedWithTactics,
      verdictReasons: [...flipReason, ...recalculated.verdictReasons]
    };
  }

  return {
    rulePack: {
      version: pack.version,
      taxYear: pack.tax_year,
      assessmentYearLabel: pack.assessment_year_label,
      actDisplay: pack.act_display,
      status: pack.status,
      lastVerified: pack.last_verified,
      sources: pack.sources
    },
    newRegime,
    oldRegime,
    recommendedRegime,
    taxSavingsVsOtherRegime,
    verdictReasons,
    breakEvenDeductionsNeeded,
    appliedTacticIds: [],
    appliedNotes: [],
    regimeFlipped: false,
    baselineBestRegime: recommendedRegime,
    baselineBestTax: Math.min(
      oldRegime.eligible ? oldRegime.totalTaxLiability : Infinity,
      newRegime.totalTaxLiability
    ),
    totalExtraSavedWithTactics: 0,
    hraParentHouseholdNetSaving,
    hraParentTaxImpact,
    optimalHraToParentsAnnual,
    recommendations: enrichedRecs,
    compliance,
    crossoverCurve
  };
}
