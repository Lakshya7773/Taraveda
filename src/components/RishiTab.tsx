import React, { useEffect, useRef, useState } from 'react';
import { PhoneCall, Send, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import type { BirthProfile, KundliChart } from '../lib/jyotishTypes';
import {
  evaluateRishiQuery,
  type ConvergenceBreakdown,
  type RishiCitation,
  type RishiLanguage,
} from '../lib/rishiEngine';

interface RishiTabProps {
  profile: BirthProfile;
  chart: KundliChart;
  prefillQuery?: string | null;
  onConsumePrefill?: () => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'rishi';
  kind?: 'normal' | 'firewall' | 'crisis';
  text: string;
  citations?: RishiCitation[];
  verified?: boolean;
  verification?: ConvergenceBreakdown;
  stage1?: boolean;
}

const SUGGESTED_PROMPTS: Record<RishiLanguage, string[]> = {
  en: [
    'How is my career & 10th house?',
    'Explain my active Mahadasha & Antardasha',
    'Tell me about marriage & 7th house',
  ],
  hinglish: [
    'Mera career aur 10th house kaisa hai?',
    'Abhi kaunsi Mahadasha chal rahi hai?',
    'Shaadi aur 7th house ke baare mein batao',
  ],
  hi: [
    'मेरा करियर और दशम भाव कैसा है?',
    'मेरी वर्तमान महादशा क्या कहती है?',
    'विवाह और सप्तम भाव का विश्लेषण करें',
  ],
};

function renderFormattedText(text: string): React.ReactNode {
  // Simple safe bold (**...**) and newline renderer (no dangerouslySetInnerHTML)
  return text.split('\n').map((line, lIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p key={lIdx} className={lIdx > 0 ? 'mt-1.5' : ''}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={pIdx}>{part.slice(2, -2)}</strong>;
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export const RishiTab: React.FC<RishiTabProps> = ({
  profile,
  chart,
  prefillQuery,
  onConsumePrefill,
}) => {
  const [lang, setLang] = useState<RishiLanguage>('en');
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (prefillQuery) {
      setInput(prefillQuery);
      onConsumePrefill?.();
    }
  }, [prefillQuery, onConsumePrefill]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendQuery = (rawText: string) => {
    const q = rawText.trim();
    if (!q || isStreaming) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: q,
    };
    const rishiId = `r_${Date.now() + 1}`;
    const stage1Msg: ChatMessage = {
      id: rishiId,
      role: 'rishi',
      text: 'Mapping planetary positions & Dasha cusps...',
      stage1: true,
    };

    setMessages((prev) => [...prev, userMsg, stage1Msg]);
    setInput('');
    setIsStreaming(true);

    const res = evaluateRishiQuery(q, profile, chart, lang);

    // Stage 1 brief pause -> Stage 2 requestAnimationFrame batched token stream
    timerRef.current = window.setTimeout(() => {
      const tokens = res.text.split(/(\s+)/);
      let cursor = 0;

      const step = () => {
        cursor = Math.min(tokens.length, cursor + 4);
        const partial = tokens.slice(0, cursor).join('');
        const done = cursor >= tokens.length;

        setMessages((prev) =>
          prev.map((m) =>
            m.id === rishiId
              ? {
                  ...m,
                  stage1: false,
                  kind: res.kind,
                  text: partial,
                  citations: done ? res.citations : undefined,
                  verified: done ? res.verified : false,
                  verification: done ? res.verification : undefined,
                }
              : m
          )
        );

        if (!done) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          setIsStreaming(false);
        }
      };

      rafRef.current = requestAnimationFrame(step);
    }, 280);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Bar: Language Toggle */}
      <div
        className="rounded-2xl p-3 border mb-3 flex items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-saffron)' }} />
          <div>
            <div className="text-sm font-semibold">Rishi-1 Acharya</div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              100% On-Device Deterministic Reasoning
            </div>
          </div>
        </div>
        <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
          {(
            [
              { id: 'en', label: 'EN' },
              { id: 'hinglish', label: 'Hinglish' },
              { id: 'hi', label: 'हिन्दी' },
            ] as const
          ).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLang(l.id)}
              aria-pressed={lang === l.id}
              className="tap-target pressable px-2.5 py-1 text-xs font-semibold"
              style={{
                backgroundColor: lang === l.id ? 'var(--accent-saffron-fill)' : 'transparent',
                color: lang === l.id ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto space-y-3 pb-3">
        {messages.length === 0 && (
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <h3 className="font-serif-editorial text-lg font-semibold">
              Ask about {profile.name}&apos;s Kundli
            </h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Every answer cites exact houses, planetary dignities, Nakshatra Padas, and active Vimshottari Dasha from your local chart.
            </p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_PROMPTS[lang].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => sendQuery(p)}
                  className="tap-target pressable px-3 py-2 rounded-xl border text-xs font-medium text-left"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-card)',
                  }}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className="max-w-[92%] rounded-2xl p-3.5 border text-sm leading-relaxed"
              style={{
                backgroundColor:
                  m.role === 'user'
                    ? 'var(--accent-saffron)'
                    : m.kind === 'crisis'
                      ? 'var(--accent-kumkum-soft)'
                      : 'var(--bg-card)',
                borderColor:
                  m.kind === 'crisis' || m.kind === 'firewall'
                    ? 'var(--accent-kumkum)'
                    : 'var(--border-card)',
                color: m.role === 'user' ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              {m.stage1 ? (
                <div className="flex items-center gap-2 text-xs italic" style={{ color: 'var(--text-secondary)' }}>
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" style={{ color: 'var(--accent-saffron)' }} />
                  {m.text}
                </div>
              ) : (
                <>
                  {m.kind === 'firewall' && (
                    <div className="flex items-center gap-1.5 text-xs font-bold mb-1.5" style={{ color: 'var(--accent-kumkum)' }}>
                      <ShieldAlert className="w-4 h-4" />
                      Firewall Notice
                    </div>
                  )}

                  {m.kind === 'crisis' && (
                    <div className="flex items-center gap-2 text-xs font-bold mb-2" style={{ color: 'var(--accent-kumkum)' }}>
                      <PhoneCall className="w-4 h-4" />
                      Tele-MANAS Helpline (24×7 India): 14416
                    </div>
                  )}

                  <div>{renderFormattedText(m.text)}</div>

                  {m.citations && m.citations.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t" style={{ borderColor: 'var(--border-card)' }}>
                      {m.citations.map((c) => (
                        <span
                          key={`${c.label}-${c.value}`}
                          className="text-[11px] px-2 py-0.5 rounded-full border tabular-nums"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-card)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <strong>{c.label}:</strong> {c.value}
                        </span>
                      ))}
                    </div>
                  )}

                  {m.verified && (
                    <div className="flex items-center gap-1 mt-2 text-[11px] font-semibold" style={{ color: 'var(--accent-sage)' }}>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Verified against birth chart
                    </div>
                  )}

                  {m.verification && (
                    <div
                      className="mt-3 rounded-xl p-3 border text-xs space-y-2"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-card)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold uppercase tracking-wider text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          4-Point Convergence Gate
                        </span>
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full"
                          style={{
                            backgroundColor:
                              m.verification.convergenceLevel === 'High Convergence'
                                ? 'var(--accent-sage-soft)'
                                : m.verification.convergenceLevel === 'Moderate'
                                  ? 'var(--accent-saffron-soft)'
                                  : 'var(--accent-kumkum-soft)',
                            color:
                              m.verification.convergenceLevel === 'High Convergence'
                                ? 'var(--accent-sage)'
                                : m.verification.convergenceLevel === 'Moderate'
                                  ? 'var(--accent-saffron)'
                                  : 'var(--accent-kumkum)',
                          }}
                        >
                          {m.verification.convergenceLevel} ({m.verification.gatesPassed}/4)
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-1.5">
                        {m.verification.gates.map((g) => (
                          <div key={g.label} className="flex items-start justify-between gap-2 text-[11px]">
                            <div>
                              <span className="font-semibold">{g.label}: </span>
                              <span style={{ color: 'var(--text-secondary)' }}>{g.detail}</span>
                            </div>
                            <span
                              className="font-bold shrink-0"
                              style={{ color: g.passed ? 'var(--accent-sage)' : 'var(--accent-kumkum)' }}
                            >
                              {g.passed ? 'PASS' : 'WAIT'}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="pt-1.5 border-t text-[10px] space-y-0.5 tabular-nums" style={{ borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}>
                        <div><strong>Vimshottari:</strong> {m.verification.vimshottariActive}</div>
                        <div><strong>Yogini:</strong> {m.verification.yoginiActive}</div>
                        <div><strong>Jaimini Chara:</strong> {m.verification.charaActive}</div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* Keyboard-Safe Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuery(input);
        }}
        className="pt-2 pb-keyboard-safe flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={
            lang === 'hi'
              ? 'अपना प्रश्न पूछें (उदा. करियर, विवाह, दशा)...'
              : 'Ask Rishi-1 about your chart, Dasha, or any house...'
          }
          className="flex-1 min-h-[46px] px-4 rounded-xl border text-sm outline-none"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-card)',
            color: 'var(--text-primary)',
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || isStreaming}
          className="tap-target px-4 rounded-xl text-white flex items-center justify-center disabled:opacity-40"
          style={{ backgroundColor: 'var(--accent-saffron)' }}
          aria-label="Send question"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
