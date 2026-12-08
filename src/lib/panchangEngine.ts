import * as Astronomy from 'astronomy-engine';
import type { BirthProfile, CityRecord, KundliChart, PlanetId } from './jyotishTypes';
import { computeLahiriAyanamsa, getNakshatraInfo, normalizeDeg } from './jyotishEngine';
import { interpolateDe440J2000Longitude, isWithinDe440Span } from './de440Interpolator';

const TITHI_NAMES = [
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Purnima',
  'Pratipada', 'Dwitiya', 'Tritiya', 'Chaturthi', 'Panchami',
  'Shashthi', 'Saptami', 'Ashtami', 'Navami', 'Dashami',
  'Ekadashi', 'Dwadashi', 'Trayodashi', 'Chaturdashi', 'Amavasya',
] as const;

const VARA_NAMES: { name: string; sanskrit: string; lord: PlanetId }[] = [
  { name: 'Ravivara (Sunday)', sanskrit: 'रविवार', lord: 'Sun' },
  { name: 'Somavara (Monday)', sanskrit: 'सोमवार', lord: 'Moon' },
  { name: 'Mangalavara (Tuesday)', sanskrit: 'मंगलवार', lord: 'Mars' },
  { name: 'Budhavara (Wednesday)', sanskrit: 'बुधवार', lord: 'Mercury' },
  { name: 'Guruvara (Thursday)', sanskrit: 'गुरुवार', lord: 'Jupiter' },
  { name: 'Shukravara (Friday)', sanskrit: 'शुक्रवार', lord: 'Venus' },
  { name: 'Shanivara (Saturday)', sanskrit: 'शनिवार', lord: 'Saturn' },
];

const NITYA_YOGAS = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma',
  'Dhriti', 'Shula', 'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana',
  'Vajra', 'Siddhi', 'Vyatipata', 'Variyana', 'Parigha', 'Shiva', 'Siddha',
  'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
] as const;

const MOVABLE_KARANAS = ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti (Bhadra)'] as const;

export type ChoghadiyaQuality = 'Amrit' | 'Shubh' | 'Labh' | 'Char' | 'Rog' | 'Kaal' | 'Udveg';

export interface ChoghadiyaSlot {
  index: number;
  isDay: boolean;
  name: ChoghadiyaQuality;
  nature: 'Auspicious' | 'Neutral' | 'Inauspicious';
  startTime: string;
  endTime: string;
  startMs: number;
  endMs: number;
  isCurrent: boolean;
}

export interface PanchangData {
  dateStr: string;
  cityLabel: string;
  tithi: {
    index: number;
    name: string;
    paksha: 'Shukla Paksha' | 'Krishna Paksha';
    completionPct: number;
  };
  vara: { name: string; sanskrit: string; lord: PlanetId };
  nakshatra: { name: string; sanskrit: string; lord: PlanetId; pada: number };
  yoga: { name: string };
  karana: { name: string };
  sunrise: string;
  sunset: string;
  abhijitMuhurta: { start: string; end: string };
  rahuKaal: { start: string; end: string; isActiveNow: boolean };
  dayChoghadiya: ChoghadiyaSlot[];
  nightChoghadiya: ChoghadiyaSlot[];
  personalMuhurta: {
    chandrashtama: boolean;
    taraBala: { index: number; name: string; favorable: boolean };
    verdict: 'Shubh (Favorable)' | 'Madhyam (Balanced)' | 'Savdhan (Caution)';
    guidance: string;
  };
}

export interface NumerologyProfile {
  mulank: number;
  bhagyank: number;
  namank: number;
  personalYear: number;
  luckyNumber: number;
  auraColor: string;
  rulingPlanet: PlanetId;
}

const DAY_CHOGHADIYA_START_IDX: Record<number, number> = {
  0: 0, // Sun -> Udveg
  1: 3, // Mon -> Amrit
  2: 6, // Tue -> Rog
  3: 2, // Wed -> Labh
  4: 1, // Thu -> Shubh
  5: 4, // Fri -> Char
  6: 5, // Sat -> Kaal
};

// Standard cyclic order for Day Choghadiya: Udveg, Char, Labh, Amrit, Kaal, Shubh, Rog
const DAY_SEQ: ChoghadiyaQuality[] = ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'];
// Standard cyclic order for Night Choghadiya: Shubh, Amrit, Char, Rog, Kaal, Labh, Udveg
const NIGHT_SEQ: ChoghadiyaQuality[] = ['Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg'];
const NIGHT_START_IDX: Record<number, number> = {
  0: 0, // Sun -> Shubh
  1: 2, // Mon -> Char
  2: 4, // Tue -> Kaal
  3: 6, // Wed -> Udveg
  4: 1, // Thu -> Amrit
  5: 3, // Fri -> Rog
  6: 5, // Sat -> Labh
};

function choghadiyaNature(q: ChoghadiyaQuality): 'Auspicious' | 'Neutral' | 'Inauspicious' {
  if (q === 'Amrit' || q === 'Shubh' || q === 'Labh') return 'Auspicious';
  if (q === 'Char') return 'Neutral';
  return 'Inauspicious';
}

function formatLocalHHMM(ms: number, tzOffsetHours: number): string {
  const local = new Date(ms + tzOffsetHours * 3600 * 1000);
  const hh = local.getUTCHours();
  const mm = local.getUTCMinutes();
  const period = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${String(h12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${period}`;
}

export function computePanchang(
  nowMs: number,
  city: CityRecord,
  natalChart?: KundliChart
): PanchangData {
  const tzMs = city.tzOffset * 3600 * 1000;
  const localNow = new Date(nowMs + tzMs);
  const y = localNow.getUTCFullYear();
  const m = localNow.getUTCMonth();
  const d = localNow.getUTCDate();
  const dayOfWeek = localNow.getUTCDay();

  const localMidnightUtcMs = Date.UTC(y, m, d, 0, 0, 0) - tzMs;
  const observer = new Astronomy.Observer(city.lat, city.lon, 0);
  const searchStart = Astronomy.MakeTime(new Date(localMidnightUtcMs));

  const rise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, searchStart, 1);
  const set = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, searchStart, 1);
  const nextRise = Astronomy.SearchRiseSet(
    Astronomy.Body.Sun,
    observer,
    +1,
    Astronomy.MakeTime(new Date(localMidnightUtcMs + 24 * 3600 * 1000)),
    1
  );

  const sunriseMs = rise ? rise.date.getTime() : localMidnightUtcMs + 6 * 3600 * 1000;
  const sunsetMs = set ? set.date.getTime() : localMidnightUtcMs + 18 * 3600 * 1000;
  const nextSunriseMs = nextRise ? nextRise.date.getTime() : sunriseMs + 24 * 3600 * 1000;

  const tNow = Astronomy.MakeTime(new Date(nowMs));
  const ayanamsa = computeLahiriAyanamsa(tNow);
  const lahiriJ2000 = 23 + 51 / 60 + 25.532 / 3600;
  const sunSid = isWithinDe440Span(tNow)
    ? normalizeDeg(interpolateDe440J2000Longitude('Sun', tNow) - lahiriJ2000)
    : normalizeDeg(Astronomy.SunPosition(tNow).elon - ayanamsa);
  const moonSid = isWithinDe440Span(tNow)
    ? normalizeDeg(interpolateDe440J2000Longitude('Moon', tNow) - lahiriJ2000)
    : normalizeDeg(Astronomy.EclipticGeoMoon(tNow).lon - ayanamsa);

  // Tithi
  const elongation = normalizeDeg(moonSid - sunSid);
  const tithiFloat = elongation / 12;
  const tithiIndex = Math.min(29, Math.floor(tithiFloat));
  const tithiPct = Math.round((tithiFloat - tithiIndex) * 100);
  const paksha = tithiIndex < 15 ? 'Shukla Paksha' : 'Krishna Paksha';

  // Nakshatra
  const nak = getNakshatraInfo(moonSid);

  // Yoga
  const yogaSpan = 360 / 27;
  const yogaIdx = Math.min(26, Math.floor(normalizeDeg(sunSid + moonSid) / yogaSpan));

  // Karana (0..59)
  const karanaIdx = Math.min(59, Math.floor(elongation / 6));
  let karanaName = '';
  if (karanaIdx === 0) karanaName = 'Kimstughna';
  else if (karanaIdx >= 57) {
    karanaName = ['Shakuni', 'Chatushpada', 'Naga'][karanaIdx - 57];
  } else {
    karanaName = MOVABLE_KARANAS[(karanaIdx - 1) % 7];
  }

  // Rahu Kaal (1/8th of day duration)
  const dayDuration = sunsetMs - sunriseMs;
  const rahuSlotMap: Record<number, number> = { 0: 7, 1: 1, 2: 6, 3: 4, 4: 5, 5: 3, 6: 2 };
  const rahuSlot = rahuSlotMap[dayOfWeek];
  const rahuStartMs = sunriseMs + (dayDuration / 8) * rahuSlot;
  const rahuEndMs = rahuStartMs + dayDuration / 8;

  // Abhijit Muhurta (8th Muhurta of 15-part day)
  const muhurtaSpan = dayDuration / 15;
  const abhijitStartMs = sunriseMs + muhurtaSpan * 7;
  const abhijitEndMs = abhijitStartMs + muhurtaSpan;

  // Day & Night Choghadiya
  const dayChoghadiya: ChoghadiyaSlot[] = [];
  const daySlotDur = dayDuration / 8;
  const dayStartSeq = DAY_CHOGHADIYA_START_IDX[dayOfWeek];
  for (let i = 0; i < 8; i++) {
    const startMs = sunriseMs + i * daySlotDur;
    const endMs = startMs + daySlotDur;
    const name = DAY_SEQ[(dayStartSeq + i) % 7];
    dayChoghadiya.push({
      index: i,
      isDay: true,
      name,
      nature: choghadiyaNature(name),
      startTime: formatLocalHHMM(startMs, city.tzOffset),
      endTime: formatLocalHHMM(endMs, city.tzOffset),
      startMs,
      endMs,
      isCurrent: nowMs >= startMs && nowMs < endMs,
    });
  }

  const nightDuration = nextSunriseMs - sunsetMs;
  const nightSlotDur = nightDuration / 8;
  const nightStartSeq = NIGHT_START_IDX[dayOfWeek];
  const nightChoghadiya: ChoghadiyaSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const startMs = sunsetMs + i * nightSlotDur;
    const endMs = startMs + nightSlotDur;
    const name = NIGHT_SEQ[(nightStartSeq + i) % 7];
    nightChoghadiya.push({
      index: i,
      isDay: false,
      name,
      nature: choghadiyaNature(name),
      startTime: formatLocalHHMM(startMs, city.tzOffset),
      endTime: formatLocalHHMM(endMs, city.tzOffset),
      startMs,
      endMs,
      isCurrent: nowMs >= startMs && nowMs < endMs,
    });
  }

  // Personal Muhurta (Chandrashtama + Tara Bala)
  const TARA_NAMES = [
    'Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyak', 'Sadhaka', 'Vadha', 'Mitra', 'Ati-Mitra',
  ];
  let chandrashtama = false;
  let taraIdx = 1;
  let taraFavorable = true;
  let verdict: PanchangData['personalMuhurta']['verdict'] = 'Shubh (Favorable)';
  let guidance = 'Transiting Moon supports focused initiation during Amrit or Shubh Choghadiya.';

  if (natalChart) {
    const natalMoonRashi = natalChart.planets.Moon.rashi;
    const transitMoonRashi = Math.floor(moonSid / 30) % 12;
    const houseFromNatalMoon = ((transitMoonRashi - natalMoonRashi + 12) % 12) + 1;
    chandrashtama = houseFromNatalMoon === 8;

    const natalNakIdx = natalChart.planets.Moon.nakshatra.index;
    const count = ((nak.index - natalNakIdx + 27) % 27) + 1;
    taraIdx = ((count - 1) % 9) + 1; // 1..9
    taraFavorable = ![3, 5, 7].includes(taraIdx);

    if (chandrashtama) {
      verdict = 'Savdhan (Caution)';
      guidance = 'Chandrashtama active (Moon transits 8th from Natal Moon). Favor routine work and avoid high-stakes commitments.';
    } else if (!taraFavorable) {
      verdict = 'Madhyam (Balanced)';
      guidance = `${TARA_NAMES[taraIdx - 1]} Tara today — double-check details and prefer Abhijit Muhurta (${formatLocalHHMM(abhijitStartMs, city.tzOffset)}–${formatLocalHHMM(abhijitEndMs, city.tzOffset)}).`;
    } else {
      verdict = 'Shubh (Favorable)';
      guidance = `${TARA_NAMES[taraIdx - 1]} Tara aligns well with your Natal Moon. Ideal for key decisions outside Rahu Kaal.`;
    }
  }

  return {
    dateStr: `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
    cityLabel: `${city.name}, ${city.state}`,
    tithi: {
      index: tithiIndex + 1,
      name: TITHI_NAMES[tithiIndex],
      paksha,
      completionPct: tithiPct,
    },
    vara: VARA_NAMES[dayOfWeek],
    nakshatra: {
      name: nak.name,
      sanskrit: nak.sanskritName,
      lord: nak.lord,
      pada: nak.pada,
    },
    yoga: { name: NITYA_YOGAS[yogaIdx] },
    karana: { name: karanaName },
    sunrise: formatLocalHHMM(sunriseMs, city.tzOffset),
    sunset: formatLocalHHMM(sunsetMs, city.tzOffset),
    abhijitMuhurta: {
      start: formatLocalHHMM(abhijitStartMs, city.tzOffset),
      end: formatLocalHHMM(abhijitEndMs, city.tzOffset),
    },
    rahuKaal: {
      start: formatLocalHHMM(rahuStartMs, city.tzOffset),
      end: formatLocalHHMM(rahuEndMs, city.tzOffset),
      isActiveNow: nowMs >= rahuStartMs && nowMs <= rahuEndMs,
    },
    dayChoghadiya,
    nightChoghadiya,
    personalMuhurta: {
      chandrashtama,
      taraBala: {
        index: taraIdx,
        name: TARA_NAMES[taraIdx - 1],
        favorable: taraFavorable,
      },
      verdict,
      guidance,
    },
  };
}

function reduceToSingleDigit(n: number): number {
  let val = Math.abs(Math.floor(n));
  while (val > 9) {
    val = String(val)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return val === 0 ? 9 : val;
}

const CHALDEAN_MAP: Record<string, number> = {
  A: 1, I: 1, J: 1, Q: 1, Y: 1,
  B: 2, K: 2, R: 2,
  C: 3, G: 3, L: 3, S: 3,
  D: 4, M: 4, T: 4,
  E: 5, H: 5, N: 5, X: 5,
  U: 6, V: 6, W: 6,
  O: 7, Z: 7,
  F: 8, P: 8,
};

const NUM_PLANETS: Record<number, { planet: PlanetId; aura: string }> = {
  1: { planet: 'Sun', aura: 'Saffron Gold' },
  2: { planet: 'Moon', aura: 'Pearl Silver' },
  3: { planet: 'Jupiter', aura: 'Turmeric Amber' },
  4: { planet: 'Rahu', aura: 'Smoky Indigo' },
  5: { planet: 'Mercury', aura: 'Emerald Sage' },
  6: { planet: 'Venus', aura: 'Ivory Rose' },
  7: { planet: 'Ketu', aura: 'Sandstone Mist' },
  8: { planet: 'Saturn', aura: 'Deep Sapphire' },
  9: { planet: 'Mars', aura: 'Kumkum Coral' },
};

export function computeVedicNumerology(profile: BirthProfile, currentYear: number): NumerologyProfile {
  const [yStr, mStr, dStr] = profile.dob.split('-');
  const mulank = reduceToSingleDigit(Number(dStr));
  const bhagyank = reduceToSingleDigit(
    (yStr + mStr + dStr).split('').reduce((acc, c) => acc + Number(c), 0)
  );
  const nameSum = profile.name
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .split('')
    .reduce((acc, ch) => acc + (CHALDEAN_MAP[ch] ?? 0), 0);
  const namank = reduceToSingleDigit(nameSum || mulank);
  const personalYear = reduceToSingleDigit(Number(dStr) + Number(mStr) + currentYear);
  const luckyNumber = mulank;
  const meta = NUM_PLANETS[mulank] ?? NUM_PLANETS[1];

  return {
    mulank,
    bhagyank,
    namank,
    personalYear,
    luckyNumber,
    auraColor: meta.aura,
    rulingPlanet: meta.planet,
  };
}
