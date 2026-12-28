import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Lock,
  MessageSquare,
  Printer,
  Share2,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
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
  PlanetPosition,
  SevenPlanetId,
  VargaId,
} from '../lib/jyotishTypes';
import { RASHI_NAMES, RASHI_SHORT } from '../lib/jyotishEngine';
import { VARGA_NAMES } from '../lib/vargaAndStrength';
import { generatePlainLanguageBlueprint } from '../lib/plainLanguageNarrator';
import {
  compareCandidateTimes,
  detectBtrMode,
  runBirthTimeRectification,
  type AdultBtrAnswers,
  type BtrResult,
  type YouthBtrAnswers,
} from '../lib/btrEngine';
import { generatePrivacySafeShareCard } from '../lib/shareCard';
import { generateFullKundliPdf, triggerPdfDownload } from '../lib/pdfExport';
import { evaluateRishi1PlaybookClient } from '../lib/rishi1Playbook';
import { speakText, stopOfflineSpeech } from '../lib/voiceEngine';
import { SpringBottomSheet } from './SpringBottomSheet';

export type KundliSubTab = 'summary' | 'planets' | 'dashas' | 'vargas' | 'btr';

interface KundliTabProps {
  profile: BirthProfile;
  chart: KundliChart;
  chartStyle: 'north' | 'south';
  onChartStyleChange: (style: 'north' | 'south') => void;
  config: ChartConfig;
  onConfigChange: (cfg: ChartConfig) => void;
  onLockRectifiedTime: (time: string, reason: string) => void;
  onAskRishiAboutHouse: (houseNumber: number) => void;
  initialSubTab?: KundliSubTab | null;
  onConsumeInitialSubTab?: () => void;
  highlightedHouse?: number | null;
}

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

const SOUTH_RASHI_CELL: Record<number, { col: number; row: number }> = {
  11: { col: 0, row: 0 },
  0: { col: 1, row: 0 },
  1: { col: 2, row: 0 },
  2: { col: 3, row: 0 },
  3: { col: 3, row: 1 },
  4: { col: 3, row: 2 },
  5: { col: 3, row: 3 },
  6: { col: 2, row: 3 },
  7: { col: 1, row: 3 },
  8: { col: 0, row: 3 },
  9: { col: 0, row: 2 },
  10: { col: 0, row: 1 },
};

function renderPlanetBadgeText(chart: KundliChart, pid: PlanetId): string {
  const p = chart.planets[pid];
  let suffix = '';
  if (p.retrograde && pid !== 'Rahu' && pid !== 'Ketu') suffix += '(R)';
  if (p.combust) suffix += '(C)';
  return `${p.shortCode}${suffix}`;
}

function isSeven(p: PlanetId): p is SevenPlanetId {
  return p !== 'Rahu' && p !== 'Ketu';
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
  initialSubTab,
  onConsumeInitialSubTab,
  highlightedHouse,
}) => {
  const [subTab, setSubTab] = useState<KundliSubTab>('summary');
  const [selectedHouse, setSelectedHouse] = useState<HouseCusp | null>(null);
  const [selectedPlanet, setSelectedPlanet] = useState<PlanetPosition | null>(null);
  const [expandedPillar, setExpandedPillar] = useState<string | null>(null);
  const [selectedVarga, setSelectedVarga] = useState<VargaId>('D9');
  const [expandedMd, setExpandedMd] = useState<PlanetId>(chart.activeDasha.md.lord);
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [isSpeakingSummary, setIsSpeakingSummary] = useState(false);

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
      onConsumeInitialSubTab?.();
    }
  }, [initialSubTab, onConsumeInitialSubTab]);

  const blueprint = useMemo(
    () => generatePlainLanguageBlueprint(profile, chart, 'en'),
    [profile, chart]
  );

  // BTR State
  const btrMeta = useMemo(
    () => detectBtrMode(profile.dob, new Date().getFullYear()),
    [profile.dob]
  );
  const [youthAns, setYouthAns] = useState<YouthBtrAnswers>({
    mode: 'youth',
    subjectStyle: 'STEM/Logic',
    familyPosition: 'Eldest child',
    pressureReaction: 'Calm checklist',
    recentShift: 'Steady at home',
  });
  const [adultAns, setAdultAns] = useState<AdultBtrAnswers>({
    mode: 'adult',
    careerPattern: 'Smooth early start',
    livingLocation: 'Same birth city',
    moneyHabit: 'Growth reinvestor',
    stressResponse: 'Analyze quietly first',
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
      const blob = await generatePrivacySafeShareCard(profile, chart);
      const file = new File([blob], `${profile.name.replace(/\s+/g, '_')}_Kundli.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${profile.name} — TaraVeda Kundli`,
          text: `${profile.name} | Lagna: ${chart.lagna.rashiName}`,
          files: [file],
        });
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${profile.name.replace(/\s+/g, '_')}_TaraVeda.png`;
      a.click();
      URL.revokeObjectURL(url);
      try {
        await Share.share({
          title: `${profile.name} — TaraVeda Kundli`,
          text: `${profile.name} | Lagna: ${chart.lagna.rashiName}`,
        });
      } catch {
        // ignore
      }
      setShareStatus('4:5 Privacy-Safe PNG saved.');
    } catch {
      setShareStatus('Could not generate share card.');
    }
  };

  const handleExportPdf = () => {
    try {
      const pkt = evaluateRishi1PlaybookClient(chart, 'en');
      const { blob, filename } = generateFullKundliPdf(profile, chart, pkt);
      triggerPdfDownload(blob, filename);
      setShareStatus(`Full Kundli PDF (${filename}) exported offline.`);
    } catch {
      window.print();
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* TOP: Segmented Toggle + Centered Interactive SVG Chart */}
      <section
        className="rounded-3xl p-5 border print-card"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
          touchAction: 'pan-x pan-y pinch-zoom',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3 no-print">
          <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
            {(['north', 'south'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => onChartStyleChange(st)}
                aria-pressed={chartStyle === st}
                className="tap-target pressable-instant px-3.5 py-1.5 text-xs font-semibold capitalize"
                style={{
                  backgroundColor: chartStyle === st ? 'var(--accent-gold)' : 'transparent',
                  color: chartStyle === st ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                }}
              >
                {st} Indian
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShareCard}
              className="tap-target pressable px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
              style={{ borderColor: 'var(--border-card)' }}
              aria-label="Share 4:5 Card"
            >
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              Share
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="tap-target pressable px-3 rounded-xl border text-xs font-semibold flex items-center gap-1"
              style={{ borderColor: 'var(--border-card)' }}
              aria-label="Export Full Kundli PDF"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              PDF
            </button>
          </div>
        </div>

        <div key={chartStyle} className="chart-crossfade w-full max-w-[min(92vw,400px)] aspect-square mx-auto my-3">
          {chartStyle === 'north' ? (
            <svg viewBox="0 0 400 400" className="w-full h-full select-none">
              <rect x="8" y="8" width="384" height="384" fill="none" stroke="var(--border-card)" strokeWidth="2" />
              <line x1="8" y1="8" x2="392" y2="392" stroke="var(--border-card)" strokeWidth="1.5" />
              <line x1="392" y1="8" x2="8" y2="392" stroke="var(--border-card)" strokeWidth="1.5" />
              <polygon points="200,8 392,200 200,392 8,200" fill="none" stroke="var(--accent-saffron)" strokeWidth="1.75" />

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
                    <rect
                      x={pos.x - 28}
                      y={pos.y - 28}
                      width="56"
                      height="56"
                      rx="10"
                      fill={highlightedHouse === h.house ? 'var(--accent-saffron-soft)' : 'transparent'}
                      stroke={highlightedHouse === h.house ? 'var(--accent-saffron)' : 'none'}
                      strokeWidth="1.5"
                    />
                    <text x={pos.rashiX} y={pos.rashiY} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--accent-saffron)">
                      {h.rashi + 1}
                    </text>
                    {h.house === 1 && (
                      <text x={pos.x} y={pos.y - 24} textAnchor="middle" fontSize="9" fontWeight="700" fill="var(--accent-sage)">
                        ASC
                      </text>
                    )}
                    {h.planets.map((pid, idx) => {
                      const colOffset = useTwoCol ? (idx % 2 === 0 ? -18 : 18) : 0;
                      const rowIdx = useTwoCol ? Math.floor(idx / 2) : idx;
                      const startY = pos.y - ((useTwoCol ? Math.ceil(h.planets.length / 2) : h.planets.length) - 1) * 6.5;
                      return (
                        <text key={pid} x={pos.x + colOffset} y={startY + rowIdx * 13} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--text-primary)">
                          {renderPlanetBadgeText(chart, pid)}
                        </text>
                      );
                    })}
                  </g>
                );
              })}
            </svg>
          ) : (
            <svg viewBox="0 0 400 400" className="w-full h-full select-none">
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
                      fill={
                        highlightedHouse === house.house || isLagna
                          ? 'var(--accent-saffron-soft)'
                          : 'transparent'
                      }
                      stroke={highlightedHouse === house.house ? 'var(--accent-saffron)' : 'var(--border-card)'}
                      strokeWidth={highlightedHouse === house.house ? '2.5' : '1.5'}
                    />
                    <text x={x + 8} y={y + 16} fontSize="10" fontWeight="700" fill="var(--accent-saffron)">
                      {RASHI_SHORT[rashiIdx]}
                    </text>
                    {isLagna && (
                      <text x={x + 88} y={y + 16} textAnchor="end" fontSize="9" fontWeight="700" fill="var(--accent-sage)">
                        ASC
                      </text>
                    )}
                    {house.planets.map((pid, idx) => {
                      const colOffset = useTwoCol ? (idx % 2 === 0 ? 28 : 68) : 48;
                      const rowIdx = useTwoCol ? Math.floor(idx / 2) : idx;
                      return (
                        <text key={pid} x={x + colOffset} y={y + 36 + rowIdx * 14} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--text-primary)">
                          {renderPlanetBadgeText(chart, pid)}
                        </text>
                      );
                    })}
                  </g>
                );
              })}
              <rect x="104" y="104" width="192" height="192" fill="var(--bg-canvas)" stroke="var(--border-card)" strokeWidth="1.5" />
              <text x="200" y="192" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--text-primary)">
                {profile.name}
              </text>
              <text x="200" y="212" textAnchor="middle" fontSize="11" fill="var(--text-secondary)">
                {chart.lagna.rashiName.split(' ')[0]} Lagna
              </text>
            </svg>
          )}
        </div>

        <p className="text-[11px] text-center no-print" style={{ color: 'var(--text-secondary)' }}>
          Tap any house to inspect Rashi lord, degrees &amp; KP Sub-Lord
        </p>
        {shareStatus && (
          <p className="text-xs text-center mt-1 no-print" style={{ color: 'var(--accent-sage)' }}>
            {shareStatus}
          </p>
        )}
      </section>

      {/* BELOW CHART: Adaptive Pill Sub-Navigation (Renders ONE category at a time) */}
      <div className="flex flex-wrap gap-2 min-w-0 max-w-full pb-1 no-print">
        {(
          [
            { id: 'summary', label: 'Summary' },
            { id: 'planets', label: 'Planets' },
            { id: 'dashas', label: 'Dashas' },
            { id: 'vargas', label: 'Vargas & Strength' },
            { id: 'btr', label: 'BTR Solver' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            aria-pressed={subTab === t.id}
            className="tap-target pressable-instant shrink-0 tv-pill px-4 py-2 border text-xs font-semibold"
            style={{
              backgroundColor: subTab === t.id ? 'var(--accent-gold)' : 'var(--bg-surface)',
              borderColor: subTab === t.id ? 'var(--accent-gold)' : 'var(--border-subtle)',
              color: subTab === t.id ? 'var(--accent-gold-ink)' : 'var(--text-primary)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: SUMMARY (5 Plain-Language Life Pillar Cards) */}
      {subTab === 'summary' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              Plain-Language Kundli Summary
            </span>
            <button
              type="button"
              onClick={() => {
                if (isSpeakingSummary) {
                  stopOfflineSpeech((st) => setIsSpeakingSummary(st === 'speaking'));
                  return;
                }
                const fullText = `${blueprint.personalityHeadline}. ${blueprint.personalitySummary} ${blueprint.pillars.map((p) => `${p.title}: ${p.summary}`).join(' ')}`;
                speakText(fullText, 'en-IN', (st) => setIsSpeakingSummary(st === 'speaking'));
              }}
              aria-pressed={isSpeakingSummary}
              className={`tap-target pressable px-3.5 py-2 rounded-2xl text-xs font-semibold flex items-center gap-1.5 ${
                isSpeakingSummary ? 'animate-pulse' : ''
              }`}
              style={{
                backgroundColor: isSpeakingSummary ? 'var(--accent-kumkum)' : 'var(--accent-gold)',
                color: 'var(--accent-gold-ink)',
              }}
            >
              {isSpeakingSummary ? (
                <VolumeX className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
              {isSpeakingSummary ? 'Stop' : 'Listen to Summary'}
            </button>
          </div>
          {blueprint.pillars.map((pil) => {
            const isOpen = expandedPillar === pil.id;
            return (
              <section
                key={pil.id}
                className="rounded-3xl p-5 border space-y-2.5"
                style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
              >
                <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent-saffron)' }}>
                  {pil.title}
                </div>
                <h3 className="font-serif-editorial text-[21px] font-semibold">
                  {pil.headline}
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {pil.summary}
                </p>
                <button
                  type="button"
                  onClick={() => setExpandedPillar(isOpen ? null : pil.id)}
                  className="tap-target pressable text-xs font-semibold flex items-center gap-1"
                  style={{ color: 'var(--accent-saffron)' }}
                >
                  {isOpen ? 'Hide Math & Details' : 'View Math & Details →'}
                </button>
                {isOpen && (
                  <div className="text-xs tabular-nums p-3 rounded-2xl border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}>
                    {pil.mathBasis}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 2: PLANETS (Clean 9-Row List -> Tap for Full Shadbala & Dignity Sheet) */}
      {subTab === 'planets' && (
        <section
          className="rounded-3xl p-5 border divide-y"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
        >
          {chart.planetList.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedPlanet(p)}
              className="w-full min-h-[54px] py-3 flex items-center justify-between text-left pressable"
              style={{ borderColor: 'var(--border-card)' }}
            >
              <div>
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  {p.id}
                  {p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu' && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">R</span>
                  )}
                  {p.combust && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 font-bold">C</span>
                  )}
                </div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {p.nakshatra.name} • Pada {p.nakshatra.pada}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold tabular-nums">
                  {p.rashiName.split(' ')[0]} {p.dms}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--accent-saffron)' }}>
                  Details →
                </div>
              </div>
            </button>
          ))}
        </section>
      )}

      {/* SUB-TAB 3: DASHAS (Visual Timeline of 9 Mahadashas) */}
      {subTab === 'dashas' && (
        <div className="space-y-3">
          {chart.dashas.map((md: DashaPeriod) => {
            const isOpen = expandedMd === md.lord;
            const isActiveMd = chart.activeDasha.md.lord === md.lord;
            return (
              <div
                key={`${md.lord}-${md.startDate}`}
                className="rounded-3xl border overflow-hidden"
                style={{
                  backgroundColor: 'var(--bg-card)',
                  borderColor: isActiveMd ? 'var(--accent-saffron)' : 'var(--border-card)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setExpandedMd(md.lord)}
                  className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between text-left pressable"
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
                    <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {md.startDate} – {md.endDate}
                    </div>
                  </div>
                  <ChevronRight className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                </button>

                {isOpen && md.children && (
                  <div className="px-5 pb-4 space-y-1.5 border-t pt-3" style={{ borderColor: 'var(--border-card)' }}>
                    {md.children.map((ad) => (
                      <div key={`${ad.lord}-${ad.startDate}`} className="flex justify-between text-xs tabular-nums py-1">
                        <span className="font-semibold">{md.lord}–{ad.lord}</span>
                        <span style={{ color: 'var(--text-secondary)' }}>{ad.startDate} – {ad.endDate}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 4: VARGAS & STRENGTH (D9/D10 Quick Switcher + SAV Bar Chart + D2-D60 Dropdown) */}
      {subTab === 'vargas' && (
        <div className="space-y-5">
          <section
            className="rounded-3xl p-5 border space-y-4"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
                {(['D9', 'D10'] as const).map((vid) => (
                  <button
                    key={vid}
                    type="button"
                    onClick={() => setSelectedVarga(vid)}
                    aria-pressed={selectedVarga === vid}
                    className="tap-target pressable-instant px-3.5 py-1.5 text-xs font-semibold"
                    style={{
                      backgroundColor: selectedVarga === vid ? 'var(--accent-gold)' : 'transparent',
                      color: selectedVarga === vid ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {vid === 'D9' ? 'D9 Navamsa' : 'D10 Dashamsa'}
                  </button>
                ))}
              </div>
              <select
                aria-label="All Divisional Charts D1 to D60"
                value={selectedVarga}
                onChange={(e) => setSelectedVarga(e.target.value as VargaId)}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold"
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

            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,100px),1fr))] gap-2">
              {chart.planetList.map((p) => {
                const vr = chart.vargas[selectedVarga].planetRashis[p.id];
                const vh = chart.vargas[selectedVarga].planetHouses[p.id];
                return (
                  <div key={p.id} className="rounded-2xl p-2.5 border text-xs" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                    <div className="font-semibold">{p.id}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {RASHI_SHORT[vr]} (H{vh})
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SAV Bindu Bar Chart + Ephemeris Config */}
          <section
            className="rounded-3xl p-5 border space-y-3"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent-saffron)' }}>
                Sarvashtakavarga (SAV)
              </div>
              <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                Total {chart.ashtakavarga.totalSav} Bindus
              </span>
            </div>
            <div className="grid grid-cols-6 gap-2 text-center tabular-nums">
              {chart.ashtakavarga.savByHouse.map((pts, idx) => (
                <div key={idx} className="rounded-2xl p-2 border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                  <div className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>H{idx + 1}</div>
                  <div className="text-sm font-bold mt-0.5" style={{ color: pts >= 28 ? 'var(--accent-sage)' : 'var(--text-primary)' }}>
                    {pts}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-card)' }}>
              <button
                type="button"
                onClick={() => onConfigChange({ ...config, nodeMode: config.nodeMode === 'TRUE' ? 'MEAN' : 'TRUE' })}
                className="tap-target pressable flex-1 px-3 py-1.5 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-canvas)' }}
              >
                Node: {config.nodeMode}
              </button>
              <button
                type="button"
                onClick={() => onConfigChange({ ...config, houseSystem: config.houseSystem === 'WHOLE_SIGN' ? 'SRIPATI' : 'WHOLE_SIGN' })}
                className="tap-target pressable flex-1 px-3 py-1.5 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-canvas)' }}
              >
                {config.houseSystem === 'WHOLE_SIGN' ? 'Whole Sign' : 'Sripati Bhava'}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* SUB-TAB 5: BTR SOLVER */}
      {subTab === 'btr' && (
        <div className="space-y-5">
          {candidateDiff && candidateDiff.items.length > 1 && (
            <section className="rounded-3xl p-5 border space-y-3" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}>
              <h3 className="font-serif-editorial text-xl font-semibold">Multi-Candidate Family Time Diff</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {candidateDiff.items.map((item) => (
                  <div key={item.candidate.id} className="rounded-2xl p-3 border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                    <div className="text-xs font-bold" style={{ color: 'var(--accent-saffron)' }}>
                      {item.candidate.label} ({item.candidate.time})
                    </div>
                    <div className="text-sm font-semibold mt-1">{item.lagnaRashi}</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{item.lagnaNakshatraPada}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-3xl p-5 border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-serif-editorial text-xl font-semibold">
                  Birth-Time Rectification ({btrMeta.mode === 'youth' ? 'Under-18 Mode' : 'Adult 18+ Mode'})
                </h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Tap what sounds most like you — zero year recall needed (±{profile.sweepWindowMinutes ?? 30}m sweep)
                </p>
              </div>
              {profile.rectifiedTime && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1" style={{ backgroundColor: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}>
                  <Lock className="w-3 h-3" /> {profile.rectifiedTime}
                </span>
              )}
            </div>

            {btrMeta.mode === 'youth' ? (
              <div className="space-y-4">
                {(
                  [
                    {
                      label: '1. Favorite Subject & Thinking Style',
                      value: youthAns.subjectStyle,
                      options: ['STEM/Logic', 'Creative/Arts', 'Sports/Action', 'Business/Organizing'] as const,
                      onSelect: (v: YouthBtrAnswers['subjectStyle']) => setYouthAns({ ...youthAns, subjectStyle: v }),
                    },
                    {
                      label: '2. Family Position & Siblings',
                      value: youthAns.familyPosition,
                      options: ['Eldest child', 'Have older sibling', 'Youngest of 3+', 'Only child'] as const,
                      onSelect: (v: YouthBtrAnswers['familyPosition']) => setYouthAns({ ...youthAns, familyPosition: v }),
                    },
                    {
                      label: '3. Pre-Exam / Pressure Reaction',
                      value: youthAns.pressureReaction,
                      options: ['Calm checklist', 'Last-minute burst', 'Quiet overthinker', 'Highly competitive'] as const,
                      onSelect: (v: YouthBtrAnswers['pressureReaction']) => setYouthAns({ ...youthAns, pressureReaction: v }),
                    },
                    {
                      label: '4. Biggest Recent Shift',
                      value: youthAns.recentShift,
                      options: ['School/city/hostel move', 'Health/fracture/glasses', 'New sport/serious goal', 'Steady at home'] as const,
                      onSelect: (v: YouthBtrAnswers['recentShift']) => setYouthAns({ ...youthAns, recentShift: v }),
                    },
                  ] as const
                ).map((q) => (
                  <div key={q.label} className="space-y-2">
                    <div className="text-xs font-semibold">{q.label}</div>
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,135px),1fr))] gap-2">
                      {q.options.map((opt) => {
                        const active = q.value === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => (q.onSelect as (v: string) => void)(opt)}
                            aria-pressed={active}
                            className="tap-target pressable min-w-0 [overflow-wrap:anywhere] px-3 py-2.5 rounded-2xl border text-xs font-semibold text-left leading-snug"
                            style={{
                              backgroundColor: active ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                              borderColor: active ? 'var(--accent-saffron)' : 'var(--border-card)',
                              color: active ? 'var(--accent-saffron)' : 'var(--text-primary)',
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {(
                  [
                    {
                      label: '1. Career / Income Start Pattern',
                      value: adultAns.careerPattern,
                      options: ['Smooth early start', 'Mid-20s switch/delay', 'Self-started/business', 'Currently building'] as const,
                      onSelect: (v: AdultBtrAnswers['careerPattern']) => setAdultAns({ ...adultAns, careerPattern: v }),
                    },
                    {
                      label: '2. Living Location vs. Birthplace',
                      value: adultAns.livingLocation,
                      options: ['Same birth city', 'Moved within India', 'Moved abroad / frequent travel', 'Multiple relocations'] as const,
                      onSelect: (v: AdultBtrAnswers['livingLocation']) => setAdultAns({ ...adultAns, livingLocation: v }),
                    },
                    {
                      label: '3. Money & Decision Habit',
                      value: adultAns.moneyHabit,
                      options: ['Cautious saver', 'Growth reinvestor', 'Burst earner/spender'] as const,
                      onSelect: (v: AdultBtrAnswers['moneyHabit']) => setAdultAns({ ...adultAns, moneyHabit: v }),
                    },
                    {
                      label: '4. Core Stress Response',
                      value: adultAns.stressResponse,
                      options: ['Take charge head-on', 'Analyze quietly first', 'Talk through with trusted circle'] as const,
                      onSelect: (v: AdultBtrAnswers['stressResponse']) => setAdultAns({ ...adultAns, stressResponse: v }),
                    },
                  ] as const
                ).map((q) => (
                  <div key={q.label} className="space-y-2">
                    <div className="text-xs font-semibold">{q.label}</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => {
                        const active = q.value === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => (q.onSelect as (v: string) => void)(opt)}
                            aria-pressed={active}
                            className="tap-target pressable min-w-0 [overflow-wrap:anywhere] px-3 py-2.5 rounded-2xl border text-xs font-semibold text-left leading-snug"
                            style={{
                              backgroundColor: active ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                              borderColor: active ? 'var(--accent-saffron)' : 'var(--border-card)',
                              color: active ? 'var(--accent-saffron)' : 'var(--text-primary)',
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={handleRunBtr}
              className="tap-target pressable w-full px-4 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-gold)', color: 'var(--accent-gold-ink)' }}
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Backtest &amp; Score Birth Minutes
            </button>

            {btrResult && (
              <div className="rounded-2xl p-4 border space-y-2.5" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--accent-sage)' }}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--accent-sage)' }}>
                      Winning Minute
                    </div>
                    <div className="text-2xl font-bold tabular-nums">{btrResult.winningTime}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLockRectifiedTime(btrResult.winningTime, btrResult.summaryReason)}
                    className="tap-target pressable px-4 py-2 rounded-xl font-semibold text-xs text-white flex items-center gap-1"
                    style={{ backgroundColor: 'var(--accent-sage)' }}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Lock This Time
                  </button>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {btrResult.summaryReason}
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* House Inspector Spring Bottom Sheet */}
      <SpringBottomSheet
        open={Boolean(selectedHouse)}
        onClose={() => setSelectedHouse(null)}
        ariaLabel={selectedHouse ? `House ${selectedHouse.house} Inspector` : 'House Inspector'}
      >
        {selectedHouse && (
          <div>
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
                  House {selectedHouse.house} Inspector
                </div>
                <h3 className="font-serif-editorial text-2xl font-semibold">{selectedHouse.rashiName}</h3>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Lord: <strong>{selectedHouse.rashiLord}</strong> • Cusp: <span className="tabular-nums">{selectedHouse.dms}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedHouse(null)}
                className="tap-target pressable rounded-full flex items-center justify-center border"
                style={{ borderColor: 'var(--border-card)' }}
                aria-label="Close inspector"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {selectedHouse.planets.length === 0 ? (
              <p className="text-sm py-3" style={{ color: 'var(--text-secondary)' }}>
                No planets occupy House {selectedHouse.house}. Governed by {selectedHouse.rashiLord} (in House {chart.planets[selectedHouse.rashiLord].house}).
              </p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto my-3">
                {selectedHouse.planets.map((pid) => {
                  const p = chart.planets[pid];
                  return (
                    <div key={pid} className="rounded-2xl p-3 border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                      <div className="flex items-center justify-between text-sm font-semibold">
                        <span>{p.id}</span>
                        <span className="tabular-nums text-xs" style={{ color: 'var(--accent-saffron)' }}>{p.dms}</span>
                      </div>
                      <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                        {p.dignity} • {p.nakshatra.name} P{p.nakshatra.pada} • KP Sub: {p.nakshatra.kpSubLord}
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
              className="tap-target pressable w-full mt-2 px-4 py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2"
              style={{ backgroundColor: 'var(--accent-gold)', color: 'var(--accent-gold-ink)' }}
            >
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
              Ask Rishi-1 about House {selectedHouse.house}
            </button>
          </div>
        )}
      </SpringBottomSheet>

      {/* Planet Shadbala & Dignity Spring Bottom Sheet */}
      <SpringBottomSheet
        open={Boolean(selectedPlanet)}
        onClose={() => setSelectedPlanet(null)}
        ariaLabel={selectedPlanet ? `${selectedPlanet.id} Details` : 'Planet Details'}
      >
        {selectedPlanet && (
          <div className="space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
                  Planetary Strength &amp; Dignity
                </div>
                <h3 className="font-serif-editorial text-2xl font-semibold">
                  {selectedPlanet.id} ({selectedPlanet.sanskritName})
                </h3>
                <p className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                  {selectedPlanet.rashiName} {selectedPlanet.dms} • House {selectedPlanet.house}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlanet(null)}
                className="tap-target pressable rounded-full flex items-center justify-center border"
                style={{ borderColor: 'var(--border-card)' }}
                aria-label="Close planet sheet"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl p-4 border space-y-2 text-xs" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
              <div><strong>Dignity:</strong> {selectedPlanet.dignity}</div>
              <div><strong>Nakshatra:</strong> {selectedPlanet.nakshatra.name} Pada {selectedPlanet.nakshatra.pada} (Lord: {selectedPlanet.nakshatra.lord})</div>
              <div><strong>KP Sub-Lord:</strong> {selectedPlanet.nakshatra.kpSubLord}</div>
              {isSeven(selectedPlanet.id) && (
                <div>
                  <strong>Shadbala:</strong> {chart.shadbala[selectedPlanet.id].totalRupas} Rupas ({chart.shadbala[selectedPlanet.id].percentRequired}% of required)
                </div>
              )}
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px]" style={{ color: 'var(--accent-sage)' }}>
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              Topocentric JPL DE440 Ephemeris
            </div>
          </div>
        )}
      </SpringBottomSheet>
    </div>
  );
};
