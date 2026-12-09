import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Official TaraVeda "Nakshatra Diamond" emblem:
 * North Indian Kundli diamond + 4-point Tara star.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 24, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <polygon
      points="32,8 56,32 32,56 8,32"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinejoin="round"
    />
    <polygon
      points="32,17 36.5,27.5 47,32 36.5,36.5 32,47 27.5,36.5 17,32 27.5,27.5"
      fill="currentColor"
    />
    <circle cx="32" cy="32" r="2.8" fill="var(--bg-canvas, #FAF8F5)" />
  </svg>
);
