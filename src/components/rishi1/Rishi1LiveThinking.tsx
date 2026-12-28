import React, { useEffect, useState } from 'react';
import { CheckCircle2, Sparkles } from 'lucide-react';

const STAGES = [
  'Computing JPL DE440 planetary longitudes...',
  'Cross-checking D1 promise against D9/D10 Vargas...',
  'Evaluating Shadbala, Ashtakavarga & Bhanga rules...',
  'Running Triple-Dasha convergence gate...',
] as const;

export const Rishi1LiveThinking: React.FC = () => {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActiveIdx((i) => Math.min(STAGES.length - 1, i + 1));
    }, 90);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="rounded-2xl p-3.5 border space-y-2 tv-stagger"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-gold)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
        <Sparkles className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
        Rishi-1 Telemetry
      </div>
      <div className="space-y-1">
        {STAGES.map((msg, idx) => {
          const done = idx < activeIdx;
          const cur = idx === activeIdx;
          return (
            <div
              key={msg}
              className="flex items-center gap-2 text-[11px]"
              style={{ opacity: idx <= activeIdx ? 1 : 0.38 }}
            >
              <CheckCircle2
                className={`w-3.5 h-3.5 shrink-0 ${done ? 'text-emerald-400' : cur ? 'text-amber-300 animate-pulse' : 'text-slate-500'}`}
                aria-hidden="true"
              />
              <span>{msg}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
