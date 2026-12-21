# Auto-Updating Indian Tax Advisor

A **100% free, open-source, self-hosted** Indian Income Tax Advisor covering **both** the **Default New Tax Regime** and the **Old Tax Regime** across **ITR-1 to ITR-4** — with dual-act support for the **Income-tax Act, 2025** (Tax Year 2026–27) and legacy **Income-tax Act, 1961** (FY 2025–26).

## Features
- **Deterministic Dual-Regime Tax Engine (`decimal.js`)**: Exact rupee math with zero LLM hallucination — slabs, standard deduction, Section 87A rebate + marginal relief, **87A special-rate exclusion trap**, surcharge caps (15% / 25% / 37%), 4% H&E cess, House Property (2 self-occupied + let-out + ₹2L loss cap), Capital Gains (111A, 112A grandfathering, property indexation choice, 54/54EC/54F), PGBP (`44ADA`/`44AD`/`44AE`), IFOS (family pension, dividends, gifts, VDA/crypto & lottery 30%), loss set-off matrix, and AMT flag.
- **Legal Tax-Saving Tactics Playbook**: Ranks actionable strategies across **both** regimes — Employer NPS (`80CCD(2)` 14%), flexi-benefits, **genuine rent paid to parents for HRA** (*net household* tax calculation), `80C`/`123`, `80CCD(1B)`, `80D`/`126`, `80E`, `80G`, `80GGA`, **`80GGC`/`137` political party donations** (non-cash + ECI Sec 29A checklist + **HIGH scrutiny badge**), LTCG ₹1.25L harvesting, tax-loss harvesting, HUF/family splitting, and `44ADA` optimization.
- **Interactive What-If Simulator**: Real-time sliders + Recharts crossover chart comparing New vs. Old Regime as you tune deductions and rent.
- **Git-Versioned YAML Rule Packs**: `rules/TY_2026_27/tax_rules.yaml` and `rules/FY_2025_26/tax_rules.yaml` — readable, diffable, auditable.
- **Official Source Auto-Update Watcher**: `npm run watch:rules` polls `incometaxindia.gov.in`, `indiabudget.gov.in`, `incometax.gov.in`, and `eci.gov.in`, hashes snapshots, detects text/schema diffs, and writes a PR-ready markdown report (never silently mutates live rules!).
- **Optional Local-Only AI (Ollama)**: Plugs in cleanly if Ollama is running at `http://127.0.0.1:11434` — **zero cloud calls, zero paid APIs**, and the entire app works cleanly without AI installed.

## Tech Stack (Zero Paid Dependencies)
- **Frontend**: React 19 + Vite + TypeScript + Tailwind CSS + Recharts + Lucide
- **Backend**: Node.js 24 + TypeScript + Express + Zod + `decimal.js` + `js-yaml` + built-in `node:sqlite`
- **Tests**: Vitest golden test suite

## Quick Start (Windows PowerShell)
```powershell
cd "D:\1.WorkSpace\Software Projects\india-tax-advisor"
npm.cmd install
npm.cmd test
.\scripts\start.cmd
```
- Frontend UI: `http://localhost:5173`
- Backend API: `http://localhost:4000/api/health`

## Workflow for New Features & Tax Updates
1. Update `docs/PRD.md`
2. Update `rules/` YAML pack (or engine code) on a new branch
3. Add golden tests in `backend/tests/`
4. Run `npm.cmd test` and `npm.cmd run build`
5. Raise a PR using `.github/PULL_REQUEST_TEMPLATE/rule_update.md`

> **Disclaimer:** Educational & tax-planning aid only — not licensed Chartered Accountant (CA) advice or legal representation. Always verify high-scrutiny claims and final ITR filings with official Income Tax Department utilities or a qualified CA.
