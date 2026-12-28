import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

interface BrandSplashScreenProps {
  ready: boolean;
  lang?: 'en' | 'hi';
  onFinished: () => void;
}

const BOOT_STEPS_EN = [
  { pct: 32, title: 'Aligning Planetary Coordinates...', sub: 'Computing topocentric sidereal frame' },
  { pct: 68, title: 'Loading JPL DE440 Ephemeris...', sub: 'Synchronizing Lahiri Chitra Paksha ayanamsa' },
  { pct: 100, title: 'Synchronizing Shastric Canons...', sub: 'All 5 classical treatises verified locally' },
];

const BOOT_STEPS_HI = [
  { pct: 32, title: 'ग्रहों की स्थिति का समन्वय...', sub: 'टोपोकेंद्रिक निरयण गणना तैयार हो रही है' },
  { pct: 68, title: 'JPL DE440 पंचांग लोड हो रहा है...', sub: 'लाहिड़ी चित्रा पक्ष अयनांश समन्वित' },
  { pct: 100, title: 'शास्त्रीय ग्रंथों का मिलान...', sub: 'पाँचों प्राचीन ग्रंथ डिवाइस पर सत्यापित' },
];

export const BrandSplashScreen: React.FC<BrandSplashScreenProps> = ({
  ready,
  lang = 'en',
  onFinished,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const [exiting, setExiting] = useState(false);

  const steps = lang === 'hi' ? BOOT_STEPS_HI : BOOT_STEPS_EN;
  const current = steps[Math.min(stepIdx, steps.length - 1)];

  useEffect(() => {
    const t1 = setTimeout(() => setStepIdx(1), 320);
    const t2 = setTimeout(() => setStepIdx(2), 680);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (!ready || stepIdx < 2) return;
    const tExit = setTimeout(() => setExiting(true), 220);
    const tDone = setTimeout(() => onFinished(), 570);
    return () => {
      clearTimeout(tExit);
      clearTimeout(tDone);
    };
  }, [ready, stepIdx, onFinished]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="TaraVeda startup initialization"
      className="fixed inset-0 z-50 flex flex-col items-center justify-between px-5 pt-[calc(var(--safe-top)+1.5rem)] pb-[calc(var(--safe-bottom)+1.5rem)] overflow-hidden select-none"
      style={{
        backgroundColor: '#0E111D',
        backgroundImage: 'radial-gradient(circle at 50% 38%, #161D35 0%, #0E111D 68%)',
        opacity: exiting ? 0 : 1,
        transform: exiting ? 'scale(1.03)' : 'scale(1)',
        transition: 'opacity 350ms cubic-bezier(0.22, 1, 0.36, 1), transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
        pointerEvents: exiting ? 'none' : 'auto',
      }}
    >
      {/* Subtle Constellation & Starlight SVG Backdrop */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none tv-star-shimmer"
        viewBox="0 0 390 844"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <g stroke="#D4AF37" strokeOpacity="0.22" strokeWidth="0.75">
          <polyline points="24,142 74,116 114,132 142,96" />
          <polyline points="274,88 308,128 352,110 330,174" />
          <polyline points="36,565 82,588 118,572" />
        </g>
        <g fill="#E8DEC8">
          <circle cx="74" cy="116" r="1.6" />
          <circle cx="142" cy="96" r="1.4" />
          <circle cx="308" cy="128" r="1.8" />
          <circle cx="330" cy="174" r="1.5" />
          <circle cx="82" cy="588" r="1.6" />
          <circle cx="342" cy="460" r="1.3" />
          <circle cx="52" cy="340" r="1.2" />
        </g>
      </svg>

      {/* Top Spacer */}
      <div className="h-4 shrink-0" />

      {/* Center Emblem + Rotating Concentric Orbital Rings + Wordmark */}
      <div className="relative flex flex-col items-center text-center z-10">
        <div className="relative w-52 h-52 flex items-center justify-center">
          {/* Outer Rotating Orbital Ring */}
          <svg
            className="absolute inset-0 w-full h-full tv-orbit-slow"
            viewBox="0 0 220 220"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="110" cy="110" r="102" stroke="#D4AF37" strokeOpacity="0.26" strokeWidth="1" />
            <circle cx="110" cy="8" r="3" fill="#D4AF37" fillOpacity="0.85" />
          </svg>

          {/* Inner Counter-Rotating Orbital Ring */}
          <svg
            className="absolute inset-3 w-[calc(100%-1.5rem)] h-[calc(100%-1.5rem)] tv-orbit-reverse"
            viewBox="0 0 196 196"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="98"
              cy="98"
              r="90"
              stroke="#D4AF37"
              strokeOpacity="0.38"
              strokeWidth="1"
              strokeDasharray="4 5"
            />
            <circle cx="188" cy="98" r="2.5" fill="#E8DEC8" />
          </svg>

          {/* Official Approved Emblem */}
          <div
            className="relative w-36 h-36 rounded-full overflow-hidden border shadow-2xl bg-[#0E111D] flex items-center justify-center p-1"
            style={{
              borderColor: 'rgba(212, 175, 55, 0.55)',
              boxShadow: '0 0 36px rgba(212, 175, 55, 0.22)',
            }}
          >
            <img
              src="/brand/taraveda-emblem.png"
              alt="TaraVeda Emblem"
              className="w-full h-full object-contain rounded-full mix-blend-screen"
            />
          </div>
        </div>

        <h1 className="font-serif-editorial text-3xl sm:text-4xl font-semibold tracking-[0.2em] text-[#F5F2EB] mt-4">
          TARAVEDA
        </h1>
        <div className="text-sm font-medium tracking-[0.14em] text-[#D4AF37] mt-1">
          ज्योतिष
        </div>
        <div className="text-[11px] font-semibold tracking-[0.24em] text-[#E8DEC8] uppercase mt-2">
          YOUR PLANETARY MENTOR
        </div>
      </div>

      {/* Bottom Engine-Boot Progress & Classical Canon Pill */}
      <div className="w-full max-w-sm space-y-4 z-10">
        {/* Compact Orbital Loader Ring */}
        <div className="flex justify-center">
          <div className="w-9 h-9 rounded-full border-2 border-[#D4AF37]/20 border-t-[#D4AF37] tv-orbit-fast" />
        </div>

        {/* GPU-Composited Gold Progress Bar */}
        <div className="space-y-2 text-center">
          <div className="h-1.5 w-full rounded-full overflow-hidden bg-[#151A2C] border border-[#D4AF37]/25">
            <div
              className="h-full w-full origin-left rounded-full"
              style={{
                background: 'linear-gradient(90deg, #B8860B 0%, #D4AF37 65%, #F5E6B3 100%)',
                transform: `scaleX(${current.pct / 100})`,
                transition: 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
          </div>
          <div className="text-xs font-semibold text-[#F5F2EB] tabular-nums">
            {current.title} {current.pct}%
          </div>
          <div className="text-[11px] text-[#A9B1C7]">
            {current.sub}
          </div>
        </div>

        {/* Classical Canon Trust Pill */}
        <div
          className="tv-pill w-full justify-center flex-col py-2.5 px-3.5 text-center border"
          style={{
            backgroundColor: 'rgba(21, 26, 44, 0.85)',
            borderColor: 'rgba(212, 175, 55, 0.28)',
          }}
        >
          <div className="inline-flex items-center justify-center gap-1.5 text-[9.5px] font-bold tracking-[0.06em] uppercase text-[#D4AF37] whitespace-nowrap">
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>RISHI-1 DETERMINISTIC ENGINE • 5 CANONS</span>
          </div>
          <div className="text-[9.5px] text-[#A9B1C7] leading-tight mt-0.5">
            Brihat Parashara Hora Shastra • Phaladeepika • Jaimini Sutras • Brihat Samhita • Prashna Tajika
          </div>
        </div>
      </div>
    </div>
  );
};
