import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, FileCheck2, Lock, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import type { AppUser } from '../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: { client_id: string; callback: (resp: { credential: string }) => void }) => void;
          renderButton: (el: HTMLElement, cfg: Record<string, unknown>) => void;
        };
      };
    };
  }
}

export function LoginScreen({ onLogin }: { onLogin: (user: AppUser) => void }) {
  const [googleClientId, setGoogleClientId] = useState<string | null>(null);
  const [showSetup, setShowSetup] = useState(false);
  const [localName, setLocalName] = useState('');
  const [localEmail, setLocalEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch('/api/auth/config')
      .then((r) => r.json())
      .then((d: { googleClientId: string | null }) => setGoogleClientId(d.googleClientId))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current || !window.google?.accounts?.id) return;
    window.google.accounts.id.initialize({
      client_id: googleClientId,
      callback: async ({ credential }) => {
        setBusy(true);
        setError(null);
        try {
          const res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Google Sign-In failed');
          onLogin(data.user as AppUser);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Google Sign-In failed');
        } finally {
          setBusy(false);
        }
      }
    });
    window.google.accounts.id.renderButton(googleBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 340,
      text: 'continue_with',
      shape: 'pill'
    });
  }, [googleClientId, onLogin]);

  const handleLocalLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localName.trim()) {
      setError('Please enter your name to start.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/local', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: localName.trim(), email: localEmail.trim() })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not sign in.');
      onLogin(data.user as AppUser);
    } catch {
      setError('Could not reach local backend on :4000. Make sure servers are running.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-white to-slate-50 px-4 py-12">
      <div className="mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Self-Hosted • Income-tax Act, 2025 & 1961
          </div>

          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Smart <span className="text-emerald-600">Indian Tax Advisor</span>
          </h1>

          <p className="text-base leading-relaxed text-slate-600">
            Upload your payslips or Form 16, answer simple questions <strong>one at a time</strong>, and immediately see <strong>which tax regime saves you money and why</strong> — backed by a real AI advisor chat.
          </p>

          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { icon: FileCheck2, title: 'Multi-Payslip', desc: 'Upload 1–12 PDFs accurately' },
              { icon: Sparkles, title: '1-by-1 Guide', desc: 'Calm, simple questions' },
              { icon: Lock, title: '100% Private', desc: 'Stored locally on D:\\' }
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <Icon className="mb-2 h-5 w-5 text-emerald-600" />
                  <p className="text-xs font-bold text-slate-900">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-emerald-950/5 sm:p-8 lg:col-span-6">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-600 text-xl font-black text-white shadow-sm">
              ₹
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Sign in to start</h2>
              <p className="text-xs text-slate-500">Your tax plan & chat stay inside your local profile.</p>
            </div>
          </div>

          {googleClientId ? (
            <div className="flex flex-col items-center py-2">
              <div ref={googleBtnRef} />
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-sm font-bold text-slate-800 shadow-sm">
                    G
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900">Continue with Google</p>
                    <p className="text-[11px] text-slate-500">Add free Google Client ID in `backend/.env`</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSetup(!showSetup)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  Setup {showSetup ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                </button>
              </div>
              {showSetup && (
                <ol className="mt-3 list-decimal space-y-1.5 border-t border-emerald-200 pt-3 pl-4 text-[11px] text-slate-700">
                  <li>Open Google Cloud Console → APIs & Services → Credentials (free).</li>
                  <li>Create an <strong>OAuth 2.0 Client ID</strong> (Web application).</li>
                  <li>Add <code className="rounded bg-white px-1 text-emerald-700">http://localhost:5173</code> as Authorized Origin.</li>
                  <li>Set <code className="rounded bg-white px-1 text-emerald-700">GOOGLE_CLIENT_ID=...</code> in <code className="rounded bg-white px-1 text-emerald-700">backend/.env</code> & restart.</li>
                </ol>
              )}
            </div>
          )}

          <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            OR CONTINUE LOCALLY
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <form onSubmit={handleLocalLogin} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Your Name</label>
              <input
                type="text"
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                placeholder="e.g., Santosh"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Email (optional)</label>
              <input
                type="email"
                value={localEmail}
                onChange={(e) => setLocalEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" />
              {busy ? 'Opening workspace...' : 'Start My Tax Advisor'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
