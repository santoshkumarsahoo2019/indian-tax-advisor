import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { z } from 'zod';
import { TaxpayerProfileSchema } from './engine/types.js';
import { listAvailableRulePacks, loadRulePack } from './engine/ruleLoader.js';
import { evaluateTaxAdvisory } from './engine/optimizer.js';
import {
  deleteProfile,
  deleteUserData,
  listSavedProfiles,
  listWatcherEvents,
  saveProfile
} from './db/localStore.js';
import {
  chatWithRealAi,
  getAiStatus,
  readAiConfig,
  saveAiConfig,
  type ChatMessage
} from './ai/aiService.js';
import { answerFieldQuestion, FIELD_GUIDES } from './ai/advisorBot.js';
import { runRuleSourceCheck } from './watcher/ruleWatcher.js';
import { getGoogleClientId, signInLocalUser, verifyGoogleCredential } from './auth/authService.js';
import { parseMultiplePayslipPdfs, parsePayslipText } from './parsers/payslipParser.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.use(cors());
app.use(express.json({ limit: '4mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'india-tax-advisor-backend',
    timestamp: new Date().toISOString(),
    rulePacks: listAvailableRulePacks()
  });
});

// ----- AUTH (Google GIS + Offline Local Profile) -----
app.get('/api/auth/config', (_req, res) => {
  const clientId = getGoogleClientId();
  res.json({
    googleEnabled: Boolean(clientId),
    googleClientId: clientId || null
  });
});

app.post('/api/auth/google', async (req, res) => {
  const parsed = z.object({ credential: z.string().min(10) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Missing Google ID token credential.' });
    return;
  }
  try {
    const user = await verifyGoogleCredential(parsed.data.credential);
    res.json({ user });
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Google login failed.' });
  }
});

app.post('/api/auth/local', (req, res) => {
  const parsed = z.object({
    name: z.string().min(1).max(80),
    email: z.string().email().optional().or(z.literal(''))
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid name.' });
    return;
  }
  const user = signInLocalUser(parsed.data.name, parsed.data.email || undefined);
  res.json({ user });
});

app.delete('/api/users/:userId/data', (req, res) => {
  const count = deleteUserData(req.params.userId);
  res.json({ deletedProfiles: count });
});

// ----- RULES & CALCULATION -----
app.get('/api/rules', (_req, res) => {
  res.json({ rulePacks: listAvailableRulePacks() });
});

app.post('/api/calculate', (req, res) => {
  // Supports either raw profile OR { profile, appliedTacticIds }
  const isWrapped = req.body && typeof req.body === 'object' && 'profile' in req.body;
  const rawProfile = isWrapped ? req.body.profile : req.body;
  const appliedTacticIds =
    isWrapped && Array.isArray(req.body.appliedTacticIds)
      ? req.body.appliedTacticIds.filter((x: unknown): x is string => typeof x === 'string')
      : [];

  const parsed = TaxpayerProfileSchema.safeParse(rawProfile);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid taxpayer profile', details: parsed.error.flatten() });
    return;
  }
  const pack = loadRulePack(parsed.data.taxYearKey);
  const result = evaluateTaxAdvisory(parsed.data, pack, appliedTacticIds);
  res.json(result);
});

app.get('/api/ai/field-guide/:fieldId', (req, res) => {
  const guide = FIELD_GUIDES[req.params.fieldId];
  res.json({ guide: guide || null });
});

app.post('/api/ai/field-help', (req, res) => {
  const schema = z.object({
    fieldId: z.string().min(1),
    question: z.string().min(1).max(1000),
    profile: TaxpayerProfileSchema.optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid field-help request' });
    return;
  }
  let advisory;
  if (parsed.data.profile) {
    const pack = loadRulePack(parsed.data.profile.taxYearKey);
    advisory = evaluateTaxAdvisory(parsed.data.profile, pack);
  }
  res.json(answerFieldQuestion(parsed.data.fieldId, parsed.data.question, advisory));
});

// ----- PAYSLIP / FORM 16 PARSER (MULTIPLE PDFs + TEXT, 100% LOCAL IN-MEMORY) -----
app.post('/api/parse-payslip', upload.array('files', 12), async (req, res) => {
  const periodParam =
    req.body?.period === 'ANNUAL' ? 'ANNUAL' : req.body?.period === 'MONTHLY' ? 'MONTHLY' : undefined;
  const aggParam =
    req.body?.aggregationMode === 'SUM_EXACT'
      ? 'SUM_EXACT'
      : req.body?.aggregationMode === 'ANNUALIZE_TO_12'
        ? 'ANNUALIZE_TO_12'
        : undefined;
  const password = typeof req.body?.password === 'string' && req.body.password.trim()
    ? req.body.password.trim()
    : undefined;

  try {
    const uploadedFiles = Array.isArray(req.files) ? req.files : [];
    if (uploadedFiles.length > 0) {
      const result = await parseMultiplePayslipPdfs(uploadedFiles, {
        period: periodParam,
        aggregationMode: aggParam,
        password
      });
      res.json(result);
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text : '';
    if (!text.trim()) {
      res.status(400).json({ error: 'Upload one or more PDF payslips / Form 16, or paste payslip text.' });
      return;
    }
    res.json(parsePayslipText(text, periodParam));
  } catch (err) {
    res.status(422).json({
      error: err instanceof Error ? err.message : 'Could not parse payslip PDF.'
    });
  }
});

// ----- PROFILES (SCOPED BY USER) -----
app.get('/api/profiles', (req, res) => {
  const userId = typeof req.query.userId === 'string' ? req.query.userId : undefined;
  res.json({ profiles: listSavedProfiles(userId) });
});

app.post('/api/profiles', (req, res) => {
  const schema = z.object({
    id: z.string().optional(),
    userId: z.string().optional(),
    name: z.string().min(1),
    onboardingComplete: z.boolean().optional(),
    wizardIndex: z.number().int().min(0).optional(),
    appliedTacticIds: z.array(z.string()).optional(),
    profile: TaxpayerProfileSchema
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid payload', details: parsed.error.flatten() });
    return;
  }
  const id = parsed.data.id || crypto.randomUUID();
  const saved = saveProfile(id, parsed.data.name, parsed.data.profile, {
    userId: parsed.data.userId,
    onboardingComplete: parsed.data.onboardingComplete,
    wizardIndex: parsed.data.wizardIndex,
    appliedTacticIds: parsed.data.appliedTacticIds
  });
  res.status(201).json(saved);
});

app.delete('/api/profiles/:id', (req, res) => {
  const deleted = deleteProfile(req.params.id);
  res.json({ deleted });
});

// ----- WATCHER -----
app.get('/api/watcher/status', (_req, res) => {
  res.json({ events: listWatcherEvents() });
});

app.post('/api/watcher/run', async (_req, res) => {
  const result = await runRuleSourceCheck();
  res.json(result);
});

// ----- REAL MULTI-TURN AI CHAT ADVISOR (Gemini Free / Groq Free / Ollama Local) -----
app.get('/api/ai/status', async (_req, res) => {
  res.json(await getAiStatus());
});

app.get('/api/ai/config', (_req, res) => {
  const cfg = readAiConfig();
  res.json({
    provider: cfg.provider,
    geminiModel: cfg.geminiModel,
    groqModel: cfg.groqModel,
    ollamaUrl: cfg.ollamaUrl,
    ollamaModel: cfg.ollamaModel,
    hasGeminiKey: Boolean(cfg.geminiApiKey),
    hasGroqKey: Boolean(cfg.groqApiKey)
  });
});

app.post('/api/ai/config', async (req, res) => {
  const schema = z.object({
    provider: z.enum(['AUTO', 'GEMINI', 'GROQ', 'OLLAMA']).optional(),
    geminiApiKey: z.string().optional(),
    geminiModel: z.string().optional(),
    groqApiKey: z.string().optional(),
    groqModel: z.string().optional(),
    ollamaUrl: z.string().optional(),
    ollamaModel: z.string().optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid AI config', details: parsed.error.flatten() });
    return;
  }
  saveAiConfig(parsed.data);
  res.json({ status: await getAiStatus() });
});

app.post('/api/ai/ask', async (req, res) => {
  const schema = z.object({
    question: z.string().min(1).max(2000).optional(),
    messages: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string().min(1).max(4000)
        })
      )
      .optional(),
    profile: TaxpayerProfileSchema
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid AI request', details: parsed.error.flatten() });
    return;
  }
  const conversation: ChatMessage[] =
    parsed.data.messages && parsed.data.messages.length > 0
      ? parsed.data.messages
      : parsed.data.question
        ? [{ role: 'user', content: parsed.data.question }]
        : [];
  if (conversation.length === 0) {
    res.status(400).json({ error: 'Missing question or messages.' });
    return;
  }

  const pack = loadRulePack(parsed.data.profile.taxYearKey);
  const advisory = evaluateTaxAdvisory(parsed.data.profile, pack);

  try {
    const reply = await chatWithRealAi(conversation, advisory);
    res.json(reply);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'AI provider request failed.'
    });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`India Tax Advisor API running locally at http://127.0.0.1:${PORT}`);
});
