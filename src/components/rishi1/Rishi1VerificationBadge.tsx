import React from 'react';
import { Sparkles } from 'lucide-react';
import type { Rishi1Packet } from '../../lib/rishi1Playbook';

interface Rishi1VerificationBadgeProps {
  packet: Rishi1Packet;
  lang?: 'en' | 'hinglish' | 'hi';
  onOpenTrace: () => void;
}

export const Rishi1VerificationBadge: React.FC<Rishi1VerificationBadgeProps> = ({
  packet,
  lang = 'en',
  onOpenTrace,
}) => {
  const label =
    lang === 'hi'
      ? `✦ Rishi-1 द्वारा सत्यापित • ${packet.convergence_score} संरेखण`
      : `✦ Verified by Rishi-1 • ${packet.convergence_score} Convergence`;

  return (
    <button
      type="button"
      onClick={onOpenTrace}
      className="tap-target pressable inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors"
      style={{
        backgroundColor: 'rgba(24, 29, 48, 0.88)',
        borderColor: 'rgba(212, 175, 55, 0.38)',
        color: '#D4AF37',
      }}
    >
      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="tabular-nums">{label}</span>
    </button>
  );
};
