import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Lock,
  MessageSquare,
  Printer,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import type {
  BirthProfile,
  ChartConfig,
  DashaPeriod,
  HouseCusp,
  KundliChart,
  PlanetId,
  VargaId,
} from '../lib/jyotishTypes';
import { RASHI_NAMES, RASHI_SHORT } from '../lib/jyotishEngine';
import { VARGA_NAMES } from '../lib/vargaAndStrength';
import { SpringBottomSheet } from './SpringBottomSheet';
import {
  compareCandidateTimes,
  detectBtrMode,
  runBirthTimeRectification,
  type AdultBtrAnswers,
  type BtrResult,
  type YouthBtrAnswers,
} from '../lib/btrEngine';
import { generatePrivacySafeShareCard } from '../lib/shareCard';

interface KundliTabProps {
  profile: BirthProfile;
  chart: KundliChart;
  chartStyle: 'north' | 'south';
  onChartStyleChange: (style: 'north' | 'south') => void;
  config: ChartConfig;
  onConfigChange: (cfg: ChartConfig) => void;
  onLockRectifiedTime: (time: string, reason: string) => void;
  onAskRishiAboutHouse: (houseNumber: number) => void;
}

// North Indian Diamond House Centers (in 400x400 viewBox)
const NORTH_HOUSE_POS: Record<number, { x: number; y: number; rashiX: number; rashiY: number }> = {
  1: { x: 200, y: 105, rashiX: 200, rashiY: 168 },
  2: { x: 105, y: 52, rashiX: 105, rashiY: 22 },
  3: { x: 52, y: 105, rashiX: 22, rashiY: 105 },
  4: { x: 105, y: 200, rashiX: 168, rashiY: 200 },
  5: { x: 52, y: 295, rashiX: 22, rashiY: 295 },
  6: { x: 105, y: 348, rashiX: 105, rashiY: 382 },
  7: { x: 200, y: 295, rashiX: 200, rashiY: 235 },
  8: { x: 295, y: 348, rashiX: 295, rashiY: 382 },
  9: { x: 348, y: 295, rashiX: 378, rashiY: 295 },
  10: { x: 295, y: 200, rashiX: 232, rashiY: 200 },
  11: { x: 348, y: 105, rashiX: 378, rashiY: 105 },
  12: { x: 295, y: 52, rashiX: 295, rashiY: 22 },
};

// South Indian 4x4 Fixed Sign grid coordinates (rashi 0=Aries..11=Pisces -> col, row)
const SOUTH_RASHI_CELL: Record<number, { col: number; row: number }> = {
  11: { col: 0, row: 0 }, // Pisces
  0: { col: 1, row: 0 },  // Aries
  1: { col: 2, row: 0 },  // Taurus
  2: { col: 3, row: 0 },  // Gemini
  3: { col: 3, row: 1 },  // Cancer
  4: { col: 3, row: 2 },  // Leo
  5: { col: 3, row: 3 },  // Virgo
  6: { col: 2, row: 3 },  // Libra
  7: { col: 1, row: 3 },  // Scorpio
  8: { col: 0, row: 3 },  // Sagittarius
  9: { col: 0, row: 2 },  // Capricorn
  10: { col: 0, row: 1 }, // Aquarius
};

function renderPlanetBadgeText(chart: KundliChart, pid: PlanetId): string {
  const p = chart.planets[pid];
  let suffix = '';
  if (p.retrograde && pid !== 'Rahu' && pid !== 'Ketu') suffix += '(R)';
  if (p.combust) suffix += '(C)';
  return `${p.shortCode}${suffix}`;
}

export const KundliTab: React.FC<KundliTabProps> = ({
  profile,
  chart,
  chartStyle,
  onChartStyleChange,
  config,
  onConfigChange,
  onLockRectifiedTime,
  onAskRishiAboutHouse,
}) => {
  const [subTab, setSubTab] = useState<'chart' | 'btr' | 'vargas' | 'yogas' | 'dasha'>('chart');
  const [selectedVarga, setSelectedVarga] = useState<VargaId>('D9');
  const [selectedHouse, setSelectedHouse] = useState<HouseCusp | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  // Dasha drilldown state
  const [expandedMd, setExpandedMd] = useState<PlanetId>(chart.activeDasha.md.lord);
  const [expandedAd, setExpandedAd] = useState<PlanetId>(chart.activeDasha.ad.lord);

  // BTR State
  const btrMeta = useMemo(
    () => detectBtrMode(profile.dob, new Date().getFullYear()),
    [profile.dob]
  );
  const [youthAns, setYouthAns] = useState<YouthBtrAnswers>({
    mode: 'youth',
    stream: 'STEM/Math',
    relocationAge12to17: 'No',
    injuryOrSurgeryYear: '',
    siblingOrder: 'Eldest',
  });
  const [adultAns, setAdultAns] = useState<AdultBtrAnswers>({
    mode: 'adult',
    careerBreakthroughYear: '',
    relocationOrPropertyYear: '',
    marriageOrPartnershipYear: '',
    healthOrTurningPointYear: '',
  });
  const [btrResult, setBtrResult] = useState<BtrResult | null>(null);

  const candidateDiff = useMemo(() => {
    if (!profile.candidateTimes || profile.candidateTimes.length === 0) return null;
    return compareCandidateTimes(profile, profile.candidateTimes, config);
  }, [profile, config]);

  const handleRunBtr = () => {
    const ans = btrMeta.mode === 'youth' ? youthAns : adultAns;
    const res = runBirthTimeRectification(
      profile,
      ans,
      config,
      profile.sweepWindowMinutes ?? 30
    );
    setBtrResult(res);
  };

  const handleShareCard = async () => {
    try {
      setShareStatus('Rendering 4:5 card...');
      const blob = await generatePrivacySafeShareCard(profile, chart);
      const file = new File([blob], `${profile.name.replace(/\s+/g, '_')}_Kundli.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${profile.name} — TaraVeda Kundli`,
          text: `${profile.name} | Lagna: ${chart.lagna.rashiName} | Moon: ${chart.planets.Moon.rashiName}`,
          files: [file],
        });
        setShareStatus('Shared successfully.');
        return;
      }
      // Fallback: download PNG + try Capacitor Share
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${profile.name.replace(/\s+/g, '_')}_TaraVeda.png`;
      a.click();
      URL.revokeObjectURL(url);
      try {
        await Share.share({
          title: `${profile.name} — TaraVeda Kundli`,
          text: `${profile.name} | Lagna: ${chart.lagna.rashiName} | Moon: ${chart.planets.Moon.rashiName} | Active Dasha: ${chart.activeDasha.md.lord}`,
        });
      } catch {
        // ignore if web
      }
      setShareStatus('4:5 Privacy-Safe PNG downloaded.');
    } catch {
      setShareStatus('Could not generate share card.');
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Sub-Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-print">
        {(
          [
            { id: 'chart', label: 'Chart' },
            { id: 'vargas', label: 'Vargas & Strength' },
            { id: 'btr', label: 'BTR Solver' },
            { id: 'yogas', label: 'Yogas & Doshas' },
            { id: 'dasha', label: 'Triple Dasha' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            aria-pressed={subTab === t.id}
            className="tap-target pressable px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap"
            style={{
              backgroundColor: subTab === t.id ? 'var(--accent-saffron-fill)' : 'var(--bg-card)',
              borderColor: subTab === t.id ? 'var(--accent-saffron-fill)' : 'var(--border-card)',
              color: subTab === t.id ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* CHART SUB-TAB */}
      {subTab === 'chart' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div
            className="rounded-2xl p-3 border flex flex-wrap items-center justify-between gap-2 no-print"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
              {(['north', 'south'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChartStyleChange(st)}
                  className="tap-target px-3 py-1.5 text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: chartStyle === st ? 'var(--accent-saffron)' : 'transparent',
                    color: chartStyle === st ? '#FFFFFF' : 'var(--text-secondary)',
                  }}
                >
                  {st} Indian
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onConfigChange({
                    ...config,
                    nodeMode: config.nodeMode === 'TRUE' ? 'MEAN' : 'TRUE',
                  })
                }
                className="tap-target px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold"
                style={{ borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}
              >
                Node: {config.nodeMode}
              </button>
              <button
                type="button"
                onClick={() =>
                  onConfigChange({
                    ...config,
                    houseSystem: config.houseSystem === 'WHOLE_SIGN' ? 'SRIPATI' : 'WHOLE_SIGN',
                  })
                }
                className="tap-target px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold"
                style={{ borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}
              >
                {config.houseSystem === 'WHOLE_SIGN' ? 'Whole Sign' : 'Sripati Bhava'}
              </button>
            </div>
          </div>

          {/* Interactive SVG Viewport with Pinch-Zoom & 180ms Cross-Fade */}
          <div
            className="rounded-2xl p-3 border overflow-hidden print-card"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border-card)',
              touchAction: 'pan-x pan-y pinch-zoom',
            }}
          >
            <div key={chartStyle} className="chart-crossfade max-w-[380px] mx-auto">
              {chartStyle === 'north' ? (
                <svg viewBox="0 0 400 400" className="w-full h-auto select-none">
                  {/* Outer Box & Diagonals & Inner Diamond */}
                  <rect
                    x="8"
                    y="8"
                    width="384"
                    height="384"
                    fill="none"
                    stroke="var(--border-card)"
                    strokeWidth="2"
                  />
                  <line x1="8" y1="8" x2="392" y2="392" stroke="var(--border-card)" strokeWidth="1.5" />
                  <line x1="392" y1="8" x2="8" y2="392" stroke="var(--border-card)" strokeWidth="1.5" />
                  <polygon
                    points="200,8 392,200 200,392 8,200"
                    fill="none"
                    stroke="var(--accent-saffron)"
                    strokeWidth="1.75"
                  />

                  {chart.houses.map((h) => {
                    const pos = NORTH_HOUSE_POS[h.house];
                    const useTwoCol = h.planets.length >= 4;
                    return (
                      <g
                        key={h.house}
                        data-house={h.house}
                        role="button"
                        aria-label={`Inspect House ${h.house}`}
                        onClick={() => setSelectedHouse(h)}
                        className="cursor-pointer"
                      >
                        {/* >= 44x44px invisible tap target */}
                        <rect
                          x={pos.x - 28}
                          y={pos.y - 28}
                          width="56"
                          height="56"
                          fill="transparent"
                        />
                        {/* Rashi number */}
                        <text
                          x={pos.rashiX}
                          y={pos.rashiY}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill="var(--accent-saffron)"
                        >
                          {h.rashi + 1}
                        </text>
                        {h.house === 1 && (
                          <text
                            x={pos.x}
                            y={pos.y - 24}
                            textAnchor="middle"
                            fontSize="9"
                            fontWeight="700"
                            fill="var(--accent-sage)"
                          >
                            ASC
                          </text>
                        )}
                        {/* Planet labels — auto-stack into 2-col micro-grid when 4+ */}
                        {h.planets.map((pid, idx) => {
                          const colOffset = useTwoCol ? (idx % 2 === 0 ? -18 : 18) : 0;
                          const rowIdx = useTwoCol ? Math.floor(idx / 2) : idx;
                          const startY =
                            pos.y - ((useTwoCol ? Math.ceil(h.planets.length / 2) : h.planets.length) - 1) * 6.5;
                          return (
                            <text
                              key={pid}
                              x={pos.x + colOffset}
                              y={startY + rowIdx * 13}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="600"
                              fill="var(--text-primary)"
                            >
                              {renderPlanetBadgeText(chart, pid)}
                            </text>
                          );
                        })}
                      </g>
                    );
                  })}
                </svg>
              ) : (
                <svg viewBox="0 0 400 400" className="w-full h-auto select-none">
                  {/* 4x4 South Indian Grid */}
                  {Array.from({ length: 12 }).map((_, rashiIdx) => {
                    const cell = SOUTH_RASHI_CELL[rashiIdx];
                    const x = 8 + cell.col * 96;
                    const y = 8 + cell.row * 96;
                    const house = chart.houses.find((h) => h.rashi === rashiIdx)!;
                    const isLagna = house.house === 1;
                    const useTwoCol = house.planets.length >= 4;

                    return (
                      <g
                        key={rashiIdx}
                        data-house={house.house}
                        role="button"
                        aria-label={`Inspect House ${house.house}`}
                        onClick={() => setSelectedHouse(house)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={x}
                          y={y}
                          width="96"
                          height="96"
                          fill={isLagna ? 'var(--accent-saffron-soft)' : 'transparent'}
                          stroke="var(--border-card)"
                          strokeWidth="1.5"
                        />
                        <text
                          x={x + 8}
                          y={y + 16}
                          fontSize="10"
                          fontWeight="700"
                          fill="var(--accent-saffron)"
                        >
                          {RASHI_SHORT[rashiIdx]}
                        </text>
                        {isLagna && (
                          <text
                            x={x + 88}
                            y={y + 16}
                            textAnchor="end"
                            fontSize="9"
                            fontWeight="700"
                            fill="var(--accent-sage)"
                          >
                            ASC
                          </text>
                        )}
                        {house.planets.map((pid, idx) => {
                          const colOffset = useTwoCol ? (idx % 2 === 0 ? 28 : 68) : 48;
                          const rowIdx = useTwoCol ? Math.floor(idx / 2) : idx;
                          return (
                            <text
                              key={pid}
                              x={x + colOffset}
                              y={y + 36 + rowIdx * 14}
                              textAnchor="middle"
                              fontSize="11"
                              fontWeight="600"
                              fill="var(--text-primary)"
                            >
                              {renderPlanetBadgeText(chart, pid)}
                            </text>
                          );
                        })}
                      </g>
                    );
                  })}
                  {/* Center Box */}
                  <rect
                    x="104"
                    y="104"
                    width="192"
                    height="192"
                    fill="var(--bg-canvas)"
                    stroke="var(--border-card)"
                    strokeWidth="1.5"
                  />
                  <text
                    x="200"
                    y="188"
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight="700"
                    fill="var(--text-primary)"
                  >
                    {profile.name}
                  </text>
                  <text
                    x="200"
                    y="210"
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--text-secondary)"
                  >
                    Lagna: {chart.lagna.rashiName.split(' ')[0]}
                  </text>
                  <text
                    x="200"
                    y="228"
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--accent-saffron)"
                  >
                    Lahiri {chart.ayanamsaDms}
                  </text>
                </svg>
              )}
            </div>
            <p className="text-[11px] text-center mt-2 no-print" style={{ color: 'var(--text-secondary)' }}>
              Tap any house to inspect Rashi lord, degrees, Nakshatra & KP Sub-Lord • Pinch to zoom
            </p>
          </div>

          {/* Share & Print Actions */}
          <div className="flex gap-2 no-print">
            <button
              type="button"
              onClick={handleShareCard}
              className="tap-target flex-1 px-4 py-2.5 rounded-xl font-semibold text-xs text-white flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-saffron)' }}
            >
              <Share2 className="w-4 h-4" />
              4:5 Privacy-Safe Share Card
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="tap-target px-4 py-2.5 rounded-xl border font-semibold text-xs flex items-center justify-center gap-2"
              style={{ borderColor: 'var(--border-card)', color: 'var(--text-primary)' }}
            >
              <Printer className="w-4 h-4" />
              Print A4 PDF
            </button>
          </div>
          {shareStatus && (
            <p className="text-xs text-center no-print" style={{ color: 'var(--accent-sage)' }}>
              {shareStatus}
            </p>
          )}

          {/* Planetary Degrees Table */}
          <div
            className="rounded-2xl p-4 border print-card"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <h3 className="font-serif-editorial text-lg font-semibold mb-3">
              Planetary Longitudes (Sidereal Lahiri)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left" style={{ borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}>
                    <th className="py-2 pr-2">Graha</th>
                    <th className="py-2 pr-2">Rashi</th>
                    <th className="py-2 pr-2">Degree</th>
                    <th className="py-2 pr-2">Nakshatra</th>
                    <th className="py-2">KP Sub</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b" style={{ borderColor: 'var(--border-card)' }}>
                    <td className="py-2 pr-2 font-semibold">Lagna</td>
                    <td className="py-2 pr-2">{chart.lagna.rashiName.split(' ')[0]}</td>
                    <td className="py-2 pr-2 tabular-nums">{chart.lagna.dms}</td>
                    <td className="py-2 pr-2">
                      {chart.lagna.nakshatra.name} P{chart.lagna.nakshatra.pada}
                    </td>
                    <td className="py-2">{chart.lagna.nakshatra.kpSubLord}</td>
                  </tr>
                  {chart.planetList.map((p) => (
                    <tr key={p.id} className="border-b last:border-b-0" style={{ borderColor: 'var(--border-card)' }}>
                      <td className="py-2 pr-2 font-semibold">
                        {p.id}{' '}
                        {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' && (
                          <span className="text-[10px] px-1 rounded bg-amber-500/15 text-amber-600">R</span>
                        )}
                        {p.combust && (
                          <span className="text-[10px] px-1 rounded bg-red-500/15 text-red-600 ml-0.5">C</span>
                        )}
                      </td>
                      <td className="py-2 pr-2">
                        {p.rashiName.split(' ')[0]} (H{p.house})
                      </td>
                      <td className="py-2 pr-2 tabular-nums">{p.dms}</td>
                      <td className="py-2 pr-2">
                        {p.nakshatra.name} P{p.nakshatra.pada}
                      </td>
                      <td className="py-2">{p.nakshatra.kpSubLord}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* VARGAS & STRENGTH SUB-TAB (D1-D60, Shadbala, Ashtakavarga, Chara Karakas) */}
      {subTab === 'vargas' && (
        <div className="space-y-4">
          {/* Shodashvarga Selector */}
          <section
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-serif-editorial text-lg font-semibold">Shodashvarga (D1–D60)</h3>
              <select
                value={selectedVarga}
                onChange={(e) => setSelectedVarga(e.target.value as VargaId)}
                className="min-h-[40px] px-3 rounded-xl border text-xs font-semibold"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              >
                {(Object.keys(VARGA_NAMES) as VargaId[]).map((vid) => (
                  <option key={vid} value={vid}>
                    {vid} — {VARGA_NAMES[vid]}
                  </option>
                ))}
              </select>
            </div>
            <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {selectedVarga} Lagna: <strong>{RASHI_NAMES[chart.vargas[selectedVarga].lagnaRashi]}</strong>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {chart.planetList.map((p) => {
                const vr = chart.vargas[selectedVarga].planetRashis[p.id];
                const vh = chart.vargas[selectedVarga].planetHouses[p.id];
                return (
                  <div
                    key={p.id}
                    className="rounded-xl p-2 border text-xs"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  >
                    <div className="font-semibold">{p.id}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {RASHI_SHORT[vr]} (H{vh})
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Shadbala & Ashtakavarga */}
          <section
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <h3 className="font-serif-editorial text-lg font-semibold">Shadbala & BAV Bindus</h3>
            <div className="space-y-2">
              {(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const).map((pid) => {
                const sb = chart.shadbala[pid];
                const bavScore = chart.ashtakavarga.bav[pid][chart.planets[pid].rashi];
                return (
                  <div
                    key={pid}
                    className="rounded-xl p-2.5 border text-xs space-y-1.5"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="font-semibold">{pid}</span>{' '}
                        <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                          • {sb.totalRupas} Rupas (req {sb.requiredRupas}) • BAV {bavScore}/8
                        </span>
                      </div>
                      <span
                        className="font-bold tabular-nums px-2 py-0.5 rounded-full text-[11px]"
                        style={{
                          backgroundColor: sb.meetsMinimum ? 'var(--accent-sage-soft)' : 'var(--accent-kumkum-soft)',
                          color: sb.meetsMinimum ? 'var(--accent-sage)' : 'var(--accent-kumkum)',
                        }}
                      >
                        {sb.percentRequired}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-card)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.max(8, sb.percentRequired))}%`,
                          backgroundColor: sb.meetsMinimum ? 'var(--accent-sage)' : 'var(--accent-kumkum)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t text-xs" style={{ borderColor: 'var(--border-card)' }}>
              <div className="font-semibold mb-1.5">Sarvashtakavarga (SAV Total: {chart.ashtakavarga.totalSav})</div>
              <div className="grid grid-cols-6 gap-1.5 text-center tabular-nums">
                {chart.ashtakavarga.savByHouse.map((pts, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg p-1.5 border text-[11px]"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  >
                    <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>H{idx + 1}</div>
                    <div className="font-bold">{pts}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Jaimini Chara Karakas */}
          <section
            className="rounded-2xl p-4 border space-y-2"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <h3 className="font-serif-editorial text-lg font-semibold">Jaimini Chara Karakas</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {chart.charaKarakas.map((ck) => (
                <div
                  key={ck.karaka}
                  className="rounded-xl p-2.5 border flex items-center justify-between text-xs"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                >
                  <div>
                    <span className="font-bold" style={{ color: 'var(--accent-saffron)' }}>{ck.karaka}</span>{' '}
                    <span>• {ck.planet}</span>
                  </div>
                  <span className="tabular-nums" style={{ color: 'var(--text-secondary)' }}>{ck.dms}</span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* BTR SOLVER SUB-TAB */}
      {subTab === 'btr' && (
        <div className="space-y-4">
          {/* Candidate Diff Card */}
          {candidateDiff && candidateDiff.items.length > 1 && (
            <section
              className="rounded-2xl p-4 border"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
            >
              <h3 className="font-serif-editorial text-lg font-semibold mb-1">
                Multi-Candidate Family Time Diff
              </h3>
              <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
                {candidateDiff.lagnaChanges
                  ? 'Lagna Rashi shifts across your family times — rectification is strongly recommended.'
                  : candidateDiff.padaChanges
                    ? 'Lagna Nakshatra Pada shifts across candidates.'
                    : 'Lagna remains stable across candidate times.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {candidateDiff.items.map((item) => (
                  <div
                    key={item.candidate.id}
                    className="rounded-xl p-3 border"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  >
                    <div className="text-xs font-bold" style={{ color: 'var(--accent-saffron)' }}>
                      {item.candidate.label} ({item.candidate.time})
                    </div>
                    <div className="text-sm font-semibold mt-1">{item.lagnaRashi}</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {item.lagnaNakshatraPada}
                    </div>
                  </div>
                ))}
              </div>
              {candidateDiff.shiftedPlanets.length > 0 && (
                <p className="text-xs mt-2" style={{ color: 'var(--accent-kumkum)' }}>
                  House-shifting planets: {candidateDiff.shiftedPlanets.join(', ')}
                </p>
              )}
            </section>
          )}

          {/* Age-Adaptive Retrodiction Form */}
          <section
            className="rounded-2xl p-4 border space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif-editorial text-lg font-semibold">
                  Age-Adaptive BTR ({btrMeta.mode === 'youth' ? 'Youth Mode 14–20' : 'Adult Mode 21+'})
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Detected age {btrMeta.age} yrs • Sweeping ±{profile.sweepWindowMinutes ?? 30} min
                </p>
              </div>
              {profile.rectifiedTime && (
                <span
                  className="text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1"
                  style={{ backgroundColor: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}
                >
                  <Lock className="w-3 h-3" /> {profile.rectifiedTime}
                </span>
              )}
            </div>

            {btrMeta.mode === 'youth' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    1. Academic stream after Class 10
                  </label>
                  <select
                    value={youthAns.stream}
                    onChange={(e) =>
                      setYouthAns({ ...youthAns, stream: e.target.value as YouthBtrAnswers['stream'] })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  >
                    <option value="STEM/Math">STEM / Math</option>
                    <option value="Commerce/Finance">Commerce / Finance</option>
                    <option value="Arts/Humanities">Arts / Humanities</option>
                    <option value="Sports/Design">Sports / Design</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    2. School change, hostel move, or relocation (ages 12–17)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Yes', 'No'] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setYouthAns({ ...youthAns, relocationAge12to17: v })}
                        className="tap-target rounded-xl border text-sm font-medium"
                        style={{
                          backgroundColor:
                            youthAns.relocationAge12to17 === v
                              ? 'var(--accent-saffron-soft)'
                              : 'var(--bg-canvas)',
                          borderColor:
                            youthAns.relocationAge12to17 === v
                              ? 'var(--accent-saffron)'
                              : 'var(--border-card)',
                        }}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      3. Injury / surgery year
                    </label>
                    <input
                      type="number"
                      placeholder="e.g. 2023"
                      value={youthAns.injuryOrSurgeryYear}
                      onChange={(e) =>
                        setYouthAns({ ...youthAns, injuryOrSurgeryYear: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">4. Sibling order</label>
                    <select
                      value={youthAns.siblingOrder}
                      onChange={(e) =>
                        setYouthAns({
                          ...youthAns,
                          siblingOrder: e.target.value as YouthBtrAnswers['siblingOrder'],
                        })
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                    >
                      <option value="Eldest">Eldest</option>
                      <option value="Middle">Middle</option>
                      <option value="Youngest">Youngest</option>
                      <option value="Only Child">Only Child</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    1. First job / career breakthrough year
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 2018"
                    value={adultAns.careerBreakthroughYear}
                    onChange={(e) =>
                      setAdultAns({ ...adultAns, careerBreakthroughYear: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    2. Major city/property relocation year
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 2021"
                    value={adultAns.relocationOrPropertyYear}
                    onChange={(e) =>
                      setAdultAns({ ...adultAns, relocationOrPropertyYear: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    3. Marriage / partnership milestone year
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 2022"
                    value={adultAns.marriageOrPartnershipYear}
                    onChange={(e) =>
                      setAdultAns({ ...adultAns, marriageOrPartnershipYear: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    4. Health recovery / turning point year
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 2020"
                    value={adultAns.healthOrTurningPointYear}
                    onChange={(e) =>
                      setAdultAns({ ...adultAns, healthOrTurningPointYear: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleRunBtr}
              className="tap-target w-full px-4 py-3 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-saffron)' }}
            >
              <Sparkles className="w-4 h-4" />
              Backtest & Score Birth Minutes
            </button>

            {btrResult && (
              <div
                className="rounded-xl p-4 border space-y-3"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--accent-sage)' }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold uppercase" style={{ color: 'var(--accent-sage)' }}>
                      Winning Rectified Minute
                    </div>
                    <div className="text-2xl font-bold tabular-nums">{btrResult.winningTime}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLockRectifiedTime(btrResult.winningTime, btrResult.summaryReason)}
                    className="tap-target px-4 py-2 rounded-xl font-semibold text-xs text-white flex items-center gap-1.5"
                    style={{ backgroundColor: 'var(--accent-sage)' }}
                  >
                    <Check className="w-4 h-4" />
                    Lock This Time
                  </button>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                  {btrResult.summaryReason}
                </p>
                <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--border-card)' }}>
                  {btrResult.topCandidates.map((c) => (
                    <div key={`${c.time}-${c.sourceLabel}`} className="flex items-center justify-between text-xs">
                      <span className="tabular-nums font-medium">
                        {c.time} ({c.sourceLabel}) • {c.lagnaRashi.split(' ')[0]}
                      </span>
                      <span className="font-bold tabular-nums" style={{ color: 'var(--accent-saffron)' }}>
                        {c.score}/100
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* YOGAS & DOSHAS SUB-TAB */}
      {subTab === 'yogas' && (
        <div className="space-y-3">
          {chart.yogas.map((y) => (
            <div
              key={y.name}
              className="rounded-2xl p-4 border"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <h4 className="font-serif-editorial text-base font-semibold">
                  {y.name} <span className="text-xs font-normal">({y.sanskritName})</span>
                </h4>
                <span
                  className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                  style={{
                    backgroundColor:
                      y.strength === 'Strong'
                        ? 'var(--accent-sage-soft)'
                        : y.strength === 'Cancelled'
                          ? 'var(--accent-saffron-soft)'
                          : y.present
                            ? 'var(--accent-kumkum-soft)'
                            : 'var(--bg-subtle)',
                    color:
                      y.strength === 'Strong'
                        ? 'var(--accent-sage)'
                        : y.strength === 'Cancelled'
                          ? 'var(--accent-saffron)'
                          : y.present
                            ? 'var(--accent-kumkum)'
                            : 'var(--text-secondary)',
                  }}
                >
                  {y.strength}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {y.description}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* VIMSHOTTARI DASHA SUB-TAB */}
      {subTab === 'dasha' && (
        <div className="space-y-3">
          <div
            className="rounded-2xl p-4 border space-y-2"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
              Active Triple-Dasha Convergence Now
            </div>
            <div className="font-serif-editorial text-xl font-semibold">
              Vimshottari: {chart.activeDasha.md.lord} → {chart.activeDasha.ad.lord} → {chart.activeDasha.pd.lord} → {chart.activeDasha.sd.lord}
            </div>
            <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              SD Window: {chart.activeDasha.sd.startDate} to {chart.activeDasha.sd.endDate}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
              <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                <strong>Yogini (36-Yr):</strong> {chart.activeYogini.md.yogini}–{chart.activeYogini.ad.yogini} ({chart.activeYogini.ad.startDate}–{chart.activeYogini.ad.endDate})
              </div>
              <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                <strong>Jaimini Chara:</strong> {chart.activeChara.md.rashiName}–{chart.activeChara.ad.rashiName} ({chart.activeChara.ad.startDate}–{chart.activeChara.ad.endDate})
              </div>
            </div>
          </div>

          {chart.dashas.map((md: DashaPeriod) => {
            const isOpen = expandedMd === md.lord;
            const isActiveMd = chart.activeDasha.md.lord === md.lord;
            return (
              <div
                key={`${md.lord}-${md.startDate}`}
                className="rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: isActiveMd ? 'var(--accent-saffron)' : 'var(--border-card)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedMd(md.lord)}
                  className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between text-left"
                >
                  <div>
                    <div className="text-sm font-semibold flex items-center gap-2">
                      {md.lord} Mahadasha ({md.years} yrs)
                      {isActiveMd && (
                        <span
                          className="text-[10px] px-2 py-0.5 rounded-full font-bold"
                          style={{ backgroundColor: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}
                        >
                          ACTIVE
                        </span>
                      )}
                    </div>
                    <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {md.startDate} – {md.endDate}
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                </button>

                {isOpen && md.children && (
                  <div className="px-4 pb-3 space-y-2 border-t pt-2" style={{ borderColor: 'var(--border-card)' }}>
                    {md.children.map((ad) => {
                      const adOpen = expandedAd === ad.lord;
                      return (
                        <div key={`${ad.lord}-${ad.startDate}`} className="rounded-xl border p-2.5" style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-canvas)' }}>
                          <button
                            type="button"
                            onClick={() => setExpandedAd(ad.lord)}
                            className="w-full flex items-center justify-between text-left min-h-[36px]"
                          >
                            <span className="text-xs font-semibold">
                              {md.lord}–{ad.lord} AD
                            </span>
                            <span className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                              {ad.startDate} – {ad.endDate}
                            </span>
                          </button>
                          {adOpen && ad.children && (
                            <div className="mt-2 pt-2 border-t grid grid-cols-1 gap-1" style={{ borderColor: 'var(--border-card)' }}>
                              {ad.children.map((pd) => (
                                <div key={`${pd.lord}-${pd.startDate}`} className="flex justify-between text-[11px] tabular-nums">
                                  <span>{pd.lord} PD</span>
                                  <span style={{ color: 'var(--text-secondary)' }}>
                                    {pd.startDate} – {pd.endDate}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Spring-Animated 1:1 Pointer-Tracked House & Planet Inspector Bottom Sheet */}
      <SpringBottomSheet
        open={Boolean(selectedHouse)}
        onClose={() => setSelectedHouse(null)}
        ariaLabel={selectedHouse ? `House ${selectedHouse.house} Inspector` : 'House Inspector'}
      >
        {selectedHouse && (
          <div>
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
                  House {selectedHouse.house} Inspector
                </div>
                <h3 className="font-serif-editorial text-2xl font-semibold">
                  {selectedHouse.rashiName}
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Rashi Lord: <strong>{selectedHouse.rashiLord}</strong> • Cusp Mid: <span className="tabular-nums">{selectedHouse.dms}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHouse(null)}
                className="tap-target pressable rounded-full flex items-center justify-center border"
                style={{ borderColor: 'var(--border-card)' }}
                aria-label="Close inspector"
              >
                <X className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>

            {selectedHouse.planets.length === 0 ? (
              <p className="text-sm py-3" style={{ color: 'var(--text-secondary)' }}>
                No planets occupy House {selectedHouse.house}. Results are governed by Rashi Lord{' '}
                <strong>{selectedHouse.rashiLord}</strong> (placed in House{' '}
                {chart.planets[selectedHouse.rashiLord].house}).
              </p>
            ) : (
              <div className="space-y-2.5 max-h-60 overflow-y-auto my-3">
                {selectedHouse.planets.map((pid) => {
                  const p = chart.planets[pid];
                  return (
                    <div
                      key={pid}
                      className="rounded-xl p-3 border"
                      style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">
                          {p.id} <span className="text-xs font-normal">({p.sanskritName})</span>
                        </span>
                        <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent-saffron)' }}>
                          {p.dms}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-card)' }}>
                          {p.dignity}
                        </span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-card)' }}>
                          {p.nakshatra.name} P{p.nakshatra.pada}
                        </span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-card)' }}>
                          KP Sub: {p.nakshatra.kpSubLord}
                        </span>
                        {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                            Retrograde (R)
                          </span>
                        )}
                        {p.combust && (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 font-semibold">
                            Combust (C)
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const hNum = selectedHouse.house;
                setSelectedHouse(null);
                onAskRishiAboutHouse(hNum);
              }}
              className="tap-target pressable w-full mt-2 px-4 py-3 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-saffron-fill)' }}
            >
              <MessageSquare className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              Ask Rishi-1 about House {selectedHouse.house}
            </button>

            <div className="flex items-center justify-center gap-1.5 mt-2 text-[11px]" style={{ color: 'var(--accent-sage)' }}>
              <ShieldCheck className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              Deterministic Topocentric JPL DE440 Ephemeris
            </div>
          </div>
        )}
      </SpringBottomSheet>
    </div>
  );
};
