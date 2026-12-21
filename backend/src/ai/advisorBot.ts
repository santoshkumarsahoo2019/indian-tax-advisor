import type { TaxAdvisoryResponse, VideoRef } from '../engine/types.js';

export interface FieldGuideEntry {
  what: string;
  why: string;
  whereToFind: string;
  example: string;
  citation?: string;
  videoRef?: VideoRef;
}

const VIDEOS = {
  regime: {
    title: 'Budget 2026: Latest Slabs, Old & New Regime Rates',
    channel: 'Times Of India',
    url: 'https://www.youtube.com/watch?v=4q12BoS2BTw'
  },
  hraParents: {
    title: 'How to Claim HRA by Paying Rent to Parents? (Legal Method)',
    channel: 'CA Vishal Sharma',
    url: 'https://www.youtube.com/shorts/EQuaCrKHOKM'
  },
  hraParentsFull: {
    title: 'Parents Rent Legal Method — Claim HRA Guide',
    channel: 'PSJ Troubleshooter',
    url: 'https://www.youtube.com/watch?v=6EOe61Ost1Q'
  },
  nps2: {
    title: "Section 80CCD(2) - Employer's Contribution to NPS in New Regime",
    channel: 'BankBazaar',
    url: 'https://www.youtube.com/watch?v=EpqXDIqNGX0'
  },
  s80c: {
    title: 'Tax Saving Investments to Maximise Section 80C',
    channel: 'ClearTax',
    url: 'https://www.youtube.com/watch?v=cSNSCbse6IE'
  },
  s80ccd1b: {
    title: 'The Extra ₹50,000 Tax Benefit | Section 80CCD(1B)',
    channel: 'TaxBuddy',
    url: 'https://www.youtube.com/watch?v=fK7Nw0HQq8s'
  },
  s80d: {
    title: 'Section 80D | Health Insurance Tax Deductions Explained',
    channel: 'Bajaj Finance',
    url: 'https://www.youtube.com/watch?v=Mx3UtUqTFtQ'
  },
  s80g: {
    title: 'Donations under Section 80G Explained',
    channel: 'Generali Central',
    url: 'https://www.youtube.com/watch?v=JenESIDxTtY'
  },
  s80ggc: {
    title: '80GGC Political Party Donations: Recent ITAT Judgements',
    channel: 'CA Anoop Bhatia',
    url: 'https://www.youtube.com/shorts/rPQJrrS139g'
  },
  harvest: {
    title: 'Tax Harvesting Made Easy (Stocks + Mutual Funds, India)',
    channel: 'Mayur Bhor',
    url: 'https://www.youtube.com/watch?v=LkyOfqfZykU'
  },
  hp24b: {
    title: 'Home Loan Interest Tax Deduction | Section 24(b) Explained',
    channel: 'Setindiabiz',
    url: 'https://www.youtube.com/watch?v=KrgKUc3Bi2c'
  },
  sec44ada: {
    title: 'Section 44ADA Explained for Freelancers (Latest Rules 2026)',
    channel: 'CA Suraj Deo',
    url: 'https://www.youtube.com/watch?v=yt_ISeceIKA'
  },
  scheduleFa: {
    title: 'Foreign Asset Disclosure in ITR | RSU & ESOP in ITR-2',
    channel: 'Maurya AFT Classes',
    url: 'https://www.youtube.com/watch?v=Z52_dV_Npek'
  }
};

export const FIELD_GUIDES: Record<string, FieldGuideEntry> = {
  taxYear: {
    what: 'The 12-month period (April 1 to March 31) whose income you are planning taxes for.',
    why: 'India transitioned from the Income-tax Act, 1961 to the Income-tax Act, 2025 starting April 1, 2026 (now called "Tax Year").',
    whereToFind: 'If you are planning your current salary earned between Apr 2026 and Mar 2027, choose TY 2026–27.',
    example: 'Current salary slips dated Apr 2026 – Dec 2026 belong to TY 2026–27.',
    videoRef: VIDEOS.regime
  },
  ageBand: {
    what: 'Your age bracket as of the last day of the Tax Year.',
    why: 'Under Old Regime, seniors (60–79) get ₹3L basic exemption & ₹50k 80D/80TTB limits; super seniors (80+) get ₹5L basic exemption.',
    whereToFind: 'Your PAN card / Aadhaar DOB.',
    example: 'If you turn 60 on or before March 31, 2027, select Senior (60–79).',
    citation: 'Old vs New Basic Exemption Slabs'
  },
  city: {
    what: 'Whether your rented residence is in Mumbai, Delhi, Kolkata, or Chennai.',
    why: 'Metro cities qualify for 50% of Basic+DA in the HRA exemption formula; all other cities (including Bengaluru, Hyderabad, Pune) get 40%.',
    whereToFind: 'City printed on your rental agreement.',
    example: 'Renting in Bengaluru = Non-Metro (40%); renting in Delhi/Mumbai = Metro (50%).',
    citation: 'Schedule III Row 11 (2025) / Sec 10(13A) (1961)'
  },
  employer: {
    what: 'Whether you work in the private sector or for Central/State Government.',
    why: 'Under Old Regime, private employees get up to 10% Employer NPS (80CCD(2)), whereas govt employees get 14%. Under New Regime, everyone gets 14%.',
    whereToFind: 'Your offer letter / Form 16 Part A.',
    example: 'IT company / startup / MNC = Private Sector.'
  },
  residency: {
    what: 'Your residential status under Indian Income Tax day-count rules.',
    why: 'Non-Residents (NRIs) are NOT eligible for Section 87A rebate and must file ITR-2 (cannot use ITR-1).',
    whereToFind: 'Generally "Resident (India)" if you stayed in India 182+ days during the Tax Year.',
    example: 'Living & working in India full year = Resident (ROR).'
  },
  payslip: {
    what: 'Your monthly salary slips (PDF) or annual Form 16.',
    why: 'Lets us extract Basic, HRA, Allowances, PF, NPS, Professional Tax, and TDS automatically without manual typing.',
    whereToFind: 'Download from your company HR portal (Keka, GreytHR, Zoho People, Darwinbox, Workday, TCS Ultimatix, etc.).',
    example: 'Upload 1–12 monthly PDFs. One-time bonuses are kept exact and NOT multiplied × 12.'
  },
  basic: {
    what: 'Your annual fixed Basic Salary plus Dearness Allowance (DA), if any.',
    why: 'Basic+DA directly drives your **HRA exemption** (40%/50% limit) AND your **Employer NPS 14% cap**.',
    whereToFind: 'Multiply monthly "Basic Pay" from your payslip × 12 (or use Form 16 annexure).',
    example: 'If monthly Basic is ₹80,000, enter ₹9,60,000.',
    citation: 'Schedule III / Sec 10(13A) & Sec 124 / 80CCD(2)'
  },
  hra: {
    what: 'Annual House Rent Allowance paid to you by your employer as part of salary.',
    why: 'Only exempted under **Old Tax Regime** (when you actually pay rent). Zero exemption under New Regime.',
    whereToFind: 'Monthly "HRA" line on payslip × 12.',
    example: 'If monthly HRA is ₹32,000, enter ₹3,84,000.',
    videoRef: VIDEOS.hraParents
  },
  special: {
    what: 'All remaining taxable allowances + annual bonus / variable pay / incentives combined.',
    why: 'Makes sure your **total annual gross salary** matches reality so slab calculations are exact.',
    whereToFind: 'Special Allowance + Conveyance + City Allowance (×12) + exact Annual Bonus.',
    example: '₹20,000/mo special allowance (₹2.4L) + ₹1L annual bonus = ₹3,40,000.'
  },
  employerNps: {
    what: 'Contribution your **employer** puts into your NPS Tier-1 account out of your CTC (Section 80CCD(2)).',
    why: 'One of the **best legal tax savers in BOTH regimes** — up to **14% of Basic+DA** tax-free under New Regime! (Keep Employer EPF + NPS + Superannuation ≤ ₹7.5L/yr.)',
    whereToFind: 'Look for "Employer NPS" / "Corporate NPS" / "80CCD(2)" on payslip or CTC breakup.',
    example: 'On ₹12L Basic+DA, you can save tax on up to ₹1,68,000/yr via Employer NPS.',
    citation: 'Sec 124 (2025) / Sec 80CCD(2) (1961)',
    videoRef: VIDEOS.nps2
  },
  tds: {
    what: 'Income tax your employer has already deducted and deposited against your PAN.',
    why: 'Subtracted from your total tax liability to show your **balance payable or refund**.',
    whereToFind: 'Payslip "Income Tax / TDS" YTD, Form 16 Part A, or AIS/Form 26AS on incometax.gov.in.',
    example: 'If total tax is ₹1,80,000 and TDS deducted is ₹1,50,000, balance due is ₹30,000.'
  },
  livesWithParents: {
    what: 'Whether you genuinely reside in a house legally owned by your mother and/or father.',
    why: 'You can **legally pay rent to parents** and claim HRA under Old Regime — saving tax if your parent is in a lower tax slab!',
    whereToFind: 'Check property ownership papers (must be parent’s name, NOT spouse’s).',
    example: 'Needs a written rental agreement, monthly bank/UPI transfers, parent PAN (>₹1L/yr), and parent ITR declaring the rent.',
    citation: 'Schedule III (2025) / Sec 10(13A) (1961)',
    videoRef: VIDEOS.hraParents
  },
  rentPaid: {
    what: 'Total actual rent you pay during the year (to landlord or parents).',
    why: 'HRA exemption = minimum of (Actual HRA, Rent − 10% of Basic, 50%/40% of Basic). Only in Old Regime.',
    whereToFind: 'Rent receipts / bank transfer history.',
    example: '₹30,000/month = ₹3,60,000/year.',
    videoRef: VIDEOS.hraParentsFull
  },
  parentIncome: {
    what: 'Your parent’s annual taxable income BEFORE receiving your rent (pension, FD interest, other rent).',
    why: 'Rent you pay becomes taxable income for your parent (after 30% standard deduction). We subtract their extra tax to show **true net household savings**!',
    whereToFind: 'Estimate from parent’s Form 16 / bank interest / last ITR.',
    example: 'If parent has ₹0–₹4L other income, rent up to ₹5L–₹8L often adds **₹0 extra tax** to them.'
  },
  parentAge: {
    what: 'Age bracket of the parent receiving rent.',
    why: 'Parents aged 60+ or 80+ have higher basic exemptions in Old Regime, maximizing net household tax savings.',
    whereToFind: 'Parent’s PAN card.',
    example: 'Father aged 64 = Senior (60–79).'
  },
  hasHomeLoan: {
    what: 'Interest portion (NOT principal!) paid on a home loan for a self-occupied house.',
    why: 'Up to **₹2,00,000/year** reduces taxable income under **Old Regime only** (₹30,000 if loan is for repairs/renovation).',
    whereToFind: 'Annual Home Loan Interest Certificate from your bank.',
    example: 'Principal goes into 80C; Interest goes here.',
    citation: 'Sec 22 (2025) / Sec 24(b) (1961)',
    videoRef: VIDEOS.hp24b
  },
  letOutRent: {
    what: 'Annual rental income received from a house you rent out to tenants.',
    why: 'After municipal tax & 30% standard deduction, you can deduct full let-out home loan interest against rent in **BOTH regimes**.',
    whereToFind: 'Tenant bank transfers / rental agreement.',
    example: '₹25,000/month rent = ₹3,00,000/year.'
  },
  sec80C: {
    what: 'Combined total of eligible Section 80C / Sec 123 investments & payments (capped at ₹1,50,000).',
    why: 'Reduces taxable income under **Old Regime only** — typically saves ₹46,800 in the 30% slab.',
    whereToFind: 'Add: Employee EPF + PPF + ELSS mutual funds + LIC/Term insurance + SSY + children tuition fees + home loan principal.',
    example: 'EPF ₹72k + ELSS ₹50k + Term LIC ₹28k = ₹1,50,000.',
    citation: 'Sec 123 (2025) / Sec 80C (1961)',
    videoRef: VIDEOS.s80c
  },
  sec80CCD1B: {
    what: 'Voluntary self contribution into your NPS Tier-1 account (OVER & ABOVE ₹1.5L 80C).',
    why: 'Saves tax on up to **₹50,000 extra** under Old Regime (≈₹15,600 tax saved in 30% slab).',
    whereToFind: 'eNPS / Tier-1 contribution statement.',
    example: 'If you invested ₹50,000 online via eNPS, enter ₹50,000.',
    citation: 'Sec 124 (2025) / Sec 80CCD(1B) (1961)',
    videoRef: VIDEOS.s80ccd1b
  },
  sec80DSelf: {
    what: 'Annual health insurance premium paid (non-cash) for yourself, spouse & children.',
    why: 'Deductible up to **₹25,000** (₹50,000 if senior citizen) under Old Regime.',
    whereToFind: '80D tax certificate from Star Health, HDFC Ergo, Niva Bupa, etc.',
    example: 'Preventive health checkup up to ₹5,000 fits inside this cap.',
    citation: 'Sec 126 (2025) / Sec 80D (1961)',
    videoRef: VIDEOS.s80d
  },
  sec80DParents: {
    what: 'Separate health insurance premium OR uninsured medical bills for your parents.',
    why: 'Deductible up to **₹25,000** (below 60) or **₹50,000** (senior 60+) under Old Regime — separate from your own policy!',
    whereToFind: 'Insurer 80D certificate or hospital/pharmacy invoices + bank proof.',
    example: 'Senior parents policy ₹42,000 → enter ₹42,000.',
    videoRef: VIDEOS.s80d
  },
  sec80E: {
    what: 'Interest paid on an education loan for higher studies (self, spouse, or children).',
    why: '**No upper cap** for up to 8 consecutive years under Old Regime!',
    whereToFind: 'Bank education loan interest certificate.',
    example: '₹1,20,000 interest paid → saves ₹37,440 in the 30% bracket.',
    citation: 'Sec 129 (2025) / Sec 80E (1961)'
  },
  sec80G: {
    what: 'Donations made to approved charitable trusts, relief funds, or NGOs.',
    why: '50% or 100% deduction under Old Regime. **Cash donations above ₹2,000 are disallowed.**',
    whereToFind: 'Donation receipt with 80G URN & Form 10BE.',
    example: 'Check whether the fund qualifies for 100% or 50% before entering.',
    videoRef: VIDEOS.s80g
  },
  sec80GGC: {
    what: 'Contributions to a political party registered u/s 29A of RPA 1951 or an approved electoral trust.',
    why: '100% deduction under **Old Regime only** via **strictly NON-CASH** mode. **HIGH CBDT SCRUTINY** — claim only for genuine, unreturned contributions!',
    whereToFind: 'Verify party on eci.gov.in; preserve official receipt (with PAN & reg no.) + bank statement.',
    example: 'Never pay cash (100% disallowed). Donating ₹1L saves ~₹31.2k in 30% slab (net outflow ~₹68.8k).',
    citation: 'Sec 137 (2025) / Sec 80GGC (1961)',
    videoRef: VIDEOS.s80ggc
  },
  interest: {
    what: 'Interest earned from savings accounts, Fixed Deposits (FD), Recurring Deposits (RD), and bonds.',
    why: 'Taxable at slab rate in BOTH regimes (Old Regime gives ₹10k 80TTA / ₹50k senior 80TTB deduction).',
    whereToFind: 'AIS (Annual Information Statement) / Bank Interest Certificate.',
    example: 'Always cross-check AIS so you don’t miss FD interest!'
  },
  stcg: {
    what: 'Profit from selling listed shares / equity mutual funds held for **12 months or less**.',
    why: 'Taxed flat **20%** (+4% cess). **Trap:** NOT shielded by the Section 87A ₹12L zero-tax rebate!',
    whereToFind: 'Broker P&L / Tax Report (Zerodha, Groww, Upstox, etc.).',
    example: 'Even with ₹9L salary + ₹2L STCG (₹11L total), STCG tax of ₹41,600 is still payable.'
  },
  ltcg: {
    what: 'Profit from selling listed shares / equity mutual funds held **more than 12 months**.',
    why: 'First **₹1,25,000/yr is tax-free**; excess taxed at **12.5%** (+4% cess). NOT covered by 87A rebate.',
    whereToFind: 'Broker Capital Gains Report (also check Jan 31, 2018 grandfathering if bought earlier).',
    example: 'Selling up to ₹1.25L gain every year legally resets cost basis tax-free.',
    videoRef: VIDEOS.harvest
  },
  crypto: {
    what: 'Net gains from Virtual Digital Assets (Bitcoin, Ethereum, USDT, NFTs, etc.).',
    why: 'Flat **30%** tax (+4% cess). **No loss set-off** allowed — not even against other crypto gains!',
    whereToFind: 'Crypto exchange tax statement + 1% TDS in AIS.',
    example: '₹1L BTC gain + ₹50k ETH loss → taxable gain is still ₹1,00,000.'
  },
  freelance: {
    what: 'Gross receipts from freelance/consulting/IT/design/medical/legal work eligible under Sec 44ADA.',
    why: '50% is treated as deemed taxable profit (no expense books needed up to ₹75L if 95%+ digital). Check GST threshold at ₹20L!',
    whereToFind: 'Total client invoices / bank credits during the Tax Year.',
    example: '₹30L freelance receipts → ₹15L taxable profit under 44ADA.',
    videoRef: VIDEOS.sec44ada
  },
  foreignAssets: {
    what: 'Any foreign bank account, foreign stocks/ETFs, or US parent company RSUs/ESOPs.',
    why: 'Requires mandatory **Schedule FA** disclosure in **ITR-2**. Missing it carries severe Black Money Act penalties (up to ₹10L/yr)!',
    whereToFind: 'Foreign broker statement (Morgan Stanley, E*TRADE, Charles Schwab, IBKR, etc.).',
    example: 'Even 1 vested Apple/Google/Microsoft RSU share requires Schedule FA.',
    videoRef: VIDEOS.scheduleFa
  }
};

export function answerFieldQuestion(
  fieldId: string,
  question: string,
  advisory?: TaxAdvisoryResponse
): { answer: string; citations: string[]; videoRef?: VideoRef } {
  const q = question.toLowerCase();
  const guide = FIELD_GUIDES[fieldId];
  const citations: string[] = [];
  const videoRef = guide?.videoRef;

  if (/(fake|bogus|cash\s*back|evade|fraud|hide\s+income)/i.test(q)) {
    return {
      citations: ['Income-tax Act, 2025 / 1961'],
      answer:
        'I only help with **100% legal tax planning**. Fake receipts, bogus donations, or hiding income risk notices and up to **200% misreporting penalties**.'
    };
  }

  if (guide) {
    if (guide.citation) citations.push(guide.citation);
    if (/(where|find|payslip|form\s*16|ais|document|get)/i.test(q)) {
      return { citations, videoRef, answer: `**Where to find it:** ${guide.whereToFind}\n\n**Example:** ${guide.example}` };
    }
    if (/(why|need|matter|save|impact|use)/i.test(q)) {
      return { citations, videoRef, answer: `**Why this matters:** ${guide.why}\n\n**Example:** ${guide.example}` };
    }
    if (/(example|sample|how\s*much)/i.test(q)) {
      return { citations, videoRef, answer: `**Example:** ${guide.example}\n\n${guide.why}` };
    }
    if (/(video|youtube|watch|tutorial)/i.test(q)) {
      return {
        citations,
        videoRef: videoRef || VIDEOS.regime,
        answer: `Here is a helpful YouTube video explaining this topic:`
      };
    }
    if (/(what|mean|explain|this)/i.test(q)) {
      return {
        citations,
        videoRef,
        answer: `**What it is:** ${guide.what}\n\n**Why it matters:** ${guide.why}\n\n**Where to find it:** ${guide.whereToFind}\n\n**Example:** ${guide.example}`
      };
    }
  }

  if (advisory) {
    const general = answerWithDeterministicAdvisor(question, advisory);
    return { answer: general.answer, citations: [...citations, ...general.citations], videoRef };
  }

  return guide
    ? {
        citations,
        videoRef,
        answer: `**What it is:** ${guide.what}\n\n**Why it matters:** ${guide.why}\n\n**Where to find it:** ${guide.whereToFind}`
      }
    : {
        citations: [],
        videoRef: VIDEOS.regime,
        answer: 'Ask me **"What is this?"**, **"Why do you need this?"**, **"Where do I find it?"**, or **"Watch video"**!'
      };
}

const fmt = (n: number) => `₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`;

/**
 * Deterministic, citation-grounded Advisor Bot.
 * Works 100% out of the box with ZERO API keys needed!
 */
export function answerWithDeterministicAdvisor(
  question: string,
  advisory: TaxAdvisoryResponse
): { answer: string; source: 'DETERMINISTIC_BOT'; citations: string[] } {
  const q = question.toLowerCase();
  const winner = advisory.recommendedRegime === 'OLD' ? 'Old Tax Regime' : 'Default New Tax Regime';
  const newTax = advisory.newRegime.totalTaxLiability;
  const oldTax = advisory.oldRegime.totalTaxLiability;
  const diff = advisory.taxSavingsVsOtherRegime;
  const citations: string[] = [];

  if (/(fake|bogus|cash\s*back|backdate|forge|fraud|evade|hide\s+income|without\s+paying)/i.test(q)) {
    return {
      source: 'DETERMINISTIC_BOT',
      citations: ['Income-tax Act, 2025 / 1961 — Penalty for Misreporting'],
      answer:
        'I can only advise on **100% legal tax planning** within Indian law. Fake rent receipts, bogus/recycled political donations, or hiding income attract severe Income Tax notices and up to **200% penalty for misreporting**.\n\nAsk me about **HRA to parents (genuine occupancy & bank trail)**, **Employer NPS (14%)**, **80D senior parent cover**, or **₹1.25L LTCG harvesting** instead.'
    };
  }

  if (/(politic|80ggc|137|party|electoral|donat.*party)/i.test(q)) {
    citations.push('Sec 137 (2025 Act)', 'Sec 80GGC (1961 Act)');
    return {
      source: 'DETERMINISTIC_BOT',
      citations,
      answer:
        `**Political Party / Electoral Trust Donation (Sec 137 / 80GGC)**\n` +
        `• **Regime:** Allowed in **Old Tax Regime only**.\n` +
        `• **Mode:** **100% NON-CASH** (UPI/NEFT/RTGS/cheque/card). Cash is 100% disallowed.\n` +
        `• **How to avail:** Verify active **Sec 29A RPA 1951** registration on \`eci.gov.in\`, pay digitally, save official PAN receipt + bank statement.\n` +
        `• **Risk (HIGH SCRUTINY):** Genuine unreturned donations only. Remember donating ₹1L saves ~₹31.2k in the 30% slab (net outflow ~₹68.8k).`
    };
  }

  if (/(hra|parent|rent.*mom|rent.*dad|rent.*father|rent.*mother)/i.test(q)) {
    citations.push('Schedule III Row 11 (2025 Act)', 'Sec 10(13A) (1961 Act)');
    return {
      source: 'DETERMINISTIC_BOT',
      citations,
      answer:
        `**Paying Genuine Rent to Parents (Your Exact Math)**\n` +
        `• **Optimal Annual Rent:** **${fmt(advisory.optimalHraToParentsAnnual)}/yr** (${fmt(advisory.optimalHraToParentsAnnual / 12)}/mo)\n` +
        `• **Estimated Parent Extra Tax:** ${fmt(advisory.hraParentTaxImpact)}\n` +
        `• **Net Household Tax Saved:** **${fmt(advisory.hraParentHouseholdNetSaving)}** (Old Regime only)\n\n` +
        `**How to avail:** 1) Written rent agreement, 2) Monthly bank/UPI transfer, 3) Parent PAN (>₹1L/yr), 4) Parent declares rental income in their ITR.`
    };
  }

  if (/(which regime|old.*new|new.*old|why|best regime|compare|win)/i.test(q)) {
    citations.push('Sec 156 (2025 Act)', 'Sec 87A (1961 Act)');
    return {
      source: 'DETERMINISTIC_BOT',
      citations,
      answer:
        `For **${advisory.rulePack.taxYear}**, **${winner}** saves you **${fmt(diff)}**:\n` +
        `• **New Regime:** ${fmt(newTax)} (${advisory.newRegime.effectiveTaxRatePct}%)\n` +
        `• **Old Regime:** ${fmt(oldTax)} (${advisory.oldRegime.effectiveTaxRatePct}%)\n\n` +
        advisory.verdictReasons.map((r) => `• ${r}`).join('\n')
    };
  }

  if (/(nps|80ccd|retire|employer.*nps)/i.test(q)) {
    citations.push('Sec 124 (2025 Act)', 'Sec 80CCD(2) & 80CCD(1B) (1961 Act)');
    return {
      source: 'DETERMINISTIC_BOT',
      citations,
      answer:
        `**NPS Tax-Saving Options:**\n` +
        `• **Employer NPS (80CCD(2)):** Allowed in **BOTH** regimes (up to **14% of Basic+DA** in New Regime; 10% pvt / 14% govt in Old). Ask HR to opt in; watch the ₹7.5L aggregate cap.\n` +
        `• **Self NPS Extra (80CCD(1B)):** Up to **₹50,000** extra over ₹1.5L 80C (Old Regime only) via \`enps.nsdl.com\`.`
    };
  }

  if (/(capital gain|ltcg|stcg|stock|mutual fund|87a|crypto|vda|bitcoin)/i.test(q)) {
    citations.push('Sec 196 & 198 (2025 Act)', 'Sec 111A / 112A / 115BBH (1961 Act)');
    return {
      source: 'DETERMINISTIC_BOT',
      citations,
      answer:
        `**Capital Gains, 87A Trap & Crypto (${advisory.rulePack.taxYear}):**\n` +
        `• **Equity STCG (111A):** 20% + 4% cess.\n` +
        `• **Equity LTCG (112A):** First ₹1,25,000/yr exempt, excess 12.5%.\n` +
        `• **87A Trap:** Rebate up to ₹12L does **NOT** shield 111A, 112A, property LTCG, crypto, or lottery tax.\n` +
        `• **Crypto / VDA:** Flat 30%, zero loss set-off.`
    };
  }

  if (/(itr|form|deadline|due date|advance tax|foreign|rsu|schedule fa|gst)/i.test(q)) {
    citations.push('ITR Filing & Compliance Rules');
    return {
      source: 'DETERMINISTIC_BOT',
      citations,
      answer:
        `**Recommended Form:** **${advisory.compliance.recommendedItrForm}**\n` +
        advisory.compliance.itrReasons.map((r) => `• ${r}`).join('\n') +
        `\n\n**Dates:** Advance Tax (Jun 15, Sep 15, Dec 15, Mar 15) • Tax-saving cutoff **Mar 31** • ITR **Jul 31**.`
    };
  }

  const top3 = advisory.recommendations.filter((r) => r.householdNetSaving > 0).slice(0, 3);
  return {
    source: 'DETERMINISTIC_BOT',
    citations: top3.map((r) => `${r.citation2025} / ${r.citation1961}`),
    answer:
      `Your **${advisory.rulePack.taxYear}** snapshot: **${winner}** saves **${fmt(diff)}** (**${fmt(Math.min(newTax, oldTax))}** total tax, **${advisory.compliance.recommendedItrForm}**).\n\n` +
      (top3.length > 0
        ? '**Top Legal Tactics:**\n' + top3.map((r, i) => `${i + 1}. **${r.title}** — saves **${fmt(r.householdNetSaving)}** (${r.regime}, ${r.scrutinyRisk} risk)`).join('\n')
        : 'You are already utilizing the key available deductions!') +
      '\n\nAsk me about **HRA to parents**, **Employer NPS**, **80C/80D**, **80GGC**, **capital gains**, or **ITR filing**!'
  };
}
