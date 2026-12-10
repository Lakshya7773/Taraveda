import React, { useState } from 'react';
import { ChevronDown, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import type { SamudrikaReportPacket } from '../../lib/samudrika/samudrikaEvaluator';

interface SamudrikaReportCardProps {
  profileName: string;
  report: SamudrikaReportPacket;
}

export const SamudrikaReportCard: React.FC<SamudrikaReportCardProps> = ({
  profileName,
  report,
}) => {
  const [proofOpen, setProofOpen] = useState(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const handleShareParchment = async () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#F7F3EA';
      ctx.fillRect(0, 0, 1080, 1350);
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.strokeRect(48, 48, 984, 1254);

      ctx.fillStyle = '#B45309';
      ctx.font = '700 26px sans-serif';
      ctx.fillText('TARAVEDA • SAMUDRIKA SHASTRA', 96, 130);

      ctx.fillStyle = '#1C1917';
      ctx.font = '700 52px Georgia, serif';
      ctx.fillText(`${report.archetype} Archetype`, 96, 220);

      ctx.fillStyle = '#57534E';
      ctx.font = '500 28px sans-serif';
      ctx.fillText(`${profileName} • ${report.chartAlignmentStatus}`, 96, 280);

      ctx.fillStyle = '#1C1917';
      ctx.font = '500 32px Georgia, serif';
      const clean = report.narrativeText.replace(/\*\*/g, '').slice(0, 280);
      const words = clean.split(/\s+/);
      let line = '';
      let y = 400;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (ctx.measureText(test).width > 860) {
          ctx.fillText(line, 96, y);
          line = w;
          y += 48;
        } else {
          line = test;
        }
      }
      if (line) ctx.fillText(line, 96, y);

      ctx.fillStyle = '#15803D';
      ctx.font = '600 24px sans-serif';
      ctx.fillText('✦ Verified by Rishi-1 • Processed on-device', 96, 1240);

      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/png'));
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${profileName.replace(/\s+/g, '_')}_Samudrika.png`;
        a.click();
        URL.revokeObjectURL(url);
        setShareMsg('Warm Parchment card saved.');
      }
    } catch {
      setShareMsg('Could not export card.');
    }
  };

  return (
    <div
      className="rounded-3xl p-[var(--fluid-card-pad)] border space-y-3 min-w-0"
      style={{
        backgroundColor: '#0E111D',
        borderColor: 'rgba(212, 175, 55, 0.28)',
        color: '#F8FAFC',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className="tv-pill text-[11px] font-bold uppercase tracking-widest border"
          style={{
            backgroundColor: 'rgba(212, 175, 55, 0.14)',
            borderColor: 'rgba(212, 175, 55, 0.35)',
            color: '#D4AF37',
          }}
        >
          <span className="tv-pill-text">{report.archetype} Archetype</span>
        </span>

        <span
          className="tv-pill text-[11px] font-semibold border"
          style={{
            backgroundColor: 'rgba(16, 185, 129, 0.14)',
            borderColor: 'rgba(16, 185, 129, 0.35)',
            color: '#6EE7B7',
          }}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="tv-pill-text">✦ Verified by Rishi-1 • {report.chartAlignmentStatus}</span>
        </span>
      </div>

      <p className="text-sm leading-[1.6] text-slate-200 whitespace-pre-line">
        {report.narrativeText.replace(/\*\*/g, '')}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <button
          type="button"
          onClick={handleShareParchment}
          className="tap-target pressable px-4 py-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5"
          style={{ backgroundColor: '#F7F3EA', color: '#1C1917' }}
        >
          <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
          Share Parchment Card
        </button>

        <button
          type="button"
          onClick={() => setProofOpen((p) => !p)}
          aria-expanded={proofOpen}
          className="tap-target pressable text-xs font-semibold flex items-center gap-1"
          style={{ color: '#D4AF37' }}
        >
          Geometric &amp; Shastric Proof
          <ChevronDown className={`w-4 h-4 transition-transform ${proofOpen ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {shareMsg && <div className="text-[11px] text-emerald-300">{shareMsg}</div>}

      {proofOpen && (
        <div className="rounded-2xl p-3 border border-white/10 bg-black/30 space-y-2 text-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-300">
            <span>Reproducibility Score:</span>
            <span className="font-mono font-bold text-emerald-300">{report.scanReproducibilityScore}/100</span>
          </div>
          <div className="text-[11px] text-amber-200">{report.rectificationHint}</div>
          {report.findings.map((f) => (
            <div key={f.ruleId} className="rounded-xl p-2 border border-white/10 space-y-0.5">
              <div className="font-semibold text-white">
                {f.title} <span className="text-[10px] text-amber-300">({f.classicalSource})</span>
              </div>
              <div className="text-[11px] text-slate-300">{f.insight}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center gap-1.5 text-[10px] text-emerald-300">
        <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
        {report.dpdpNotice}
      </div>
    </div>
  );
};
