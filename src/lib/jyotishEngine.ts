import * as Astronomy from 'astronomy-engine';
import {
  interpolateDe440J2000Longitude,
  isWithinDe440Span,
} from './de440Interpolator';
import {
  buildCharaDasha,
  buildYoginiDasha,
  computeAllShodashvargas,
  computeAshtakavarga,
  computeCharaKarakas,
  computeShadbala,
} from './vargaAndStrength';
import type {
  BirthProfile,
  ChartConfig,
  DashaPeriod,
  DignityStatus,
  HouseCusp,
  KundliChart,
  NakshatraInfo,
  PlanetId,
  PlanetPosition,
  RashiIndex,
  YogaResult,
} from './jyotishTypes';

export const RASHI_NAMES: readonly string[] = [
  'Mesha (Aries)',
  'Vrishabha (Taurus)',
  'Mithuna (Gemini)',
  'Karka (Cancer)',
  'Simha (Leo)',
  'Kanya (Virgo)',
  'Tula (Libra)',
  'Vrishchika (Scorpio)',
  'Dhanu (Sagittarius)',
  'Makara (Capricorn)',
  'Kumbha (Aquarius)',
  'Meena (Pisces)',
] as const;

export const RASHI_SHORT: readonly string[] = [
  'Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir', 'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis',
] as const;

export const RASHI_LORDS: readonly PlanetId[] = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
] as const;

export const NAKSHATRAS: readonly { name: string; sanskrit: string; lord: PlanetId }[] = [
  { name: 'Ashwini', sanskrit: 'अश्विनी', lord: 'Ketu' },
  { name: 'Bharani', sanskrit: 'भरणी', lord: 'Venus' },
  { name: 'Krittika', sanskrit: 'कृत्तिका', lord: 'Sun' },
  { name: 'Rohini', sanskrit: 'रोहिणी', lord: 'Moon' },
  { name: 'Mrigashira', sanskrit: 'मृगशिरा', lord: 'Mars' },
  { name: 'Ardra', sanskrit: 'आर्द्रा', lord: 'Rahu' },
  { name: 'Punarvasu', sanskrit: 'पुनर्वसु', lord: 'Jupiter' },
  { name: 'Pushya', sanskrit: 'पुष्य', lord: 'Saturn' },
  { name: 'Ashlesha', sanskrit: 'आश्लेषा', lord: 'Mercury' },
  { name: 'Magha', sanskrit: 'मघा', lord: 'Ketu' },
  { name: 'Purva Phalguni', sanskrit: 'पूर्व फाल्गुनी', lord: 'Venus' },
  { name: 'Uttara Phalguni', sanskrit: 'उत्तर फाल्गुनी', lord: 'Sun' },
  { name: 'Hasta', sanskrit: 'हस्त', lord: 'Moon' },
  { name: 'Chitra', sanskrit: 'चित्रा', lord: 'Mars' },
  { name: 'Swati', sanskrit: 'स्वाति', lord: 'Rahu' },
  { name: 'Vishakha', sanskrit: 'विशाखा', lord: 'Jupiter' },
  { name: 'Anuradha', sanskrit: 'अनुराधा', lord: 'Saturn' },
  { name: 'Jyeshtha', sanskrit: 'ज्येष्ठा', lord: 'Mercury' },
  { name: 'Mula', sanskrit: 'मूल', lord: 'Ketu' },
  { name: 'Purva Ashadha', sanskrit: 'पूर्वाषाढ़ा', lord: 'Venus' },
  { name: 'Uttara Ashadha', sanskrit: 'उत्तराषाढ़ा', lord: 'Sun' },
  { name: 'Shravana', sanskrit: 'श्रवण', lord: 'Moon' },
  { name: 'Dhanishta', sanskrit: 'धनिष्ठा', lord: 'Mars' },
  { name: 'Shatabhisha', sanskrit: 'शतभिषा', lord: 'Rahu' },
  { name: 'Purva Bhadrapada', sanskrit: 'पूर्व भाद्रपद', lord: 'Jupiter' },
  { name: 'Uttara Bhadrapada', sanskrit: 'उत्तर भाद्रपद', lord: 'Saturn' },
  { name: 'Revati', sanskrit: 'रेवती', lord: 'Mercury' },
] as const;

export const VIMSHOTTARI_ORDER: readonly PlanetId[] = [
  'Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury',
] as const;

export const VIMSHOTTARI_YEARS: Record<PlanetId, number> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

export const PLANET_META: Record<PlanetId, { shortCode: string; sanskrit: string }> = {
  Sun: { shortCode: 'Su', sanskrit: 'सूर्य (Surya)' },
  Moon: { shortCode: 'Mo', sanskrit: 'चन्द्र (Chandra)' },
  Mars: { shortCode: 'Ma', sanskrit: 'मंगल (Mangal)' },
  Mercury: { shortCode: 'Me', sanskrit: 'बुध (Budha)' },
  Jupiter: { shortCode: 'Ju', sanskrit: 'गुरु (Guru)' },
  Venus: { shortCode: 'Ve', sanskrit: 'शुक्र (Shukra)' },
  Saturn: { shortCode: 'Sa', sanskrit: 'शनि (Shani)' },
  Rahu: { shortCode: 'Ra', sanskrit: 'राहु (Rahu)' },
  Ketu: { shortCode: 'Ke', sanskrit: 'केतु (Ketu)' },
};

const EXALTATION_RASHI: Partial<Record<PlanetId, RashiIndex>> = {
  Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6, Rahu: 1, Ketu: 7,
};

const DEBILITATION_RASHI: Partial<Record<PlanetId, RashiIndex>> = {
  Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0, Rahu: 7, Ketu: 1,
};

const OWN_RASHIS: Record<PlanetId, RashiIndex[]> = {
  Sun: [4],
  Moon: [3],
  Mars: [0, 7],
  Mercury: [2, 5],
  Jupiter: [8, 11],
  Venus: [1, 6],
  Saturn: [9, 10],
  Rahu: [10],
  Ketu: [7],
};

const NATURAL_FRIENDS: Record<PlanetId, PlanetId[]> = {
  Sun: ['Moon', 'Mars', 'Jupiter'],
  Moon: ['Sun', 'Mercury'],
  Mars: ['Sun', 'Moon', 'Jupiter'],
  Mercury: ['Sun', 'Venus'],
  Jupiter: ['Sun', 'Moon', 'Mars'],
  Venus: ['Mercury', 'Saturn'],
  Saturn: ['Mercury', 'Venus'],
  Rahu: ['Mercury', 'Venus', 'Saturn'],
  Ketu: ['Mars', 'Jupiter'],
};

const NATURAL_ENEMIES: Record<PlanetId, PlanetId[]> = {
  Sun: ['Venus', 'Saturn'],
  Moon: [],
  Mars: ['Mercury'],
  Mercury: ['Moon'],
  Jupiter: ['Mercury', 'Venus'],
  Venus: ['Sun', 'Moon'],
  Saturn: ['Sun', 'Moon', 'Mars'],
  Rahu: ['Sun', 'Moon', 'Mars'],
  Ketu: ['Sun', 'Moon'],
};

export function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

export function formatDMS(deg: number): string {
  const norm = normalizeDeg(deg);
  let d = Math.floor(norm);
  const minFloat = (norm - d) * 60;
  let m = Math.floor(minFloat);
  let s = Math.round((minFloat - m) * 60);
  if (s === 60) {
    s = 0;
    m += 1;
  }
  if (m === 60) {
    m = 0;
    d = (d + 1) % 360;
  }
  const dd = String(d).padStart(2, '0');
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return `${dd}°${mm}'${ss}"`;
}

/**
 * Converts local birth date + time + timezone offset into a UTC Date.
 */
export function localBirthToUtcDate(dob: string, tob: string, tzOffsetHours: number): Date {
  const [y, m, d] = dob.split('-').map(Number);
  const [hh, mm] = tob.split(':').map(Number);
  const utcMs = Date.UTC(y, m - 1, d, hh, mm, 0) - tzOffsetHours * 3600 * 1000;
  return new Date(utcMs);
}

/**
 * Evaluates a Chebyshev polynomial series T_n(x) on normalized domain [-1, 1]
 * using Clenshaw recurrence (standard JPL DE440 / DE430 ephemeris interpolation).
 */
export function evaluateChebyshev(coeffs: readonly number[], xNorm: number): number {
  let b1 = 0;
  let b2 = 0;
  for (let k = coeffs.length - 1; k >= 1; k--) {
    const b0 = 2 * xNorm * b1 - b2 + coeffs[k];
    b2 = b1;
    b1 = b0;
  }
  return xNorm * b1 - b2 + coeffs[0];
}

/**
 * Computes True Lahiri (Chitra Paksha) Ayanamsa in degrees for a given AstroTime.
 * Spica (Chitra) is fixed at 180°00'00" sidereal.
 * At J2000.0 (TT), Mean Lahiri = 23°51'25.532" (23.857092°),
 * plus IAU 1976 precession in longitude and nutation in longitude (Δψ in arcseconds / 3600).
 */
export function computeLahiriAyanamsa(time: Astronomy.AstroTime): number {
  const T = time.tt / 36525.0; // Julian centuries from J2000.0 (TT)
  // Mean Lahiri at J2000.0 = 23°51'25.532"
  const meanAtJ2000 = 23 + 51 / 60 + 25.532 / 3600;
  // IAU 1976 Lieske precession in ecliptic longitude (arcseconds)
  const precessionArcsec = 5029.0966 * T + 1.11113 * T * T - 0.000006 * T * T * T;
  const meanAyanamsa = meanAtJ2000 + precessionArcsec / 3600;
  // Nutation in longitude (dpsi) is returned in arcseconds by astronomy-engine
  const tilt = Astronomy.e_tilt(time);
  const dpsiDeg = tilt.dpsi / 3600;
  return meanAyanamsa + dpsiDeg;
}

/**
 * Computes Mean Lunar Ascending Node (Rahu) in tropical degrees (Meeus Ch. 47).
 */
export function computeMeanNodeTropical(time: Astronomy.AstroTime): number {
  const T = time.tt / 36525.0;
  const omega =
    125.0445479 -
    1934.1362891 * T +
    0.0020754 * T * T +
    (T * T * T) / 467441.0 -
    (T * T * T * T) / 60616000.0;
  return normalizeDeg(omega);
}

/**
 * Computes True (Osculating) Lunar Ascending Node in tropical degrees
 * via the cross product r × v of the Moon's geocentric ecliptic position and velocity.
 */
export function computeTrueNodeTropical(time: Astronomy.AstroTime): number {
  const dtDays = 1 / 24; // 1 hour step for instantaneous orbital plane
  const t1 = time.AddDays(-dtDays);
  const t2 = time.AddDays(dtDays);
  const m1 = Astronomy.EclipticGeoMoon(t1);
  const m2 = Astronomy.EclipticGeoMoon(t2);

  const toCartesian = (lonDeg: number, latDeg: number, dist: number) => {
    const lon = (lonDeg * Math.PI) / 180;
    const lat = (latDeg * Math.PI) / 180;
    return {
      x: dist * Math.cos(lat) * Math.cos(lon),
      y: dist * Math.cos(lat) * Math.sin(lon),
      z: dist * Math.sin(lat),
    };
  };

  const r1 = toCartesian(m1.lon, m1.lat, m1.dist);
  const r2 = toCartesian(m2.lon, m2.lat, m2.dist);
  const v = { x: r2.x - r1.x, y: r2.y - r1.y, z: r2.z - r1.z };

  // Angular momentum vector h = r1 × v
  const hx = r1.y * v.z - r1.z * v.y;
  const hy = r1.z * v.x - r1.x * v.z;
  // Ascending node vector n = k × h = (-hy, hx, 0)
  const nx = -hy;
  const ny = hx;
  return normalizeDeg((Math.atan2(ny, nx) * 180) / Math.PI);
}

function getTropicalLongitude(body: PlanetId, time: Astronomy.AstroTime, nodeMode: 'TRUE' | 'MEAN'): number {
  switch (body) {
    case 'Sun':
      return Astronomy.SunPosition(time).elon;
    case 'Moon':
      return Astronomy.EclipticGeoMoon(time).lon;
    case 'Mars':
      return Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Mars, time, true)).elon;
    case 'Mercury':
      return Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Mercury, time, true)).elon;
    case 'Jupiter':
      return Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Jupiter, time, true)).elon;
    case 'Venus':
      return Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Venus, time, true)).elon;
    case 'Saturn':
      return Astronomy.Ecliptic(Astronomy.GeoVector(Astronomy.Body.Saturn, time, true)).elon;
    case 'Rahu':
      return nodeMode === 'TRUE' ? computeTrueNodeTropical(time) : computeMeanNodeTropical(time);
    case 'Ketu': {
      const rahu = nodeMode === 'TRUE' ? computeTrueNodeTropical(time) : computeMeanNodeTropical(time);
      return normalizeDeg(rahu + 180);
    }
  }
}

export function getNakshatraInfo(siderealLon: number): NakshatraInfo {
  const norm = normalizeDeg(siderealLon);
  const nakSpan = 360 / 27; // 13.3333333333°
  const index = Math.min(26, Math.floor(norm / nakSpan));
  const degInNak = norm - index * nakSpan;
  const pada = Math.min(4, Math.floor(degInNak / (nakSpan / 4)) + 1) as 1 | 2 | 3 | 4;
  const nak = NAKSHATRAS[index];

  // KP Sub-Lord proportional division (120 years mapped onto 13°20')
  const startIdx = VIMSHOTTARI_ORDER.indexOf(nak.lord);
  let accDeg = 0;
  let kpSubLord: PlanetId = nak.lord;
  for (let i = 0; i < 9; i++) {
    const subLord = VIMSHOTTARI_ORDER[(startIdx + i) % 9];
    const subSpan = (VIMSHOTTARI_YEARS[subLord] / 120) * nakSpan;
    if (degInNak <= accDeg + subSpan + 1e-9) {
      kpSubLord = subLord;
      break;
    }
    accDeg += subSpan;
  }

  return {
    index,
    name: nak.name,
    sanskritName: nak.sanskrit,
    lord: nak.lord,
    pada,
    kpSubLord,
    degreesInNakshatra: degInNak,
  };
}

function getDignity(planet: PlanetId, rashi: RashiIndex): DignityStatus {
  if (EXALTATION_RASHI[planet] === rashi) return 'Exalted';
  if (DEBILITATION_RASHI[planet] === rashi) return 'Debilitated';
  if (OWN_RASHIS[planet].includes(rashi)) return 'Own Sign';
  const signLord = RASHI_LORDS[rashi];
  if (NATURAL_FRIENDS[planet].includes(signLord)) return 'Friend';
  if (NATURAL_ENEMIES[planet].includes(signLord)) return 'Enemy';
  return 'Neutral';
}

function isCombust(planet: PlanetId, planetLon: number, sunLon: number, retrograde: boolean): boolean {
  if (planet === 'Sun' || planet === 'Rahu' || planet === 'Ketu') return false;
  let diff = Math.abs(normalizeDeg(planetLon - sunLon));
  if (diff > 180) diff = 360 - diff;

  const orbMap: Record<string, number> = {
    Moon: 12,
    Mars: 17,
    Mercury: retrograde ? 12 : 14,
    Jupiter: 11,
    Venus: retrograde ? 8 : 10,
    Saturn: 15,
  };
  return diff <= (orbMap[planet] ?? 0);
}

/**
 * Computes Sidereal Lagna (Ascendant) and MC in degrees.
 */
function computeLagnaAndMC(
  time: Astronomy.AstroTime,
  latDeg: number,
  lonDeg: number,
  ayanamsa: number
): { lagna: number; mc: number } {
  const gastHours = Astronomy.SiderealTime(time);
  const ramcDeg = normalizeDeg(gastHours * 15 + lonDeg);
  const ramc = (ramcDeg * Math.PI) / 180;
  const eps = (Astronomy.e_tilt(time).tobl * Math.PI) / 180;
  const lat = (latDeg * Math.PI) / 180;

  // Tropical Ascendant
  const ascRad = Math.atan2(
    Math.cos(ramc),
    -(Math.sin(ramc) * Math.cos(eps) + Math.tan(lat) * Math.sin(eps))
  );
  const tropAsc = normalizeDeg((ascRad * 180) / Math.PI);

  // Tropical MC
  const mcRad = Math.atan2(Math.sin(ramc), Math.cos(ramc) * Math.cos(eps));
  const tropMC = normalizeDeg((mcRad * 180) / Math.PI);

  return {
    lagna: normalizeDeg(tropAsc - ayanamsa),
    mc: normalizeDeg(tropMC - ayanamsa),
  };
}

function buildSripatiCusps(lagna: number, mc: number): HouseCusp[] {
  const ic = normalizeDeg(mc + 180);
  const desc = normalizeDeg(lagna + 180);

  const arcForward = (from: number, to: number) => normalizeDeg(to - from);

  // Bhava Madhya (house midpoints) by trisecting quadrants (Porphyry / Sripati)
  const q1 = arcForward(lagna, ic) / 3;
  const q2 = arcForward(ic, desc) / 3;
  const q3 = arcForward(desc, mc) / 3;
  const q4 = arcForward(mc, lagna) / 3;

  const madhyas = [
    lagna,
    normalizeDeg(lagna + q1),
    normalizeDeg(lagna + 2 * q1),
    ic,
    normalizeDeg(ic + q2),
    normalizeDeg(ic + 2 * q2),
    desc,
    normalizeDeg(desc + q3),
    normalizeDeg(desc + 2 * q3),
    mc,
    normalizeDeg(mc + q4),
    normalizeDeg(mc + 2 * q4),
  ];

  const cusps: HouseCusp[] = [];
  for (let i = 0; i < 12; i++) {
    const prevMid = madhyas[(i + 11) % 12];
    const mid = madhyas[i];
    const nextMid = madhyas[(i + 1) % 12];
    const start = normalizeDeg(prevMid + arcForward(prevMid, mid) / 2);
    const end = normalizeDeg(mid + arcForward(mid, nextMid) / 2);
    const rashi = (Math.floor(mid / 30) % 12) as RashiIndex;
    cusps.push({
      house: i + 1,
      rashi,
      rashiName: RASHI_NAMES[rashi],
      rashiLord: RASHI_LORDS[rashi],
      cuspStart: start,
      cuspMid: mid,
      cuspEnd: end,
      dms: formatDMS(mid % 30),
      planets: [],
    });
  }
  return cusps;
}

function buildWholeSignCusps(lagna: number): HouseCusp[] {
  const lagnaRashi = Math.floor(lagna / 30) % 12;
  const cusps: HouseCusp[] = [];
  for (let i = 0; i < 12; i++) {
    const rashi = ((lagnaRashi + i) % 12) as RashiIndex;
    const start = rashi * 30;
    const mid = start + 15;
    const end = (start + 30) % 360;
    cusps.push({
      house: i + 1,
      rashi,
      rashiName: RASHI_NAMES[rashi],
      rashiLord: RASHI_LORDS[rashi],
      cuspStart: start,
      cuspMid: mid,
      cuspEnd: end,
      dms: formatDMS(0),
      planets: [],
    });
  }
  return cusps;
}

function isAngleInArc(angle: number, start: number, end: number): boolean {
  const a = normalizeDeg(angle);
  const s = normalizeDeg(start);
  const e = normalizeDeg(end);
  if (s <= e) return a >= s && a < e;
  return a >= s || a < e;
}

function formatDateYMD(ms: number): string {
  const d = new Date(ms);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

const MS_PER_YEAR = 365.2425 * 24 * 3600 * 1000;

export function buildVimshottariDasha(
  moonSiderealLon: number,
  birthUtcMs: number
): DashaPeriod[] {
  const nakSpan = 360 / 27;
  const nakIdx = Math.min(26, Math.floor(normalizeDeg(moonSiderealLon) / nakSpan));
  const degInNak = normalizeDeg(moonSiderealLon) - nakIdx * nakSpan;
  const remainingFraction = 1 - degInNak / nakSpan;

  const birthLord = NAKSHATRAS[nakIdx].lord;
  const startOrderIdx = VIMSHOTTARI_ORDER.indexOf(birthLord);

  const mdList: DashaPeriod[] = [];
  // First MD started before birth
  const firstMdTotalYears = VIMSHOTTARI_YEARS[birthLord];
  const elapsedYears = firstMdTotalYears * (1 - remainingFraction);
  let cursorMs = birthUtcMs - elapsedYears * MS_PER_YEAR;

  for (let i = 0; i < 9; i++) {
    const mdLord = VIMSHOTTARI_ORDER[(startOrderIdx + i) % 9];
    const mdYears = VIMSHOTTARI_YEARS[mdLord];
    const mdStartMs = cursorMs;
    const mdEndMs = mdStartMs + mdYears * MS_PER_YEAR;

    // Antardasha
    const adList: DashaPeriod[] = [];
    const adStartIdx = VIMSHOTTARI_ORDER.indexOf(mdLord);
    let adCursorMs = mdStartMs;
    for (let j = 0; j < 9; j++) {
      const adLord = VIMSHOTTARI_ORDER[(adStartIdx + j) % 9];
      const adYears = (mdYears * VIMSHOTTARI_YEARS[adLord]) / 120;
      const adStartMs = adCursorMs;
      const adEndMs = adStartMs + adYears * MS_PER_YEAR;

      // Pratyantardasha & Sookshma
      const pdList: DashaPeriod[] = [];
      const pdStartIdx = VIMSHOTTARI_ORDER.indexOf(adLord);
      let pdCursorMs = adStartMs;
      for (let k = 0; k < 9; k++) {
        const pdLord = VIMSHOTTARI_ORDER[(pdStartIdx + k) % 9];
        const pdYears = (adYears * VIMSHOTTARI_YEARS[pdLord]) / 120;
        const pdStartMs = pdCursorMs;
        const pdEndMs = pdStartMs + pdYears * MS_PER_YEAR;

        const sdList: DashaPeriod[] = [];
        const sdStartIdx = VIMSHOTTARI_ORDER.indexOf(pdLord);
        let sdCursorMs = pdStartMs;
        for (let s = 0; s < 9; s++) {
          const sdLord = VIMSHOTTARI_ORDER[(sdStartIdx + s) % 9];
          const sdYears = (pdYears * VIMSHOTTARI_YEARS[sdLord]) / 120;
          const sdStartMs = sdCursorMs;
          const sdEndMs = sdStartMs + sdYears * MS_PER_YEAR;
          sdList.push({
            level: 'SD',
            lord: sdLord,
            startDate: formatDateYMD(sdStartMs),
            endDate: formatDateYMD(sdEndMs),
            startMs: sdStartMs,
            endMs: sdEndMs,
            years: sdYears,
          });
          sdCursorMs = sdEndMs;
        }

        pdList.push({
          level: 'PD',
          lord: pdLord,
          startDate: formatDateYMD(pdStartMs),
          endDate: formatDateYMD(pdEndMs),
          startMs: pdStartMs,
          endMs: pdEndMs,
          years: pdYears,
          children: sdList,
        });
        pdCursorMs = pdEndMs;
      }

      adList.push({
        level: 'AD',
        lord: adLord,
        startDate: formatDateYMD(adStartMs),
        endDate: formatDateYMD(adEndMs),
        startMs: adStartMs,
        endMs: adEndMs,
        years: adYears,
        children: pdList,
      });
      adCursorMs = adEndMs;
    }

    mdList.push({
      level: 'MD',
      lord: mdLord,
      startDate: formatDateYMD(mdStartMs),
      endDate: formatDateYMD(mdEndMs),
      startMs: mdStartMs,
      endMs: mdEndMs,
      years: mdYears,
      children: adList,
    });
    cursorMs = mdEndMs;
  }

  return mdList;
}

export function findActiveDashaAt(dashas: DashaPeriod[], targetMs: number) {
  const md = dashas.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? dashas[0];
  const ad = md.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? md.children![0];
  const pd = ad.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? ad.children![0];
  const sd = pd.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? pd.children![0];
  return { md, ad, pd, sd };
}

function evaluateYogasAndDoshas(
  planets: Record<PlanetId, PlanetPosition>,
  lagnaRashi: RashiIndex
): {
  yogas: YogaResult[];
  manglik: KundliChart['manglik'];
} {
  const yogas: YogaResult[] = [];

  // 1. Gajakesari Yoga: Jupiter in Kendra (1, 4, 7, 10) from Moon
  const jupFromMoon = ((planets.Jupiter.rashi - planets.Moon.rashi + 12) % 12) + 1;
  const gajaPresent = [1, 4, 7, 10].includes(jupFromMoon);
  yogas.push({
    name: 'Gajakesari Yoga',
    sanskritName: 'गजकेसरी योग',
    present: gajaPresent,
    category: 'Raj Yoga',
    strength: gajaPresent
      ? planets.Jupiter.dignity === 'Debilitated'
        ? 'Moderate'
        : 'Strong'
      : 'Absent',
    description: gajaPresent
      ? `Jupiter is in house ${jupFromMoon} (Kendra) from Natal Moon, conferring wisdom, reputation, and resilient fortune.`
      : 'Jupiter is not in a Kendra (1/4/7/10) from Natal Moon.',
    involvedPlanets: ['Jupiter', 'Moon'],
  });

  // 2. Budhaditya Yoga: Sun & Mercury in same Rashi
  const budhaPresent = planets.Sun.rashi === planets.Mercury.rashi;
  yogas.push({
    name: 'Budhaditya Yoga',
    sanskritName: 'बुधादित्य योग',
    present: budhaPresent,
    category: 'Raj Yoga',
    strength: budhaPresent ? (planets.Mercury.combust ? 'Moderate' : 'Strong') : 'Absent',
    description: budhaPresent
      ? `Sun and Mercury conjoin in ${planets.Sun.rashiName}${planets.Mercury.combust ? ' (Mercury is combust, softening full expression)' : ', sharpening intellect and articulation'}.`
      : 'Sun and Mercury occupy separate signs.',
    involvedPlanets: ['Sun', 'Mercury'],
  });

  // 3. Chandra-Mangala Yoga: Moon & Mars in same Rashi or 7th mutual aspect
  const cmDiff = (planets.Mars.rashi - planets.Moon.rashi + 12) % 12;
  const cmPresent = cmDiff === 0 || cmDiff === 6;
  yogas.push({
    name: 'Chandra-Mangala Yoga',
    sanskritName: 'चन्द्र-मंगल योग',
    present: cmPresent,
    category: 'Dhan Yoga',
    strength: cmPresent ? 'Strong' : 'Absent',
    description: cmPresent
      ? 'Moon and Mars conjoin or mutually aspect, energizing enterprise, drive, and material resourcefulness.'
      : 'Moon and Mars do not form a direct conjunction or 7th-house opposition.',
    involvedPlanets: ['Moon', 'Mars'],
  });

  // 4. Pancha Mahapurusha Yogas (Mars, Mercury, Jupiter, Venus, Saturn in Kendra in Own/Exalted sign)
  const mahapurushaSpecs: {
    planet: PlanetId;
    name: string;
    sanskrit: string;
  }[] = [
    { planet: 'Mars', name: 'Ruchaka Mahapurusha', sanskrit: 'रुचक योग' },
    { planet: 'Mercury', name: 'Bhadra Mahapurusha', sanskrit: 'भद्र योग' },
    { planet: 'Jupiter', name: 'Hamsa Mahapurusha', sanskrit: 'हंस योग' },
    { planet: 'Venus', name: 'Malavya Mahapurusha', sanskrit: 'मालव्य योग' },
    { planet: 'Saturn', name: 'Shasha Mahapurusha', sanskrit: 'शश योग' },
  ];

  for (const spec of mahapurushaSpecs) {
    const p = planets[spec.planet];
    const inKendra = [1, 4, 7, 10].includes(p.house);
    const strongDignity = p.dignity === 'Exalted' || p.dignity === 'Own Sign';
    const present = inKendra && strongDignity;
    if (present) {
      yogas.push({
        name: spec.name,
        sanskritName: spec.sanskrit,
        present: true,
        category: 'Mahapurusha',
        strength: 'Strong',
        description: `${spec.planet} occupies Kendra house ${p.house} in ${p.dignity} (${p.rashiName}).`,
        involvedPlanets: [spec.planet],
      });
    }
  }

  // 5. Kuja / Manglik Dosha + Dosha Bhanga (Cancellation)
  const manglikHouses = [1, 2, 4, 7, 8, 12];
  const marsHouse = planets.Mars.house;
  const inManglikHouse = manglikHouses.includes(marsHouse);
  let cancelled = false;
  let reason = 'Mars is not in houses 1, 2, 4, 7, 8, or 12 from Lagna.';

  if (inManglikHouse) {
    const marsDignity = planets.Mars.dignity;
    const jupAspectDiff = (planets.Mars.rashi - planets.Jupiter.rashi + 12) % 12;
    const aspectedByJupiter = [0, 4, 6, 8].includes(jupAspectDiff); // conj, 5th, 7th, 9th
    const cancerOrLeoLagna = lagnaRashi === 3 || lagnaRashi === 4; // Mars is Yogakaraka

    if (marsDignity === 'Exalted' || marsDignity === 'Own Sign') {
      cancelled = true;
      reason = `Mars is in house ${marsHouse}, but Manglik Dosha is cancelled (Dosha Bhanga) because Mars is in ${marsDignity} (${planets.Mars.rashiName}).`;
    } else if (cancerOrLeoLagna) {
      cancelled = true;
      reason = `Mars is in house ${marsHouse}, but Manglik Dosha is cancelled because Mars is Yogakaraka for ${RASHI_NAMES[lagnaRashi]}.`;
    } else if (aspectedByJupiter) {
      cancelled = true;
      reason = `Mars is in house ${marsHouse}, but Manglik Dosha is mitigated/cancelled by Jupiter's benefic aspect.`;
    } else {
      reason = `Mars occupies house ${marsHouse} (${planets.Mars.rashiName}) without classical Dosha Bhanga cancellation.`;
    }
  }

  yogas.push({
    name: 'Kuja (Manglik) Dosha',
    sanskritName: 'मांगलिक दोष',
    present: inManglikHouse && !cancelled,
    category: 'Dosha',
    strength: !inManglikHouse ? 'Absent' : cancelled ? 'Cancelled' : 'Moderate',
    description: reason,
    involvedPlanets: ['Mars'],
  });

  return {
    yogas,
    manglik: {
      isManglik: inManglikHouse && !cancelled,
      cancelled,
      reason,
      housesChecked: manglikHouses,
    },
  };
}

const LAHIRI_J2000_MEAN_DEG = 23 + 51 / 60 + 25.532 / 3600;
const AU_KM = 149597870.7;
const WGS84_A_KM = 6378.137;
const WGS84_F = 1 / 298.257223563;

/**
 * Espenak & Meeus (NASA 2006) historical Delta-T (TT - UT1) in seconds.
 */
export function computeDeltaTSeconds(decimalYear: number): number {
  if (decimalYear >= 2005 && decimalYear <= 2050) {
    const t = decimalYear - 2000;
    return 62.92 + 0.32217 * t + 0.005589 * t * t;
  }
  if (decimalYear >= 1986 && decimalYear < 2005) {
    const t = decimalYear - 2000;
    return (
      63.86 +
      0.3345 * t -
      0.060374 * t * t +
      0.0017275 * t * t * t +
      0.000651814 * Math.pow(t, 4) +
      0.00002373599 * Math.pow(t, 5)
    );
  }
  if (decimalYear >= 1961 && decimalYear < 1986) {
    const t = decimalYear - 1975;
    return 45.45 + 1.067 * t - (t * t) / 260 - (t * t * t) / 718;
  }
  if (decimalYear >= 1941 && decimalYear < 1961) {
    const t = decimalYear - 1950;
    return 29.07 + 0.407 * t - (t * t) / 233 + (t * t * t) / 2547;
  }
  const t = (decimalYear - 2000) / 100;
  return -20 + 32 * t * t;
}

/**
 * Applies WGS84 Topocentric parallax correction to a geocentric sidereal longitude.
 */
function applyTopocentricParallax(
  body: PlanetId,
  geocentricSidLon: number,
  time: Astronomy.AstroTime,
  latDeg: number,
  lonDeg: number
): number {
  if (body === 'Rahu' || body === 'Ketu') return geocentricSidLon;

  let distKm = AU_KM;
  let eclLatDeg = 0;
  if (body === 'Moon') {
    const m = Astronomy.EclipticGeoMoon(time);
    distKm = m.dist * AU_KM;
    eclLatDeg = m.lat;
  } else if (body === 'Sun') {
    const v = Astronomy.GeoVector(Astronomy.Body.Sun, time, true);
    distKm = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) * AU_KM;
  } else {
    const bodyMap: Record<string, Astronomy.Body> = {
      Mercury: Astronomy.Body.Mercury,
      Venus: Astronomy.Body.Venus,
      Mars: Astronomy.Body.Mars,
      Jupiter: Astronomy.Body.Jupiter,
      Saturn: Astronomy.Body.Saturn,
    };
    const v = Astronomy.GeoVector(bodyMap[body], time, true);
    const e = Astronomy.Ecliptic(v);
    distKm = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) * AU_KM;
    eclLatDeg = e.elat;
  }

  const latRad = (latDeg * Math.PI) / 180;
  const e2 = WGS84_F * (2 - WGS84_F);
  const sinLat = Math.sin(latRad);
  const N = WGS84_A_KM / Math.sqrt(1 - e2 * sinLat * sinLat);

  const gastHours = Astronomy.SiderealTime(time);
  const lstRad = (normalizeDeg(gastHours * 15 + lonDeg) * Math.PI) / 180;

  // Geocentric equatorial observer position (km)
  const xEq = N * Math.cos(latRad) * Math.cos(lstRad);
  const yEq = N * Math.cos(latRad) * Math.sin(lstRad);
  const zEq = N * (1 - e2) * sinLat;

  // Rotate observer into ecliptic frame
  const epsRad = (Astronomy.e_tilt(time).tobl * Math.PI) / 180;
  const xObs = xEq;
  const yObs = yEq * Math.cos(epsRad) + zEq * Math.sin(epsRad);

  // Rotate observer ecliptic XY into sidereal frame by ayanamsa
  const ayanRad = (computeLahiriAyanamsa(time) * Math.PI) / 180;
  const xObsSid = xObs * Math.cos(ayanRad) + yObs * Math.sin(ayanRad);
  const yObsSid = -xObs * Math.sin(ayanRad) + yObs * Math.cos(ayanRad);

  const lonRad = (geocentricSidLon * Math.PI) / 180;
  const betaRad = (eclLatDeg * Math.PI) / 180;
  const xB = distKm * Math.cos(betaRad) * Math.cos(lonRad);
  const yB = distKm * Math.cos(betaRad) * Math.sin(lonRad);

  return normalizeDeg((Math.atan2(yB - yObsSid, xB - xObsSid) * 180) / Math.PI);
}

/**
 * Computes Sidereal Lahiri longitude directly from JPL DE440 Chebyshev interpolation
 * (for 1930-2045), falling back to VSOP87/ELP2000 outside that span,
 * and using Meeus Ch.47 / instantaneous orbital plane for Mean/True Rahu-Ketu.
 */
function getSiderealLongitude(
  body: PlanetId,
  time: Astronomy.AstroTime,
  nodeMode: 'TRUE' | 'MEAN',
  ayanamsa: number
): number {
  if (body !== 'Rahu' && body !== 'Ketu' && isWithinDe440Span(time)) {
    const lonJ2000 = interpolateDe440J2000Longitude(body, time);
    return normalizeDeg(lonJ2000 - LAHIRI_J2000_MEAN_DEG);
  }
  const trop = getTropicalLongitude(body, time, nodeMode);
  return normalizeDeg(trop - ayanamsa);
}

/**
 * Computes current Sidereal Lahiri transit Rashis for Jupiter & Saturn (Gochar Double Transit).
 */
export function getCurrentTransitRashis(nowMs: number = Date.now()): {
  jupiterRashi: RashiIndex;
  saturnRashi: RashiIndex;
} {
  const time = Astronomy.MakeTime(new Date(nowMs));
  const ayanamsa = computeLahiriAyanamsa(time);
  const jupLon = getSiderealLongitude('Jupiter', time, 'TRUE', ayanamsa);
  const satLon = getSiderealLongitude('Saturn', time, 'TRUE', ayanamsa);
  return {
    jupiterRashi: (Math.floor(jupLon / 30) % 12) as RashiIndex,
    saturnRashi: (Math.floor(satLon / 30) % 12) as RashiIndex,
  };
}

/**
 * Primary deterministic Kundli calculation entrypoint.
 * Produces bit-for-bit identical results for identical inputs.
 */
export function computeKundliChart(
  profile: BirthProfile,
  config: ChartConfig = { ayanamsa: 'LAHIRI', nodeMode: 'TRUE', houseSystem: 'WHOLE_SIGN', topocentric: true },
  referenceNowMs: number = Date.now(),
  overrideTime?: string
): KundliChart {
  const effectiveTime = overrideTime ?? profile.rectifiedTime ?? profile.tob;
  const utcDate = localBirthToUtcDate(profile.dob, effectiveTime, profile.city.tzOffset);
  const time = Astronomy.MakeTime(utcDate);
  const decimalYear = utcDate.getUTCFullYear() + utcDate.getUTCMonth() / 12 + utcDate.getUTCDate() / 365.25;
  const deltaTSeconds = computeDeltaTSeconds(decimalYear);
  const topocentricApplied = config.topocentric ?? true;

  const ayanamsa = computeLahiriAyanamsa(time);
  const { lagna, mc } = computeLagnaAndMC(time, profile.city.lat, profile.city.lon, ayanamsa);
  const lagnaRashi = (Math.floor(lagna / 30) % 12) as RashiIndex;

  const houses: HouseCusp[] =
    config.houseSystem === 'SRIPATI'
      ? buildSripatiCusps(lagna, mc)
      : buildWholeSignCusps(lagna);

  const dtDays = 1 / 24;
  const tPrev = time.AddDays(-dtDays);
  const tNext = time.AddDays(dtDays);
  const ayanPrev = computeLahiriAyanamsa(tPrev);
  const ayanNext = computeLahiriAyanamsa(tNext);

  const planetIds: PlanetId[] = [
    'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu',
  ];

  const sunGeo = getSiderealLongitude('Sun', time, config.nodeMode, ayanamsa);
  const sunSid = topocentricApplied
    ? applyTopocentricParallax('Sun', sunGeo, time, profile.city.lat, profile.city.lon)
    : sunGeo;

  const planets = {} as Record<PlanetId, PlanetPosition>;
  const planetList: PlanetPosition[] = [];

  for (const id of planetIds) {
    const geoSid = getSiderealLongitude(id, time, config.nodeMode, ayanamsa);
    const sid = topocentricApplied
      ? applyTopocentricParallax(id, geoSid, time, profile.city.lat, profile.city.lon)
      : geoSid;
    const rashi = (Math.floor(sid / 30) % 12) as RashiIndex;
    const degreeInRashi = sid % 30;

    let retrograde = false;
    if (id === 'Rahu' || id === 'Ketu') {
      retrograde = true;
    } else if (id !== 'Sun' && id !== 'Moon') {
      const l1 = getSiderealLongitude(id, tPrev, config.nodeMode, ayanPrev);
      const l2 = getSiderealLongitude(id, tNext, config.nodeMode, ayanNext);
      let delta = l2 - l1;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      retrograde = delta < 0;
    }

    let houseNum = ((rashi - lagnaRashi + 12) % 12) + 1;
    if (config.houseSystem === 'SRIPATI') {
      const found = houses.find((h) => isAngleInArc(sid, h.cuspStart, h.cuspEnd));
      if (found) houseNum = found.house;
    }
    houses[houseNum - 1].planets.push(id);

    const pos: PlanetPosition = {
      id,
      shortCode: PLANET_META[id].shortCode,
      sanskritName: PLANET_META[id].sanskrit,
      longitude: sid,
      geocentricLongitude: geoSid,
      rashi,
      rashiName: RASHI_NAMES[rashi],
      rashiLord: RASHI_LORDS[rashi],
      degreeInRashi,
      dms: formatDMS(degreeInRashi),
      house: houseNum,
      retrograde,
      combust: isCombust(id, sid, sunSid, retrograde),
      dignity: getDignity(id, rashi),
      nakshatra: getNakshatraInfo(sid),
    };

    planets[id] = pos;
    planetList.push(pos);
  }

  const dashas = buildVimshottariDasha(planets.Moon.longitude, utcDate.getTime());
  const activeDasha = findActiveDashaAt(dashas, referenceNowMs);

  const yoginiDashas = buildYoginiDasha(
    planets.Moon.nakshatra.index,
    planets.Moon.nakshatra.degreesInNakshatra,
    utcDate.getTime()
  );
  const activeYogMd =
    yoginiDashas.find((d) => referenceNowMs >= d.startMs && referenceNowMs <= d.endMs) ??
    yoginiDashas[0];
  const activeYogAd =
    activeYogMd.children?.find((d) => referenceNowMs >= d.startMs && referenceNowMs <= d.endMs) ??
    activeYogMd.children![0];

  const charaDashas = buildCharaDasha(lagnaRashi, planets, utcDate.getTime());
  const activeCharaMd =
    charaDashas.find((d) => referenceNowMs >= d.startMs && referenceNowMs <= d.endMs) ??
    charaDashas[0];
  const activeCharaAd =
    activeCharaMd.children?.find((d) => referenceNowMs >= d.startMs && referenceNowMs <= d.endMs) ??
    activeCharaMd.children![0];

  const vargas = computeAllShodashvargas(lagna, planets);
  const shadbala = computeShadbala(planets, lagna, vargas, utcDate);
  const ashtakavarga = computeAshtakavarga(lagnaRashi, planets);
  const charaKarakas = computeCharaKarakas(planets);
  const { yogas, manglik } = evaluateYogasAndDoshas(planets, lagnaRashi);

  return {
    profileId: profile.id,
    computedAtIso: utcDate.toISOString(),
    deltaTSeconds,
    topocentricApplied,
    config,
    ayanamsaDegrees: ayanamsa,
    ayanamsaDms: formatDMS(ayanamsa),
    julianDayUT: time.ut + 2451545.0,
    lagna: {
      longitude: lagna,
      rashi: lagnaRashi,
      rashiName: RASHI_NAMES[lagnaRashi],
      rashiLord: RASHI_LORDS[lagnaRashi],
      degreeInRashi: lagna % 30,
      dms: formatDMS(lagna % 30),
      nakshatra: getNakshatraInfo(lagna),
    },
    mcLongitude: mc,
    planets,
    planetList,
    houses,
    dashas,
    activeDasha,
    yoginiDashas,
    activeYogini: { md: activeYogMd, ad: activeYogAd },
    charaDashas,
    activeChara: { md: activeCharaMd, ad: activeCharaAd },
    vargas,
    shadbala,
    ashtakavarga,
    charaKarakas,
    yogas,
    manglik,
  };
}
