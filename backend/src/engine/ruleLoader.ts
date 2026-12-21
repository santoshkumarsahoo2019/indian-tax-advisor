import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import type { RulePack } from './types.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RULES_ROOT = path.resolve(__dirname, '../../../rules');

const cache = new Map<string, RulePack>();

export function listAvailableRulePacks(): Array<{ key: string; taxYear: string; version: string; actDisplay: string; status: string; lastVerified: string }> {
  const keys = ['TY_2026_27', 'FY_2025_26'];
  return keys.map((key) => {
    const pack = loadRulePack(key);
    return {
      key,
      taxYear: pack.tax_year,
      version: pack.version,
      actDisplay: pack.act_display,
      status: pack.status,
      lastVerified: pack.last_verified
    };
  });
}

export function loadRulePack(taxYearKey: 'TY_2026_27' | 'FY_2025_26' | string): RulePack {
  const safeKey = taxYearKey === 'FY_2025_26' ? 'FY_2025_26' : 'TY_2026_27';
  const cached = cache.get(safeKey);
  if (cached) return cached;

  const filePath = path.join(RULES_ROOT, safeKey, 'tax_rules.yaml');
  const raw = fs.readFileSync(filePath, 'utf-8');
  const parsed = yaml.load(raw) as RulePack;
  cache.set(safeKey, parsed);
  return parsed;
}

export function clearRulePackCache(): void {
  cache.clear();
}
