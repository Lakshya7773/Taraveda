import React, { useMemo, useState } from 'react';
import { Heart, ShieldCheck } from 'lucide-react';
import type { BirthProfile, ChartConfig, CityRecord } from '../lib/jyotishTypes';
import { computeKundliChart } from '../lib/jyotishEngine';
import { computeGunMilan } from '../lib/gunMilanEngine';
import { searchIndianCities } from '../lib/allIndianCities';
import { ManglikComparisonCard } from './kundli/ManglikComparisonCard';

interface MatchTabProps {
  activeProfile: BirthProfile;
  profiles: BirthProfile[];
  config: ChartConfig;
}

export const MatchTab: React.FC<MatchTabProps> = ({
  activeProfile,
  profiles,
  config,
}) => {
  const [partnerMode, setPartnerMode] = useState<'saved' | 'manual'>(
    profiles.length > 1 ? 'saved' : 'manual'
  );
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    profiles.find((p) => p.id !== activeProfile.id)?.id ?? ''
  );

  // Manual partner fields
  const [pName, setPName] = useState('Partner');
  const [pDob, setPDob] = useState('1997-04-22');
  const [pTob, setPTob] = useState('14:20');
  const [pCityQuery, setPCityQuery] = useState('');
  const [pCity, setPCity] = useState<CityRecord>(() => searchIndianCities('Jaipur', 1)[0]);

  const cityMatches = useMemo(() => searchIndianCities(pCityQuery, 5), [pCityQuery]);

  const partnerProfile: BirthProfile = useMemo(() => {
    if (partnerMode === 'saved') {
      const found = profiles.find((p) => p.id === selectedPartnerId);
      if (found) return found;
    }
    return {
      id: 'partner_manual',
      name: pName.trim() || 'Partner',
      gender: activeProfile.gender === 'male' ? 'female' : 'male',
      dob: pDob,
      tob: pTob,
      city: pCity,
      createdAt: 0,
    };
  }, [partnerMode, profiles, selectedPartnerId, pName, pDob, pTob, pCity, activeProfile.gender]);

  const result = useMemo(() => {
    const c1 = computeKundliChart(activeProfile, config);
    const c2 = computeKundliChart(partnerProfile, config);
    return computeGunMilan(c1, c2);
  }, [activeProfile, partnerProfile, config]);

  return (
    <div className="space-y-4 pb-6">
      {/* Partner Selection */}
      <section
        className="rounded-2xl p-4 border space-y-3"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-serif-editorial text-xl font-semibold">Ashta Koota Gun Milan</h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Comparing <strong>{activeProfile.name}</strong> with {partnerProfile.name}
            </p>
          </div>
          {profiles.length > 1 && (
            <div className="flex rounded-xl border overflow-hidden" style={{ borderColor: 'var(--border-card)' }}>
              {(['saved', 'manual'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPartnerMode(m)}
                  aria-pressed={partnerMode === m}
                  className="tap-target pressable-instant px-3 py-1.5 text-xs font-semibold capitalize"
                  style={{
                    backgroundColor: partnerMode === m ? 'var(--accent-gold)' : 'transparent',
                    color: partnerMode === m ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          )}
        </div>

        {partnerMode === 'saved' && profiles.length > 1 ? (
          <select
            value={selectedPartnerId}
            onChange={(e) => setSelectedPartnerId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
          >
            {profiles
              .filter((p) => p.id !== activeProfile.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.dob} • {p.city.name})
                </option>
              ))}
          </select>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="Partner Name"
                className="min-h-[44px] px-3 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
              <input
                type="date"
                value={pDob}
                onChange={(e) => setPDob(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
              <input
                type="time"
                value={pTob}
                onChange={(e) => setPTob(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl border text-sm tabular-nums"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
            </div>
            <div className="relative">
              <input
                type="text"
                value={pCityQuery}
                onChange={(e) => setPCityQuery(e.target.value)}
                placeholder={`Birth City (Current: ${pCity.name}, ${pCity.state})`}
                className="w-full min-h-[44px] px-3 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
              />
              {pCityQuery.trim().length > 0 && (
                <div
                  className="mt-1 rounded-xl border overflow-hidden"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
                >
                  {cityMatches.map((c) => (
                    <button
                      key={`${c.name}-${c.state}`}
                      type="button"
                      onClick={() => {
                        setPCity(c);
                        setPCityQuery('');
                      }}
                      className="w-full min-h-[42px] px-3 py-1.5 text-left text-xs flex justify-between border-b last:border-b-0"
                      style={{ borderColor: 'var(--border-card)' }}
                    >
                      <span className="font-semibold">{c.name}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{c.state}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Score Summary */}
      <section
        className="rounded-2xl p-4 border flex items-center justify-between gap-4"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent-saffron)' }}>
            Total Compatibility
          </div>
          <div className="font-serif-editorial text-2xl font-semibold mt-0.5">
            {result.verdict}
          </div>
          <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
            {result.manglikSymmetry.note}
          </p>
        </div>
        <div
          className="w-20 h-20 rounded-2xl border flex flex-col items-center justify-center shrink-0"
          style={{
            backgroundColor:
              result.totalScore >= 18 ? 'var(--accent-sage-soft)' : 'var(--accent-kumkum-soft)',
            borderColor:
              result.totalScore >= 18 ? 'var(--accent-sage)' : 'var(--accent-kumkum)',
          }}
        >
          <Heart
            className="w-4 h-4 mb-0.5"
            style={{
              color: result.totalScore >= 18 ? 'var(--accent-sage)' : 'var(--accent-kumkum)',
            }}
          />
          <span className="text-xl font-bold tabular-nums">{result.totalScore}</span>
          <span className="text-[10px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            / 36 pts
          </span>
        </div>
      </section>

      <ManglikComparisonCard
        partnerAName={activeProfile.name}
        partnerBName={partnerProfile.name}
        partnerA={result.manglikSymmetry.partnerAManglik}
        partnerB={result.manglikSymmetry.partnerBManglik}
      />

      {/* 8-Koota Breakdown */}
      <section
        className="rounded-2xl p-4 border space-y-2.5"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-card)' }}
      >
        <h3 className="font-serif-editorial text-lg font-semibold">8-Fold Koota Breakdown</h3>
        {result.kootas.map((k) => (
          <div
            key={k.name}
            className="rounded-xl p-3 border"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-card)' }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold">
                  {k.name} <span className="text-xs font-normal">({k.sanskrit})</span>
                </span>
                {k.exceptionApplied && (
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                    style={{ backgroundColor: 'var(--accent-sage-soft)', color: 'var(--accent-sage)' }}
                  >
                    <ShieldCheck className="w-3 h-3" /> Exception
                  </span>
                )}
              </div>
              <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--accent-saffron)' }}>
                {k.obtained} / {k.max}
              </span>
            </div>
            <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              {k.brideAttr} ↔ {k.groomAttr} • {k.note}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
};
