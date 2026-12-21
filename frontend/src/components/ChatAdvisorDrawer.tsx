import { useEffect, useRef, useState } from 'react';
import { Bot, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import type { TaxpayerProfile } from '../types';

interface ChatMsg {
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
}

const QUICK_PROMPTS = [
  'Why did this regime win for me?',
  'How much rent should I pay my parents?',
  'How can I avail Employer NPS (14%)?',
  'Is political donation (80GGC) worth the risk?',
  'Which ITR form should I file?'
];

export function ChatAdvisorDrawer({
  open,
  onClose,
  onOpen,
  profile,
  externalPrompt,
  onClearExternalPrompt
}: {
  open: boolean;
  onClose: () => void;
  onOpen: () => void;
  profile: TaxpayerProfile;
  externalPrompt: string | null;
  onClearExternalPrompt: () => void;
}) {
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content:
        "Hi! I'm your **India Tax Advisor**. Ask me anything about your **New vs Old Regime**, **HRA to parents**, **Employer NPS**, **80C / 80D / 80GGC**, **capital gains**, or **how to avail any tactic**."
    }
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const sendMessage = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const nextHistory: ChatMsg[] = [...messages, { role: 'user', content: q }];
    setMessages(nextHistory);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch('/api/ai/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content }))
        })
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          content: data.answer || data.error || 'Could not answer right now.',
          citations: data.citations
        }
      ]);
    } catch {
      setMessages((m) => [...m, { role: 'assistant', content: 'Could not reach local advisor backend.' }]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (externalPrompt && open) {
      sendMessage(externalPrompt);
      onClearExternalPrompt();
    }
  }, [externalPrompt, open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  const renderText = (txt: string) =>
    txt.split('\n').map((line, i) => (
      <p key={i} className="min-h-[0.55rem]">
        {line.split(/(\*\*.*?\*\*)/g).map((part, j) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={j} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          )
        )}
      </p>
    ));

  if (!open) {
    return (
      <button
        onClick={onOpen}
        className="no-print fixed right-5 bottom-5 z-40 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-xl shadow-emerald-900/20 transition hover:scale-105 hover:bg-emerald-700"
      >
        <MessageSquare className="h-4 w-4" /> Ask Tax Advisor
      </button>
    );
  }

  return (
    <aside className="no-print fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-50/70 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">Tax Advisor Chat</p>
            <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
              <Sparkles className="h-2.5 w-2.5" /> Grounded in your exact tax numbers
            </p>
          </div>
        </div>
        <button onClick={onClose} className="rounded-lg p-1.5 text-slate-600 hover:bg-white hover:text-slate-900">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
              m.role === 'user'
                ? 'ml-auto bg-emerald-600 font-medium text-white'
                : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            <div className="space-y-1">{renderText(m.content)}</div>
            {m.citations && m.citations.length > 0 && (
              <p className="mt-2 border-t border-slate-100 pt-1 text-[10px] font-medium text-emerald-700">
                Sources: {m.citations.join(' • ')}
              </p>
            )}
          </div>
        ))}
        {busy && <p className="text-xs text-emerald-700">Analyzing your tax profile...</p>}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-slate-200 bg-white p-3">
        <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              onClick={() => sendMessage(qp)}
              className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[10px] font-medium text-emerald-800 hover:bg-emerald-100"
            >
              {qp}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendMessage(input)}
            placeholder="Ask any Indian tax question..."
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
          />
          <button
            onClick={() => sendMessage(input)}
            disabled={busy || !input.trim()}
            className="rounded-xl bg-emerald-600 px-3.5 py-2 text-white transition hover:bg-emerald-700 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
