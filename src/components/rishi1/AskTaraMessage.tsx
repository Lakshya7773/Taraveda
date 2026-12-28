import React from 'react';
import { ChevronDown, PhoneCall, ShieldAlert, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { ConvergenceBreakdown, RishiLanguage } from '../../lib/rishiEngine';
import type { Rishi1Packet } from '../../lib/rishi1Playbook';
import type { SafeUpayaPacket } from '../../lib/varshaUpayaEngine';
import { Rishi1UpayaCard } from './Rishi1UpayaCard';

interface AskTaraMessageProps {
  id: string;
  kind?: 'normal' | 'firewall' | 'crisis';
  text: string;
  verified?: boolean;
  verification?: ConvergenceBreakdown;
  safeUpaya?: SafeUpayaPacket;
  suggestedWhatIf?: string;
  packet: Rishi1Packet;
  lang: RishiLanguage;
  isSpeaking: boolean;
  verifyOpen: boolean;
  onToggleSpeak: () => void;
  onToggleVerify: () => void;
  onOpenTrace: () => void;
  onAskCounterfactual?: (q: string) => void;
}

function renderCleanConversationalText(text: string): React.ReactNode {
  return text.split('\n').map((line, lIdx) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={lIdx} className="h-2" />;
    if (trimmed === '•' || trimmed === '-' || trimmed === '• ') return null;
    const isBullet = trimmed.startsWith('•') || trimmed.startsWith('- ');
    const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
    return (
      <p
        key={lIdx}
        className={`${isBullet ? 'pl-2 mt-2' : lIdx > 0 ? 'mt-2.5' : ''} leading-[1.6]`}
      >
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-semibold text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <span key={pIdx}>{part}</span>;
        })}
      </p>
    );
  });
}

export const AskTaraMessage: React.FC<AskTaraMessageProps> = ({
  kind = 'normal',
  text,
  verified,
  verification,
  safeUpaya,
  suggestedWhatIf,
  packet,
  lang,
  isSpeaking,
  verifyOpen,
  onToggleSpeak,
  onToggleVerify,
  onOpenTrace,
  onAskCounterfactual,
}) => {
  const proofPillLabel =
    lang === 'hi'
      ? `Rishi-1 द्वारा सत्यापित • शास्त्रीय प्रमाण देखें`
      : `Verified by Rishi-1 • Classical Proof`;

  return (
    <div
      className="w-full max-w-[min(94%,100%)] min-w-0 rounded-3xl p-[var(--fluid-card-pad)] border text-sm tv-stagger"
      style={{
        backgroundColor: kind === 'crisis' ? 'var(--accent-kumkum-soft)' : 'var(--bg-surface)',
        borderColor:
          kind === 'crisis' || kind === 'firewall'
            ? 'var(--accent-kumkum)'
            : 'var(--border-gold)',
        color: 'var(--text-primary)',
      }}
    >
      {kind === 'firewall' && (
        <div className="flex items-center gap-1.5 text-xs font-bold mb-2" style={{ color: 'var(--accent-kumkum)' }}>
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          Firewall Notice
        </div>
      )}
      {kind === 'crisis' && (
        <div className="flex items-center gap-2 text-xs font-bold mb-2" style={{ color: 'var(--accent-kumkum)' }}>
          <PhoneCall className="w-4 h-4" aria-hidden="true" />
          Tele-MANAS Helpline (24×7 India): 14416
        </div>
      )}

      <div className="text-[14px] leading-[1.6]">{renderCleanConversationalText(text)}</div>

      {text.trim().length > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {verified ? (
            <div className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Verified against birth chart
            </div>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onToggleSpeak}
            className={`tap-target pressable inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold ${
              isSpeaking ? 'animate-pulse' : ''
            }`}
            style={{
              backgroundColor: 'rgba(24, 29, 48, 0.85)',
              borderColor: isSpeaking ? '#D4AF37' : 'rgba(212, 175, 55, 0.25)',
              color: isSpeaking ? '#D4AF37' : '#CBD5E1',
            }}
            aria-label={isSpeaking ? 'Stop reading answer' : 'Read Aloud'}
          >
            {isSpeaking ? (
              <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isSpeaking ? 'Stop' : 'Read Aloud'}</span>
          </button>
        </div>
      )}

      {verified && (
        <div className="mt-2.5 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenTrace}
            className="tap-target pressable tv-pill px-3 py-1.5 text-[var(--text-micro)] font-semibold border text-left"
            style={{
              backgroundColor: 'rgba(24, 29, 48, 0.9)',
              borderColor: 'rgba(212, 175, 55, 0.38)',
              color: '#D4AF37',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="tv-pill-text">{proofPillLabel}</span>
            <span className="sr-only">Verified by Rishi-1 ({packet.convergence_score})</span>
          </button>
        </div>
      )}

      {verification && (
        <div className="mt-2 pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onToggleVerify}
            aria-expanded={verifyOpen}
            className="tap-target pressable w-full flex items-center justify-between text-xs font-semibold text-slate-300"
          >
            <span>4-Point Convergence Verification ({verification.convergenceLevel})</span>
            <ChevronDown className={`w-4 h-4 transition-transform ${verifyOpen ? 'rotate-180' : ''}`} />
          </button>

          {verifyOpen && (
            <div className="mt-2 rounded-2xl p-3 border border-white/10 bg-black/25 text-xs space-y-1.5">
              {verification.gates.map((g) => (
                <div key={g.label} className="flex items-start justify-between gap-2 text-[11px]">
                  <div>
                    <span className="font-semibold text-white">{g.label}: </span>
                    <span className="text-slate-300">{g.detail}</span>
                  </div>
                  <span className={`font-bold shrink-0 ${g.passed ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {g.passed ? 'PASS' : 'WAIT'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {suggestedWhatIf && onAskCounterfactual && (
        <div className="mt-2.5">
          <button
            type="button"
            onClick={() => onAskCounterfactual(suggestedWhatIf)}
            className="tap-target pressable tv-pill text-[11px] font-semibold border text-left"
            style={{
              backgroundColor: 'rgba(212, 175, 55, 0.12)',
              borderColor: 'rgba(212, 175, 55, 0.35)',
              color: '#FDE68A',
            }}
          >
            <span className="tv-pill-text">{suggestedWhatIf}</span>
          </button>
        </div>
      )}

      {safeUpaya && <Rishi1UpayaCard upaya={safeUpaya} />}
    </div>
  );
};
