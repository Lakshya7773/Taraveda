import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { BirthProfile, KundliChart } from '../lib/jyotishTypes';
import type { RishiLanguage } from '../lib/rishiEngine';
import { generatePlainLanguageBlueprint } from '../lib/plainLanguageNarrator';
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
}) => {
  const todayStr = useMemo(
    () => msToYmd(Date.now(), profile.city.tzOffset),
    [profile.city.tzOffset]
  );

  const [lang, setLang] = useState<RishiLanguage>('en');
  const [astrologerView, setAstrologerView] = useState(false);
  const [calMode, setCalMode] = useState<CalendarMode>('day');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);

  // Month cursor
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return { year: y, month: m - 1 };
  });

  // Range inputs
  const [rangeStart, setRangeStart] = useState<string>(todayStr);
  const [rangeEnd, setRangeEnd] = useState<string>(() =>
    msToYmd(Date.now() + 180 * 86400_000, profile.city.tzOffset)
  );

  // Audio Read-Aloud state
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [showProof, setShowProof] = useState(false);

  const targetMs = useMemo(
    () => dateStrToNoonUtcMs(selectedDate, profile.city.tzOffset),
    [selectedDate, profile.city.tzOffset]
  );

  const blueprint = useMemo(
    () => generatePlainLanguageBlueprint(profile, chart, lang, targetMs),
    [profile, chart, lang, targetMs]
  );

  const dayEntry = useMemo(
    () => evaluateDayTimeline(selectedDate, profile, chart, lang),
    [selectedDate, profile, chart, lang]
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

  const speakText = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    u.rate = 0.96;
    u.onend = () => setSpeakingId(null);
    u.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(u);
  };

  const dayStyle = confidenceStyle(dayEntry.confidence);

  return (
    <div className="space-y-4 pb-6">
      {/* Persistent Top Switcher: Language + Simple/Astrologer Toggle */}
      <section
        className="rounded-2xl p-3 border flex flex-wrap items-center justify-between gap-2"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div
          className="flex rounded-xl border overflow-hidden"
          style={{ borderColor: 'var(--border-card)' }}
          role="group"
          aria-label="Narrative Language"
        >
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
              className="tap-target pressable px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: lang === l.id ? 'var(--accent-saffron-fill)' : 'transparent',
                color: lang === l.id ? '#FFFFFF' : 'var(--text-secondary)',
              }}
            >
              {l.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setAstrologerView((v) => !v)}
          aria-pressed={astrologerView}
          className="tap-target pressable px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
          style={{
            backgroundColor: astrologerView ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
            borderColor: astrologerView ? 'var(--accent-saffron)' : 'var(--border-card)',
            color: astrologerView ? 'var(--accent-saffron)' : 'var(--text-primary)',
          }}
        >
          <Eye className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          {astrologerView ? 'Astrologer View' : 'Simple View'}
        </button>
      </section>

      {/* Interactive Calendar Timeframe Modes */}
      <section
        className="rounded-2xl p-4 border space-y-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4" style={{ color: 'var(--accent-saffron)' }} aria-hidden="true" />
            <h2 className="font-serif-editorial text-xl font-semibold">Calendar Timeline</h2>
          </div>
          <span
            className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
            style={{ backgroundColor: dayStyle.bg, color: dayStyle.color }}
          >
            {dayEntry.confidence}
          </span>
        </div>

        {/* 4 Mode Pills */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { id: 'day', label: 'Day' },
              { id: 'week', label: 'Week' },
              { id: 'month', label: 'Month' },
              { id: 'range', label: 'Range' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setCalMode(m.id)}
              aria-pressed={calMode === m.id}
              className="tap-target pressable rounded-xl border text-xs font-semibold"
              style={{
                backgroundColor: calMode === m.id ? 'var(--accent-saffron-fill)' : 'var(--bg-canvas)',
                borderColor: calMode === m.id ? 'var(--accent-saffron-fill)' : 'var(--border-card)',
                color: calMode === m.id ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* Mode 1: Single Day */}
        {calMode === 'day' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold" htmlFor="timeline-date-picker">
                Pick Any Date (Birth – 2045)
              </label>
              <input
                id="timeline-date-picker"
                type="date"
                min={profile.dob}
                max="2045-12-31"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold tabular-nums"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
            </div>
          </div>
        )}

        {/* Mode 2: 7-Day Strip */}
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

        {/* Mode 3: Monthly Outlook Grid */}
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

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <div key={i}>{d}</div>
              ))}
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
                    className="min-h-[40px] rounded-xl border flex flex-col items-center justify-center pressable"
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

            <div className="rounded-xl p-3 border text-xs space-y-1" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
              <div>{monthSummary.careerNote}</div>
              <div>{monthSummary.financeNote}</div>
              <div>{monthSummary.relationshipNote}</div>
              <div className="text-[11px] pt-1" style={{ color: 'var(--text-secondary)' }}>
                {monthSummary.strongDaysCount} strong tailwind days • {monthSummary.cautionDaysCount} pause/review days
              </div>
            </div>
          </div>
        )}

        {/* Mode 4: Custom Date Range / Year */}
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
            <div className="grid grid-cols-2 gap-2">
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

            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {rangeChapters.map((ch) => {
                const st = confidenceStyle(ch.confidence);
                return (
                  <div
                    key={ch.id}
                    className="rounded-xl p-3 border space-y-1"
                    style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold tabular-nums">{ch.humanRange}</span>
                      <span
                        className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                        style={{ backgroundColor: st.bg, color: st.color }}
                      >
                        {ch.confidence}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed">{ch.plainGuidance}</p>
                    {astrologerView && (
                      <div className="text-[10px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {ch.dashaLabel} • {ch.transitLabel}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Selected Day Guidance Card (shown in Day/Week/Month modes) */}
        {calMode !== 'range' && (
          <div
            className="rounded-xl p-3.5 border space-y-2.5"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent-saffron)' }}>
                {dayEntry.humanDate} • {dayEntry.panchang.tithi.paksha} {dayEntry.panchang.tithi.name}
              </div>
              <button
                type="button"
                onClick={() => speakText('day', `${dayEntry.humanDate}. ${dayEntry.plainSummary}`)}
                className="tap-target pressable px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1"
                style={{ borderColor: 'var(--border-card)' }}
              >
                {speakingId === 'day' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                Listen
              </button>
            </div>
            <p className="text-sm leading-relaxed">{dayEntry.plainSummary}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg p-2.5 border" style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-card)' }}>
                <div className="font-bold mb-1" style={{ color: 'var(--accent-sage)' }}>Focus & Do&apos;s</div>
                {dayEntry.dos.map((d, i) => (
                  <div key={i}>• {d}</div>
                ))}
              </div>
              <div className="rounded-lg p-2.5 border" style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-card)' }}>
                <div className="font-bold mb-1" style={{ color: 'var(--accent-kumkum)' }}>Caution & Avoid</div>
                {dayEntry.donts.map((d, i) => (
                  <div key={i}>• {d}</div>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowProof((p) => !p)}
              className="tap-target pressable w-full flex items-center justify-between text-xs font-semibold pt-1"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span>View Astronomical Proof</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${showProof ? 'rotate-180' : ''}`} />
            </button>
            {showProof && (
              <div className="text-[11px] tabular-nums p-2.5 rounded-lg border" style={{ borderColor: 'var(--border-card)', backgroundColor: 'var(--bg-card)', color: 'var(--text-secondary)' }}>
                {dayEntry.astronomicalProof}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Plain-Language Graha & Dasha Explainer */}
      <section
        className="rounded-2xl p-4 border space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
              Who Is Running Your Life Chapter Right Now
            </div>
            <h3 className="font-serif-editorial text-xl font-semibold mt-0.5">
              {blueprint.currentChapter.title}
            </h3>
            <div className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {blueprint.currentChapter.dateRange}
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              speakText(
                'chapter',
                `${blueprint.currentChapter.title}. ${blueprint.currentChapter.focusText} ${blueprint.currentChapter.smoothOrChallenging}`
              )
            }
            className="tap-target pressable px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
            style={{ borderColor: 'var(--border-card)' }}
          >
            {speakingId === 'chapter' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            Listen
          </button>
        </div>

        <p className="text-sm leading-relaxed">{blueprint.currentChapter.focusText}</p>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          {blueprint.currentChapter.smoothOrChallenging}
        </p>

        <div className="rounded-xl p-3 border space-y-1 text-xs" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}>
          <div className="font-bold mb-1" style={{ color: 'var(--accent-sage)' }}>
            3 Practical Everyday Actions
          </div>
          {blueprint.currentChapter.practicalActions.map((act, i) => (
            <div key={i}>• {act}</div>
          ))}
        </div>

        {astrologerView && (
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            <strong>Jyotish Math Basis:</strong> {blueprint.currentChapter.mathBasis}
          </div>
        )}
      </section>

      {/* Zero-Jargon Life Blueprint (Overall Kundli Summary + 5 Pillars) */}
      <section
        className="rounded-2xl p-4 border space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Zero-Jargon Life Blueprint
            </div>
            <h3 className="font-serif-editorial text-xl font-semibold mt-0.5">
              {blueprint.personalityHeadline}
            </h3>
          </div>
          <button
            type="button"
            onClick={() =>
              speakText(
                'blueprint',
                `${blueprint.personalityHeadline}. ${blueprint.personalitySummary}`
              )
            }
            className="tap-target pressable px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5"
            style={{ borderColor: 'var(--border-card)' }}
          >
            {speakingId === 'blueprint' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            Listen
          </button>
        </div>

        <p className="text-sm leading-relaxed">{blueprint.personalitySummary}</p>
        {astrologerView && (
          <div className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            <strong>Jyotish Math Basis:</strong> {blueprint.personalityMathBasis}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          {blueprint.pillars.map((pil) => (
            <div
              key={pil.id}
              className="rounded-xl p-3 border space-y-1"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
                  {pil.title}
                </span>
                <span className="text-[11px] font-semibold" style={{ color: 'var(--accent-sage)' }}>
                  {pil.headline}
                </span>
              </div>
              <p className="text-xs leading-relaxed">{pil.summary}</p>
              {astrologerView && (
                <div className="text-[10px] tabular-nums pt-1" style={{ color: 'var(--text-secondary)' }}>
                  <strong>Jyotish Math Basis:</strong> {pil.mathBasis}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
