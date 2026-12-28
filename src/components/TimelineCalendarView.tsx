import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BirthProfile, KundliChart } from '../lib/jyotishTypes';
import type { RishiLanguage } from '../lib/rishiEngine';
import { evaluateRishi1PlaybookClient } from '../lib/rishi1Playbook';
import { Rishi1VerificationBadge } from './rishi1/Rishi1VerificationBadge';
import { InsightResonanceBar } from './rishi1/InsightResonanceBar';
import { speakText, stopOfflineSpeech } from '../lib/voiceEngine';
import {
  dateStrToNoonUtcMs,
  evaluateDayTimeline,
  evaluateMonthTimeline,
  evaluateRangeTimeline,
  evaluateWeekTimeline,
  msToYmd,
  type ConfidenceTier,
} from '../lib/timelineEngine';

interface TimelineCalendarViewProps {
  profile: BirthProfile;
  chart: KundliChart;
  onOpenTrace: (lang: RishiLanguage) => void;
}

type CalendarMode = 'day' | 'week' | 'month' | 'range';

function confidenceStyle(tier: ConfidenceTier): { bg: string; color: string } {
  if (tier === 'Strong Tailwinds') {
    return { bg: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' };
  }
  if (tier === 'Patience & Review Required') {
    return { bg: 'var(--accent-kumkum-soft)', color: 'var(--accent-kumkum)' };
  }
  return { bg: 'var(--accent-saffron-soft)', color: 'var(--accent-saffron)' };
}

export const TimelineCalendarView: React.FC<TimelineCalendarViewProps> = ({
  profile,
  chart,
  onOpenTrace,
}) => {
  const todayStr = useMemo(
    () => msToYmd(Date.now(), profile.city.tzOffset),
    [profile.city.tzOffset]
  );

  const [lang, setLang] = useState<RishiLanguage>('en');
  const [calMode, setCalMode] = useState<CalendarMode>('day');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  const [rangeStart, setRangeStart] = useState<string>(todayStr);
  const [rangeEnd, setRangeEnd] = useState<string>(() =>
    msToYmd(Date.now() + 180 * 86400_000, profile.city.tzOffset)
  );

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showProof, setShowProof] = useState(false);

  const dayEntry = useMemo(
    () => evaluateDayTimeline(selectedDate, profile, chart, lang),
    [selectedDate, profile, chart, lang]
  );

  const dayRishiPacket = useMemo(
    () =>
      evaluateRishi1PlaybookClient(
        chart,
        lang,
        dateStrToNoonUtcMs(selectedDate, profile.city.tzOffset)
      ),
    [chart, lang, selectedDate, profile.city.tzOffset]
  );

  const weekEntries = useMemo(
    () => (calMode === 'week' ? evaluateWeekTimeline(selectedDate, profile, chart, lang) : []),
    [calMode, selectedDate, profile, chart, lang]
  );

  const monthSummary = useMemo(
    () =>
      calMode === 'month'
        ? evaluateMonthTimeline(monthCursor.year, monthCursor.month, profile, chart, lang)
        : null,
    [calMode, monthCursor, profile, chart, lang]
  );

  const rangeChapters = useMemo(
    () =>
      calMode === 'range'
        ? evaluateRangeTimeline(rangeStart, rangeEnd, profile, chart, lang)
        : [],
    [calMode, rangeStart, rangeEnd, profile, chart, lang]
  );

  const speakSummary = (text: string) => {
    if (isSpeaking) {
      stopOfflineSpeech((state) => setIsSpeaking(state === 'speaking'));
      return;
    }
    speakText(text, lang, (state) => setIsSpeaking(state === 'speaking'));
  };

  const dayStyle = confidenceStyle(dayEntry.confidence);
  const threeBullets = [dayEntry.dos[0], dayEntry.dos[1] ?? dayEntry.plainSummary, dayEntry.donts[0]];

  return (
    <div className="space-y-5 pb-6">
      {/* TOP: Language Pill + Calendar Timeframe Selector */}
      <section
        className="rounded-3xl p-5 border space-y-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" style={{ color: 'var(--accent-saffron)' }} aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-secondary)' }}>
              Calendar Outlook
            </span>
          </div>
          <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'hinglish', label: 'Hinglish' },
                { id: 'hi', label: 'हिन्दी' },
              ] as const
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLang(l.id)}
                aria-pressed={lang === l.id}
                className="tap-target pressable-instant px-2.5 py-1 text-xs font-semibold"
                style={{
                  backgroundColor: lang === l.id ? 'var(--accent-gold)' : 'transparent',
                  color: lang === l.id ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* 4 Timeframe Pills */}
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,100px),1fr))] gap-1.5">
          {(
            [
              { id: 'day', label: 'Today' },
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'Month' },
              { id: 'range', label: 'Custom Range' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setCalMode(m.id)}
              aria-pressed={calMode === m.id}
              className="tap-target pressable-instant min-w-0 px-2 py-1.5 rounded-xl border text-[var(--text-micro)] font-semibold leading-tight"
              style={{
                backgroundColor: calMode === m.id ? 'var(--accent-gold)' : 'var(--bg-canvas)',
                borderColor: calMode === m.id ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: calMode === m.id ? 'var(--accent-gold-ink)' : 'var(--text-primary)',
              }}
            >
              <span className="tv-pill-text block">{m.label}</span>
            </button>
          ))}
        </div>

        {calMode === 'day' && (
          <input
            aria-label="Pick Any Date"
            type="date"
            min={profile.dob}
            max="2045-12-31"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl border text-xs font-semibold tabular-nums"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
          />
        )}

        {calMode === 'week' && (
          <div className="grid grid-cols-7 gap-1">
            {weekEntries.map((w) => {
              const st = confidenceStyle(w.confidence);
              const isSel = w.dateStr === selectedDate;
              return (
                <button
                  key={w.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(w.dateStr)}
                  aria-pressed={isSel}
                  className="tap-target pressable rounded-xl p-1.5 border flex flex-col items-center justify-center"
                  style={{
                    backgroundColor: isSel ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                    borderColor: isSel ? 'var(--accent-saffron)' : 'var(--border-card)',
                  }}
                >
                  <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                    {w.humanDate.split(' ')[1]}
                  </span>
                  <span className="text-xs font-bold tabular-nums">{w.humanDate.split(' ')[0]}</span>
                  <span className="w-2 h-2 rounded-full mt-1" style={{ backgroundColor: st.color }} />
                </button>
              );
            })}
          </div>
        )}

        {calMode === 'month' && monthSummary && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  setMonthCursor((c) =>
                    c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                  )
                }
                aria-label="Previous month"
                className="tap-target pressable rounded-xl border flex items-center justify-center"
                style={{ borderColor: 'var(--border-card)' }}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="font-serif-editorial text-lg font-semibold">{monthSummary.monthLabel}</div>
              <button
                type="button"
                onClick={() =>
                  setMonthCursor((c) =>
                    c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                  )
                }
                aria-label="Next month"
                className="tap-target pressable rounded-xl border flex items-center justify-center"
                style={{ borderColor: 'var(--border-card)' }}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({
                length: new Date(Date.UTC(monthSummary.year, monthSummary.monthIndex, 1)).getUTCDay(),
              }).map((_, i) => (
                <div key={`pad_${i}`} />
              ))}
              {monthSummary.cells.map((cell) => {
                const st = confidenceStyle(cell.confidence);
                const isSel = cell.dateStr === selectedDate;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className="min-h-[38px] rounded-xl border flex flex-col items-center justify-center pressable"
                    style={{
                      backgroundColor: isSel ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                      borderColor: isSel ? 'var(--accent-saffron)' : 'var(--border-card)',
                    }}
                  >
                    <span className="text-xs font-semibold tabular-nums">{cell.dayNum}</span>
                    <span className="w-1.5 h-1.5 rounded-full mt-0.5" style={{ backgroundColor: st.color }} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {calMode === 'range' && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRangeStart(todayStr);
                  setRangeEnd(msToYmd(Date.now() + 180 * 86400_000, profile.city.tzOffset));
                }}
                className="tap-target pressable px-3 py-1.5 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-canvas)' }}
              >
                Next 6 Months
              </button>
              <button
                type="button"
                onClick={() => {
                  setRangeStart('2027-01-01');
                  setRangeEnd('2027-12-31');
                }}
                className="tap-target pressable px-3 py-1.5 rounded-xl border text-xs font-semibold"
                style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-canvas)' }}
              >
                Jan 2027 – Dec 2027
              </button>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,135px),1fr))] gap-2">
              <input
                type="date"
                value={rangeStart}
                onChange={(e) => e.target.value && setRangeStart(e.target.value)}
                aria-label="Range start date"
                className="min-h-[44px] px-2.5 rounded-xl border text-xs tabular-nums"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
              <input
                type="date"
                value={rangeEnd}
                onChange={(e) => e.target.value && setRangeEnd(e.target.value)}
                aria-label="Range end date"
                className="min-h-[44px] px-2.5 rounded-xl border text-xs tabular-nums"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
            </div>
          </div>
        )}
      </section>

      {/* BODY: One Focused Outlook Card */}
      {calMode !== 'range' ? (
        <section
          className="rounded-3xl p-5 border space-y-4"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span
                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full inline-block mb-1.5"
                style={{ backgroundColor: dayStyle.bg, color: dayStyle.color }}
              >
                {dayEntry.confidence}
              </span>
              <h2 className="font-serif-editorial text-[21px] font-semibold">
                {dayEntry.humanDate} • {dayEntry.panchang.tithi.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => speakSummary(`${dayEntry.humanDate}. ${dayEntry.plainSummary}`)}
              className="tap-target pressable px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 shrink-0"
              style={{ borderColor: 'var(--border-card)' }}
            >
              {isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              Listen
            </button>
          </div>

          <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {dayEntry.plainSummary}
          </p>

          {/* 3 Bullet Takeaways */}
          <ul className="space-y-1.5 text-xs">
            {threeBullets.map((b, i) => (
              <li key={i}>• {b}</li>
            ))}
          </ul>

          <div>
            <Rishi1VerificationBadge
              packet={dayRishiPacket}
              lang={lang}
              onOpenTrace={() => onOpenTrace(lang)}
            />
          </div>

          {/* Collapsed Astronomical Proof Drawer */}
          <div className="border-t pt-2" style={{ borderColor: 'var(--border-card)' }}>
            <button
              type="button"
              onClick={() => setShowProof((p) => !p)}
              aria-expanded={showProof}
              className="tap-target pressable w-full flex items-center justify-between text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>View Astronomical Proof (DE440 &amp; Convergence)</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showProof ? 'rotate-180' : ''}`} />
            </button>
            {showProof && (
              <div className="text-[11px] tabular-nums p-3 mt-2 rounded-2xl border" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}>
                {dayEntry.astronomicalProof}
              </div>
            )}
          </div>
        </section>
      ) : (
        <section
          className="rounded-3xl p-5 border space-y-3"
          style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
        >
          <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent-saffron)' }}>
            Chronological Chapters
          </div>
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {rangeChapters.map((ch) => {
              const st = confidenceStyle(ch.confidence);
              return (
                <div key={ch.id} className="rounded-2xl p-3.5 border space-y-1" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold tabular-nums">{ch.humanRange}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: st.bg, color: st.color }}>
                      {ch.confidence}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed">{ch.plainGuidance}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <InsightResonanceBar
        profileId={profile.id}
        surface="timeline"
        ruleId={dayRishiPacket.active_rules[0]?.rule_id ?? 'TIMELINE_OUTLOOK'}
        convergenceScore={dayRishiPacket.convergence_score}
        rectified={Boolean(profile.rectifiedTime)}
      />
    </div>
  );
};
