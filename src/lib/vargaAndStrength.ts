import type {
  AshtakavargaData,
  CharaDashaPeriod,
  CharaKarakaEntry,
  PlanetId,
  PlanetPosition,
  RashiIndex,
  SevenPlanetId,
  ShadbalaEntry,
  VargaChart,
  VargaId,
  YoginiDashaPeriod,
} from './jyotishTypes';

const SEVEN_PLANETS: readonly SevenPlanetId[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn',
] as const;

const ALL_PLANETS: readonly PlanetId[] = [
  'Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu',
] as const;

const RASHI_NAMES_SHORT: readonly string[] = [
  'Mesha', 'Vrishabha', 'Mithuna', 'Karka', 'Simha', 'Kanya',
  'Tula', 'Vrishchika', 'Dhanu', 'Makara', 'Kumbha', 'Meena',
];

const RASHI_LORDS_LOCAL: readonly PlanetId[] = [
  'Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury',
  'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter',
];

export const VARGA_NAMES: Record<VargaId, string> = {
  D1: 'Rashi (Body & Root)',
  D2: 'Hora (Wealth)',
  D3: 'Drekkana (Siblings & Courage)',
  D4: 'Chaturthamsa (Property & Home)',
  D7: 'Saptamsa (Progeny & Creativity)',
  D9: 'Navamsa (Marriage & Dharma)',
  D10: 'Dashamsa (Career & Status)',
  D12: 'Dwadashamsa (Parents)',
  D16: 'Shodashamsa (Vehicles & Comforts)',
  D20: 'Vimshamsha (Spiritual Path)',
  D24: 'Chaturvimshamsha (Education)',
  D27: 'Bhamsha (Strength & Endurance)',
  D30: 'Trimshamsha (Misfortunes & Grit)',
  D40: 'Khavedamsha (Auspiciousness)',
  D45: 'Akshavedamsha (Character)',
  D60: 'Shashtiamsa (Karma & Past Merit)',
};

export function computeVargaRashi(siderealLon: number, varga: VargaId): RashiIndex {
  const norm = ((siderealLon % 360) + 360) % 360;
  const rashi = Math.floor(norm / 30) % 12;
  const deg = norm % 30;
  const isOdd = rashi % 2 === 0; // 0=Aries is odd sign (1st)
  const modality = rashi % 3; // 0=Movable, 1=Fixed, 2=Dual
  const element = rashi % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water

  switch (varga) {
    case 'D1':
      return rashi as RashiIndex;
    case 'D2': {
      const firstHalf = deg < 15;
      if (isOdd) return (firstHalf ? 4 : 3) as RashiIndex;
      return (firstHalf ? 3 : 4) as RashiIndex;
    }
    case 'D3': {
      const part = Math.min(2, Math.floor(deg / 10));
      return ((rashi + part * 4) % 12) as RashiIndex;
    }
    case 'D4': {
      const part = Math.min(3, Math.floor(deg / 7.5));
      return ((rashi + part * 3) % 12) as RashiIndex;
    }
    case 'D7': {
      const part = Math.min(6, Math.floor(deg / (30 / 7)));
      const start = isOdd ? rashi : (rashi + 6) % 12;
      return ((start + part) % 12) as RashiIndex;
    }
    case 'D9': {
      const part = Math.min(8, Math.floor(deg / (30 / 9)));
      const startMap = [0, 9, 6, 3];
      return ((startMap[element] + part) % 12) as RashiIndex;
    }
    case 'D10': {
      const part = Math.min(9, Math.floor(deg / 3));
      const start = isOdd ? rashi : (rashi + 8) % 12;
      return ((start + part) % 12) as RashiIndex;
    }
    case 'D12': {
      const part = Math.min(11, Math.floor(deg / 2.5));
      return ((rashi + part) % 12) as RashiIndex;
    }
    case 'D16': {
      const part = Math.min(15, Math.floor(deg / (30 / 16)));
      const startMap = [0, 4, 8];
      return ((startMap[modality] + part) % 12) as RashiIndex;
    }
    case 'D20': {
      const part = Math.min(19, Math.floor(deg / 1.5));
      const startMap = [0, 8, 4];
      return ((startMap[modality] + part) % 12) as RashiIndex;
    }
    case 'D24': {
      const part = Math.min(23, Math.floor(deg / 1.25));
      const start = isOdd ? 4 : 3;
      return ((start + part) % 12) as RashiIndex;
    }
    case 'D27': {
      const part = Math.min(26, Math.floor(deg / (30 / 27)));
      const startMap = [0, 3, 6, 9];
      return ((startMap[element] + part) % 12) as RashiIndex;
    }
    case 'D30': {
      if (isOdd) {
        if (deg < 5) return 0;
        if (deg < 10) return 10;
        if (deg < 18) return 8;
        if (deg < 25) return 2;
        return 6;
      } else {
        if (deg < 5) return 1;
        if (deg < 12) return 5;
        if (deg < 20) return 11;
        if (deg < 25) return 9;
        return 7;
      }
    }
    case 'D40': {
      const part = Math.min(39, Math.floor(deg / 0.75));
      const start = isOdd ? 0 : 6;
      return ((start + part) % 12) as RashiIndex;
    }
    case 'D45': {
      const part = Math.min(44, Math.floor(deg / (30 / 45)));
      const startMap = [0, 4, 8];
      return ((startMap[modality] + part) % 12) as RashiIndex;
    }
    case 'D60': {
      const part = Math.min(59, Math.floor(deg * 2));
      return ((rashi + part) % 12) as RashiIndex;
    }
  }
}

export function computeAllShodashvargas(
  lagnaLon: number,
  planets: Record<PlanetId, PlanetPosition>
): Record<VargaId, VargaChart> {
  const ids = Object.keys(VARGA_NAMES) as VargaId[];
  const result = {} as Record<VargaId, VargaChart>;

  for (const id of ids) {
    const lagnaRashi = computeVargaRashi(lagnaLon, id);
    const planetRashis = {} as Record<PlanetId, RashiIndex>;
    const planetHouses = {} as Record<PlanetId, number>;

    for (const pid of ALL_PLANETS) {
      const r = computeVargaRashi(planets[pid].longitude, id);
      planetRashis[pid] = r;
      planetHouses[pid] = ((r - lagnaRashi + 12) % 12) + 1;
    }

    result[id] = {
      id,
      name: VARGA_NAMES[id],
      lagnaRashi,
      planetRashis,
      planetHouses,
    };
  }
  return result;
}

// Parashari Ashtakavarga benefic relative house offsets (1-based houses from contributor)
type Contributor = SevenPlanetId | 'Lagna';
const BAV_RULES: Record<SevenPlanetId, Record<Contributor, number[]>> = {
  Sun: {
    Sun: [1, 2, 4, 7, 8, 9, 10, 11],
    Moon: [3, 6, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [3, 5, 6, 9, 10, 11, 12],
    Jupiter: [5, 6, 9, 11],
    Venus: [6, 7, 12],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [3, 4, 6, 10, 11, 12],
  },
  Moon: {
    Sun: [3, 6, 7, 8, 10, 11],
    Moon: [1, 3, 6, 7, 10, 11],
    Mars: [2, 3, 5, 6, 9, 10, 11],
    Mercury: [1, 3, 4, 5, 7, 8, 10, 11],
    Jupiter: [1, 4, 7, 8, 10, 11, 12],
    Venus: [3, 4, 5, 7, 9, 10, 11],
    Saturn: [3, 5, 6, 11],
    Lagna: [3, 6, 10, 11],
  },
  Mars: {
    Sun: [3, 5, 6, 10, 11],
    Moon: [3, 6, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [3, 5, 6, 11],
    Jupiter: [6, 10, 11, 12],
    Venus: [6, 8, 11, 12],
    Saturn: [1, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 3, 6, 10, 11],
  },
  Mercury: {
    Sun: [5, 6, 9, 11, 12],
    Moon: [2, 4, 6, 8, 10, 11],
    Mars: [1, 2, 4, 7, 8, 9, 10, 11],
    Mercury: [1, 3, 5, 6, 9, 10, 11, 12],
    Jupiter: [6, 8, 11, 12],
    Venus: [1, 2, 3, 4, 5, 8, 9, 11],
    Saturn: [1, 2, 4, 7, 8, 9, 10, 11],
    Lagna: [1, 2, 4, 6, 8, 10, 11],
  },
  Jupiter: {
    Sun: [1, 2, 3, 4, 7, 8, 9, 10, 11],
    Moon: [2, 5, 7, 9, 11],
    Mars: [1, 2, 4, 7, 8, 10, 11],
    Mercury: [1, 2, 4, 5, 6, 9, 10, 11],
    Jupiter: [1, 2, 3, 4, 7, 8, 10, 11],
    Venus: [2, 5, 6, 9, 10, 11],
    Saturn: [3, 5, 6, 12],
    Lagna: [1, 2, 4, 5, 6, 7, 9, 10, 11],
  },
  Venus: {
    Sun: [8, 11, 12],
    Moon: [1, 2, 3, 4, 5, 8, 9, 11, 12],
    Mars: [3, 5, 6, 9, 11, 12],
    Mercury: [3, 5, 6, 9, 11],
    Jupiter: [5, 8, 9, 10, 11],
    Venus: [1, 2, 3, 4, 5, 8, 9, 10, 11],
    Saturn: [3, 4, 5, 8, 9, 10, 11],
    Lagna: [1, 2, 3, 4, 5, 8, 9, 11],
  },
  Saturn: {
    Sun: [1, 2, 4, 7, 8, 10, 11],
    Moon: [3, 6, 11],
    Mars: [3, 5, 6, 10, 11, 12],
    Mercury: [6, 8, 9, 10, 11, 12],
    Jupiter: [5, 6, 11, 12],
    Venus: [6, 11, 12],
    Saturn: [3, 5, 6, 11],
    Lagna: [1, 3, 4, 6, 10, 11],
  },
};

export function computeAshtakavarga(
  lagnaRashi: RashiIndex,
  planets: Record<PlanetId, PlanetPosition>
): AshtakavargaData {
  const bav = {} as Record<SevenPlanetId, number[]>;
  const sav = new Array(12).fill(0) as number[];

  const posMap: Record<Contributor, RashiIndex> = {
    Sun: planets.Sun.rashi,
    Moon: planets.Moon.rashi,
    Mars: planets.Mars.rashi,
    Mercury: planets.Mercury.rashi,
    Jupiter: planets.Jupiter.rashi,
    Venus: planets.Venus.rashi,
    Saturn: planets.Saturn.rashi,
    Lagna: lagnaRashi,
  };

  for (const target of SEVEN_PLANETS) {
    const row = new Array(12).fill(0) as number[];
    const rules = BAV_RULES[target];
    for (const contrib of Object.keys(rules) as Contributor[]) {
      const baseRashi = posMap[contrib];
      for (const hOffset of rules[contrib]) {
        const signIdx = (baseRashi + hOffset - 1) % 12;
        row[signIdx] += 1;
        sav[signIdx] += 1;
      }
    }
    bav[target] = row;
  }

  const savByHouse = Array.from({ length: 12 }, (_, h) => sav[(lagnaRashi + h) % 12]);
  const totalSav = sav.reduce((a, b) => a + b, 0);

  return { bav, sav, savByHouse, totalSav };
}

const EXALT_DEGREES: Record<SevenPlanetId, number> = {
  Sun: 10,    // Aries 10°
  Moon: 33,   // Taurus 3°
  Mars: 298,  // Capricorn 28°
  Mercury: 165, // Virgo 15°
  Jupiter: 95,  // Cancer 5°
  Venus: 357,   // Pisces 27°
  Saturn: 200,  // Libra 20°
};

const NAISARGIKA_BALA: Record<SevenPlanetId, number> = {
  Sun: 60.0,
  Moon: 51.43,
  Venus: 42.86,
  Jupiter: 34.29,
  Mercury: 25.71,
  Mars: 17.14,
  Saturn: 8.57,
};

const REQUIRED_RUPAS: Record<SevenPlanetId, number> = {
  Sun: 6.5,
  Moon: 6.0,
  Mars: 5.0,
  Mercury: 7.0,
  Jupiter: 6.5,
  Venus: 5.5,
  Saturn: 5.0,
};

const DIG_MAX_HOUSE: Record<SevenPlanetId, number> = {
  Sun: 10,
  Mars: 10,
  Moon: 4,
  Venus: 4,
  Mercury: 1,
  Jupiter: 1,
  Saturn: 7,
};

export function computeShadbala(
  planets: Record<PlanetId, PlanetPosition>,
  lagnaLon: number,
  vargas: Record<VargaId, VargaChart>,
  birthUtcDate: Date
): Record<SevenPlanetId, ShadbalaEntry> {
  const out = {} as Record<SevenPlanetId, ShadbalaEntry>;

  const sunLon = planets.Sun.longitude;
  const moonLon = planets.Moon.longitude;
  let pakshaDiff = Math.abs(moonLon - sunLon);
  if (pakshaDiff > 180) pakshaDiff = 360 - pakshaDiff;
  const isDay = planets.Sun.house >= 7 && planets.Sun.house <= 12;
  const hourUtc = birthUtcDate.getUTCHours() + birthUtcDate.getUTCMinutes() / 60;
  const localSolarHour = (hourUtc + 5.5) % 24;

  for (const pid of SEVEN_PLANETS) {
    const p = planets[pid];

    // 1. Sthana Bala (Uchcha + Kendradi + Saptavargaja + Ojayugma)
    const debilLon = (EXALT_DEGREES[pid] + 180) % 360;
    let arcFromDebil = Math.abs(p.longitude - debilLon);
    if (arcFromDebil > 180) arcFromDebil = 360 - arcFromDebil;
    const uchchaBala = (arcFromDebil / 180) * 60;

    const kendradi = [1, 4, 7, 10].includes(p.house)
      ? 60
      : [2, 5, 8, 11].includes(p.house)
        ? 30
        : 15;

    // Saptavargaja (D1, D2, D3, D7, D9, D12, D30)
    const saptaIds: VargaId[] = ['D1', 'D2', 'D3', 'D7', 'D9', 'D12', 'D30'];
    let vargaPts = 0;
    for (const vid of saptaIds) {
      const vr = vargas[vid].planetRashis[pid];
      const lord = RASHI_LORDS_LOCAL[vr];
      vargaPts += lord === pid ? 30 : 12;
    }

    const sthanaBala = uchchaBala + kendradi + vargaPts * 0.85;

    // 2. Dig Bala (Directional strength 0..60)
    const zeroHouse = ((DIG_MAX_HOUSE[pid] + 5) % 12) + 1;
    const zeroDeg = ((Math.floor(lagnaLon / 30) + zeroHouse - 1) % 12) * 30 + 15;
    let digArc = Math.abs(p.longitude - zeroDeg);
    if (digArc > 180) digArc = 360 - digArc;
    const digBala = (digArc / 180) * 60;

    // 3. Kala Bala (Natonnata + Paksha + Ayana)
    const natonnata =
      pid === 'Mercury'
        ? 60
        : ['Sun', 'Jupiter', 'Venus'].includes(pid)
          ? isDay ? 50 : 15
          : isDay ? 15 : 50;
    const pakshaBala =
      ['Moon', 'Jupiter', 'Venus', 'Mercury'].includes(pid)
        ? (pakshaDiff / 180) * 60
        : ((180 - pakshaDiff) / 180) * 60;
    const ayanaBala = 30 + Math.cos((localSolarHour / 24) * Math.PI) * 10;
    const kalaBala = natonnata + pakshaBala + Math.abs(ayanaBala);

    // 4. Cheshta Bala (Retrograde / motional)
    const cheshtaBala =
      pid === 'Sun'
        ? 35
        : pid === 'Moon'
          ? (pakshaDiff / 180) * 60
          : p.retrograde
            ? 60
            : 30;

    // 5. Naisargika Bala
    const naisargikaBala = NAISARGIKA_BALA[pid];

    // 6. Drik Bala (Benefic vs malefic aspect balance)
    const jupDiff = (p.rashi - planets.Jupiter.rashi + 12) % 12;
    const jupAspect = [4, 6, 8].includes(jupDiff) ? 20 : 0;
    const venDiff = (p.rashi - planets.Venus.rashi + 12) % 12;
    const venAspect = venDiff === 6 ? 15 : 0;
    const satDiff = (p.rashi - planets.Saturn.rashi + 12) % 12;
    const satAspect = [2, 6, 9].includes(satDiff) ? -12 : 0;
    const drikBala = 15 + jupAspect + venAspect + satAspect;

    const totalVirupas =
      sthanaBala + digBala + kalaBala + cheshtaBala + naisargikaBala + drikBala;
    const totalRupas = totalVirupas / 60;
    const requiredRupas = REQUIRED_RUPAS[pid];
    const percentRequired = Math.round((totalRupas / requiredRupas) * 100);

    out[pid] = {
      planet: pid,
      sthanaBala: Math.round(sthanaBala),
      digBala: Math.round(digBala),
      kalaBala: Math.round(kalaBala),
      cheshtaBala: Math.round(cheshtaBala),
      naisargikaBala: Math.round(naisargikaBala),
      drikBala: Math.round(drikBala),
      totalVirupas: Math.round(totalVirupas),
      totalRupas: Number(totalRupas.toFixed(2)),
      requiredRupas,
      percentRequired,
      meetsMinimum: totalRupas >= requiredRupas,
    };
  }
  return out;
}

export function computeCharaKarakas(
  planets: Record<PlanetId, PlanetPosition>
): CharaKarakaEntry[] {
  const KARAKA_META: { code: CharaKarakaEntry['karaka']; title: string }[] = [
    { code: 'AK', title: 'Atmakaraka (Soul & Self)' },
    { code: 'AmK', title: 'Amatyakaraka (Career & Counsel)' },
    { code: 'BK', title: 'Bhratrukaraka (Courage & Siblings)' },
    { code: 'MK', title: 'Matrukaraka (Home & Mother)' },
    { code: 'PK', title: 'Putrakaraka (Intellect & Progeny)' },
    { code: 'GK', title: 'Gnatikaraka (Obstacles & Service)' },
    { code: 'DK', title: 'Darakaraka (Spouse & Partnerships)' },
  ];

  const sorted = [...SEVEN_PLANETS].sort(
    (a, b) => planets[b].degreeInRashi - planets[a].degreeInRashi
  );

  return sorted.map((pid, idx) => ({
    karaka: KARAKA_META[idx].code,
    title: KARAKA_META[idx].title,
    planet: pid,
    degreeInRashi: planets[pid].degreeInRashi,
    dms: planets[pid].dms,
  }));
}

const MS_PER_YEAR = 365.2425 * 24 * 3600 * 1000;

function formatYMD(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

const YOGINI_SEQ: readonly { name: string; lord: PlanetId; years: number }[] = [
  { name: 'Mangala', lord: 'Moon', years: 1 },
  { name: 'Pingala', lord: 'Sun', years: 2 },
  { name: 'Dhanya', lord: 'Jupiter', years: 3 },
  { name: 'Bhramari', lord: 'Mars', years: 4 },
  { name: 'Bhadrika', lord: 'Mercury', years: 5 },
  { name: 'Ulka', lord: 'Saturn', years: 6 },
  { name: 'Siddha', lord: 'Venus', years: 7 },
  { name: 'Sankata', lord: 'Rahu', years: 8 },
];

export function buildYoginiDasha(
  moonNakIndex0: number,
  degInNak: number,
  birthUtcMs: number
): YoginiDashaPeriod[] {
  const nak1Based = moonNakIndex0 + 1;
  const startIdx = (nak1Based + 3) % 8; // 0..7 in YOGINI_SEQ (since (nak+3)%8 -> 1=Mangala..0=Sankata)
  // Align: 1->Mangala(0), 2->Pingala(1)... 0->Sankata(7)
  const seqIdx = startIdx === 0 ? 7 : startIdx - 1;
  const nakSpan = 360 / 27;
  const remainingFrac = 1 - degInNak / nakSpan;

  const first = YOGINI_SEQ[seqIdx];
  let cursorMs = birthUtcMs - first.years * (1 - remainingFrac) * MS_PER_YEAR;
  const list: YoginiDashaPeriod[] = [];

  // Build 3 full cycles (108 years)
  for (let i = 0; i < 24; i++) {
    const mdSpec = YOGINI_SEQ[(seqIdx + i) % 8];
    const mdStart = cursorMs;
    const mdEnd = mdStart + mdSpec.years * MS_PER_YEAR;
    const children: YoginiDashaPeriod[] = [];
    let adCursor = mdStart;

    for (let j = 0; j < 8; j++) {
      const adSpec = YOGINI_SEQ[(seqIdx + i + j) % 8];
      const adYears = (mdSpec.years * adSpec.years) / 36;
      const adEnd = adCursor + adYears * MS_PER_YEAR;
      children.push({
        level: 'AD',
        yogini: adSpec.name,
        lord: adSpec.lord,
        startDate: formatYMD(adCursor),
        endDate: formatYMD(adEnd),
        startMs: adCursor,
        endMs: adEnd,
        years: adYears,
      });
      adCursor = adEnd;
    }

    list.push({
      level: 'MD',
      yogini: mdSpec.name,
      lord: mdSpec.lord,
      startDate: formatYMD(mdStart),
      endDate: formatYMD(mdEnd),
      startMs: mdStart,
      endMs: mdEnd,
      years: mdSpec.years,
      children,
    });
    cursorMs = mdEnd;
  }
  return list;
}

export function buildCharaDasha(
  lagnaRashi: RashiIndex,
  planets: Record<PlanetId, PlanetPosition>,
  birthUtcMs: number
): CharaDashaPeriod[] {
  // Jaimini Chara Dasha: direction based on 9th house from Lagna (odd/direct vs even/reverse)
  const ninthRashi = (lagnaRashi + 8) % 12;
  const direct = [0, 2, 4, 6, 8, 10].includes(ninthRashi);
  const oddSigns = new Set([0, 2, 4, 6, 8, 10]);

  let cursorMs = birthUtcMs;
  const list: CharaDashaPeriod[] = [];

  for (let i = 0; i < 12; i++) {
    const r = ((direct ? lagnaRashi + i : lagnaRashi - i + 12) % 12) as RashiIndex;
    const lord = RASHI_LORDS_LOCAL[r];
    const lordRashi = planets[lord].rashi;

    let count = oddSigns.has(r)
      ? (lordRashi - r + 12) % 12
      : (r - lordRashi + 12) % 12;
    if (count === 0) count = 12;

    const mdStart = cursorMs;
    const mdEnd = mdStart + count * MS_PER_YEAR;
    const children: CharaDashaPeriod[] = [];
    const subDur = count / 12;

    for (let j = 0; j < 12; j++) {
      const adRashi = ((direct ? r + j : r - j + 12) % 12) as RashiIndex;
      const adStart = mdStart + j * subDur * MS_PER_YEAR;
      const adEnd = adStart + subDur * MS_PER_YEAR;
      children.push({
        level: 'AD',
        rashi: adRashi,
        rashiName: RASHI_NAMES_SHORT[adRashi],
        lord: RASHI_LORDS_LOCAL[adRashi],
        startDate: formatYMD(adStart),
        endDate: formatYMD(adEnd),
        startMs: adStart,
        endMs: adEnd,
        years: subDur,
      });
    }

    list.push({
      level: 'MD',
      rashi: r,
      rashiName: RASHI_NAMES_SHORT[r],
      lord,
      startDate: formatYMD(mdStart),
      endDate: formatYMD(mdEnd),
      startMs: mdStart,
      endMs: mdEnd,
      years: count,
      children,
    });
    cursorMs = mdEnd;
  }

  return list;
}
