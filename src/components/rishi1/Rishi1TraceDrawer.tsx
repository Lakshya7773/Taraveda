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
      ariaLabel="Rishi-1 Classical Verification Trace"
    >
      <div
        className="-m-5 -mt-3 p-5 rounded-t-3xl space-y-4 max-h-[82dvh] overflow-y-auto"
        style={{
          backgroundColor: '#0E111D',
          color: '#F8FAFC',
        }}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest" style={{ color: '#D4AF37' }}>
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {packet.engine_version}
            </div>
            <h3 className="font-serif-editorial text-xl font-semibold mt-0.5 text-white">
              {packet.confidence_tier} ({packet.convergence_score})
            </h3>
            <span
              className="inline-block mt-1 text-[10px] font-mono tabular-nums px-2 py-0.5 rounded-full border"
              style={{
                backgroundColor: 'rgba(24, 29, 48, 0.72)',
                borderColor: 'rgba(212, 175, 55, 0.28)',
                color: '#D4AF37',
              }}
            >
              Tri-Lagna: {adv.triLagnaAgreement}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rishi-1 Trace"
            className="tap-target pressable rounded-full flex items-center justify-center border"
            style={{ borderColor: 'rgba(212, 175, 55, 0.28)', color: '#F8FAFC' }}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Pill Segmented Inspector */}
        <div
          className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
          style={{
            backgroundColor: 'rgba(24, 29, 48, 0.72)',
            borderColor: 'rgba(212, 175, 55, 0.22)',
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
                className="tap-target pressable px-2 py-2 rounded-xl text-[11px] font-semibold text-center"
                style={{
                  backgroundColor: active ? '#D4AF37' : 'transparent',
                  color: active ? '#0E111D' : '#CBD5E1',
                }}
              >
                {t.label}
              </button>
            );
          })}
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
                    <div className="font-semibold text-white">
                      Step {st.step}: {st.layer}{' '}
                      <span className="text-[10px] font-normal text-slate-400">({st.rule_ref})</span>
                    </div>
                    <div className="text-[11px] text-slate-300 tabular-nums mt-0.5">{st.finding}</div>
                  </div>
                </div>
              ))}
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
              <div className="grid grid-cols-2 gap-2 text-xs">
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
