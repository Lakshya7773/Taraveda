import React, { useState } from 'react';
import { Share2, Sparkles } from 'lucide-react';
import type { BirthProfile, KundliChart } from '../../lib/jyotishTypes';
import type { Rishi1Packet } from '../../lib/rishi1Playbook';
import { Rishi1VerificationBadge } from './Rishi1VerificationBadge';

interface Rishi1DailySpotlightProps {
  profile: BirthProfile;
  chart: KundliChart;
  packet: Rishi1Packet;
  onOpenTrace: () => void;
}

async function generateParchmentInsightPng(
  profile: BirthProfile,
  chart: KundliChart,
  ruleName: string,
  source: string,
  guidance: string
): Promise<Blob> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Warm Parchment (#F7F3EA) exclusively for shareable WhatsApp card
  ctx.fillStyle = '#F7F3EA';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#D4AF37';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.fillStyle = '#B45309';
  ctx.font = '700 26px sans-serif';
  ctx.fillText('TARAVEDA • RISHI-1 DAILY INSIGHT', 96, 130);

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText(ruleName, 96, 230);

  ctx.fillStyle = '#57534E';
  ctx.font = '500 28px sans-serif';
  ctx.fillText(`${profile.name} • ${chart.lagna.rashiName.split(' ')[0]} Lagna • ${source}`, 96, 288);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(96, 350, width - 192, 520);
  ctx.strokeStyle = '#E5DEC9';
  ctx.lineWidth = 2;
  ctx.strokeRect(96, 350, width - 192, 520);

  ctx.fillStyle = '#1C1917';
  ctx.font = '500 36px Georgia, serif';
  const words = guidance.split(' ');
  let line = '';
  let y = 440;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > width - 270) {
      ctx.fillText(line, 136, y);
      line = w;
      y += 54;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, 136, y);

  ctx.fillStyle = '#15803D';
  ctx.font = '600 26px sans-serif';
  ctx.fillText('✦ Verified by Rishi-1 • JPL DE440 Lahiri (Privacy Protected)', 96, height - 110);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG export failed'))), 'image/png');
  });
}

export const Rishi1DailySpotlight: React.FC<Rishi1DailySpotlightProps> = ({
  profile,
  chart,
  packet,
  onOpenTrace,
}) => {
  const [shareNote, setShareNote] = useState<string | null>(null);
  const topRule = packet.active_rules[0];
  if (!topRule) return null;

  const handleShareParchment = async () => {
    try {
      const blob = await generateParchmentInsightPng(
        profile,
        chart,
        topRule.name,
        topRule.classical_source,
        topRule.guidance
      );
      const file = new File([blob], 'TaraVeda_Rishi1_Insight.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${topRule.name} — TaraVeda Rishi-1`,
          files: [file],
        });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'TaraVeda_Rishi1_Parchment.png';
      a.click();
      URL.revokeObjectURL(url);
      setShareNote('Warm Parchment card saved for WhatsApp.');
    } catch {
      setShareNote('Could not export card.');
    }
  };

  return (
    <section
      className="tv-card tv-stagger space-y-3"
      style={{
        animationDelay: '30ms',
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-gold)',
        color: 'var(--text-primary)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest whitespace-nowrap" style={{ color: 'var(--accent-gold)' }}>
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Rishi-1 Spotlight
        </div>
        <Rishi1VerificationBadge packet={packet} onOpenTrace={onOpenTrace} />
      </div>

      <h3 className="font-serif-editorial text-[21px] font-semibold text-white">
        Today&apos;s Active Focus: {topRule.name}
      </h3>

      <p className="text-sm leading-[1.6] text-slate-200">
        {topRule.guidance} Tap the verification badge above if you want to inspect the classical proof and planetary math.
      </p>

      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleShareParchment}
          className="tap-target pressable px-4 py-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5"
          style={{
            backgroundColor: '#F7F3EA',
            color: '#1C1917',
          }}
        >
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          Share Parchment Card
        </button>
        {shareNote && <span className="text-[11px] text-emerald-300">{shareNote}</span>}
      </div>
    </section>
  );
};
