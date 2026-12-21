import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveWatcherEvents, type WatcherEventRecord } from '../db/localStore.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_DIR = path.resolve(__dirname, '../../data/snapshots');

export const OFFICIAL_SOURCES = [
  { name: 'Income Tax India (Laws & Circulars)', key: 'incometaxindia', url: 'https://www.incometaxindia.gov.in' },
  { name: 'Income Tax e-Filing (ITR Schemas)', key: 'efiling', url: 'https://www.incometax.gov.in' },
  { name: 'Union Budget (Finance Bill / Act)', key: 'indiabudget', url: 'https://www.indiabudget.gov.in' },
  { name: 'ECI (Registered Political Parties Sec 29A)', key: 'eci', url: 'https://www.eci.gov.in' }
];

export async function runRuleSourceCheck(): Promise<{
  checkedAt: string;
  events: WatcherEventRecord[];
  prDraftPath?: string;
}> {
  fs.mkdirSync(SNAPSHOT_DIR, { recursive: true });
  const checkedAt = new Date().toISOString();
  const events: WatcherEventRecord[] = [];
  const changedSources: WatcherEventRecord[] = [];

  for (const src of OFFICIAL_SOURCES) {
    const hashFile = path.join(SNAPSHOT_DIR, `${src.key}.sha256`);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(src.url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'IndiaTaxAdvisor-RuleWatcher/1.0 (+local-self-hosted)' }
      });
      clearTimeout(timeout);

      if (!res.ok) {
        events.push({ sourceName: src.name, url: src.url, checkedAt, status: 'UNREACHABLE', note: `HTTP ${res.status}` });
        continue;
      }
      const body = await res.text();
      // Normalize whitespace to avoid noisy trivial diffs
      const normalized = body.replace(/\s+/g, ' ').trim();
      const sha256 = crypto.createHash('sha256').update(normalized).digest('hex');
      const prevHash = fs.existsSync(hashFile) ? fs.readFileSync(hashFile, 'utf-8').trim() : null;

      if (!prevHash) {
        fs.writeFileSync(hashFile, sha256, 'utf-8');
        events.push({ sourceName: src.name, url: src.url, checkedAt, status: 'FIRST_SNAPSHOT', sha256, note: 'Initial baseline snapshot saved.' });
      } else if (prevHash !== sha256) {
        fs.writeFileSync(hashFile, sha256, 'utf-8');
        const evt: WatcherEventRecord = {
          sourceName: src.name,
          url: src.url,
          checkedAt,
          status: 'CHANGED',
          sha256,
          note: 'Content changed vs baseline — review for Budget/CBDT circular/ITR schema updates and open a Rule Update PR.'
        };
        events.push(evt);
        changedSources.push(evt);
      } else {
        events.push({ sourceName: src.name, url: src.url, checkedAt, status: 'UNCHANGED', sha256 });
      }
    } catch (err) {
      events.push({
        sourceName: src.name,
        url: src.url,
        checkedAt,
        status: 'UNREACHABLE',
        note: err instanceof Error ? err.message : 'Network error'
      });
    }
  }

  saveWatcherEvents(events);

  let prDraftPath: string | undefined;
  if (changedSources.length > 0) {
    prDraftPath = path.join(SNAPSHOT_DIR, `PR_DRAFT_${checkedAt.slice(0, 10)}.md`);
    const lines = [
      `# Automated Regulatory Change Alert (${checkedAt.slice(0, 10)})`,
      '',
      'The following official Indian tax sources changed since the previous baseline:',
      ...changedSources.map((s) => `- **${s.sourceName}** (${s.url}) — SHA-256: \`${s.sha256?.slice(0, 12)}\``),
      '',
      '## Required PR Checklist',
      '- [ ] Verify whether change is `PROPOSED` (Finance Bill) or `ENACTED` (Gazette/CBDT Circular)',
      '- [ ] Update `rules/TY_2026_27/tax_rules.yaml` if any slab, cap, rate, or section mapping changed',
      '- [ ] Add golden test cases in `backend/tests/` and run `npm.cmd test`',
      '- [ ] Raise Git PR for review before activating'
    ];
    fs.writeFileSync(prDraftPath, lines.join('\n'), 'utf-8');
  }

  return { checkedAt, events, prDraftPath };
}
