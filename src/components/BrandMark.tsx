import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Official TaraVeda celestial Om-orbital emblem, fitted cleanly with zero edge clipping.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 24, className = '' }) => (
  <img
    src="/brand/taraveda-emblem.png"
    alt=""
    width={size}
    height={size}
    aria-hidden="true"
    className={`rounded-full object-contain select-none bg-[#0E111D] ${className}`}
    style={{ width: size, height: size }}
  />
);
