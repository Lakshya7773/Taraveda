import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clock, MapPin, User, Users } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { BirthProfile, CandidateTime, CityRecord, Gender } from '../lib/jyotishTypes';
import { searchIndianCities } from '../lib/allIndianCities';

interface IntakeFlowProps {
  existingCount: number;
  onComplete: (profile: BirthProfile) => void;
  onCancel?: () => void;
}

export const IntakeFlow: React.FC<IntakeFlowProps> = ({
  existingCount,
  onComplete,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Name & Gender
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('male');

  // Step 2: DOB & Single vs Multi-Candidate Time
  const [dob, setDob] = useState('1996-08-15');
  const [timeMode, setTimeMode] = useState<'single' | 'multi'>('single');
  const [tob, setTob] = useState('09:15');
  const [candidates, setCandidates] = useState<CandidateTime[]>([
    { id: 'c1', label: 'Mom', time: '09:15' },
    { id: 'c2', label: 'Dadi / Family', time: '09:30' },
    { id: 'c3', label: 'Birth Certificate', time: '10:30' },
  ]);
  const [sweepWindow, setSweepWindow] = useState<number>(30);

  // Step 3: City Autocomplete
  const [cityQuery, setCityQuery] = useState('');
  const [selectedCity, setSelectedCity] = useState<CityRecord | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [inlineHint, setInlineHint] = useState<string | null>(null);

  const cityResults = useMemo(() => searchIndianCities(cityQuery, 10), [cityQuery]);

  const canProceedStep1 = name.trim().length >= 2;
  const canProceedStep2 =
    /^\d{4}-\d{2}-\d{2}$/.test(dob) &&
    (timeMode === 'single'
      ? /^\d{2}:\d{2}$/.test(tob)
      : candidates.some((c) => /^\d{2}:\d{2}$/.test(c.time)));

  const triggerBlocked = (msg: string) => {
    setInlineHint(msg);
    setShakeKey((k) => k + 1);
  };

  const handleFinish = () => {
    if (!selectedCity) return;
    const validCandidates =
      timeMode === 'multi'
        ? candidates.filter((c) => /^\d{2}:\d{2}$/.test(c.time))
        : undefined;
    const primaryTime =
      timeMode === 'single'
        ? tob
        : validCandidates?.[0]?.time ?? '09:15';

    const profile: BirthProfile = {
      id: `prof_${Date.now()}_${name.trim().toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}`,
      name: name.trim(),
      gender,
      dob,
      tob: primaryTime,
      city: selectedCity,
      candidateTimes: validCandidates,
      sweepWindowMinutes: timeMode === 'multi' ? sweepWindow : 30,
      createdAt: Date.now(),
    };
    onComplete(profile);
  };

  return (
    <div className="min-h-full flex flex-col justify-between px-4 py-6 max-w-lg mx-auto">
      <div>
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: 'var(--accent-saffron-soft)', color: 'var(--accent-saffron)' }}
            >
              <BrandMark size={22} />
            </div>
            <div>
              <h1 className="font-serif-editorial text-xl font-semibold leading-tight">
                TaraVeda
              </h1>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Local-First Deterministic Jyotish ({existingCount}/4 charts)
              </p>
            </div>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="tap-target px-3 py-2 rounded-lg text-sm font-medium border"
              style={{ borderColor: 'var(--border-card)', color: 'var(--text-secondary)' }}
            >
              Cancel
            </button>
          )}
        </div>

        {/* Uniform Connectedness Stepper (continuous track + active fill + nodes) */}
        <div className="relative mb-6 px-2" aria-label={`Step ${step} of 3`}>
          <div
            className="absolute left-7 right-7 top-3.5 h-[2px]"
            style={{ backgroundColor: 'var(--border-subtle)' }}
            aria-hidden="true"
          >
            <div
              className="h-full origin-left"
              style={{
                backgroundColor: 'var(--accent-gold)',
                transform: `scaleX(${(step - 1) / 2})`,
                transition: 'transform var(--dur-base) var(--ease-out-expo)',
              }}
            />
          </div>
          <div className="relative flex items-start justify-between">
            {(
              [
                { n: 1, label: 'Identity' },
                { n: 2, label: 'Birth Time' },
                { n: 3, label: 'Birth Place' },
              ] as const
            ).map((item) => {
              const done = step > item.n;
              const current = step === item.n;
              return (
                <div key={item.n} className="flex flex-col items-center gap-1.5 w-20">
                  <div
                    className="w-7 h-7 rounded-full border flex items-center justify-center text-xs font-bold tabular-nums"
                    style={{
                      backgroundColor: done || current ? 'var(--accent-gold)' : 'var(--bg-surface)',
                      borderColor: done || current ? 'var(--accent-gold)' : 'var(--border-subtle)',
                      color: done || current ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                      transition: 'background-color var(--dur-base) var(--ease-out-expo), border-color var(--dur-base) var(--ease-out-expo)',
                    }}
                  >
                    {done ? <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" /> : item.n}
                  </div>
                  <span
                    className="text-[11px] font-medium text-center leading-none"
                    style={{
                      color: current ? 'var(--accent-gold)' : 'var(--text-secondary)',
                    }}
                  >
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Card */}
        <div
          key={shakeKey > 0 ? `card-${step}-${shakeKey}` : `card-${step}`}
          className={`tv-card tv-stagger ${shakeKey > 0 && inlineHint ? 'tv-shake' : ''}`}
        >
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif-editorial text-2xl font-semibold mb-1">
                  Begin your Janam Kundli
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Zero login, zero cloud tracking. Your family charts stay 100% on this device.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (inlineHint) setInlineHint(null);
                    }}
                    enterKeyHint="next"
                    autoComplete="name"
                    placeholder="e.g. Aarav Sharma"
                    className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border text-base outline-none focus:border-[#D4AF37]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['male', 'female', 'other'] as Gender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className="tap-target pressable-instant rounded-xl border text-sm font-medium capitalize"
                      style={{
                        backgroundColor:
                          gender === g ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                        borderColor:
                          gender === g ? 'var(--accent-saffron)' : 'var(--border-card)',
                        color:
                          gender === g ? 'var(--accent-saffron)' : 'var(--text-primary)',
                      }}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif-editorial text-2xl font-semibold mb-1">
                  Date & Birth Time
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Uncertain about the exact minute? Enter up to 3 family-recalled times to compare & rectify.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl border text-base tabular-nums"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-card)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {/* Mode Switch */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTimeMode('single')}
                  className="tap-target px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor:
                      timeMode === 'single' ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                    borderColor:
                      timeMode === 'single' ? 'var(--accent-saffron)' : 'var(--border-card)',
                    color:
                      timeMode === 'single' ? 'var(--accent-saffron)' : 'var(--text-secondary)',
                  }}
                >
                  <Clock className="w-4 h-4" />
                  Single Time
                </button>
                <button
                  type="button"
                  onClick={() => setTimeMode('multi')}
                  className="tap-target px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5"
                  style={{
                    backgroundColor:
                      timeMode === 'multi' ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                    borderColor:
                      timeMode === 'multi' ? 'var(--accent-saffron)' : 'var(--border-card)',
                    color:
                      timeMode === 'multi' ? 'var(--accent-saffron)' : 'var(--text-secondary)',
                  }}
                >
                  <Users className="w-4 h-4" />
                  Conflicting Family Times
                </button>
              </div>

              {timeMode === 'single' ? (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-secondary)' }}>
                    Time of Birth (IST)
                  </label>
                  <input
                    type="time"
                    value={tob}
                    onChange={(e) => setTob(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-xl border text-base tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-card)',
                      color: 'var(--text-primary)',
                    }}
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  {candidates.map((cand, idx) => (
                    <div key={cand.id} className="grid grid-cols-5 gap-2 items-center">
                      <input
                        type="text"
                        value={cand.label}
                        onChange={(e) => {
                          const next = [...candidates];
                          next[idx] = { ...cand, label: e.target.value };
                          setCandidates(next);
                        }}
                        placeholder="Source"
                        className="col-span-3 min-h-[44px] px-3 rounded-xl border text-sm"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-card)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <input
                        type="time"
                        value={cand.time}
                        onChange={(e) => {
                          const next = [...candidates];
                          next[idx] = { ...cand, time: e.target.value };
                          setCandidates(next);
                        }}
                        className="col-span-2 min-h-[44px] px-2.5 rounded-xl border text-sm tabular-nums"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-card)',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </div>
                  ))}
                  <div>
                    <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-secondary)' }}>
                      <span>Rectification Sweep Window</span>
                      <span className="font-semibold tabular-nums">±{sweepWindow} min</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={90}
                      step={15}
                      value={sweepWindow}
                      onChange={(e) => setSweepWindow(Number(e.target.value))}
                      className="w-full accent-amber-600"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-serif-editorial text-2xl font-semibold mb-1">
                  Birth City (All-India)
                </h2>
                <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
                  Offline prefix-indexed across 300+ cities & pilgrimage towns in 28 States & 8 UTs.
                </p>
              </div>

              <div className="relative">
                <MapPin className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-secondary)' }} />
                <input
                  type="text"
                  value={cityQuery}
                  onChange={(e) => setCityQuery(e.target.value)}
                  enterKeyHint="search"
                  autoComplete="off"
                  placeholder="Search e.g. Nathdwara, Jaipur, Mumbai..."
                  className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border text-base outline-none focus:border-[#D4AF37]"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {cityResults.map((c) => {
                  const isSel =
                    selectedCity?.name === c.name && selectedCity?.state === c.state;
                  return (
                    <button
                      key={`${c.name}-${c.state}`}
                      type="button"
                      onClick={() => setSelectedCity(c)}
                      className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border flex items-center justify-between text-left pressable-instant"
                      style={{
                        backgroundColor: isSel ? 'var(--accent-saffron-soft)' : 'var(--bg-canvas)',
                        borderColor: isSel ? 'var(--accent-saffron)' : 'var(--border-card)',
                      }}
                    >
                      <div>
                        <div className="text-sm font-semibold">{c.name}</div>
                        <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                          {c.state}
                        </div>
                      </div>
                      <div className="text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        {c.lat.toFixed(2)}°N, {c.lon.toFixed(2)}°E
                      </div>
                    </button>
                  );
                })}
                {cityResults.length === 0 && (
                  <p className="text-sm text-center py-4" style={{ color: 'var(--text-secondary)' }}>
                    No matching city found. Try another spelling or nearby district HQ.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
        {inlineHint && (
          <p className="tv-inline-alert mt-3 text-xs font-medium" style={{ color: 'var(--accent-sand)' }} role="alert">
            {inlineHint}
          </p>
        )}
      </div>

      {/* Footer Navigation */}
      <div className="flex items-center justify-between gap-3 mt-5 pt-safe">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => {
              setInlineHint(null);
              setStep((s) => (s === 3 ? 2 : 1));
            }}
            className="tap-target pressable px-4 py-3 rounded-xl border font-medium text-sm flex items-center gap-1.5"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', backgroundColor: 'var(--bg-surface)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
        ) : (
          <div />
        )}

        {step < 3 ? (
          <button
            type="button"
            aria-disabled={step === 1 ? !canProceedStep1 : !canProceedStep2}
            onClick={() => {
              if (step === 1 && !canProceedStep1) {
                triggerBlocked('Enter at least 2 characters for the chart name.');
                return;
              }
              if (step === 2 && !canProceedStep2) {
                triggerBlocked('Enter a valid birth date and time to continue.');
                return;
              }
              setInlineHint(null);
              setStep((s) => (s === 1 ? 2 : 3));
            }}
            className="tap-target pressable px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2"
            style={{
              backgroundColor: 'var(--accent-gold)',
              color: 'var(--accent-gold-ink)',
              opacity: (step === 1 ? canProceedStep1 : canProceedStep2) ? 1 : 0.48,
            }}
          >
            Continue
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={!selectedCity}
            onClick={handleFinish}
            className="tap-target pressable px-6 py-3 rounded-xl font-semibold text-sm flex items-center gap-2 disabled:opacity-40"
            style={{ backgroundColor: 'var(--accent-sage)', color: '#0B0F17' }}
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            Generate Kundli
          </button>
        )}
      </div>
    </div>
  );
};
