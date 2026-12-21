import { PDFParse } from 'pdf-parse';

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

export interface MatchedLine {
  fieldKey: keyof PayslipExtractedFields;
  field: string;
  rawLine: string;
  detectedAmount: number;
  isOneTime?: boolean;
}

export interface SinglePayslipReport {
  fileName: string;
  monthLabel: string | null;
  status: 'OK' | 'EMPTY_TEXT' | 'PASSWORD_REQUIRED' | 'ERROR';
  warning?: string;
  extracted: PayslipExtractedFields;
  matchedLines: MatchedLine[];
  rawTextPreview: string;
}

export interface MultiPayslipResult {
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

const EMPTY_FIELDS = (): PayslipExtractedFields => ({
  basicAndDa: 0,
  hraReceived: 0,
  specialAllowancesAndBonus: 0,
  oneTimeBonus: 0,
  ltaReceived: 0,
  employerEpfContribution: 0,
  employeeEpfContribution: 0,
  employerNpsContribution: 0,
  professionalTax: 0,
  tds: 0
});

// Specific patterns first; strict exclusions prevent double-counting Basic/PF/YTD/Totals!
const FIELD_PATTERNS: Array<{
  field: keyof PayslipExtractedFields;
  label: string;
  regex: RegExp;
  accumulate?: boolean;
  isOneTime?: boolean;
  minAmount?: number;
  excludeRegex?: RegExp;
}> = [
  {
    field: 'employerNpsContribution',
    label: 'Employer NPS (80CCD(2))',
    regex: /(?:employer'?s?\s*(?:contrib(?:ution)?\s*(?:to|for)?\s*)?nps|er\s*nps|corporate\s*nps|nps\s*[-–]?\s*employer|80ccd\s*\(?2\)?)/gi,
    minAmount: 100
  },
  {
    field: 'employerEpfContribution',
    label: 'Employer PF / EPF',
    regex: /(?:employer'?s?\s*(?:contrib(?:ution)?\s*(?:to|for)?\s*)?(?:p\.?f\.?|e\.?p\.?f\.?|provident\s*fund)|er\s*(?:p\.?f\.?|epf)|company\s*(?:p\.?f\.?|epf)|(?:p\.?f\.?|epf)\s*[-–]?\s*employer)/gi,
    minAmount: 100
  },
  {
    // FIXED: accumulate=false prevents double-counting "Basic" in summary / PF-on-Basic / gratuity rows!
    field: 'basicAndDa',
    label: 'Basic Salary / DA',
    regex: /(?:basic\s*(?:\+|and|&)\s*d\.?a\.?|basic\s*salary|basic\s*pay|\bbasic\b)/gi,
    accumulate: false,
    minAmount: 1000,
    excludeRegex: /\b(?:ctc|gross|total|ytd|arrear|pf\s+on|on\s+basic|wage|gratuity|encash|recovery|notice)\b/i
  },
  {
    field: 'hraReceived',
    label: 'HRA (House Rent Allowance)',
    regex: /(?:house\s*rent\s*allowance(?:\s*\(hra\))?|\bh\.?r\.?a\.?\b)/gi,
    accumulate: false,
    minAmount: 100,
    excludeRegex: /\b(?:exemption|exempt|declared|ytd|arrear)\b/i
  },
  {
    field: 'ltaReceived',
    label: 'LTA (Leave Travel Allowance)',
    regex: /(?:leave\s*travel\s*(?:allowance|assistance)(?:\s*\(lta\))?|\bl\.?t\.?a\.?\b)/gi,
    accumulate: false,
    minAmount: 100,
    excludeRegex: /\b(?:exempt|claimed|ytd)\b/i
  },
  {
    field: 'professionalTax',
    label: 'Professional Tax',
    regex: /(?:professional\s*tax|prof\.?\s*tax|\bp\.?\s*tax\b|\bptax\b|\bp\.?t\.?\b)/gi,
    accumulate: false,
    minAmount: 50,
    excludeRegex: /\b(?:pts|points|dept|ytd)\b/i
  },
  {
    field: 'tds',
    label: 'Income Tax / TDS',
    regex: /(?:income\s*tax(?:\s*\/\s*tds)?|tax\s*deducted(?:\s*at\s*source)?|\bt\.?d\.?s\.?\b|\bitax\b|i\.?\s*t\.?\s*deduction)/gi,
    accumulate: false,
    minAmount: 50,
    excludeRegex: /\b(?:professional|prof\.?|gst|pan|tan|regime|slab|ytd|projected|annual|forecast)\b/i
  },
  {
    field: 'employeeEpfContribution',
    label: 'Employee PF / EPF',
    regex: /(?:employee'?s?\s*(?:contrib(?:ution)?\s*(?:to|for)?\s*)?(?:p\.?f\.?|e\.?p\.?f\.?|provident\s*fund)|provident\s*fund(?:\s*[-–]?\s*employee)?|\be\.?p\.?f\.?\b|\bv\.?p\.?f\.?\b|pf\s*deduction|pf\s*contribution|\bpf\b)/gi,
    accumulate: false,
    minAmount: 100,
    excludeRegex: /(?:employer|er\s*pf|company\s*pf|pf\s*no|pf\s*number|pf\s*a\/c|uan|pf\s*wage|ytd|pf\s*on)/i
  },
  {
    // FIXED: One-time bonus / variable pay is NOT multiplied ×12!
    field: 'oneTimeBonus',
    label: 'Bonus / Variable Pay (One-Time)',
    regex: /(?:performance\s*bonus|variable\s*pay|annual\s*bonus|joining\s*bonus|retention\s*bonus|ex[- ]?gratia|leave\s*encashment|incentive|statutory\s*bonus|\bbonus\b)/gi,
    accumulate: true,
    isOneTime: true,
    minAmount: 100,
    excludeRegex: /\b(?:ytd|total)\b/i
  },
  {
    field: 'specialAllowancesAndBonus',
    label: 'Special / Recurring Allowances',
    regex: /(?:special\s*allow(?:ance)?|flexi(?:ble)?\s*(?:benefit|allow(?:ance)?)|bouquet\s*of\s*benefits|city\s*compensatory|\bcca\b|other\s*allow(?:ance)?|personal\s*(?:pay|allow(?:ance)?)|conveyance(?:\s*allow(?:ance)?)?|transport\s*allow(?:ance)?|medical\s*allow(?:ance)?|meal\s*(?:allow(?:ance)?|voucher)|uniform\s*allow(?:ance)?|communication\s*allow(?:ance)?|mobile\s*allow(?:ance)?|internet\s*allow(?:ance)?|shift\s*allow(?:ance)?|education\s*allow(?:ance)?|basket\s*of\s*allow(?:ance)?|supplementary\s*allow(?:ance)?)/gi,
    accumulate: true,
    minAmount: 50,
    excludeRegex: /\b(?:ytd|total|annual|ctc)\b/i
  }
];

const CURRENCY_NUMBER_RE = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\s*%)/gi;
const PURE_AMOUNT_LINE_RE = /^(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d{1,2})?)\s*$/i;
const MONTH_YEAR_RE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)[\s\-',./]*?(20\d{2})\b/i;

function pickBestMonthlyAmount(slice: string, minAmount: number, hasActualAndEarnedCols: boolean): number | null {
  const candidates: number[] = [];
  for (const m of slice.matchAll(CURRENCY_NUMBER_RE)) {
    const raw = m[1].replace(/,/g, '');
    const num = parseFloat(raw);
    // Ignore years like 2025/2026 when standalone integer without comma/decimal
    if (!m[1].includes(',') && !m[1].includes('.') && num >= 1990 && num <= 2099) continue;
    // Ignore exact 0 placeholders
    if (Number.isFinite(num) && num >= minAmount && num < 50000000) {
      candidates.push(Math.round(num));
    }
  }
  if (candidates.length === 0) return null;
  // If table has Actual | Earned | YTD columns (3+ numbers), avoid picking a huge YTD figure at the end
  if (hasActualAndEarnedCols && candidates.length >= 2) {
    // Prefer the second number if first is Master/Fixed and second is Earned (<= first * 1.1), else first
    if (candidates[1] <= candidates[0] * 1.15) return candidates[1];
  }
  return candidates[0];
}

function detectMonthLabel(text: string, fileName: string): string | null {
  const fromText = text.match(MONTH_YEAR_RE);
  if (fromText) return `${fromText[1].slice(0, 3)} ${fromText[2]}`;
  const fromFile = fileName.match(MONTH_YEAR_RE);
  if (fromFile) return `${fromFile[1].slice(0, 3)} ${fromFile[2]}`;
  return null;
}

export function parseSinglePayslipText(
  text: string,
  fileName = 'payslip.txt',
  periodOverride?: 'MONTHLY' | 'ANNUAL'
): { report: SinglePayslipReport; periodDetected: 'MONTHLY' | 'ANNUAL' } {
  const lower = text.toLowerCase();
  const looksAnnual =
    lower.includes('form no. 16') ||
    lower.includes('form 16') ||
    (lower.includes('gross salary') && lower.includes('section 17'));
  const periodDetected: 'MONTHLY' | 'ANNUAL' = periodOverride || (looksAnnual ? 'ANNUAL' : 'MONTHLY');
  const hasActualAndEarnedCols = /\b(?:master|fixed|actual)\b.*\b(?:earned|payable|current)\b/i.test(text);

  const extracted = EMPTY_FIELDS();
  const matchedLines: MatchedLine[] = [];
  const monthLabel = detectMonthLabel(text, fileName);
  const seenSpecialLabels = new Set<string>();

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\t+/g, '  ').trim())
    .filter((l) => l.length > 0 && l.length < 300);

  if (text.trim().length < 25) {
    return {
      periodDetected,
      report: {
        fileName,
        monthLabel,
        status: 'EMPTY_TEXT',
        warning: 'No readable text found in this PDF (it may be a scanned image). Paste text manually or enter values.',
        extracted,
        matchedLines,
        rawTextPreview: text.slice(0, 1200)
      }
    };
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip summary, total, YTD, CTC, and taxable-income projection lines
    if (
      /^\s*(?:total\s+(?:earnings|deductions|gross|net|tax|ytd)|gross\s+(?:salary|earnings|pay|total)|net\s+(?:pay|salary|take)|ytd\s+|annual\s+ctc|total\s+ctc|summary|earnings\s+(?:amount|master|actual|fixed))/i.test(
        line
      )
    ) {
      continue;
    }

    const hits: Array<{
      index: number;
      end: number;
      cfg: (typeof FIELD_PATTERNS)[number];
      matchedText: string;
    }> = [];

    for (const cfg of FIELD_PATTERNS) {
      cfg.regex.lastIndex = 0;
      const m = cfg.regex.exec(line);
      if (!m) continue;
      const overlaps = hits.some((h) => m.index >= h.index && m.index < h.end);
      if (overlaps) continue;
      hits.push({ index: m.index, end: m.index + m[0].length, cfg, matchedText: m[0] });
    }

    hits.sort((a, b) => a.index - b.index);

    for (let h = 0; h < hits.length; h++) {
      const hit = hits[h];
      const nextStart = h + 1 < hits.length ? hits[h + 1].index : line.length;
      const segment = line.slice(hit.end, nextStart);
      const localContext = line.slice(Math.max(0, hit.index - 12), Math.min(line.length, hit.end + 25));

      if (hit.cfg.excludeRegex && hit.cfg.excludeRegex.test(localContext)) continue;

      let amt = pickBestMonthlyAmount(segment, hit.cfg.minAmount ?? 50, hasActualAndEarnedCols);

      if (amt === null && hits.length === 1 && i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        const pureMatch = nextLine.match(PURE_AMOUNT_LINE_RE);
        if (pureMatch) {
          const val = Math.round(parseFloat(pureMatch[1].replace(/,/g, '')));
          if (Number.isFinite(val) && val >= (hit.cfg.minAmount ?? 50) && val < 50000000) {
            amt = val;
          }
        }
      }

      if (amt !== null && amt > 0) {
        // Avoid counting the exact same recurring allowance label twice on one payslip (e.g. duplicate table/footer)
        const dedupKey = `${hit.cfg.field}:${hit.matchedText.toLowerCase().replace(/\s+/g, '')}`;
        if (hit.cfg.accumulate) {
          if (seenSpecialLabels.has(dedupKey)) continue;
          seenSpecialLabels.add(dedupKey);
          extracted[hit.cfg.field] += amt;
        } else if (extracted[hit.cfg.field] === 0) {
          extracted[hit.cfg.field] = amt;
        } else {
          continue;
        }
        matchedLines.push({
          fieldKey: hit.cfg.field,
          field: hit.cfg.label,
          rawLine: line.slice(0, 140),
          detectedAmount: amt,
          isOneTime: hit.cfg.isOneTime
        });
      }
    }
  }

  return {
    periodDetected,
    report: {
      fileName,
      monthLabel,
      status: 'OK',
      warning:
        matchedLines.length === 0
          ? 'Text was extracted, but no standard Indian salary labels matched. Expand "View Extracted Text" to inspect.'
          : undefined,
      extracted,
      matchedLines,
      rawTextPreview: text.slice(0, 1500)
    }
  };
}

function finalizeResult(
  perFile: SinglePayslipReport[],
  detectedPeriod: 'MONTHLY' | 'ANNUAL',
  requestedMode?: 'SUM_EXACT' | 'ANNUALIZE_TO_12'
): MultiPayslipResult {
  const goodFiles = perFile.filter((r) => r.status === 'OK' && r.matchedLines.length > 0);
  const count = goodFiles.length;
  const aggMode: 'SUM_EXACT' | 'ANNUALIZE_TO_12' =
    detectedPeriod === 'ANNUAL'
      ? 'SUM_EXACT'
      : requestedMode || (count >= 12 ? 'SUM_EXACT' : 'ANNUALIZE_TO_12');

  const recurringMultiplier =
    count === 0 ? 1 : aggMode === 'ANNUALIZE_TO_12' && detectedPeriod === 'MONTHLY' ? 12 / count : 1;

  const totals = EMPTY_FIELDS();
  for (const r of goodFiles) {
    (Object.keys(totals) as Array<keyof PayslipExtractedFields>).forEach((k) => {
      totals[k] += r.extracted[k];
    });
  }

  const finalExtracted = EMPTY_FIELDS();
  (Object.keys(totals) as Array<keyof PayslipExtractedFields>).forEach((k) => {
    // CRITICAL FIX: Never multiply one-time bonus/variable pay × 12!
    if (k === 'oneTimeBonus') {
      finalExtracted[k] = Math.round(totals[k]);
    } else {
      finalExtracted[k] = Math.round(totals[k] * recurringMultiplier);
    }
  });

  // Combine recurring special allowances + exact one-time bonus cleanly into total specialAllowancesAndBonus for engine
  const totalSpecialForDisplay = finalExtracted.specialAllowancesAndBonus;
  const annualGrossTotal =
    finalExtracted.basicAndDa +
    finalExtracted.hraReceived +
    finalExtracted.specialAllowancesAndBonus +
    finalExtracted.oneTimeBonus +
    finalExtracted.ltaReceived;

  const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const parts = [
    finalExtracted.basicAndDa > 0 ? `Basic ${fmt(finalExtracted.basicAndDa)}` : null,
    finalExtracted.hraReceived > 0 ? `HRA ${fmt(finalExtracted.hraReceived)}` : null,
    totalSpecialForDisplay > 0 ? `Allowances ${fmt(totalSpecialForDisplay)}` : null,
    finalExtracted.oneTimeBonus > 0 ? `One-Time Bonus ${fmt(finalExtracted.oneTimeBonus)} (not ×12)` : null,
    finalExtracted.ltaReceived > 0 ? `LTA ${fmt(finalExtracted.ltaReceived)}` : null
  ].filter(Boolean);

  return {
    filesProcessed: perFile.length,
    successfulFiles: count,
    periodDetected: detectedPeriod,
    aggregationMode: aggMode,
    multiplierApplied: Number(recurringMultiplier.toFixed(2)),
    extracted: finalExtracted,
    annualGrossTotal,
    formulaBreakdown: `${parts.join(' + ')} = ${fmt(annualGrossTotal)}/yr`,
    perFile,
    rawTextPreview: perFile.map((p) => `--- ${p.fileName} ---\n${p.rawTextPreview}`).join('\n\n').slice(0, 3000)
  };
}

export function parsePayslipText(
  text: string,
  periodOverride?: 'MONTHLY' | 'ANNUAL'
): MultiPayslipResult {
  const { report, periodDetected } = parseSinglePayslipText(text, 'pasted-payslip.txt', periodOverride);
  return finalizeResult([report], periodDetected, periodDetected === 'MONTHLY' ? 'ANNUALIZE_TO_12' : 'SUM_EXACT');
}

export async function parseSinglePayslipPdfBuffer(
  buffer: Buffer,
  fileName: string,
  opts?: { period?: 'MONTHLY' | 'ANNUAL'; password?: string }
): Promise<{ report: SinglePayslipReport; periodDetected: 'MONTHLY' | 'ANNUAL' }> {
  let parser: PDFParse | null = null;
  try {
    parser = new PDFParse({
      data: buffer,
      password: opts?.password || undefined
    });
    const res = await parser.getText();
    return parseSinglePayslipText(res.text || '', fileName, opts?.period);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isPassword = /password/i.test(msg);
    return {
      periodDetected: opts?.period || 'MONTHLY',
      report: {
        fileName,
        monthLabel: detectMonthLabel('', fileName),
        status: isPassword ? 'PASSWORD_REQUIRED' : 'ERROR',
        warning: isPassword
          ? 'This PDF is password-protected (Indian payslips often use PAN or DOB). Enter the PDF password above and re-parse.'
          : `Could not read PDF: ${msg}`,
        extracted: EMPTY_FIELDS(),
        matchedLines: [],
        rawTextPreview: ''
      }
    };
  } finally {
    if (parser) await parser.destroy().catch(() => {});
  }
}

export async function parseMultiplePayslipPdfs(
  files: Array<{ buffer: Buffer; originalname: string }>,
  opts?: {
    period?: 'MONTHLY' | 'ANNUAL';
    aggregationMode?: 'SUM_EXACT' | 'ANNUALIZE_TO_12';
    password?: string;
  }
): Promise<MultiPayslipResult> {
  const perFile: SinglePayslipReport[] = [];
  let detectedPeriod: 'MONTHLY' | 'ANNUAL' = opts?.period || 'MONTHLY';

  for (const f of files) {
    const { report, periodDetected } = await parseSinglePayslipPdfBuffer(f.buffer, f.originalname, {
      period: opts?.period,
      password: opts?.password
    });
    perFile.push(report);
    if (!opts?.period && periodDetected === 'ANNUAL') {
      detectedPeriod = 'ANNUAL';
    }
  }

  return finalizeResult(perFile, detectedPeriod, opts?.aggregationMode);
}
