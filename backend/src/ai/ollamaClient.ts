import type { TaxAdvisoryResponse } from '../engine/types.js';

const OLLAMA_BASE = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

export interface OllamaStatus {
  available: boolean;
  baseUrl: string;
  models: string[];
  activeModel: string;
  hint?: string;
}

export async function checkOllamaStatus(): Promise<OllamaStatus> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_BASE}/api/tags`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    const models = (data.models || []).map((m) => m.name);
    return {
      available: true,
      baseUrl: OLLAMA_BASE,
      models,
      activeModel: models.includes(DEFAULT_MODEL) ? DEFAULT_MODEL : models[0] || DEFAULT_MODEL
    };
  } catch {
    return {
      available: false,
      baseUrl: OLLAMA_BASE,
      models: [],
      activeModel: DEFAULT_MODEL,
      hint: 'Optional free local AI is offline. Install Ollama (ollama.com) and run `ollama pull qwen2.5:7b` to enable private offline Q&A. Core tax calculation works 100% without AI.'
    };
  }
}

export async function askLocalAdvisor(
  question: string,
  advisory: TaxAdvisoryResponse
): Promise<{ answer: string; model: string; localOnly: true }> {
  const status = await checkOllamaStatus();
  if (!status.available) {
    throw new Error(status.hint || 'Ollama is not running locally.');
  }

  const contextSummary = JSON.stringify({
    taxYear: advisory.rulePack.taxYear,
    act: advisory.rulePack.actDisplay,
    recommendedRegime: advisory.recommendedRegime,
    newRegimeTax: advisory.newRegime.totalTaxLiability,
    oldRegimeTax: advisory.oldRegime.totalTaxLiability,
    hraParentHouseholdNetSaving: advisory.hraParentHouseholdNetSaving,
    optimalHraToParentsAnnual: advisory.optimalHraToParentsAnnual,
    itrForm: advisory.compliance.recommendedItrForm,
    topRecommendations: advisory.recommendations.slice(0, 6).map((r) => ({
      title: r.title,
      regime: r.regime,
      householdNetSaving: r.householdNetSaving,
      scrutinyRisk: r.scrutinyRisk,
      citation2025: r.citation2025,
      citation1961: r.citation1961
    })),
    warnings: [...advisory.newRegime.warnings, ...advisory.oldRegime.warnings].slice(0, 8)
  });

  const prompt = `You are a grounded Indian Income Tax planning assistant.
STRICT RULES:
1. NEVER recompute tax math or invent rupee figures — use ONLY the deterministic numbers in CONTEXT below.
2. NEVER suggest illegal tax evasion, fake rent receipts, or bogus donations.
3. Cite exact Income-tax Act, 2025 & 1961 section references from CONTEXT when explaining.
4. Keep answers concise, clear, and practical.

CONTEXT:
${contextSummary}

USER QUESTION:
${question}`;

  const res = await fetch(`${OLLAMA_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: status.activeModel,
      prompt,
      stream: false
    })
  });

  if (!res.ok) {
    throw new Error(`Ollama returned HTTP ${res.status}`);
  }
  const json = (await res.json()) as { response: string };
  return {
    answer: json.response.trim(),
    model: status.activeModel,
    localOnly: true
  };
}
