import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Heart, Mic, MicOff, PhoneCall, Send, ShieldAlert, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { BirthProfile, ChartConfig, KundliChart } from '../lib/jyotishTypes';
import {
  evaluateRishiQuery,
  type ConvergenceBreakdown,
  type RishiCitation,
  type RishiLanguage,
} from '../lib/rishiEngine';
import { evaluateRishi1PlaybookClient } from '../lib/rishi1Playbook';
import { MatchTab } from './MatchTab';
import { Rishi1LiveThinking } from './rishi1/Rishi1LiveThinking';
import { Rishi1UpayaCard } from './rishi1/Rishi1UpayaCard';
import { Rishi1VerificationBadge } from './rishi1/Rishi1VerificationBadge';
import type { SafeUpayaPacket } from '../lib/varshaUpayaEngine';
import { speakText, startVoiceInput, stopOfflineSpeech } from '../lib/voiceEngine';

interface RishiTabProps {
  profile: BirthProfile;
  profiles: BirthProfile[];
  config: ChartConfig;
  chart: KundliChart;
  onOpenTrace: (lang: RishiLanguage) => void;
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
  safeUpaya?: SafeUpayaPacket;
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
  profiles,
  config,
  chart,
  onOpenTrace,
  prefillQuery,
  onConsumePrefill,
}) => {
  const [mode, setMode] = useState<'acharya' | 'match'>('acharya');
  const [lang, setLang] = useState<RishiLanguage>('en');
  const rishi1Packet = useMemo(() => evaluateRishi1PlaybookClient(chart, lang), [chart, lang]);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [openVerifyId, setOpenVerifyId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [autoVoiceReply, setAutoVoiceReply] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const stopListenRef = useRef<(() => void) | null>(null);
  const autoVoiceRef = useRef(false);
  autoVoiceRef.current = autoVoiceReply;
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (timerRef.current) clearTimeout(timerRef.current);
      stopListenRef.current?.();
      stopOfflineSpeech();
    };
  }, []);

  const handleToggleListen = () => {
    if (isListening) {
      stopListenRef.current?.();
      stopListenRef.current = null;
      setIsListening(false);
      return;
    }
    stopListenRef.current = startVoiceInput(
      lang,
      (transcript) => {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      },
      (state) => setIsListening(state === 'listening')
    );
  };

  const handleToggleSpeak = (msgId: string, text: string) => {
    if (speakingMsgId === msgId) {
      stopOfflineSpeech(() => setSpeakingMsgId(null));
      return;
    }
    setSpeakingMsgId(msgId);
    speakText(text, lang, (state) => {
      if (state === 'idle') setSpeakingMsgId(null);
    });
  };

  useEffect(() => {
    if (prefillQuery) {
      setMode('acharya');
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

    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: 'user', text: q };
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
                  citations: done ? res.citations.slice(0, 3) : undefined,
                  verified: done ? res.verified : false,
                  verification: done ? res.verification : undefined,
                  safeUpaya: done ? res.safeUpaya : undefined,
                }
              : m
          )
        );

        if (!done) rafRef.current = requestAnimationFrame(step);
        else {
          setIsStreaming(false);
          if (autoVoiceRef.current && res.kind === 'normal') {
            setSpeakingMsgId(rishiId);
            speakText(res.text, lang, (state) => {
              if (state === 'idle') setSpeakingMsgId(null);
            });
          }
        }
      };

      rafRef.current = requestAnimationFrame(step);
    }, 260);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Top Bar: Ask Acharya | Gun Milan Match Mode Toggle + Language */}
      <div
        className="rounded-3xl p-3 border mb-4 flex flex-wrap items-center justify-between gap-2 shrink-0"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
          <button
            type="button"
            onClick={() => setMode('acharya')}
            aria-pressed={mode === 'acharya'}
            className="tap-target pressable px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            style={{
              backgroundColor: mode === 'acharya' ? 'var(--accent-saffron-fill)' : 'transparent',
              color: mode === 'acharya' ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Ask Acharya
          </button>
          <button
            type="button"
            onClick={() => setMode('match')}
            aria-pressed={mode === 'match'}
            className="tap-target pressable px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            style={{
              backgroundColor: mode === 'match' ? 'var(--accent-saffron-fill)' : 'transparent',
              color: mode === 'match' ? '#FFFFFF' : 'var(--text-secondary)',
            }}
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
            Gun Milan Match
          </button>
        </div>

        {mode === 'acharya' && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setAutoVoiceReply((v) => !v)}
              aria-pressed={autoVoiceReply}
              className="tap-target pressable px-2.5 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1"
              style={{
                backgroundColor: autoVoiceReply ? 'var(--accent-sage-soft)' : 'transparent',
                borderColor: autoVoiceReply ? 'var(--accent-sage)' : 'var(--border-card)',
                color: autoVoiceReply ? 'var(--accent-sage)' : 'var(--text-secondary)',
              }}
              aria-label="Toggle Auto-Voice Reply"
            >
              {autoVoiceReply ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Auto-Voice</span>
            </button>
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
        )}
      </div>

      {mode === 'match' ? (
        <div className="flex-1 overflow-y-auto">
          <MatchTab activeProfile={profile} profiles={profiles} config={config} />
        </div>
      ) : (
        <>
          {/* Chat Messages */}
          <div className="flex-1 overflow-y-auto space-y-4 pb-3">
            {messages.length === 0 && (
              <div
                className="rounded-3xl p-5 border space-y-3"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
              >
                <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent-saffron)' }}>
                  Deterministic Acharya
                </div>
                <h3 className="font-serif-editorial text-[21px] font-semibold">
                  Ask about {profile.name}&apos;s Kundli
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  Answers are verified on-device against D1–D60, Shadbala, Ashtakavarga, and Triple-Dasha convergence.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_PROMPTS[lang].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendQuery(p)}
                      className="tap-target pressable px-3.5 py-2 rounded-2xl border text-xs font-medium text-left"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => {
              const verifyOpen = openVerifyId === m.id;
              return (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className="max-w-[92%] rounded-3xl p-4 border text-sm leading-relaxed"
                    style={{
                      backgroundColor:
                        m.role === 'user'
                          ? 'var(--accent-saffron-fill)'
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
                      <Rishi1LiveThinking />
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

                        {m.role === 'rishi' && m.text.trim().length > 0 && (
                          <div className="mt-2 flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() => handleToggleSpeak(m.id, m.text)}
                              className={`tap-target pressable inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold ${
                                speakingMsgId === m.id ? 'animate-pulse' : ''
                              }`}
                              style={{
                                backgroundColor: 'var(--bg-canvas)',
                                borderColor: speakingMsgId === m.id ? 'var(--accent-saffron)' : 'var(--border-card)',
                                color: speakingMsgId === m.id ? 'var(--accent-saffron)' : 'var(--text-secondary)',
                              }}
                              aria-label={speakingMsgId === m.id ? 'Stop reading answer' : 'Read Aloud'}
                            >
                              {speakingMsgId === m.id ? (
                                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>{speakingMsgId === m.id ? 'Stop' : 'Read Aloud'}</span>
                            </button>
                          </div>
                        )}

                        {/* Max 3 Citation Pills */}
                        {m.citations && m.citations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-3 pt-2.5 border-t" style={{ borderColor: 'var(--border-card)' }}>
                            {m.citations.slice(0, 3).map((c) => (
                              <span
                                key={`${c.label}-${c.value}`}
                                className="text-[11px] px-2.5 py-0.5 rounded-full border tabular-nums"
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
                          <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5">
                            <div className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--accent-sage)' }}>
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              Verified against birth chart
                            </div>
                            <Rishi1VerificationBadge
                              packet={rishi1Packet}
                              lang={lang}
                              onOpenTrace={() => onOpenTrace(lang)}
                            />
                          </div>
                        )}

                        {/* Collapsed 4-Point Convergence Verification Drawer */}
                        {m.verification && (
                          <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-card)' }}>
                            <button
                              type="button"
                              onClick={() => setOpenVerifyId(verifyOpen ? null : m.id)}
                              aria-expanded={verifyOpen}
                              className="tap-target pressable w-full flex items-center justify-between text-xs font-semibold"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              <span>
                                4-Point Convergence Verification ({m.verification.convergenceLevel})
                              </span>
                              <ChevronDown className={`w-4 h-4 transition-transform ${verifyOpen ? 'rotate-180' : ''}`} />
                            </button>

                            {verifyOpen && (
                              <div className="mt-2 rounded-2xl p-3 border text-xs space-y-1.5" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                                {m.verification.gates.map((g) => (
                                  <div key={g.label} className="flex items-start justify-between gap-2 text-[11px]">
                                    <div>
                                      <span className="font-semibold">{g.label}: </span>
                                      <span style={{ color: 'var(--text-secondary)' }}>{g.detail}</span>
                                    </div>
                                    <span className="font-bold shrink-0" style={{ color: g.passed ? 'var(--accent-sage)' : 'var(--accent-kumkum)' }}>
                                      {g.passed ? 'PASS' : 'WAIT'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {m.safeUpaya && <Rishi1UpayaCard upaya={m.safeUpaya} />}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>

          {/* Keyboard-Safe Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuery(input);
            }}
            className="pt-2 pb-keyboard-safe flex items-center gap-2 shrink-0"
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
              className="flex-1 min-h-[46px] px-4 rounded-2xl border text-sm outline-none"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-card)',
                color: 'var(--text-primary)',
              }}
            />
            <button
              type="button"
              onClick={handleToggleListen}
              className="tap-target pressable px-3 rounded-2xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: isListening ? 'var(--accent-kumkum-soft)' : 'var(--bg-card)',
                borderColor: isListening ? 'var(--accent-kumkum)' : 'var(--border-card)',
                color: isListening ? 'var(--accent-kumkum)' : 'var(--text-secondary)',
              }}
              aria-label={isListening ? 'Stop offline voice input' : 'Start offline voice input'}
            >
              {isListening ? <MicOff className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
            </button>
            <button
              type="submit"
              disabled={!input.trim() || isStreaming}
              className="tap-target pressable px-4 rounded-2xl text-white flex items-center justify-center disabled:opacity-40"
              style={{ backgroundColor: 'var(--accent-saffron-fill)' }}
              aria-label="Send question"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </>
      )}
    </div>
  );
};
