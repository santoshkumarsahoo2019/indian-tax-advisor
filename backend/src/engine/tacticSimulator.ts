import type { RulePack, StrategyRecommendation, TaxpayerProfile, VideoRef } from './types.js';

export const TACTIC_VIDEOS: Record<string, VideoRef> = {
  'employer-nps-80ccd2': {
    title: "Section 80CCD(2) - Employer's Contribution to NPS in New Tax Regime",
    channel: 'BankBazaar',
    url: 'https://www.youtube.com/watch?v=EpqXDIqNGX0'
  },
  'hra-to-parents': {
    title: 'How to Claim HRA by Paying Rent to Parents? (Legal Method)',
    channel: 'CA Vishal Sharma',
    url: 'https://www.youtube.com/shorts/EQuaCrKHOKM'
  },
  'sec-80c-123': {
    title: 'Tax Saving Investments to Maximise Section 80C',
    channel: 'ClearTax',
    url: 'https://www.youtube.com/watch?v=cSNSCbse6IE'
  },
  'sec-80ccd1b': {
    title: 'The Extra ₹50,000 Tax Benefit Most Indians Forget | Section 80CCD(1B)',
    channel: 'TaxBuddy',
    url: 'https://www.youtube.com/watch?v=fK7Nw0HQq8s'
  },
  'sec-80d-126': {
    title: 'Section 80D | Tax Deductions on Health Insurance Explained',
    channel: 'Bajaj Finance',
    url: 'https://www.youtube.com/watch?v=Mx3UtUqTFtQ'
  },
  'sec-80g-charity': {
    title: 'Donations under Section 80G & Proof Guide',
    channel: 'Generali Central',
    url: 'https://www.youtube.com/watch?v=JenESIDxTtY'
  },
  'sec-80ggc-137': {
    title: '80GGC Political Party Donations: Crux of Recent ITAT Judgements',
    channel: 'CA Anoop Bhatia',
    url: 'https://www.youtube.com/shorts/rPQJrrS139g'
  },
  'ltcg-harvesting-112a': {
    title: 'Tax Harvesting Made Easy (Stocks + Mutual Funds, India)',
    channel: 'Mayur Bhor',
    url: 'https://www.youtube.com/watch?v=LkyOfqfZykU'
  }
};

export const HOW_TO_AVAIL: Record<string, string[]> = {
  'employer-nps-80ccd2': [
    'Open or verify your NPS Tier-1 PRAN account (via Protean/KFintech/eNPS).',
    'Submit a request to your HR/Payroll team to allocate up to 14% of Basic+DA to Corporate NPS (within the ₹7.5L/yr combined Employer EPF + NPS + Superannuation cap).',
    'Check your next payslip for "Employer NPS" and confirm it appears under 80CCD(2) / Sec 124 in Form 16 Part B.'
  ],
  'hra-to-parents': [
    'Confirm your mother and/or father legally own the house where you genuinely reside (spouse cannot be landlord).',
    'Sign a simple written rental agreement stating property address, monthly rent amount, and tenure.',
    'Transfer rent every month via NEFT / UPI / bank transfer (avoid cash!).',
    'If annual rent exceeds ₹1,00,000, collect your parent’s PAN and submit rent receipts to HR.',
    'Ensure your parent(s) declare the rental income (minus 30% standard deduction & municipal tax) in their ITR.'
  ],
  'sec-80c-123': [
    'First add up automatic items: Employee EPF, children’s school tuition fees, home loan principal, and existing term/life insurance.',
    'Invest only the remaining gap up to ₹1,50,000 before March 31: ELSS mutual funds (3-yr lock-in), PPF (15-yr EEE), SSY (for girl child), or 5-yr tax-saving FD.',
    'Save statements/receipts and declare them under Old Regime.'
  ],
  'sec-80ccd1b': [
    'Log in to the official eNPS portal (enps.nsdl.com) with your Tier-1 PRAN.',
    'Contribute up to ₹50,000 online via UPI/netbanking before March 31.',
    'Download the Tier-1 transaction receipt and claim under Old Regime (over & above ₹1.5L 80C).'
  ],
  'sec-80d-126': [
    'Buy/renew health insurance for self, spouse & children (up to ₹25k; ₹50k if 60+) and separately for parents (up to ₹25k; ₹50k if senior 60+).',
    'Pay premiums strictly via card/UPI/netbanking (cash disallowed — except preventive health checkup up to ₹5,000).',
    'If senior citizen parents are uninsured, keep actual hospital/doctor/medicine bills and bank payment proof up to ₹50,000.'
  ],
  'sec-80ggc-137': [
    'Proceed ONLY if you genuinely intend to make an unreturned contribution to a political party or approved electoral trust.',
    'Check the Election Commission of India website (eci.gov.in) to confirm the party is actively registered u/s 29A of RPA 1951.',
    'Pay strictly via NEFT / RTGS / UPI / account-payee cheque / card — cash is 100% DISALLOWED.',
    'Preserve the official receipt showing party name, address, PAN, Sec 29A registration no., donor details, and matching bank statement entry.'
  ],
  'ltcg-harvesting-112a': [
    'Open your demat/broker console and inspect unrealized long-term (>12 months) gains in listed equity or equity mutual funds.',
    'Before the last trading day of March, sell enough units to realize up to ₹1,25,000 total LTCG for the Tax Year.',
    'Buy back the same stock/fund on the next trading day to permanently step up your cost basis legally (pay only minimal brokerage/STT).'
  ],
  'sec-80g-charity': [
    'Pick an institution with active 80G approval (Unique Registration Number / URN) and confirm it issues Form 10BE.',
    'Donate via UPI / bank transfer / cheque / card (cash above ₹2,000 is disallowed).',
    'Verify the donation reflects in your Form 10BE / AIS before filing under Old Regime.'
  ]
};

function clone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

/**
 * Deterministically applies selected legal tactics to a clone of TaxpayerProfile
 * so the real tax engine recalculates slabs, rebates, surcharge, cess, winning regime & reasons!
 */
export function applyTacticsToProfile(
  profile: TaxpayerProfile,
  appliedTacticIds: string[],
  pack: RulePack,
  optimalHraToParentsAnnual: number
): { modified: TaxpayerProfile; appliedNotes: string[] } {
  const modified = clone(profile);
  const appliedNotes: string[] = [];
  const set = new Set(appliedTacticIds);

  if (set.has('employer-nps-80ccd2') && modified.salary.basicAndDa > 0) {
    const maxNps = Math.round(modified.salary.basicAndDa * Number(pack.new_regime.employer_nps_max_rate));
    const maxBefore750k = Math.max(
      0,
      Number(pack.employer_aggregate_exempt_cap) -
        modified.salary.employerEpfContribution -
        modified.salary.employerSuperannuationContribution
    );
    const target = Math.max(modified.salary.employerNpsContribution, Math.min(maxNps, maxBefore750k));
    if (target > modified.salary.employerNpsContribution) {
      modified.salary.employerNpsContribution = target;
      appliedNotes.push(`Applied Employer NPS (80CCD(2)) at ₹${target.toLocaleString('en-IN')}/yr`);
    }
  }

  if (set.has('hra-to-parents') && optimalHraToParentsAnnual > 0 && modified.salary.hraReceived > 0) {
    modified.household.livesWithParentsInTheirProperty = true;
    modified.salary.rentPaidAnnual = Math.max(modified.salary.rentPaidAnnual, optimalHraToParentsAnnual);
    appliedNotes.push(`Applied HRA rent to parents at ₹${modified.salary.rentPaidAnnual.toLocaleString('en-IN')}/yr`);
  }

  if (set.has('sec-80c-123')) {
    const cap = Number(pack.caps.sec_80c);
    if (modified.deductions.sec80C < cap) {
      modified.deductions.sec80C = cap;
      appliedNotes.push(`Maxed Section 80C / 123 to ₹${cap.toLocaleString('en-IN')}`);
    }
  }

  if (set.has('sec-80ccd1b')) {
    const cap = Number(pack.caps.sec_80ccd_1b);
    if (modified.deductions.sec80CCD1B < cap) {
      modified.deductions.sec80CCD1B = cap;
      appliedNotes.push(`Applied Self NPS 80CCD(1B) of ₹${cap.toLocaleString('en-IN')}`);
    }
  }

  if (set.has('sec-80d-126')) {
    const selfCap = modified.ageBand === 'BELOW_60' ? 25000 : 50000;
    const parCap = modified.deductions.parentsAreSeniorCitizen ? 50000 : 25000;
    modified.deductions.sec80DSelfAndFamily = Math.max(modified.deductions.sec80DSelfAndFamily, selfCap);
    modified.deductions.sec80DParents = Math.max(modified.deductions.sec80DParents, parCap);
    appliedNotes.push(`Maxed Health Insurance (80D / 126) to ₹${(selfCap + parCap).toLocaleString('en-IN')}`);
  }

  if (set.has('sec-80g-charity')) {
    const amt = Math.max(modified.deductions.sec80GEligibleAmount, 20000);
    modified.deductions.sec80GEligibleAmount = amt;
    modified.deductions.sec80GPaymentMode = 'NON_CASH';
    appliedNotes.push(`Applied ₹${amt.toLocaleString('en-IN')} non-cash 80G charity donation`);
  }

  if (set.has('sec-80ggc-137')) {
    const amt =
      modified.deductions.sec80GGC > 0
        ? modified.deductions.sec80GGC
        : Math.min(200000, Math.max(50000, Math.round(modified.salary.basicAndDa * 0.1)));
    modified.deductions.sec80GGC = amt;
    modified.deductions.sec80GGCPaymentMode = 'NON_CASH';
    appliedNotes.push(`Applied ₹${amt.toLocaleString('en-IN')} non-cash 80GGC / Sec 137 (HIGH scrutiny!)`);
  }

  if (set.has('ltcg-harvesting-112a')) {
    appliedNotes.push('Planned annual ₹1.25L equity LTCG tax-gain harvesting (resets future cost basis — saves future tax).');
  }

  return { modified, appliedNotes };
}

export function attachHowToAvail(recs: StrategyRecommendation[]): StrategyRecommendation[] {
  return recs.map((r) => ({
    ...r,
    howToAvail: HOW_TO_AVAIL[r.id] || [],
    videoRef: TACTIC_VIDEOS[r.id]
  }));
}
