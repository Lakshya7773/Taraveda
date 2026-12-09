import React, { useState } from 'react';
import { saveResonanceTrace } from '../../lib/storage';

interface InsightResonanceBarProps {
  profileId: string;
  surface: 'today' | 'timeline' | 'rishi';
  ruleId: string;
  convergenceScore: string;
  rectified: boolean;
}

export const InsightResonanceBar: React.FC<InsightResonanceBarProps> = ({
  profileId,
  surface,
  ruleId,
  convergenceScore,
  rectified,
}) => {
  const [selected, setSelected] = useState<'helpful' | 'partial' | 'off' | null>(null);

  const handleRate = (rating: 'helpful' | 'partial' | 'off') => {
    setSelected(rating);
    saveResonanceTrace({
      id: `${profileId}_${surface}_${new Date().toISOString().slice(0, 10)}`,
      profileId,
      surface,
      rating,
      ruleId,
      convergenceScore,
      birthTimeConfidence: rectified ? 'rectified' : 'unrectified',
      recordedAt: Date.now(),
    });
  };

  return (
    <div
      className="rounded-2xl p-3 border flex flex-wrap items-center justify-between gap-2"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        borderColor: 'var(--border-card)',
      }}
    >
      <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        {selected ? 'Saved locally to your chart vault' : 'Did this match your experience?'}
      </span>
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: 'helpful', label: 'Spot On' },
            { id: 'partial', label: 'Somewhat' },
            { id: 'off', label: 'Off' },
          ] as const
        ).map((opt) => {
          const active = selected === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleRate(opt.id)}
              aria-pressed={active}
              className="tap-target pressable px-3 py-1 rounded-xl border text-[11px] font-semibold"
              style={{
                backgroundColor: active ? 'var(--accent-sage-soft)' : 'var(--bg-card)',
                borderColor: active ? 'var(--accent-sage)' : 'var(--border-card)',
                color: active ? 'var(--accent-sage)' : 'var(--text-primary)',
              }}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
