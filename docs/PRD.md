# Product Requirements Document (PRD): Auto-Updating Indian Tax Advisor (v3.0)

| Field | Details |
| :--- | :--- |
| **Document Status** | v3.0 — Full Guided Advisor Application Edition |
| **Date** | December 21, 2026 |
| **Deployment Model** | **Self-Hosted / Local-First** (`D:\1.WorkSpace\Software Projects\india-tax-advisor`) |
| **Tech Stack** | **100% Free & Open Source** — React + Vite + TypeScript + Tailwind + Recharts + Node.js 24 + Express + `decimal.js` + YAML Rules + `pdf-parse` + optional local **Ollama** |
| **Tax Law Baseline** | **Income-tax Act, 2025** (TY 2026–27) + Legacy **Income-tax Act, 1961** (FY 2025–26) |
| **Change Workflow** | Update `docs/PRD.md` → Implement + Golden Tests → Git PR |

---

## 1. Product Shift: From "Basic Dashboard" to a True Tax Advisor Application

Version 2.x proved the deterministic calculation engine works (`19/19` golden tests), **but its UI behaved like a static dashboard**. Version 3.0 redesigns the entire product experience into a **true end-to-end guided advisor application**:

```mermaid
flowchart LR
    A["1. Login (Google Sign-In / Local Profile)"] --> B["2. Upload Payslip / Form 16 (PDF or Text)"]
    B --> C["3. Guided 6-Step Advisor Interview"]
    C --> D["4. Personalized Analysis & Dashboard"]
    D --> E["5. Interactive Action Plan (Apply Tactics)"]
    E --> F["6. Persistent AI Advisor Chat (Anytime)"]
```

Users **never** land on a confusing dashboard of hardcoded numbers first — the app authenticates them, learns their actual salary/payslip/investments/family/goals through an intuitive interview, and **then** unlocks a tailored tax plan, action checklist, simulator, and interactive AI chat advisor.

---

## 2. New v3.0 Core Application Requirements

### FR-AUTH: Google Sign-In & Per-User Local Workspace
- **First screen is always Authentication** (unless an active session exists).
- **Primary Method — Continue with Google** using official **Google Identity Services (GIS)** (100% free, zero paid auth SaaS).
  - Backend verifies Google ID token via Google's official tokeninfo/JWKS verification when `GOOGLE_CLIENT_ID` is configured in `.env`.
  - Stores user identity (`email`, `name`, `picture`, `sub`) locally in `backend/data/users/` — **each user gets isolated saved profiles & chat history**.
- **Self-Hosted Setup Experience**:
  - Includes a built-in *"Configure free Google Client ID (1 min)"* collapsible guide right on the login card.
  - Provides **"Continue with Local Account (Offline)"** fallback so the user can sign in with their name/email locally immediately even before creating Google Cloud OAuth credentials.
- **Sign Out & Delete My Data**: Header user menu lets users switch accounts, sign out, re-run the advisor wizard, export JSON, or delete their local data (DPDP Act 2023 hygiene).

### FR-INGEST: Payslip & Form 16 Upload + Smart Field Extraction
- Dedicated step inside the onboarding wizard (and accessible anytime later) supporting:
  - **PDF upload** (`Form 16`, monthly/annual **Payslip**) parsed locally on the backend using free open-source **`pdf-parse`** (zero cloud upload!).
  - **Paste Payslip Text** option (copy/paste from HR portal or salary email).
  - **Manual Skip** option for users without a payslip handy.
- **Extracted Fields** (auto-multiplied ×12 if user indicates *Monthly Payslip*!):
  - Basic Salary, DA, HRA, Special Allowance, Bonus/Variable, LTA, Employer EPF, Employee EPF, Employer NPS, Professional Tax, Income Tax/TDS deducted.
- **Mandatory User Review & Confirm UI**: Highlights detected values with confidence badges (`Extracted` vs `Manual`) so the user verifies and tweaks every rupee before continuing.

### FR-WIZARD: Guided 6-Step Advisor Interview (Not a Dense Form!)
A warm, conversational, progress-tracked step-by-step wizard asking plain-English questions (with smart conditional follow-ups — never overwhelming users with irrelevant fields):

1. **About You & Filing Context** — Tax Year (`TY 2026–27` / `FY 2025–26`), age band, city (metro vs non-metro), residency (`ROR`/`RNOR`/`NR`), employer type (private/govt), belated return / Form 10-IEA business switchback flags.
2. **Salary & Payslip Import** — Upload PDF payslip / paste text / enter salary components, flexi-benefits, perquisites, employer NPS (`80CCD(2)`), family pension, arrears relief (`89(1)`).
3. **Family, Living Situation & Home** — *Do you live with parents in their own house?* → unfolds parent age, joint ownership, parent's income slab, rental agreement/bank trail/PAN checklist. *Do you own a home or pay a home loan / rent?* → SOP (up to 2) vs let-out rent, municipal taxes, interest, pre-construction interest.
4. **Investments, Insurance, Loans & Donations** — **Itemized `80C`/`123` breakdown** (EPF, PPF, ELSS, SSY, LIC/Term, Kids Tuition, Home Loan Principal, 5-yr FD), NPS `80CCD(1B)`, Health Insurance `80D`/`126` (self + parents + preventive + uninsured senior medical), Education Loan `80E`, Disability (`80DD`/`80DDB`/`80U`), Charities (`80G`/`80GGA`), and **Political Party Donation (`80GGC`/`Sec 137`)** with explicit non-cash + Sec 29A verification questions.
5. **Other Income: Stocks, Crypto, Freelance & Foreign** — Equity STCG (`111A`), LTCG (`112A`), Property sale (with pre-Jul-2024 indexation check + `54`/`54EC`/`54F`), Freelance/`44ADA`/`44AD`/F&O/Intraday, FD/Savings/Dividends, Crypto/VDA, Lottery/Gaming, Agricultural income, Foreign RSUs/Assets (`Schedule FA`).
6. **Tax-Saving Goals & Risk Comfort** — How much spare cash can you invest/set aside before March 31? Liquidity preference (`High` / `Balanced` / `Long-term OK`)? Comfort level with high-scrutiny legal tactics (`Low only` / `Low + Medium` / `All legal tactics incl. 80GGC`)? Taxes already paid (TDS/TCS/Advance Tax).

Clicking **"Build My Tax Plan →"** transitions smoothly to the personalized Advisor Dashboard! Users can click **"Re-run Interview"** or edit any step anytime.

### FR-ADVISOR-UX: Intuitive Analysis, Action Plan & "Apply This Tactic" Experience
- **Hero Personalized Summary**: *"Hi {Name}, you can legally save **₹X** more by switching to **{Regime}** and completing **N** actions below."* (Shows `Current Estimated Tax` → `After Recommended Tactics` → `Net Take-Home Gain`!)
- **Interactive Action Plan Cards ("What Should I Do?")**:
  - Plain-English **Step-by-Step "How to Execute"** guides (e.g., *How to set up rent to parents legally in 4 steps*, *How to ask HR for 14% Employer NPS*, *How to verify Sec 29A registration on eci.gov.in*).
  - **"Apply to My Plan" Interactive Toggle** on every tactic card → checking tactics live-recalculates a sticky **Projected Savings Bar** showing your exact **Before vs. After** tax, **New vs. Old Regime** winner, **Cash Required**, and **Parent Tax Offset**!
  - Filters: `Recommended For You`, `Zero Cash Outflow`, `New Regime Allowed`, `Old Regime Only`, `High Scrutiny`.
  - Clear visual badges: `LOW` / `MEDIUM` / `HIGH` scrutiny risk, lock-in period, deadline, proof checklist, and dual-act legal citations (`2025 Act` + `1961 Act`).
- **Deep Dive Tabs** (unlocked after onboarding):
  - **Overview & Analysis** (Dual-Regime comparison, Breakdown Chart, Crossover Curve, Audit Trail)
  - **Tax-Saving Action Plan** (Interactive Apply-This-Tactic Advisor)
  - **What-If Simulator** (Live sliders)
  - **Edit My Interview** (Jump back to any of the 6 wizard steps)
  - **Compliance & Rule Updates** (`ITR-1..4` selector, Schedule AL/FA/GST alerts, Advance Tax dates, Live Official Rule Watcher)

### FR-CHAT: Persistent Integrated AI Tax Advisor Chatbot
- Floating **"Ask Tax Advisor"** button accessible from **EVERY screen** (opens a crisp slide-over chat drawer).
- **Zero-Cost Dual Engine**:
  1. **Local Ollama LLM (`http://127.0.0.1:11434`)** when installed/running — conversational explanations grounded strictly in the user's deterministic tax JSON & Income-tax Act 2025/1961 citations (never invents numbers, zero data leaves the PC).
  2. **Smart Grounded Advisor Engine (Built-In Fallback)** — works **100% out of the box even without Ollama installed!** Understands user questions about *their own tax*, *HRA to parents*, *Old vs New regime*, *80C/80D/NPS*, *80GGC/political donations*, *capital gains/87A trap*, *crypto/VDA*, *44ADA/freelance*, *ITR form*, *deadlines*, *foreign assets/RSUs*, and responds with **exact rupees from their profile + statutory citations + action links**!
- Always displays a transparent badge: `Ollama Local AI` or `Deterministic Advisor Bot (Offline)`.
- Includes one-click **Suggested Quick Prompts** (e.g., *"Why did you pick this regime?"*, *"How much rent should I pay my parents?"*, *"Is political donation safe?"*, *"How do I save ₹50k more?"*).
- Never suggests illegal evasion (refuses fake receipts or cash-back schemes clearly).

---

## 3. Complete Tax Engine Coverage (Carried Over From v2.1)
All v2.1 deterministic tax rules remain intact and verified (`19/19` Vitest golden tests):
- Both **Default New Tax Regime** and **Old Tax Regime** across **TY 2026–27 (Income-tax Act, 2025)** and **FY 2025–26 (Income-tax Act, 1961)**.
- All 5 heads of income, Chapter VI-A deductions (`80C`–`80U` + `80GGC`/`Sec 137`), `87A` rebate + marginal relief + **special-rate exclusion trap**, surcharge caps (`15%`/`25%`/`37%`), loss set-off matrix, 2 self-occupied HP rule, pre-Jul-2024 property indexation choice, `44ADA`/`44AD`, agricultural income partial integration, `ITR-1..4` selector, Schedule AL/FA/GST alerts, and Form 10-IEA / belated return bars.
- Official portal auto-update watcher (`incometaxindia.gov.in`, `incometax.gov.in`, `indiabudget.gov.in`, `eci.gov.in`) generating PR markdown drafts (never mutating live rules silently).

---

## 4. Non-Functional Requirements
- **Privacy First (DPDP Act 2023):** Payslip PDFs are parsed in memory locally and never stored externally or sent to paid clouds; all user data lives strictly on `D:\1.WorkSpace\Software Projects\india-tax-advisor\backend\data\` (gitignored).
- **Zero Paid Services:** Free GIS Google Sign-In, local PDF parser, local storage, optional free Ollama AI.
## 5. v3.1 & v3.2 Refinements
- **Theme**: Clean, high-trust **White & Emerald Green** theme (`#ffffff` / `#f8fafc` surfaces, `#059669` primary accents, `#0f172a` typography).
- **One Input at a Time + Inline Field Q&A Chat**: Conversational wizard showing one focused question per screen, with an **inline Q&A chat right under every input field** answering *What is this?*, *Why do you need it?*, *Where do I find it on my payslip?*, and *Examples* — **with ZERO API key prompts required in the UI**.
- **Pre-Verdict Tactic Selection Step**: Before showing the final recommendation, the advisor asks **which legal tactics you can realistically apply** (showing exact tax impact and step-by-step **How to Avail** instructions right there).
- **True Deterministic Recalculation on Tactic Apply**: Selecting or toggling tactics runs the real backend tax engine on a modified profile clone — recalculating **recommended regime**, **exact slabs/rebate/surcharge/cess**, **`regimeFlipped`**, **`verdictReasons`**, **`breakEvenDeductionsNeeded`**, charts, and **baseline vs. optimized delta**.
- **Zero API Key Nagging**: Core contextual & advisor chat works 100% out of the box locally with zero user configuration. (Optional local Ollama or `.env` server LLM still supported quietly in backend.)
- **Fixed Multi-Payslip Annual Calculation**: Prevents double-counting `Basic`, skips `YTD`/`PF on Basic`/`Gratuity`/summary rows, keeps **One-Time Bonus** exact (never ×12!), displays exact annual gross formula breakdown, and cleanly resets stale values on re-upload.
