import React, { useState } from 'react';
import { Clock, ShieldCheck, Sparkles } from 'lucide-react';
import type { SafeUpayaPacket } from '../../lib/varshaUpayaEngine';

interface Rishi1UpayaCardProps {
  upaya: SafeUpayaPacket;
}

type UpayaTab = 'action' | 'mantra' | 'seva';

export const Rishi1UpayaCard: React.FC<Rishi1UpayaCardProps> = ({ upaya }) => {
  const [tab, setTab] = useState<UpayaTab>('action');

  const bodyText =
    tab === 'action'
      ? upaya.behavioralUpaya
      : tab === 'mantra'
        ? upaya.mantraUpaya
        : upaya.danaSevaUpaya;

  return (
    <div
      className="rounded-2xl p-3.5 border space-y-2.5 mt-2.5"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-gold)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: '#D4AF37' }}>
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          Ethical Upaya • {upaya.targetPlanet}
        </div>
        <span
          className="tv-pill text-[10px] font-mono tabular-nums border"
          style={{
            backgroundColor: 'rgba(24, 29, 48, 0.85)',
            borderColor: 'rgba(212, 175, 55, 0.28)',
            color: '#6EE7B7',
          }}
        >
          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span className="tv-pill-text">{upaya.horaWindow.badgeText}</span>
        </span>
      </div>

      {/* 3-Tab Pills: Action | Mantra | Seva */}
      <div
        className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
        style={{
          backgroundColor: 'rgba(24, 29, 48, 0.72)',
          borderColor: 'rgba(212, 175, 55, 0.2)',
        }}
      >
        {(
          [
            { id: 'action', label: 'Action' },
            { id: 'mantra', label: 'Mantra' },
            { id: 'seva', label: 'Seva' },
          ] as const
        ).map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={active}
              className="tap-target pressable py-1.5 px-2 rounded-lg text-[11px] font-semibold"
              style={{
                backgroundColor: active ? '#D4AF37' : 'transparent',
                color: active ? '#0E111D' : '#CBD5E1',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-slate-200">{bodyText}</p>

      {upaya.gemstoneBlocked && (
        <div className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/25 rounded-xl px-2.5 py-1.5">
          {upaya.safetyNote}
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300 pt-0.5">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        {upaya.trustBadge}
      </div>
    </div>
  );
};
