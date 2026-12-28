import React, { useState } from 'react';
import { CheckCircle2, Clock, ShieldCheck, X } from 'lucide-react';
import type { Rishi1Packet } from '../../lib/rishi1Playbook';
import { SpringBottomSheet } from '../SpringBottomSheet';

interface Rishi1TraceDrawerProps {
  open: boolean;
  onClose: () => void;
  packet: Rishi1Packet;
  onInspectHouseInKundli?: (houseNum: number) => void;
}

type TraceTab = 'proof' | 'jaimini' | 'kakshya';

export const Rishi1TraceDrawer: React.FC<Rishi1TraceDrawerProps> = ({
  open,
  onClose,
  packet,
  onInspectHouseInKundli,
}) => {
  const [tab, setTab] = useState<TraceTab>('proof');
  const adv = packet.advanced_telemetry;

  return (
    <SpringBottomSheet
      open={open}
      onClose={onClose}
      noPadding
      ariaLabel="Rishi-1 Classical Verification Trace"
    >
      <div
        className="p-[var(--fluid-card-pad)] pt-0 pb-[calc(var(--safe-bottom)+1rem)] space-y-4 max-h-[85dvh] overflow-y-auto overscroll-contain"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Sticky Header */}
        <div className="sticky top-0 z-10 pt-1 pb-2.5 space-y-3 border-b" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="tv-pill-text">{packet.engine_version}</span>
            </div>
            <h3 className="font-serif-editorial text-xl font-semibold mt-0.5 text-white">
              {packet.confidence_tier} ({packet.convergence_score})
            </h3>
            <span
              className="tv-pill mt-1 text-[10px] font-mono tabular-nums border"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.28)',
                color: '#D4AF37',
              }}
            >
              <span className="tv-pill-text">Tri-Lagna: {adv.triLagnaAgreement}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rishi-1 Trace"
            className="tap-target pressable shrink-0 rounded-full flex items-center justify-center border"
            style={{ borderColor: 'rgba(212, 175, 55, 0.28)', color: '#F8FAFC' }}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Pill Segmented Inspector (instant 0ms switch) */}
        <div
          className="grid grid-cols-3 gap-1 p-1 rounded-2xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              { id: 'proof', label: 'Proof Chain' },
              { id: 'jaimini', label: 'Jaimini & Degrees' },
              { id: 'kakshya', label: 'Kakshya Timing' },
            ] as const
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-pressed={active}
                className="tap-target pressable-instant min-w-0 px-2 py-2 rounded-xl text-[11px] font-semibold text-center leading-tight"
                style={{
                  backgroundColor: active ? 'var(--accent-gold)' : 'transparent',
                  color: active ? 'var(--accent-gold-ink)' : 'var(--text-secondary)',
                }}
              >
                <span className="tv-pill-text block">{t.label}</span>
              </button>
            );
          })}
        </div>
        </div>

        {/* TAB 1: Proof Chain (6-Step Convergence + Active/Cancelled Yogas) */}
        {tab === 'proof' && (
          <>
            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.22)',
              }}
            >
              <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
                6-Step Siddhantic Convergence
              </div>
              {packet.trace_steps.map((st) => (
                <div key={st.step} className="flex items-start gap-2.5 text-xs">
                  {st.passed ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 font-semibold text-white">
                      <span>Step {st.step}: {st.layer}</span>
                      <span
                        className="tv-pill text-[10px] font-medium border"
                        style={{
                          backgroundColor: 'rgba(212, 175, 55, 0.1)',
                          borderColor: 'rgba(212, 175, 55, 0.3)',
                          color: '#D4AF37',
                        }}
                      >
                        <span className="tv-pill-text">
                          {st.source_book ? `${st.source_book} • ${st.citation ?? st.rule_ref}` : st.rule_ref}
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 tabular-nums mt-0.5">{st.finding}</div>
                  </div>
                </div>
              ))}
            </div>

            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.22)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
                  Shastric Pillars (Bhava • Bhavesha • Karaka)
                </div>
                <span className="text-[10px] font-mono tabular-nums text-emerald-300">
                  {packet.shastric_canon.threePillars.alignedCount}/3 Aligned
                </span>
              </div>

              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,125px),1fr))] gap-2 text-xs">
                {[
                  {
                    label: 'Bhava',
                    sub: `House ${packet.shastric_canon.threePillars.house}`,
                    ok: packet.shastric_canon.threePillars.bhavaOk,
                  },
                  {
                    label: 'Bhavesha',
                    sub: packet.shastric_canon.threePillars.bhavesha,
                    ok: packet.shastric_canon.threePillars.bhaveshaOk,
                  },
                  {
                    label: 'Karaka',
                    sub: packet.shastric_canon.threePillars.karaka,
                    ok: packet.shastric_canon.threePillars.karakaOk,
                  },
                ].map((dot) => (
                  <div
                    key={dot.label}
                    className="rounded-xl p-2 border border-white/10 flex items-center gap-2"
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                        dot.ok ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-white">{dot.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">{dot.sub}</div>
                    </div>
                  </div>
                ))}
              </div>

              {packet.shastric_canon.badges.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {packet.shastric_canon.badges.map((b) => (
                    <span
                      key={b}
                      className="text-[10px] px-2.5 py-1 rounded-full border font-medium"
                      style={{
                        backgroundColor: 'rgba(212, 175, 55, 0.1)',
                        borderColor: 'rgba(212, 175, 55, 0.3)',
                        color: '#FDE68A',
                      }}
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                {packet.shastric_canon.scripturalLineage.map((src) => (
                  <span
                    key={src}
                    className="text-[10px] px-2 py-0.5 rounded-md bg-white/5 text-slate-300 border border-white/10"
                  >
                    {src}
                  </span>
                ))}
              </div>
            </div>

            <div
              className="rounded-2xl p-4 border space-y-2.5"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.22)',
              }}
            >
              <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
                Active Classical Rules ({packet.active_rules.length})
              </div>
              {packet.active_rules.slice(0, 6).map((r) => (
                <div key={r.rule_id} className="rounded-xl p-2.5 border border-white/10 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{r.name}</span>
                    <span className="text-[10px] text-amber-300">{r.classical_source}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{r.guidance}</p>
                  {r.houses.length > 0 && onInspectHouseInKundli && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {r.houses.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            onClose();
                            onInspectHouseInKundli(h);
                          }}
                          className="tap-target px-3 py-1 rounded-full text-[10px] font-semibold border pressable"
                          style={{
                            borderColor: 'rgba(212, 175, 55, 0.35)',
                            color: '#D4AF37',
                            backgroundColor: 'rgba(212, 175, 55, 0.08)',
                          }}
                        >
                          Inspect House {h} in Kundli →
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {packet.cancelled_rules.length > 0 && (
              <div
                className="rounded-2xl p-4 border space-y-2"
                style={{
                  backgroundColor: 'rgba(24, 29, 48, 0.72)',
                  borderColor: 'rgba(212, 175, 55, 0.22)',
                }}
              >
                <div className="text-[11px] font-bold uppercase tracking-widest text-emerald-400">
                  Neutralized / Cancelled Rules (Bhanga)
                </div>
                {packet.cancelled_rules.map((r) => (
                  <div key={r.rule_id} className="rounded-xl p-2.5 border border-white/10 text-xs space-y-0.5">
                    <div className="font-semibold text-white">
                      {r.name} <span className="text-[10px] text-slate-400">({r.classical_source})</span>
                    </div>
                    <div className="text-[11px] text-emerald-300">{r.cancellation_reason}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 2: Jaimini & Degrees */}
        {tab === 'jaimini' && (
          <div className="space-y-3">
            <div
              className="rounded-2xl p-4 border space-y-2.5"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.22)',
              }}
            >
              <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
                Jaimini Karakas & Arudha Padas
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,145px),1fr))] gap-2 text-xs">
                {[
                  { k: 'Atmakaraka (AK)', v: adv.jaiminiMarkers.atmakaraka },
                  { k: 'Karakamsha (D9)', v: adv.jaiminiMarkers.karakamshaLagna },
                  { k: 'Arudha Lagna (AL)', v: adv.jaiminiMarkers.arudhaLagna },
                  { k: 'Upapada Lagna (UL)', v: adv.jaiminiMarkers.upapadaLagna },
                  { k: 'Darapada (A7)', v: adv.jaiminiMarkers.darapadaA7 },
                  { k: 'Rajyapada (A10)', v: adv.jaiminiMarkers.rajyapadaA10 },
                ].map((m) => (
                  <div key={m.k} className="rounded-xl p-2.5 border border-white/10">
                    <div className="text-[10px] text-slate-400">{m.k}</div>
                    <div className="font-semibold text-white mt-0.5">{m.v}</div>
                  </div>
                ))}
              </div>
              {adv.jaiminiMarkers.nadiLinks.length > 0 && (
                <div className="text-[11px] text-amber-300 pt-1">
                  Nadi Links: {adv.jaiminiMarkers.nadiLinks.join(' • ')}
                </div>
              )}
            </div>

            <div
              className="rounded-2xl p-4 border space-y-2"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.22)',
              }}
            >
              <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
                Bhava Chalit Shifts & Critical Degrees
              </div>
              {adv.bhavaShifts.length === 0 ? (
                <div className="text-xs text-slate-300">All 9 grahas stay in identical houses between Rashi and Sripati Bhava Chalit.</div>
              ) : (
                adv.bhavaShifts.map((s) => (
                  <div key={s.planet} className="rounded-xl p-2.5 border border-white/10 text-xs">
                    <span className="font-semibold text-amber-300">{s.planet}</span>: Rashi H{s.rashiHouse} → Chalit H{s.chalitHouse}
                    <div className="text-[11px] text-slate-300 mt-0.5">{s.note}</div>
                  </div>
                ))
              )}

              {adv.criticalDegrees.map((c, idx) => (
                <div key={`${c.planet}-${c.tag}-${idx}`} className="rounded-xl p-2.5 border border-white/10 text-xs">
                  <span className="font-semibold text-white">{c.planet}</span>{' '}
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-full font-semibold ml-1"
                    style={{
                      backgroundColor:
                        c.tag === 'Gandanta' || c.tag === 'Mrityu Bhaga'
                          ? 'rgba(239, 68, 68, 0.18)'
                          : 'rgba(16, 185, 129, 0.18)',
                      color:
                        c.tag === 'Gandanta' || c.tag === 'Mrityu Bhaga' ? '#FCA5A5' : '#6EE7B7',
                    }}
                  >
                    {c.tag}
                  </span>
                  <div className="text-[11px] text-slate-300 mt-1">{c.effect}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: Kakshya Timing */}
        {tab === 'kakshya' && (
          <div className="space-y-3">
            <div
              className="rounded-2xl p-4 border space-y-3"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.22)',
              }}
            >
              <div className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
                8-Slot Kakshya Transit Gate (3°45&apos; Sub-Divisions)
              </div>
              {adv.kakshyaBars.map((bar) => (
                <div key={bar.planet} className="rounded-xl p-3 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">
                      {bar.planet} in {bar.rashi}
                    </span>
                    <span
                      className="text-[10px] font-mono tabular-nums px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor: bar.gatePassed ? 'rgba(16, 185, 129, 0.18)' : 'rgba(245, 158, 11, 0.18)',
                        color: bar.gatePassed ? '#6EE7B7' : '#FCD34D',
                      }}
                    >
                      BAV {bar.bavScore} • SAV {bar.savScore} • {bar.gatePassed ? 'GATE PASS' : 'WAIT'}
                    </span>
                  </div>
                  <div className="grid grid-cols-8 gap-1">
                    {bar.slots.map((sl) => (
                      <div
                        key={sl.index}
                        className="rounded-lg py-1.5 text-center text-[10px] font-mono border"
                        style={{
                          backgroundColor: sl.active
                            ? '#D4AF37'
                            : sl.bindu
                              ? 'rgba(16, 185, 129, 0.18)'
                              : 'rgba(255, 255, 255, 0.04)',
                          borderColor: sl.active ? '#D4AF37' : 'rgba(255, 255, 255, 0.12)',
                          color: sl.active ? '#0E111D' : sl.bindu ? '#6EE7B7' : '#94A3B8',
                          fontWeight: sl.active ? 700 : 500,
                        }}
                        title={`${sl.lord} Kakshya`}
                      >
                        {sl.lord.slice(0, 2)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </SpringBottomSheet>
  );
};
