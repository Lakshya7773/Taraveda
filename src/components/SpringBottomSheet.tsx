import React, { useEffect, useRef, useState } from 'react';

interface SpringBottomSheetProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  noPadding?: boolean;
  children: React.ReactNode;
}

function rubberband(overshoot: number, dimension = 320, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

function project(initialVelocityPxPerSec: number, decelerationRate = 0.996): number {
  return ((initialVelocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Apple-grade 1:1 Pointer-Tracked Spring Bottom Sheet.
 * Supports grab-and-reverse mid-flight, rubber-banding upward, and velocity-projected dismiss.
 */
export const SpringBottomSheet: React.FC<SpringBottomSheetProps> = ({
  open,
  onClose,
  ariaLabel,
  noPadding = false,
  children,
}) => {
  const [translateY, setTranslateY] = useState(480);
  const [backdropOpacity, setBackdropOpacity] = useState(0);
  const draggingRef = useRef(false);
  const startYRef = useRef(0);
  const currentYRef = useRef(480);
  const velHistoryRef = useRef<{ y: number; t: number }[]>([]);
  const rafRef = useRef<number | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const animateTo = (targetY: number, initialVel = 0, onSettled?: () => void) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      currentYRef.current = targetY;
      setTranslateY(targetY);
      setBackdropOpacity(targetY === 0 ? 1 : 0);
      onSettled?.();
      return;
    }

    let pos = currentYRef.current;
    let vel = initialVel;
    const stiffness = 320;
    const damping = 32; // critically damped ~0.9 ratio
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.032, (now - lastTime) / 1000);
      lastTime = now;

      const force = -stiffness * (pos - targetY) - damping * vel;
      vel += force * dt;
      pos += vel * dt;

      currentYRef.current = pos;
      setTranslateY(pos);
      const progress = Math.max(0, Math.min(1, 1 - pos / 420));
      setBackdropOpacity(progress);

      if (Math.abs(pos - targetY) < 0.6 && Math.abs(vel) < 8) {
        currentYRef.current = targetY;
        setTranslateY(targetY);
        setBackdropOpacity(targetY === 0 ? 1 : 0);
        onSettled?.();
        return;
      }
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    if (open) {
      currentYRef.current = 420;
      setTranslateY(420);
      animateTo(0, 0);
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        animateTo(480, 0, onClose);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    draggingRef.current = true;
    startYRef.current = e.clientY - currentYRef.current;
    velHistoryRef.current = [{ y: e.clientY, t: performance.now() }];
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const raw = e.clientY - startYRef.current;
    const nextY = raw < 0 ? -rubberband(Math.abs(raw), 320, 0.35) : raw;
    currentYRef.current = nextY;
    setTranslateY(nextY);
    setBackdropOpacity(Math.max(0, Math.min(1, 1 - nextY / 420)));

    const now = performance.now();
    velHistoryRef.current.push({ y: e.clientY, t: now });
    if (velHistoryRef.current.length > 5) velHistoryRef.current.shift();
  };

  const handlePointerUp = () => {
    if (!draggingRef.current) return;
    draggingRef.current = false;

    const hist = velHistoryRef.current;
    let vel = 0;
    if (hist.length >= 2) {
      const first = hist[0];
      const last = hist[hist.length - 1];
      const dt = (last.t - first.t) / 1000;
      if (dt > 0) vel = (last.y - first.y) / dt;
    }

    const projected = currentYRef.current + project(vel);
    const sheetH = sheetRef.current?.offsetHeight ?? 360;
    if (projected > sheetH * 0.35 || vel > 650) {
      animateTo(sheetH + 60, vel, onClose);
    } else {
      animateTo(0, vel);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      className="fixed inset-0 z-50 flex items-end justify-center no-print"
      style={{
        backgroundColor: `rgba(0, 0, 0, ${0.72 * backdropOpacity})`,
        backdropFilter: backdropOpacity > 0.05 ? `blur(${Math.round(backdropOpacity * 4)}px)` : 'none',
        WebkitBackdropFilter: backdropOpacity > 0.05 ? `blur(${Math.round(backdropOpacity * 4)}px)` : 'none',
      }}
      onClick={() => animateTo(480, 0, onClose)}
    >
      <div
        ref={sheetRef}
        className={`w-full max-w-lg max-h-[90dvh] overflow-y-auto overscroll-contain rounded-t-3xl border-t shadow-2xl ${
          noPadding
            ? 'pb-[var(--safe-bottom)]'
            : 'p-[var(--fluid-card-pad)] pt-2 pb-[calc(var(--safe-bottom)+1rem)]'
        }`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          transform: `translate3d(0, ${translateY}px, 0)`,
          boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06), 0 -16px 40px rgba(0, 0, 0, 0.55)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag Handle (isolated touchAction: 'none' so body scrolls freely) */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="w-full py-2.5 flex justify-center cursor-grab active:cursor-grabbing"
          style={{ touchAction: 'none' }}
        >
          <div
            className="w-10 h-1 rounded-full opacity-40"
            style={{ backgroundColor: 'var(--text-secondary)' }}
          />
        </div>
        {children}
      </div>
    </div>
  );
};
