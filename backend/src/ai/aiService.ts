import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { TaxAdvisoryResponse } from '../engine/types.js';
import { answerWithDeterministicAdvisor } from './advisorBot.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../../data');
const CONFIG_FILE = path.join(DATA_DIR, 'ai_config.json');

export type AiProviderType = 'AUTO' | 'GEMINI' | 'GROQ' | 'OLLAMA';

export interface StoredAiConfig {
  provider: AiProviderType;
  geminiApiKey?: string;
  geminiModel?: string;
  groqApiKey?: string;
  groqModel?: string;
  ollamaUrl?: string;
  ollamaModel?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiStatusResponse {
  realAiConnected: boolean;
  activeProvider: 'GEMINI' | 'GROQ' | 'OLLAMA' | 'NONE';
  activeModel: string;
  configuredProvider: AiProviderType;
  hasGeminiKey: boolean;
  hasGroqKey: boolean;
  ollamaAvailable: boolean;
  ollamaModels: string[];
  setupHint?: string;
}

export function readAiConfig(): StoredAiConfig {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  let fileCfg: Partial<StoredAiConfig> = {};
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      fileCfg = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf-8')) as Partial<StoredAiConfig>;
    } catch {
      fileCfg = {};
    }
  }
  return {
    provider: fileCfg.provider || 'AUTO',
    geminiApiKey: fileCfg.geminiApiKey || process.env.GEMINI_API_KEY || '',
    geminiModel: fileCfg.geminiModel || process.env.GEMINI_MODEL || 'gemini-2.0-flash',
    groqApiKey: fileCfg.groqApiKey || process.env.GROQ_API_KEY || '',
    groqModel: fileCfg.groqModel || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    ollamaUrl: fileCfg.ollamaUrl || process.env.OLLAMA_URL || 'http://127.0.0.1:11434',
    ollamaModel: fileCfg.ollamaModel || process.env.OLLAMA_MODEL || 'qwen2.5:7b'
  };
}

export function saveAiConfig(patch: Partial<StoredAiConfig>): StoredAiConfig {
  const current = readAiConfig();
  const next: StoredAiConfig = {
    provider: patch.provider ?? current.provider,
    geminiApiKey: patch.geminiApiKey !== undefined ? patch.geminiApiKey.trim() : current.geminiApiKey,
    geminiModel: patch.geminiModel?.trim() || current.geminiModel,
    groqApiKey: patch.groqApiKey !== undefined ? patch.groqApiKey.trim() : current.groqApiKey,
    groqModel: patch.groqModel?.trim() || current.groqModel,
    ollamaUrl: patch.ollamaUrl?.trim() || current.ollamaUrl,
    ollamaModel: patch.ollamaModel?.trim() || current.ollamaModel
  };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(next, null, 2), 'utf-8');
  return next;
}

async function probeOllama(baseUrl: string): Promise<{ ok: boolean; models: string[] }> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${baseUrl}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { ok: false, models: [] };
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    return { ok: true, models: (data.models || []).map((m) => m.name) };
  } catch {
    return { ok: false, models: [] };
  }
}

export async function getAiStatus(): Promise<AiStatusResponse> {
  const cfg = readAiConfig();
  const ollama = await probeOllama(cfg.ollamaUrl || 'http://127.0.0.1:11434');
  const hasGeminiKey = Boolean(cfg.geminiApiKey);
  const hasGroqKey = Boolean(cfg.groqApiKey);

  let activeProvider: AiStatusResponse['activeProvider'] = 'NONE';
  let activeModel = '';

  const pick = (p: AiProviderType) => {
    if (p === 'GEMINI' && hasGeminiKey) {
      activeProvider = 'GEMINI';
      activeModel = cfg.geminiModel || 'gemini-2.0-flash';
    } else if (p === 'GROQ' && hasGroqKey) {
      activeProvider = 'GROQ';
      activeModel = cfg.groqModel || 'llama-3.3-70b-versatile';
    } else if (p === 'OLLAMA' && ollama.ok) {
      activeProvider = 'OLLAMA';
      activeModel = ollama.models.includes(cfg.ollamaModel || '')
        ? (cfg.ollamaModel as string)
        : ollama.models[0] || cfg.ollamaModel || 'qwen2.5:7b';
    }
  };

  if (cfg.provider === 'AUTO') {
    if (ollama.ok) pick('OLLAMA');
    else if (hasGeminiKey) pick('GEMINI');
    else if (hasGroqKey) pick('GROQ');
  } else {
    pick(cfg.provider);
  }

  return {
    realAiConnected: activeProvider !== 'NONE',
    activeProvider,
    activeModel,
    configuredProvider: cfg.provider,
    hasGeminiKey,
    hasGroqKey,
    ollamaAvailable: ollama.ok,
    ollamaModels: ollama.models,
    setupHint:
      activeProvider === 'NONE'
        ? 'Connect a FREE real AI key (Google Gemini free tier or Groq free tier) via the ⚙️ Settings button in chat, or install Ollama locally.'
        : undefined
  };
}

function buildSystemPrompt(advisory: TaxAdvisoryResponse): string {
  const summary = {
    taxYear: advisory.rulePack.taxYear,
    act: advisory.rulePack.actDisplay,
    recommendedRegime: advisory.recommendedRegime,
    savingsVsOtherRegime: advisory.taxSavingsVsOtherRegime,
    whyWinning: advisory.verdictReasons,
    newRegime: {
      grossTotalIncome: advisory.newRegime.grossTotalIncome,
      deductions: advisory.newRegime.totalDeductions,
      taxableIncome: advisory.newRegime.totalTaxableIncome,
      rebate87A: advisory.newRegime.rebate87A,
      totalTax: advisory.newRegime.totalTaxLiability,
      effectiveRate: advisory.newRegime.effectiveTaxRatePct,
      warnings: advisory.newRegime.warnings
    },
    oldRegime: {
      grossTotalIncome: advisory.oldRegime.grossTotalIncome,
      deductions: advisory.oldRegime.totalDeductions,
      taxableIncome: advisory.oldRegime.totalTaxableIncome,
      rebate87A: advisory.oldRegime.rebate87A,
      totalTax: advisory.oldRegime.totalTaxLiability,
      effectiveRate: advisory.oldRegime.effectiveTaxRatePct,
      warnings: advisory.oldRegime.warnings
    },
    hraToParents: {
      optimalAnnualRent: advisory.optimalHraToParentsAnnual,
      parentExtraTax: advisory.hraParentTaxImpact,
      netHouseholdSaving: advisory.hraParentHouseholdNetSaving
    },
    itrForm: advisory.compliance.recommendedItrForm,
    alerts: advisory.compliance.alerts,
    topTactics: advisory.recommendations.slice(0, 7).map((r) => ({
      title: r.title,
      regime: r.regime,
      householdNetSaving: r.householdNetSaving,
      cashOutflow: r.cashOutflow,
      scrutinyRisk: r.scrutinyRisk,
      citation2025: r.citation2025,
      citation1961: r.citation1961
    }))
  };

  return `You are a sharp, friendly, expert Indian Chartered Accountant / Tax Advisor AI for ${advisory.rulePack.taxYear} (${advisory.rulePack.actDisplay}).

STRICT RULES:
1. Use ONLY the exact rupee figures computed in the DETERMINISTIC TAX CONTEXT below — never invent or miscalculate numbers.
2. Answer naturally, conversationally, and concisely using clear bullet points and ₹ Indian formatting (e.g. ₹1,20,000).
3. Cover BOTH Old and New tax regimes clearly and cite Income-tax Act, 2025 & 1961 sections when relevant.
4. Only recommend LEGAL tax planning (never fake rent receipts, cash-back bogus political donations, or tax evasion). Clearly flag HIGH scrutiny items like 80GGC / Sec 137.
5. Remind user briefly that final filing should be verified on the official Income Tax portal.

DETERMINISTIC TAX CONTEXT:
${JSON.stringify(summary)}`;
}

export async function chatWithRealAi(
  messages: ChatMessage[],
  advisory: TaxAdvisoryResponse
): Promise<{
  answer: string;
  source: 'GEMINI' | 'GROQ' | 'OLLAMA' | 'FALLBACK_BOT';
  model: string;
  citations: string[];
}> {
  const cfg = readAiConfig();
  const status = await getAiStatus();
  const systemPrompt = buildSystemPrompt(advisory);
  const recent = messages.slice(-10);
  const latestUserQ = recent[recent.length - 1]?.content || '';

  // 1. Google Gemini Free API
  if (status.activeProvider === 'GEMINI' && cfg.geminiApiKey) {
    const model = status.activeModel || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.geminiApiKey)}`;
    const contents = recent.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.3, maxOutputTokens: 1024 }
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const answer = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!answer) throw new Error('Gemini returned an empty response.');
    return { answer, source: 'GEMINI', model, citations: [] };
  }

  // 2. Groq Free API (OpenAI-compatible)
  if (status.activeProvider === 'GROQ' && cfg.groqApiKey) {
    const model = status.activeModel || 'llama-3.3-70b-versatile';
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cfg.groqApiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...recent.map((m) => ({ role: m.role, content: m.content }))
        ],
        temperature: 0.3,
        max_tokens: 1024
      })
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Groq API error (${res.status}): ${errText.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const answer = json.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('Groq returned an empty response.');
    return { answer, source: 'GROQ', model, citations: [] };
  }

  // 3. Local Ollama LLM
  if (status.activeProvider === 'OLLAMA') {
    const model = status.activeModel || 'qwen2.5:7b';
    const res = await fetch(`${cfg.ollamaUrl || 'http://127.0.0.1:11434'}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          ...recent.map((m) => ({ role: m.role, content: m.content }))
        ]
      })
    });
    if (!res.ok) throw new Error(`Ollama API error (${res.status})`);
    const json = (await res.json()) as { message?: { content?: string } };
    const answer = json.message?.content?.trim();
    if (!answer) throw new Error('Ollama returned an empty response.');
    return { answer, source: 'OLLAMA', model, citations: [] };
  }

  // 4. Honest fallback when no real AI provider is connected yet
  const bot = answerWithDeterministicAdvisor(latestUserQ, advisory);
  return {
    answer: bot.answer,
    source: 'FALLBACK_BOT',
    model: 'Offline Rule Preview (Connect free Gemini / Groq / Ollama for real AI)',
    citations: bot.citations
  };
}
