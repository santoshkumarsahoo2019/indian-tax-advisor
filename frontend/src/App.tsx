import { useEffect, useState } from 'react';
import {
  BarChart3,
  Download,
  Lightbulb,
  LogOut,
  PencilLine,
  Printer,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  User as UserIcon
} from 'lucide-react';
import { EMPTY_PROFILE } from './lib/defaults';
import type { AppUser, TaxAdvisoryResponse, TaxpayerProfile } from './types';
import { LoginScreen } from './components/LoginScreen';
import { AdvisorWizard } from './components/AdvisorWizard';
import { ResultsDashboard } from './components/ResultsDashboard';
import { ActionPlanView } from './components/ActionPlanView';
import { SimulatorView } from './components/SimulatorView';
import { ComplianceAndAiView } from './components/ComplianceAndAiView';
import { ChatAdvisorDrawer } from './components/ChatAdvisorDrawer';

type Tab = 'plan' | 'dashboard' | 'simulator' | 'wizard' | 'compliance';

const storageKey = (userId: string) => `india_tax_advisor_v3_${userId}`;

export default function App() {
  const [user, setUser] = useState<AppUser | null>(() => {
    try {
      const raw = localStorage.getItem('india_tax_advisor_user');
      return raw ? (JSON.parse(raw) as AppUser) : null;
    } catch {
      return null;
    }
  });

  const [profile, setProfile] = useState<TaxpayerProfile>(EMPTY_PROFILE);
  const [onboardingComplete, setOnboardingComplete] = useState(false);
  const [wizardIndex, setWizardIndex] = useState(0);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [hydratedForUser, setHydratedForUser] = useState<string | null>(null);
  const [advisory, setAdvisory] = useState<TaxAdvisoryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('plan');
  const [saveState, setSaveState] = useState<'IDLE' | 'SAVING' | 'SAVED'>('IDLE');
  const [chatOpen, setChatOpen] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState<string | null>(null);

  // Restore newest saved state (comparing localStorage vs backend disk!)
  useEffect(() => {
    if (!user) {
      setHydratedForUser(null);
      return;
    }
    localStorage.setItem('india_tax_advisor_user', JSON.stringify(user));

    let localSnap: {
      profile: TaxpayerProfile;
      onboardingComplete: boolean;
      wizardIndex?: number;
      appliedIds: string[];
      updatedAt?: string;
    } | null = null;

    const localRaw = localStorage.getItem(storageKey(user.id));
    if (localRaw) {
      try {
        localSnap = JSON.parse(localRaw);
      } catch {
        localSnap = null;
      }
    }

    fetch(`/api/profiles?userId=${encodeURIComponent(user.id)}`)
      .then((r) => r.json())
      .then((d: { profiles?: Array<{ profile: TaxpayerProfile; onboardingComplete?: boolean; wizardIndex?: number; appliedTacticIds?: string[]; updatedAt?: string }> }) => {
        const disk = d.profiles?.[0] || null;
        const diskTime = disk?.updatedAt ? new Date(disk.updatedAt).getTime() : 0;
        const localTime = localSnap?.updatedAt ? new Date(localSnap.updatedAt).getTime() : 0;

        if (disk && diskTime >= localTime) {
          setProfile(disk.profile);
          setOnboardingComplete(Boolean(disk.onboardingComplete));
          setWizardIndex(disk.wizardIndex ?? 0);
          setAppliedIds(disk.appliedTacticIds || []);
        } else if (localSnap) {
          setProfile(localSnap.profile);
          setOnboardingComplete(Boolean(localSnap.onboardingComplete));
          setWizardIndex(localSnap.wizardIndex ?? 0);
          setAppliedIds(localSnap.appliedIds || []);
        } else {
          setProfile({ ...EMPTY_PROFILE, profileName: `${user.name}'s Tax Plan` });
          setOnboardingComplete(false);
          setWizardIndex(0);
          setAppliedIds([]);
        }
        setHydratedForUser(user.id);
      })
      .catch(() => {
        if (localSnap) {
          setProfile(localSnap.profile);
          setOnboardingComplete(Boolean(localSnap.onboardingComplete));
          setWizardIndex(localSnap.wizardIndex ?? 0);
          setAppliedIds(localSnap.appliedIds || []);
        } else {
          setProfile({ ...EMPTY_PROFILE, profileName: `${user.name}'s Tax Plan` });
          setOnboardingComplete(false);
          setWizardIndex(0);
        }
        setHydratedForUser(user.id);
      });
  }, [user]);

  // Auto-save EVERYTHING user enters (instant localStorage + debounced disk save on D:\!)
  useEffect(() => {
    if (!user || hydratedForUser !== user.id) return;
    const nowIso = new Date().toISOString();
    localStorage.setItem(
      storageKey(user.id),
      JSON.stringify({ profile, onboardingComplete, wizardIndex, appliedIds, updatedAt: nowIso })
    );
    setSaveState('SAVING');

    const controller = new AbortController();
    const calcTimer = setTimeout(async () => {
      try {
        const res = await fetch('/api/calculate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ profile, appliedTacticIds: appliedIds }),
          signal: controller.signal
        });
        if (!res.ok) throw new Error(`API error ${res.status}`);
        const data = (await res.json()) as TaxAdvisoryResponse;
        setAdvisory(data);
        setError(null);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Backend API not reachable on :4000 — start it with `scripts\\start.cmd`.');
        }
      }
    }, 150);

    const saveTimer = setTimeout(async () => {
      try {
        await fetch('/api/profiles', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: `main_${user.id}`,
            userId: user.id,
            name: profile.profileName || `${user.name}'s Tax Plan`,
            onboardingComplete,
            wizardIndex,
            appliedTacticIds: appliedIds,
            profile
          }),
          signal: controller.signal
        });
        setSaveState('SAVED');
      } catch {
        setSaveState('SAVED');
      }
    }, 500);

    return () => {
      clearTimeout(calcTimer);
      clearTimeout(saveTimer);
      controller.abort();
    };
  }, [user, hydratedForUser, profile, onboardingComplete, wizardIndex, appliedIds]);

  const persistToBackend = async (completeFlag = onboardingComplete) => {
    if (!user) return;
    setSaveState('SAVING');
    try {
      await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: `main_${user.id}`,
          userId: user.id,
          name: profile.profileName || `${user.name}'s Tax Plan`,
          onboardingComplete: completeFlag,
          wizardIndex,
          appliedTacticIds: appliedIds,
          profile
        })
      });
      setSaveState('SAVED');
    } catch {
      setSaveState('SAVED');
    }
  };

  const handleCompleteWizard = async () => {
    setOnboardingComplete(true);
    setTab('plan');
    await persistToBackend(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleApplied = (id: string) => {
    setAppliedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAskAdvisor = (prompt: string) => {
    setExternalPrompt(prompt);
    setChatOpen(true);
  };

  const handleSignOut = () => {
    localStorage.removeItem('india_tax_advisor_user');
    setUser(null);
    setOnboardingComplete(false);
    setAdvisory(null);
    setChatOpen(false);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ user, profile, appliedIds, advisory }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `india-tax-plan-${profile.taxYearKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) return <LoginScreen onLogin={setUser} />;

  const firstName = user.name.split(' ')[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-lg font-black text-white shadow-sm">
              ₹
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-slate-900">India Tax Advisor</h1>
              <p className="text-[11px] font-medium text-emerald-700">
                {profile.taxYearKey === 'TY_2026_27' ? 'TY 2026–27 • Income-tax Act, 2025' : 'FY 2025–26 • Income-tax Act, 1961'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {saveState !== 'IDLE' && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                {saveState === 'SAVING' ? 'Saving...' : 'Saved ✓'}
              </span>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              {user.picture ? (
                <img src={user.picture} alt="" className="h-4 w-4 rounded-full" />
              ) : (
                <UserIcon className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>{firstName}</span>
            </div>

            {onboardingComplete && (
              <>
                <button
                  onClick={() => persistToBackend()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Save className="h-3.5 w-3.5 text-emerald-600" /> Save
                </button>
                <button
                  onClick={exportJson}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> JSON
                </button>
                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Printer className="h-3.5 w-3.5" /> Print PDF
                </button>
              </>
            )}

            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-500 hover:border-rose-200 hover:text-rose-600"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {onboardingComplete && (
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
            {([
              { id: 'plan', label: 'Verdict & Action Plan', icon: Lightbulb },
              { id: 'dashboard', label: 'Full Analysis', icon: BarChart3 },
              { id: 'simulator', label: 'What-If Simulator', icon: SlidersHorizontal },
              { id: 'wizard', label: 'Edit Answers / Payslip', icon: PencilLine },
              { id: 'compliance', label: 'Compliance & Updates', icon: ShieldCheck }
            ] as const).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    tab === item.id
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            {error}
          </div>
        )}

        {!onboardingComplete || tab === 'wizard' ? (
          <AdvisorWizard
            userName={firstName}
            profile={profile}
            advisory={advisory}
            appliedIds={appliedIds}
            wizardIndex={wizardIndex}
            onWizardIndexChange={setWizardIndex}
            onToggleApplied={handleToggleApplied}
            onChange={setProfile}
            onComplete={handleCompleteWizard}
          />
        ) : (
          <>
            {advisory && tab === 'plan' && (
              <ActionPlanView
                userName={firstName}
                advisory={advisory}
                appliedIds={appliedIds}
                onToggleApplied={handleToggleApplied}
                onAskAdvisor={handleAskAdvisor}
              />
            )}
            {advisory && tab === 'dashboard' && <ResultsDashboard advisory={advisory} />}
            {advisory && tab === 'simulator' && (
              <SimulatorView profile={profile} advisory={advisory} onChange={setProfile} />
            )}
            {advisory && tab === 'compliance' && <ComplianceAndAiView advisory={advisory} />}
          </>
        )}
      </main>

      <ChatAdvisorDrawer
        open={chatOpen}
        onOpen={() => setChatOpen(true)}
        onClose={() => setChatOpen(false)}
        profile={profile}
        externalPrompt={externalPrompt}
        onClearExternalPrompt={() => setExternalPrompt(null)}
      />

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-[11px] text-slate-500">
        Educational & self-hosted tax planning advisor — not licensed CA advice. All data stays locally on your PC.
      </footer>
    </div>
  );
}
