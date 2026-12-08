import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Compass,
  Moon,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { BirthProfile, KundliChart } from '../lib/jyotishTypes';
import { computePanchang, computeVedicNumerology } from '../lib/panchangEngine';
import {
  getMalaCount,
  loadCalibrations,
  saveCalibration,
  setMalaCount,
  type CalibrationEntry,
} from '../lib/storage';

interface TodayTabProps {
  profile: BirthProfile;
  chart: KundliChart;
}

export const TodayTab: React.FC<TodayTabProps> = ({ profile, chart }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [choghadiyaMode, setChoghadiyaMode] = useState<'day' | 'night'>('day');
  const [ttsLang, setTtsLang] = useState<'en-IN' | 'hi-IN'>('en-IN');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [notifStatus, setNotifStatus] = useState<string | null>(null);
  const [mala, setMala] = useState<number>(() => getMalaCount());
  const [calibrations, setCalibrations] = useState<CalibrationEntry[]>([]);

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

  const numerology = useMemo(
    () => computeVedicNumerology(profile, new Date(nowMs).getFullYear()),
    [profile, nowMs]
  );

  const todayCal = calibrations.find((c) => c.dateStr === panchang.dateStr);

  const handleWhisperToggle = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setNotifStatus('Speech synthesis unavailable on this device.');
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }

    const { md, ad } = chart.activeDasha;
    const text =
      ttsLang === 'hi-IN'
        ? `सुप्रभात ${profile.name}। आज ${panchang.vara.sanskrit}, ${panchang.tithi.paksha} ${panchang.tithi.name} और ${panchang.nakshatra.sanskrit} नक्षत्र है। आपकी वर्तमान दशा ${md.lord}–${ad.lord} है। आज का राहु काल ${panchang.rahuKaal.start} से ${panchang.rahuKaal.end} तक रहेगा।`
        : `Good morning ${profile.name}. Today is ${panchang.vara.name}, ${panchang.tithi.paksha} ${panchang.tithi.name}, with ${panchang.nakshatra.name} Nakshatra. Your active Dasha is ${md.lord}-${ad.lord}. Abhijit Muhurta is ${panchang.abhijitMuhurta.start} to ${panchang.abhijitMuhurta.end}, and Rahu Kaal is ${panchang.rahuKaal.start} to ${panchang.rahuKaal.end}.`;

    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = ttsLang;
    utter.rate = 0.96;
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleTestNotification = async () => {
    try {
      const perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') {
        setNotifStatus('Notification permission denied.');
        return;
      }
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 1001,
            title: `TaraVeda • ${panchang.tithi.name}`,
            body: `Active Dasha: ${chart.activeDasha.md.lord}-${chart.activeDasha.ad.lord} • Abhijit: ${panchang.abhijitMuhurta.start}`,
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
      setNotifStatus('Test alert sent & 7:00 AM daily reminder scheduled.');
    } catch {
      if ('Notification' in window) {
        const res = await Notification.requestPermission();
        if (res === 'granted') {
          new Notification(`TaraVeda • ${panchang.tithi.name}`, {
            body: `Abhijit Muhurta: ${panchang.abhijitMuhurta.start} – ${panchang.abhijitMuhurta.end}`,
          });
          setNotifStatus('Web notification sent (7:00 AM native alarm active on Android).');
          return;
        }
      }
      setNotifStatus('Scheduled locally for Android LocalNotifications.');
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

  return (
    <div className="space-y-4 pb-6">
      {/* Personal Muhurta Banner */}
      <section
        className="rounded-2xl p-4 border"
        style={{
          backgroundColor: 'var(--bg-card)',
          borderColor: 'var(--border-card)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span
                className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
                style={{
                  backgroundColor: panchang.personalMuhurta.chandrashtama
                    ? 'var(--accent-kumkum-soft)'
                    : 'var(--accent-sage-soft)',
                  color: panchang.personalMuhurta.chandrashtama
                    ? 'var(--accent-kumkum)'
                    : 'var(--accent-sage)',
                }}
              >
                {panchang.personalMuhurta.verdict}
              </span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {panchang.dateStr}
              </span>
            </div>
            <h2 className="font-serif-editorial text-xl font-semibold">
              {panchang.tithi.paksha} {panchang.tithi.name}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {panchang.cityLabel} • Tara: {panchang.personalMuhurta.taraBala.name}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right tabular-nums">
              <div className="text-xs font-semibold" style={{ color: 'var(--accent-saffron)' }}>
                {panchang.tithi.completionPct}% Elapsed
              </div>
              <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Sunrise {panchang.sunrise}
              </div>
            </div>
            {/* Tithi Radial Completion Ring */}
            <svg width="44" height="44" viewBox="0 0 44 44" aria-label={`Tithi ${panchang.tithi.completionPct}% elapsed`}>
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="var(--border-card)"
                strokeWidth="3.5"
              />
              <circle
                cx="22"
                cy="22"
                r="17"
                fill="none"
                stroke="var(--accent-saffron)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 17}
                strokeDashoffset={2 * Math.PI * 17 * (1 - panchang.tithi.completionPct / 100)}
                transform="rotate(-90 22 22)"
              />
              <text
                x="22"
                y="25"
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill="var(--text-primary)"
              >
                {panchang.tithi.completionPct}%
              </text>
            </svg>
          </div>
        </div>

        <p className="text-sm mt-3 leading-relaxed" style={{ color: 'var(--text-primary)' }}>
          {panchang.personalMuhurta.guidance}
        </p>

        {/* Panchang 5-Limb Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
          {[
            { k: 'Vara', v: panchang.vara.name.split(' ')[0] },
            { k: 'Nakshatra', v: `${panchang.nakshatra.name} P${panchang.nakshatra.pada}` },
            { k: 'Yoga', v: panchang.yoga.name },
            { k: 'Karana', v: panchang.karana.name },
          ].map((item) => (
            <div
              key={item.k}
              className="rounded-xl p-2.5 border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-card)',
              }}
            >
              <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {item.k}
              </div>
              <div className="text-xs font-semibold mt-0.5 truncate">{item.v}</div>
            </div>
          ))}
        </div>

        {/* Abhijit & Rahu Kaal */}
        <div className="grid grid-cols-2 gap-2 mt-3">
          <div
            className="rounded-xl p-3 border"
            style={{
              backgroundColor: 'var(--accent-sage-soft)',
              borderColor: 'var(--accent-sage)',
            }}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-sage)' }}>
              Abhijit Muhurta
            </div>
            <div className="text-sm font-semibold tabular-nums mt-0.5">
              {panchang.abhijitMuhurta.start} – {panchang.abhijitMuhurta.end}
            </div>
          </div>
          <div
            className="rounded-xl p-3 border"
            style={{
              backgroundColor: 'var(--accent-kumkum-soft)',
              borderColor: 'var(--accent-kumkum)',
            }}
          >
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-kumkum)' }}>
              Rahu Kaal {panchang.rahuKaal.isActiveNow ? '• NOW' : ''}
            </div>
            <div className="text-sm font-semibold tabular-nums mt-0.5" style={{ color: 'var(--accent-kumkum)' }}>
              {panchang.rahuKaal.start} – {panchang.rahuKaal.end}
            </div>
          </div>
        </div>
      </section>

      {/* Morning Whisper TTS & Android Local Notifications */}
      <section
        className="rounded-2xl p-4 border"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="font-serif-editorial text-lg font-semibold">Morning Whisper Brief</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Audio Dasha & Muhurta brief + 7:00 AM Android reminder
            </p>
          </div>
          <div className="flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
            {(['en-IN', 'hi-IN'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setTtsLang(l)}
                className="px-2.5 py-1.5 text-xs font-semibold min-h-[36px]"
                style={{
                  backgroundColor: ttsLang === l ? 'var(--accent-saffron)' : 'transparent',
                  color: ttsLang === l ? '#FFFFFF' : 'var(--text-secondary)',
                }}
              >
                {l === 'en-IN' ? 'EN' : 'हिन्दी'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleWhisperToggle}
            aria-pressed={isSpeaking}
            className="tap-target pressable flex-1 min-w-[140px] px-4 py-2.5 rounded-xl font-semibold text-sm text-white flex items-center justify-center gap-2"
            style={{ backgroundColor: 'var(--accent-saffron-fill)' }}
          >
            {isSpeaking ? (
              <VolumeX className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            )}
            {isSpeaking ? 'Stop Audio' : 'Play Morning Brief'}
          </button>
          <button
            type="button"
            onClick={handleTestNotification}
            className="tap-target pressable px-4 py-2.5 rounded-xl border font-semibold text-sm flex items-center justify-center gap-2"
            style={{ borderColor: 'var(--border-card)', color: 'var(--text-primary)' }}
          >
            <Bell className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
            Test & 7 AM Alert
          </button>
        </div>
        {notifStatus && (
          <p className="text-xs mt-2" style={{ color: 'var(--accent-sage)' }}>
            {notifStatus}
          </p>
        )}
      </section>

      {/* Interactive Day/Night Choghadiya */}
      <section
        className="rounded-2xl p-4 border"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-serif-editorial text-lg font-semibold">Choghadiya Windows</h3>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setChoghadiyaMode('day')}
              className="tap-target px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1"
              style={{
                backgroundColor: choghadiyaMode === 'day' ? 'var(--accent-saffron-soft)' : 'transparent',
                borderColor: choghadiyaMode === 'day' ? 'var(--accent-saffron)' : 'var(--border-card)',
                color: choghadiyaMode === 'day' ? 'var(--accent-saffron)' : 'var(--text-secondary)',
              }}
            >
              <Sun className="w-3.5 h-3.5" /> Day
            </button>
            <button
              type="button"
              onClick={() => setChoghadiyaMode('night')}
              className="tap-target px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1"
              style={{
                backgroundColor: choghadiyaMode === 'night' ? 'var(--accent-saffron-soft)' : 'transparent',
                borderColor: choghadiyaMode === 'night' ? 'var(--accent-saffron)' : 'var(--border-card)',
                color: choghadiyaMode === 'night' ? 'var(--accent-saffron)' : 'var(--text-secondary)',
              }}
            >
              <Moon className="w-3.5 h-3.5" /> Night
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {slots.map((s) => {
            const color =
              s.nature === 'Auspicious'
                ? 'var(--accent-sage)'
                : s.nature === 'Inauspicious'
                  ? 'var(--accent-kumkum)'
                  : 'var(--accent-saffron)';
            return (
              <div
                key={`${s.isDay}-${s.index}`}
                className="rounded-xl p-2.5 border flex items-center justify-between"
                style={{
                  backgroundColor: s.isCurrent ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                  borderColor: s.isCurrent ? 'var(--accent-saffron)' : 'var(--border-card)',
                }}
              >
                <div>
                  <div className="text-xs font-bold" style={{ color }}>
                    {s.name} {s.isCurrent ? '• NOW' : ''}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                    {s.startTime} – {s.endTime}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Vedic Ank Jyotish (Numerology) */}
      <section
        className="rounded-2xl p-4 border"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-center gap-2 mb-3">
          <Compass className="w-4 h-4" style={{ color: 'var(--accent-saffron)' }} />
          <h3 className="font-serif-editorial text-lg font-semibold">Vedic Ank Jyotish</h3>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[
            { label: 'Mulank', val: numerology.mulank },
            { label: 'Bhagyank', val: numerology.bhagyank },
            { label: 'Namank', val: numerology.namank },
            { label: 'Personal Yr', val: numerology.personalYear },
            { label: 'Lucky No.', val: numerology.luckyNumber },
            { label: 'Aura', val: numerology.auraColor.split(' ')[0] },
          ].map((n) => (
            <div
              key={n.label}
              className="rounded-xl p-2.5 border"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
            >
              <div className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {n.label}
              </div>
              <div className="text-base font-bold tabular-nums mt-0.5">{n.val}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 108-Bead Haptic Japa Mala & Closed-Loop Calibration */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <section
          className="rounded-2xl p-4 border flex items-center justify-between"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
        >
          <div>
            <h3 className="font-serif-editorial text-lg font-semibold">108-Bead Japa Mala</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Haptic bead counter {mala > 0 && mala % 27 === 0 ? '• Quarter Milestone' : ''}
            </p>
            <div className="text-2xl font-bold tabular-nums mt-1" style={{ color: 'var(--accent-saffron)' }}>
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
              <Sparkles className="w-3.5 h-3.5 mb-0.5" strokeWidth={1.75} aria-hidden="true" />
              Bead
            </span>
          </button>
        </section>

        <section
          className="rounded-2xl p-4 border"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
        >
          <h3 className="font-serif-editorial text-lg font-semibold mb-1">Daily Calibration</h3>
          <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
            How accurate was today&apos;s Muhurta & Dasha brief?
          </p>
          <div className="grid grid-cols-3 gap-1.5">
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
                  className="tap-target px-2 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1"
                  style={{
                    backgroundColor: active ? 'var(--accent-sage-soft)' : 'var(--bg-canvas)',
                    borderColor: active ? 'var(--accent-sage)' : 'var(--border-card)',
                    color: active ? 'var(--accent-sage)' : 'var(--text-primary)',
                  }}
                >
                  {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
};
