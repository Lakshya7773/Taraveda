import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import type { TriReferenceManglikResult } from '../../lib/manglikEngine';

interface ManglikComparisonCardProps {
  partnerAName: string;
  partnerBName: string;
  partnerA: TriReferenceManglikResult;
  partnerB: TriReferenceManglikResult;
}

export const ManglikComparisonCard: React.FC<ManglikComparisonCardProps> = ({
  partnerAName,
  partnerBName,
  partnerA,
  partnerB,
}) => {
  const [lang, setLang] = useState<'en' | 'hi'>('en');

  const renderPartner = (name: string, res: TriReferenceManglikResult) => {
    const note = lang === 'hi' ? res.traditionalPanditNoteHi : res.traditionalPanditNoteEn;
    return (
      <div
        className="rounded-2xl p-3.5 border space-y-2.5"
        style={{
          backgroundColor: 'rgba(24, 29, 48, 0.72)',
          borderColor: 'rgba(212, 175, 55, 0.22)',
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-white truncate">{name}</span>
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0"
            style={{
              backgroundColor: res.rawManglik ? 'rgba(245, 158, 11, 0.16)' : 'rgba(16, 185, 129, 0.16)',
              borderColor: res.rawManglik ? 'rgba(245, 158, 11, 0.35)' : 'rgba(16, 185, 129, 0.35)',
              color: res.rawManglik ? '#FCD34D' : '#6EE7B7',
            }}
          >
            Raw: {res.rawManglik ? 'Manglik' : 'Non-Manglik'}
          </span>
        </div>

        {/* 4 Reference Pills */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,115px),1fr))] gap-1.5">
          {res.references.map((ref) => (
            <div
              key={ref.reference}
              className="tv-pill rounded-xl px-2.5 py-1.5 border text-[11px] justify-between"
              style={{
                backgroundColor: ref.manglikNorth ? 'rgba(212, 175, 55, 0.14)' : 'rgba(255, 255, 255, 0.03)',
                borderColor: ref.manglikNorth ? 'rgba(212, 175, 55, 0.45)' : 'rgba(255, 255, 255, 0.1)',
                color: ref.manglikNorth ? '#FDE68A' : '#94A3B8',
              }}
            >
              <span className="tv-pill-text font-semibold">{ref.reference}</span>
              <span className="tabular-nums font-mono text-[10px] shrink-0">
                H{ref.house} {ref.manglikNorth ? '• M' : ''}
              </span>
            </div>
          ))}
        </div>

        {/* Effective Parihara Status */}
        <div className="text-xs flex items-center justify-between pt-1 border-t border-white/10">
          <span className="text-slate-400">Rishi-1 Parihara:</span>
          <span
            className="font-semibold"
            style={{
              color:
                res.effectiveDoshaLevel === 'None' || res.effectiveDoshaLevel === 'Low / Cancelled'
                  ? '#6EE7B7'
                  : '#FCD34D',
            }}
          >
            {res.effectiveDoshaLevel}
          </span>
        </div>

        {res.pariharaReasons.length > 0 && (
          <ul className="space-y-0.5 text-[11px] text-emerald-300">
            {res.pariharaReasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
        )}

        {res.regionalVariants.length > 0 && (
          <div className="text-[10px] text-amber-300/90">
            {res.regionalVariants[0]}
          </div>
        )}

        {res.borderlineLagnaAlert && (
          <div className="rounded-xl p-2 border border-amber-400/30 bg-amber-500/10 text-[10px] text-amber-200 flex items-start gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{res.borderlineLagnaAlert}</span>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-slate-300">{note}</p>
      </div>
    );
  };

  return (
    <section
      className="rounded-3xl p-4 border space-y-3"
      style={{
        backgroundColor: '#0E111D',
        borderColor: 'rgba(212, 175, 55, 0.28)',
        color: '#F8FAFC',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Verified by Rishi-1 • Tri-Reference Manglik
          </div>
          <h3 className="font-serif-editorial text-lg font-semibold text-white mt-0.5">
            Raw Janampatri vs. Classical Parihara
          </h3>
        </div>

        <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'rgba(212, 175, 55, 0.3)' }}>
          {(
            [
              { id: 'en', label: 'EN' },
              { id: 'hi', label: 'हिन्दी' },
            ] as const
          ).map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setLang(l.id)}
              aria-pressed={lang === l.id}
              className="tap-target pressable px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: lang === l.id ? '#D4AF37' : 'transparent',
                color: lang === l.id ? '#0E111D' : '#CBD5E1',
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {renderPartner(partnerAName, partnerA)}
        {renderPartner(partnerBName, partnerB)}
      </div>
    </section>
  );
};
