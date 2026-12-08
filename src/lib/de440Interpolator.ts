import * as Astronomy from 'astronomy-engine';
import { DE440_JD_END, DE440_JD_START, DE440_TABLES } from './de440Data';

export type De440Body = keyof typeof DE440_TABLES;

const DECODED_CACHE: Partial<Record<De440Body, Float64Array>> = {};

function decodeBase64ToFloat64(b64: string): Float64Array {
  let bytes: Uint8Array;
  if (typeof atob === 'function') {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
  } else {
    // Node.js / Vitest fallback
    const buf = Buffer.from(b64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  return new Float64Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 8);
}

function getTable(body: De440Body): Float64Array {
  const cached = DECODED_CACHE[body];
  if (cached) return cached;
  const decoded = decodeBase64ToFloat64(DE440_TABLES[body].coeffsB64);
  DECODED_CACHE[body] = decoded;
  return decoded;
}

/**
 * Evaluates Chebyshev polynomial series T_0..T_deg on [-1, 1] via Clenshaw recurrence.
 */
export function evaluateChebyshevSlice(
  arr: Float64Array,
  offset: number,
  deg: number,
  xNorm: number
): number {
  let b1 = 0;
  let b2 = 0;
  for (let k = deg; k >= 1; k--) {
    const b0 = 2 * xNorm * b1 - b2 + arr[offset + k];
    b2 = b1;
    b1 = b0;
  }
  return xNorm * b1 - b2 + arr[offset];
}

/**
 * Converts Astronomy.AstroTime (TT days from J2000.0) to JD_TDB.
 * J2000.0 = JD 2451545.0; TDB - TT < 0.002 seconds (~2e-8 days).
 */
export function astroTimeToJdTdb(time: Astronomy.AstroTime): number {
  return 2451545.0 + time.tt;
}

/**
 * Returns true if the given AstroTime falls within the precomputed JPL DE440 table span (1930-2045).
 */
export function isWithinDe440Span(time: Astronomy.AstroTime): boolean {
  const jd = astroTimeToJdTdb(time);
  return jd >= DE440_JD_START && jd < DE440_JD_END;
}

/**
 * Interpolates geocentric apparent J2000.0 ecliptic longitude (degrees [0, 360))
 * directly from precomputed NASA/JPL DE440 Chebyshev polynomial coefficients.
 */
export function interpolateDe440J2000Longitude(
  body: De440Body,
  time: Astronomy.AstroTime
): number {
  const jd = astroTimeToJdTdb(time);
  const meta = DE440_TABLES[body];
  const arr = getTable(body);

  const segIdx = Math.min(
    meta.numSegments - 1,
    Math.max(0, Math.floor((jd - DE440_JD_START) / meta.stepDays))
  );
  const t0 = DE440_JD_START + segIdx * meta.stepDays;
  const tMid = t0 + 0.5 * meta.stepDays;
  const xNorm = (jd - tMid) / (0.5 * meta.stepDays);

  const stride = meta.degree + 1;
  const lon = evaluateChebyshevSlice(arr, segIdx * stride, meta.degree, xNorm);
  const m = lon % 360;
  return m < 0 ? m + 360 : m;
}
