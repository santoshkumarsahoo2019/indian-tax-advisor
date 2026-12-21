import { useEffect, useState } from 'react';
import { ExternalLink, HelpCircle, PlayCircle, Send, Sparkles } from 'lucide-react';
import type { TaxpayerProfile, VideoRef } from '../types';

interface InlineMsg {
  role: 'user' | 'assistant';
  text: string;
  citations?: string[];
  videoRef?: VideoRef;
}

const CHIPS = [
  'What is this?',
  'Why do you need this?',
  'Where do I find it?',
  'Watch YouTube guide'
];

function VideoCard({ video }: { video: VideoRef }) {
  return (
    <a
      href={video.url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 py-2 text-left transition hover:border-rose-400 hover:bg-rose-50"
    >
      <PlayCircle className="h-5 w-5 shrink-0 text-rose-600" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-bold text-slate-900">{video.title}</p>
        <p className="text-[10px] font-medium text-rose-700">YouTube • {video.channel}</p>
      </div>
      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-rose-500" />
    </a>
  );
}

export function InlineFieldChat({
  fieldId,
  profile
}: {
  fieldId: string;
  profile: TaxpayerProfile;
}) {
  const [messages, setMessages] = useState<InlineMsg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [fieldVideo, setFieldVideo] = useState<VideoRef | null>(null);

  useEffect(() => {
    setMessages([]);
    setInput('');
    setFieldVideo(null);
    fetch(`/api/ai/field-guide/${encodeURIComponent(fieldId)}`)
      .then((r) => r.json())
      .then((d: { guide?: { videoRef?: VideoRef } | null }) => {
        setFieldVideo(d.guide?.videoRef || null);
      })
      .catch(() => {});
  }, [fieldId]);

  const ask = async (q: string) => {
    const clean = q.trim();
    if (!clean || busy) return;
    setMessages((m) => [...m, { role: 'user', text: clean }]);
    setInput('');
    setBusy(true);
    try {
      const res = await fetch('/api/ai/field-help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fieldId, question: clean, profile })
      });
      const data = await res.json();
      setMessages((m) => [
        ...m,
        {
          role: 'assistant',
          text: data.answer || 'Ask about what this field means, why it matters, or where to find it.',
          citations: data.citations,
          videoRef: data.videoRef
        }
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        { role: 'assistant', text: 'Could not reach the local advisor right now.' }
      ]);
    } finally {
      setBusy(false);
    }
  };

  const renderRich = (txt: string) =>
    txt.split('\n').map((line, i) => (
      <p key={i} className="min-h-[0.4rem]">
        {line.split(/(\*\*.*?\*\*)/g).map((part, j) =>
          part.startsWith('**') && part.endsWith('**') ? (
            <strong key={j} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong>
          ) : (
            <span key={j}>{part}</span>
          )
        )}
      </p>
    ));

  return (
    <div className="mt-6 space-y-2.5 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4">
      <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
        <HelpCircle className="h-3.5 w-3.5 text-emerald-600" />
        Need help with this question? Ask right here or watch a guide:
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => ask(c)}
            className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-800 transition hover:border-emerald-500 hover:bg-emerald-50"
          >
            {c}
          </button>
        ))}
      </div>

      {fieldVideo && messages.length === 0 && <VideoCard video={fieldVideo} />}

      {messages.length > 0 && (
        <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                m.role === 'user'
                  ? 'ml-auto max-w-[85%] bg-emerald-600 font-medium text-white'
                  : 'max-w-[95%] space-y-2 border border-emerald-200 bg-white text-slate-700 shadow-sm'
              }`}
            >
              <div className="space-y-1">{renderRich(m.text)}</div>
              {m.videoRef && <VideoCard video={m.videoRef} />}
              {m.citations && m.citations.length > 0 && (
                <p className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700">
                  <Sparkles className="h-2.5 w-2.5" /> {m.citations.join(' • ')}
                </p>
              )}
            </div>
          ))}
          {busy && <p className="text-[11px] text-emerald-700">Checking rules...</p>}
        </div>
      )}

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              ask(input);
            }
          }}
          placeholder="Ask anything about this field (what, why, where, video)..."
          className="flex-1 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100"
        />
        <button
          type="button"
          onClick={() => ask(input)}
          disabled={busy || !input.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-3.5 py-2 text-white transition hover:bg-emerald-700 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
