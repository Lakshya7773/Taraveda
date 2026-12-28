import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Mic, MicOff, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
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
import { AskTaraMessage } from './rishi1/AskTaraMessage';
import type { SafeUpayaPacket } from '../lib/varshaUpayaEngine';
import { speakText, startVoiceInput, stopOfflineSpeech } from '../lib/voiceEngine';
import { getCopy } from '../locales';

interface RishiTabProps {
  profile: BirthProfile;
  profiles: BirthProfile[];
  config: ChartConfig;
  chart: KundliChart;
  appLang?: 'en' | 'hi';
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
  suggestedWhatIf?: string;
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
  appLang = 'en',
  onOpenTrace,
  prefillQuery,
  onConsumePrefill,
}) => {
  const [mode, setMode] = useState<'acharya' | 'match'>('acharya');
  const [lang, setLang] = useState<RishiLanguage>(appLang);

  useEffect(() => {
    setLang((prev) => (prev === 'hinglish' ? prev : appLang));
  }, [appLang]);
  const profileKey = `${profile.id}:${profile.dob}:${profile.rectifiedTime ?? profile.tob}:${profile.city.lat}:${profile.city.lon}`;
  const rishi1Packet = useMemo(() => evaluateRishi1PlaybookClient(chart, lang), [chart, lang]);
  const [input, setInput] = useState('');
  const [messagesByProfile, setMessagesByProfile] = useState<Record<string, ChatMessage[]>>({});
  const messages = messagesByProfile[profileKey] ?? [];
  const setMessages = (updater: (prev: ChatMessage[]) => ChatMessage[]) => {
    setMessagesByProfile((prevMap) => ({
      ...prevMap,
      [profileKey]: updater(prevMap[profileKey] ?? []),
    }));
  };
  const [openVerifyId, setOpenVerifyId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);

  useEffect(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearTimeout(timerRef.current);
    setIsStreaming(false);
    setOpenVerifyId(null);
    stopOfflineSpeech();
    setSpeakingMsgId(null);
  }, [profileKey]);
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
                  suggestedWhatIf: done ? res.suggestedWhatIf : undefined,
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
            className="tap-target pressable-instant px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            style={{
              backgroundColor: mode === 'acharya' ? 'var(--accent-gold)' : 'transparent',
              color: mode === 'acharya' ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Ask Acharya
          </button>
          <button
            type="button"
            onClick={() => setMode('match')}
            aria-pressed={mode === 'match'}
            className="tap-target pressable-instant px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5"
            style={{
              backgroundColor: mode === 'match' ? 'var(--accent-gold)' : 'transparent',
              color: mode === 'match' ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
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
                  className="tap-target pressable-instant px-2.5 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: lang === l.id ? 'var(--accent-gold)' : 'transparent',
                    color: lang === l.id ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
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
              if (m.role === 'rishi' && !m.stage1) {
                return (
                  <div key={m.id} className="flex justify-start">
                    <AskTaraMessage
                      id={m.id}
                      kind={m.kind}
                      text={m.text}
                      verified={m.verified}
                      verification={m.verification}
                      safeUpaya={m.safeUpaya}
                      suggestedWhatIf={m.suggestedWhatIf}
                      packet={rishi1Packet}
                      lang={lang}
                      isSpeaking={speakingMsgId === m.id}
                      verifyOpen={verifyOpen}
                      onToggleSpeak={() => handleToggleSpeak(m.id, m.text)}
                      onToggleVerify={() => setOpenVerifyId(verifyOpen ? null : m.id)}
                      onOpenTrace={() => onOpenTrace(lang)}
                      onAskCounterfactual={(cq) => sendQuery(cq)}
                    />
                  </div>
                );
              }

              return (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className="w-full max-w-[min(92%,100%)] min-w-0 rounded-3xl p-[var(--fluid-card-pad)] border text-sm leading-relaxed"
                    style={{
                      backgroundColor:
                        m.role === 'user' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                      borderColor: m.role === 'user' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                      color: m.role === 'user' ? 'var(--accent-gold-ink)' : 'var(--text-primary)',
                    }}
                  >
                    {m.stage1 ? <Rishi1LiveThinking /> : <div>{renderFormattedText(m.text)}</div>}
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
              placeholder={getCopy(lang === 'hi' ? 'hi' : 'en').rishi.placeholder}
              className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-2xl border text-sm outline-none"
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
              className="tap-target pressable px-3.5 rounded-2xl text-[#0E111D] font-semibold flex items-center justify-center shrink-0 disabled:opacity-40"
              style={{ backgroundColor: '#D4AF37' }}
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
