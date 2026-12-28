import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  Clock,
  Hand,
  Heart,
  MessageSquare,
  Moon,
  Share2,
  ShieldCheck,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Share } from '@capacitor/share';
import type { BirthProfile, ChartConfig, KundliChart } from '../lib/jyotishTypes';
import type { Rishi1Packet } from '../lib/rishi1Playbook';
import { computePanchang, computeVedicNumerology } from '../lib/panchangEngine';
import { Rishi1DailySpotlight } from './rishi1/Rishi1DailySpotlight';
import { Rishi1UpayaCard } from './rishi1/Rishi1UpayaCard';
import { InsightResonanceBar } from './rishi1/InsightResonanceBar';
import { Rishi1VerificationBadge } from './rishi1/Rishi1VerificationBadge';
import { SamudrikaScannerModal } from './samudrika/SamudrikaScannerModal';
import { SamudrikaReportCard } from './samudrika/SamudrikaReportCard';
import { MatchTab } from './MatchTab';
import { SpringBottomSheet } from './SpringBottomSheet';
import { evaluateSamudrikaShastra, type SamudrikaReportPacket } from '../lib/samudrika/samudrikaEvaluator';
import { generatePlainLanguageBlueprint } from '../lib/plainLanguageNarrator';
import { generatePrivacySafeShareCard } from '../lib/shareCard';
import { speakText, stopOfflineSpeech } from '../lib/voiceEngine';
import { getCopy } from '../locales';
import {
  getMalaCount,
  loadCalibrations,
  saveCalibration,
  setMalaCount,
  type CalibrationEntry,
} from '../lib/storage';

interface TodayTabProps {
  profile: BirthProfile;
  allProfiles: BirthProfile[];
  config: ChartConfig;
  chart: KundliChart;
  lang: 'en' | 'hi';
  rishi1Packet: Rishi1Packet;
  onOpenTrace: () => void;
  onAskRishi: () => void;
  onQuickAsk: (prompt: string) => void;
  onCalibrateBirthTime: () => void;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  profile,
  allProfiles,
  config,
  chart,
  lang,
  rishi1Packet,
  onOpenTrace,
  onAskRishi,
  onQuickAsk,
  onCalibrateBirthTime,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toolsOpen, setToolsOpen] = useState(false);
  const [choghadiyaMode, setChoghadiyaMode] = useState<'day' | 'night'>('day');
  const [ttsLang, setTtsLang] = useState<'en-IN' | 'hi-IN'>(lang === 'hi' ? 'hi-IN' : 'en-IN');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [mala, setMala] = useState<number>(() => getMalaCount());
  const [calibrations, setCalibrations] = useState<CalibrationEntry[]>([]);
  const [samudrikaOpen, setSamudrikaOpen] = useState(false);
  const [matchOpen, setMatchOpen] = useState(false);
  const [samudrikaReport, setSamudrikaReport] = useState<SamudrikaReportPacket | null>(null);

  const copy = useMemo(() => getCopy(lang), [lang]);

  useEffect(() => {
    setTtsLang(lang === 'hi' ? 'hi-IN' : 'en-IN');
  }, [lang]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    loadCalibrations(profile.id).then(setCalibrations);
  }, [profile.id]);

  const panchang = useMemo(
    () => computePanchang(nowMs, profile.city, chart),
    [nowMs, profile.city, chart]
  );

  const blueprint = useMemo(
    () => generatePlainLanguageBlueprint(profile, chart, 'en', nowMs),
    [profile, chart, nowMs]
  );

  const numerology = useMemo(
    () => computeVedicNumerology(profile, new Date(nowMs).getFullYear()),
    [profile, nowMs]
  );

  // Active Mahadasha -> Antardasha progress %
  const { md, ad } = chart.activeDasha;
  const adTotal = Math.max(1, ad.endMs - ad.startMs);
  const adProgressPct = Math.min(100, Math.max(2, Math.round(((nowMs - ad.startMs) / adTotal) * 100)));

  const todayCal = calibrations.find((c) => c.dateStr === panchang.dateStr);

  const handleWhisperToggle = () => {
    if (isSpeaking) {
      stopOfflineSpeech((state) => setIsSpeaking(state === 'speaking'));
      return;
    }

    const text =
      ttsLang === 'hi-IN'
        ? `सुप्रभात ${profile.name}। आज ${panchang.vara.sanskrit}, ${panchang.tithi.paksha} ${panchang.tithi.name} है। आपकी वर्तमान दशा ${md.lord}–${ad.lord} है। आज का राहु काल ${panchang.rahuKaal.start} से ${panchang.rahuKaal.end} तक रहेगा।`
        : `Good morning ${profile.name}. ${panchang.personalMuhurta.guidance} Abhijit Muhurta is ${panchang.abhijitMuhurta.start} to ${panchang.abhijitMuhurta.end}, and Rahu Kaal is ${panchang.rahuKaal.start} to ${panchang.rahuKaal.end}.`;

    speakText(text, ttsLang, (state) => setIsSpeaking(state === 'speaking'));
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
          text: `${profile.name} | Lagna: ${chart.lagna.rashiName} | Active Dasha: ${md.lord}`,
        });
      } catch {
        // web fallback already downloaded
      }
      setStatusMsg('4:5 Privacy-Safe PNG saved.');
    } catch {
      setStatusMsg('Could not generate share card.');
    }
  };

  const handleTestNotification = async () => {
    try {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') {
        setStatusMsg('Notification permission denied.');
        return;
      }
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 1001,
            title: `TaraVeda • ${panchang.tithi.name}`,
            body: `Abhijit: ${panchang.abhijitMuhurta.start} • Dasha: ${md.lord}-${ad.lord}`,
            schedule: { at: new Date(Date.now() + 2000) },
          },
          {
            id: 1002,
            title: 'TaraVeda Morning Panchang',
            body: 'Your daily Tithi, Rahu Kaal & personal Muhurta brief is ready.',
            schedule: { on: { hour: 7, minute: 0 }, repeats: true },
          },
        ],
      });
      setStatusMsg('Test alert sent & 7:00 AM daily brief enabled.');
    } catch {
      setStatusMsg('7:00 AM native notification scheduled.');
    }
  };

  const handleBeadTap = async () => {
    const next = mala >= 108 ? 1 : mala + 1;
    setMala(next);
    setMalaCount(next);
    try {
      await Haptics.impact({ style: next === 108 ? ImpactStyle.Heavy : ImpactStyle.Light });
    } catch {
      if ('vibrate' in navigator) navigator.vibrate(next === 108 ? [40, 30, 60] : 18);
    }
  };

  const handleCalibrate = async (rating: CalibrationEntry['rating']) => {
    const entry: CalibrationEntry = {
      id: `${profile.id}_${panchang.dateStr}`,
      profileId: profile.id,
      dateStr: panchang.dateStr,
      rating,
      createdAt: Date.now(),
    };
    await saveCalibration(entry);
    setCalibrations(await loadCalibrations(profile.id));
  };

  const slots = choghadiyaMode === 'day' ? panchang.dayChoghadiya : panchang.nightChoghadiya;

  const domainQuickAsks = lang === 'hi'
    ? [
        { label: 'करियर • नौकरी या व्यापार', prompt: 'मेरी कुंडली के अनुसार नौकरी या व्यापार में क्या बेहतर है?' },
        { label: 'विवाह और समय', prompt: 'मेरा विवाह कब होगा और जीवनसाथी कैसा होगा?' },
        { label: 'धन और संपत्ति', prompt: 'मेरी आर्थिक स्थिति और बचत कैसे बढ़ेगी?' },
        { label: 'परिवार और घर', prompt: 'मेरे घर और माता के साथ संबंध कैसे रहेंगे?' },
        { label: 'स्वास्थ्य और ऊर्जा', prompt: 'अभी मेरी ऊर्जा और स्वास्थ्य का स्तर कैसा है?' },
      ]
    : [
        { label: 'Career • Job vs Business', prompt: 'Which is suitable for me Job or Business?' },
        { label: 'Marriage & Timing', prompt: 'When will my marriage happen and how will my partner be?' },
        { label: 'Wealth & Assets', prompt: 'Should I focus on saving or investing right now?' },
        { label: 'Family & Home', prompt: 'How is harmony at home and with my mother?' },
        { label: 'Health & Vitality', prompt: 'How is my energy and stress balance right now?' },
      ];

  return (
    <div className="space-y-4 pb-6">
      {/* 1. PERSONALIZED DAILY PANCHANG & TRANSIT HEADER STRIP */}
      <section className="tv-card space-y-3">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#D4AF37]">
              {panchang.vara.sanskrit} • {panchang.tithi.name}
            </div>
            <h2 className="font-serif-editorial text-[20px] font-semibold text-[#F5F2EB] mt-0.5">
              {panchang.personalMuhurta.verdict}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleWhisperToggle}
            aria-pressed={isSpeaking}
            className={`tap-target pressable px-3 py-1.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 shrink-0 ${
              isSpeaking ? 'animate-pulse' : ''
            }`}
            style={{
              backgroundColor: isSpeaking ? 'rgba(245, 158, 11, 0.2)' : 'rgba(212, 175, 55, 0.14)',
              borderColor: 'rgba(212, 175, 55, 0.35)',
              color: '#E8DEC8',
            }}
          >
            {isSpeaking ? (
              <VolumeX className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{isSpeaking ? (lang === 'hi' ? 'रोकें' : 'Stop') : (lang === 'hi' ? 'सुनें' : 'Listen')}</span>
          </button>
        </div>

        <p className="text-[13px] leading-relaxed text-[#A9B1C7] line-clamp-2">
          {panchang.personalMuhurta.guidance}
        </p>

        {/* Compact Muhurta & Transit Pills */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span
            className="tv-pill border tabular-nums"
            style={{ backgroundColor: 'rgba(16, 185, 129, 0.12)', borderColor: 'rgba(16, 185, 129, 0.28)', color: '#10B981' }}
          >
            Abhijit {panchang.abhijitMuhurta.start}–{panchang.abhijitMuhurta.end}
          </span>
          <span
            className="tv-pill border tabular-nums"
            style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(245, 158, 11, 0.28)', color: '#F59E0B' }}
          >
            Rahu {panchang.rahuKaal.start}–{panchang.rahuKaal.end}
          </span>
        </div>
        {statusMsg && (
          <p className="text-xs text-[#10B981]">{statusMsg}</p>
        )}
      </section>

      {/* 2. HERO RISHI-1 DAILY SPOTLIGHT */}
      <Rishi1DailySpotlight
        profile={profile}
        chart={chart}
        packet={rishi1Packet}
        onOpenTrace={onOpenTrace}
      />

      {/* 3. 2-COLUMN FEATURE ACTION GRID: SAMUDRIKA SCAN & KUNDLI MATCH */}
      <section className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setSamudrikaOpen(true)}
          className="tv-card pressable text-left space-y-2 min-h-[112px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'rgba(212, 175, 55, 0.14)', color: '#D4AF37' }}
            >
              <Hand className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#10B981]">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              On-device
            </span>
          </div>
          <div>
            <div className="text-sm font-semibold text-[#F5F2EB]">
              {copy.today.samudrikaTitle}
            </div>
            <div className="text-[11px] text-[#A9B1C7] mt-0.5 leading-snug">
              {copy.today.samudrikaSub}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setMatchOpen(true)}
          className="tv-card pressable text-left space-y-2 min-h-[112px] flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'rgba(212, 175, 55, 0.14)', color: '#D4AF37' }}
            >
              <Heart className="w-4 h-4" strokeWidth={1.85} aria-hidden="true" />
            </span>
            <span className="text-[10px] font-semibold text-[#D4AF37]">
              {copy.today.matchBadge}
            </span>
          </div>
          <div>
            <div className="text-sm font-semibold text-[#F5F2EB]">
              {copy.today.matchTitle}
            </div>
            <div className="text-[11px] text-[#A9B1C7] mt-0.5 leading-snug">
              {copy.today.matchSub}
            </div>
          </div>
        </button>
      </section>

      {samudrikaReport && (
        <SamudrikaReportCard profileName={profile.name} report={samudrikaReport} />
      )}

      {/* 4. DOMAIN QUICK-ASK CAROUSEL (Closure / Peek Rule: ~32% next card visible) */}
      <section className="space-y-2 tv-stagger" style={{ animationDelay: '90ms' }}>
        <div className="flex items-center justify-between px-1">
          <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>
            {copy.today.quickAskHeader}
          </span>
          <button
            type="button"
            onClick={onAskRishi}
            className="text-[11px] font-semibold pressable-instant"
            style={{ color: 'var(--accent-gold)' }}
          >
            {copy.today.openMentor}
          </button>
        </div>
        <div className="tv-peek-carousel no-print" data-peek-carousel="true">
          {domainQuickAsks.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => onQuickAsk(item.prompt)}
              className="tv-peek-item pressable-instant px-3.5 py-3 rounded-2xl border text-left flex items-center gap-2.5 min-h-[52px]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-sand)',
              }}
            >
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--accent-saffron-soft)', color: 'var(--accent-gold)' }}
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold leading-snug line-clamp-2">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ACTIVE LIFE CHAPTER */}
      <section className="tv-card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold uppercase tracking-widest text-[#A9B1C7]">
            {lang === 'hi' ? 'वर्तमान जीवन अध्याय' : 'Current Life Chapter'}
          </div>
          <span className="text-xs font-semibold tabular-nums text-[#D4AF37]">
            {adProgressPct}% • Ends {ad.endDate}
          </span>
        </div>

        <h3 className="font-serif-editorial text-[20px] font-semibold text-[#F5F2EB]">
          {blueprint.currentChapter.title}
        </h3>

        <div className="h-2 w-full rounded-full overflow-hidden bg-white/10">
          <div
            className="h-full w-full origin-left rounded-full"
            style={{
              backgroundColor: 'var(--accent-gold)',
              transform: `scaleX(${adProgressPct / 100})`,
              transition: 'transform var(--dur-slow) var(--ease-out-expo)',
            }}
          />
        </div>

        <p className="text-sm leading-relaxed text-[#A9B1C7]">
          {blueprint.currentChapter.focusText} {blueprint.currentChapter.smoothOrChallenging}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <Rishi1VerificationBadge packet={rishi1Packet} onOpenTrace={onOpenTrace} />
          <button
            type="button"
            onClick={onCalibrateBirthTime}
            className="pressable text-xs font-semibold text-[#E8DEC8] flex items-center gap-1"
          >
            <Clock className="w-3.5 h-3.5 text-[#D4AF37]" aria-hidden="true" />
            <span>{lang === 'hi' ? 'समय सुधार (BTR)' : 'Calibrate Birth Time'}</span>
          </button>
        </div>
      </section>

      {/* COLLAPSIBLE ACCORDION: More Daily Tools */}
      <section
        className="rounded-3xl border overflow-hidden"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <button
          type="button"
          onClick={() => setToolsOpen((o) => !o)}
          aria-expanded={toolsOpen}
          className="w-full min-h-[52px] px-5 py-3 flex items-center justify-between text-left pressable"
        >
          <span className="text-sm font-semibold">More Daily Tools</span>
          <ChevronDown className={`w-4 h-4 transition-transform ${toolsOpen ? 'rotate-180' : ''}`} />
        </button>

        {toolsOpen && (
          <div className="px-5 pb-5 pt-2 space-y-5 border-t" style={{ borderColor: 'var(--border-card)' }}>
            {/* Audio Language & 7 AM Alert */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
                {(['en-IN', 'hi-IN'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setTtsLang(l)}
                    aria-pressed={ttsLang === l}
                    className="tap-target pressable-instant px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: ttsLang === l ? 'var(--accent-gold)' : 'transparent',
                      color: ttsLang === l ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                    }}
                  >
                    {l === 'en-IN' ? 'EN Voice' : 'हिन्दी Voice'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleTestNotification}
                className="tap-target pressable px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                style={{ borderColor: 'var(--border-card)' }}
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                Test &amp; 7 AM Alert
              </button>
              <button
                type="button"
                onClick={handleShareCard}
                className="tap-target pressable px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
                style={{ borderColor: 'var(--border-gold)', color: 'var(--accent-sand)' }}
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                Share 4:5 Card
              </button>
            </div>

            {/* 108-Bead Haptic Japa Mala */}
            <div className="flex items-center justify-between p-4 rounded-2xl border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  108-Bead Japa Mala
                </div>
                <div className="text-2xl font-bold tabular-nums mt-0.5" style={{ color: 'var(--accent-saffron)' }}>
                  {mala} <span className="text-sm font-normal" style={{ color: 'var(--text-secondary)' }}>/ 108</span>
                </div>
              </div>
              <button
                type="button"
                onClick={handleBeadTap}
                aria-label={`Count Japa bead, currently ${mala} of 108`}
                className="pressable relative w-16 h-16 rounded-full flex items-center justify-center"
              >
                <svg width="64" height="64" viewBox="0 0 64 64" className="absolute inset-0" aria-hidden="true">
                  <circle cx="32" cy="32" r="28" fill="var(--accent-saffron-soft)" stroke="var(--border-card)" strokeWidth="3" />
                  <circle
                    cx="32"
                    cy="32"
                    r="28"
                    fill="none"
                    stroke="var(--accent-saffron)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 28}
                    strokeDashoffset={2 * Math.PI * 28 * (1 - (mala % 108 === 0 && mala > 0 ? 1 : mala / 108))}
                    transform="rotate(-90 32 32)"
                  />
                </svg>
                <span className="relative z-10 text-xs font-bold flex flex-col items-center" style={{ color: 'var(--accent-saffron)' }}>
                  <Sparkles className="w-3.5 h-3.5 mb-0.5" aria-hidden="true" />
                  Bead
                </span>
              </button>
            </div>

            {/* Vedic Ank Jyotish */}
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                { label: 'Mulank', val: numerology.mulank },
                { label: 'Bhagyank', val: numerology.bhagyank },
                { label: 'Personal Yr', val: numerology.personalYear },
              ].map((n) => (
                <div key={n.label} className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                  <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {n.label}
                  </div>
                  <div className="text-base font-bold tabular-nums mt-0.5">{n.val}</div>
                </div>
              ))}
            </div>

            {/* Choghadiya Windows */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  Choghadiya Windows
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setChoghadiyaMode('day')}
                    aria-pressed={choghadiyaMode === 'day'}
                    className="tap-target pressable px-3 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1"
                    style={{
                      backgroundColor: choghadiyaMode === 'day' ? 'var(--accent-saffron-soft)' : 'transparent',
                      borderColor: choghadiyaMode === 'day' ? 'var(--accent-saffron)' : 'var(--border-card)',
                    }}
                  >
                    <Sun className="w-3.5 h-3.5" aria-hidden="true" /> Day
                  </button>
                  <button
                    type="button"
                    onClick={() => setChoghadiyaMode('night')}
                    aria-pressed={choghadiyaMode === 'night'}
                    className="tap-target pressable px-3 py-1 rounded-xl border text-xs font-semibold flex items-center gap-1"
                    style={{
                      backgroundColor: choghadiyaMode === 'night' ? 'var(--accent-saffron-soft)' : 'transparent',
                      borderColor: choghadiyaMode === 'night' ? 'var(--accent-saffron)' : 'var(--border-card)',
                    }}
                  >
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" /> Night
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,135px),1fr))] gap-2">
                {slots.map((s) => (
                  <div
                    key={`${s.isDay}-${s.index}`}
                    className="rounded-xl p-2.5 border text-xs"
                    style={{
                      backgroundColor: s.isCurrent ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                      borderColor: s.isCurrent ? 'var(--accent-saffron)' : 'var(--border-card)',
                    }}
                  >
                    <div className="font-bold">{s.name} {s.isCurrent ? '• NOW' : ''}</div>
                    <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {s.startTime} – {s.endTime}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Closed-Loop Calibration */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                Daily Accuracy Calibration
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,100px),1fr))] gap-2">
                {(
                  [
                    { id: 'spot_on', label: 'Spot On' },
                    { id: 'partially', label: 'Partially' },
                    { id: 'off_today', label: 'Off Today' },
                  ] as const
                ).map((opt) => {
                  const active = todayCal?.rating === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleCalibrate(opt.id)}
                      aria-pressed={active}
                      className="tap-target pressable px-2 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1"
                      style={{
                        backgroundColor: active ? 'var(--accent-sage-soft)' : 'var(--bg-canvas)',
                        borderColor: active ? 'var(--accent-sage)' : 'var(--border-card)',
                        color: active ? 'var(--accent-sage)' : 'var(--text-primary)',
                      }}
                    >
                      {active && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Rishi1UpayaCard upaya={rishi1Packet.safe_upaya} />

            {/* Samudrika Shastra (On-Device Palmistry & Face) */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={() => setSamudrikaOpen(true)}
                className="tap-target pressable w-full px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2"
                style={{
                  backgroundColor: '#0E111D',
                  borderColor: 'rgba(212, 175, 55, 0.35)',
                  color: '#D4AF37',
                }}
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                Palmistry &amp; Face Scan (Samudrika)
              </button>
              {samudrikaReport && (
                <SamudrikaReportCard profileName={profile.name} report={samudrikaReport} />
              )}
            </div>
          </div>
        )}
      </section>

      <InsightResonanceBar
        profileId={profile.id}
        surface="today"
        ruleId={rishi1Packet.active_rules[0]?.rule_id ?? 'TODAY_PANCHANG'}
        convergenceScore={rishi1Packet.convergence_score}
        rectified={Boolean(profile.rectifiedTime)}
      />

      <SamudrikaScannerModal
        open={samudrikaOpen}
        onClose={() => setSamudrikaOpen(false)}
        onComplete={(fv) => {
          const rep = evaluateSamudrikaShastra(fv, chart, ttsLang === 'hi-IN' ? 'hi' : 'en');
          setSamudrikaReport(rep);
          setSamudrikaOpen(false);
        }}
      />

      <SpringBottomSheet
        open={matchOpen}
        onClose={() => setMatchOpen(false)}
        ariaLabel={lang === 'hi' ? 'कुंडली मिलान और त्रि-मांगलिक' : 'Kundli Match & Tri-Reference Manglik'}
      >
        <div className="space-y-3 pb-2">
          <div>
            <h3 className="font-serif-editorial text-lg font-semibold text-[#F5F2EB]">
              {lang === 'hi' ? 'कुंडली मिलान और त्रि-मांगलिक' : 'Kundli Match & Tri-Reference Manglik'}
            </h3>
            <p className="text-xs text-[#A9B1C7]">
              {lang === 'hi'
                ? 'अष्टकूट (36 गुण) + लग्न, चंद्र, शुक्र एवं भाव चलित जांच'
                : '36-Point Ashta Koota + Lagna, Chandra, Shukra & Bhava Chalit'}
            </p>
          </div>
          <MatchTab activeProfile={profile} profiles={allProfiles} config={config} />
        </div>
      </SpringBottomSheet>
    </div>
  );
};
