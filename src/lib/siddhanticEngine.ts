import type { KundliChart, PlanetId, RashiIndex, SevenPlanetId } from './jyotishTypes';
import { getCurrentTransitRashis, RASHI_LORDS, RASHI_NAMES } from './jyotishEngine';

export interface CriticalDegreeFlag {
  planet: PlanetId;
  tag: 'Gandanta' | 'Mrityu Bhaga' | 'Vargottama' | 'Pushkara Navamsa';
  effect: string;
}

export interface BhavaShiftItem {
  planet: PlanetId;
  rashiHouse: number;
  chalitHouse: number;
  note: string;
}

export interface JaiminiMarkers {
  atmakaraka: PlanetId;
  amatyakaraka: PlanetId;
  darakaraka: PlanetId;
  karakamshaLagna: string;
  arudhaLagna: string;
  upapadaLagna: string;
  darapadaA7: string;
  rajyapadaA10: string;
  nadiLinks: string[];
}

export interface KakshyaSlot {
  index: number;
  lord: string;
  active: boolean;
  bindu: boolean;
}

export interface KakshyaBar {
  planet: 'Jupiter' | 'Saturn' | 'Rahu' | 'Ketu';
  rashi: string;
  kakshyaLord: string;
  kakshyaIndex: number;
  binduPresent: boolean;
  bavScore: number;
  savScore: number;
  gatePassed: boolean;
  slots: KakshyaSlot[];
}

export interface KakshyaTransitGate {
  activeTransit: string;
  bavScore: number;
  savScore: number;
  gatePassed: boolean;
}

export interface D60DeityEntry {
  planet: PlanetId;
  shashtiamsaIndex: number;
  deity: string;
  nature: 'Deva/Amrita' | 'Ghora/Rakshasa';
}

export interface SiddhanticTelemetry {
  triLagnaScore: number;
  triLagnaAgreement: string;
  criticalDegrees: CriticalDegreeFlag[];
  bhavaShifts: BhavaShiftItem[];
  jaiminiMarkers: JaiminiMarkers;
  kakshyaTransitGate: KakshyaTransitGate;
  kakshyaBars: KakshyaBar[];
  d60Summary: D60DeityEntry[];
}

const KAKSHYA_LORDS = ['Saturn', 'Jupiter', 'Mars', 'Sun', 'Venus', 'Mercury', 'Moon', 'Lagna'] as const;

const MRITYU_BHAGA: Record<PlanetId, number[]> = {
  Sun: [20, 9, 12, 6, 8, 24, 16, 17, 22, 2, 3, 23],
  Moon: [26, 12, 13, 25, 24, 11, 26, 14, 13, 25, 5, 12],
  Mars: [19, 28, 25, 23, 29, 28, 14, 21, 2, 15, 11, 6],
  Mercury: [15, 14, 13, 12, 8, 18, 20, 10, 21, 22, 7, 5],
  Jupiter: [19, 29, 12, 27, 6, 4, 13, 10, 17, 11, 15, 28],
  Venus: [28, 15, 11, 17, 10, 13, 4, 6, 27, 12, 29, 19],
  Saturn: [10, 4, 7, 9, 12, 16, 3, 18, 28, 14, 13, 15],
  Rahu: [14, 13, 12, 11, 24, 23, 22, 21, 10, 20, 18, 8],
  Ketu: [8, 18, 20, 10, 21, 22, 23, 24, 11, 12, 13, 14],
};

const PUSHKARA_NAVAMSAS: Record<number, [number, number]> = {
  0: [7, 9], 4: [7, 9], 8: [7, 9],
  1: [3, 5], 5: [3, 5], 9: [3, 5],
  2: [6, 8], 6: [6, 8], 10: [6, 8],
  3: [1, 3], 7: [1, 3], 11: [1, 3],
};

const BENEFIC_D60_INDICES = new Set([
  0, 1, 2, 3, 4, 5, 12, 13, 14, 17, 18, 19, 20, 22, 24, 25,
  26, 27, 28, 36, 37, 38, 41, 45, 46, 47, 48, 52, 53, 54, 56, 57,
]);

const BENEFIC_D60_NAMES = [
  'Deva', 'Amrita', 'Chandra', 'Indu', 'Kinnara', 'Sudha',
  'Brahma', 'Vishnu', 'Shiva', 'Kuber', 'Lakshmi', 'Saraswati',
];
const CHALLENGING_D60_NAMES = [
  'Ghora', 'Rakshasa', 'Kalagni', 'Bhrashta', 'Kula-Nashana', 'Visha',
  'Dagdha', 'Mrityu', 'Asura', 'Pret', 'Yama', 'Utpata',
];

function computeTriLagna(chart: KundliChart): { score: number; label: string } {
  const udayaR = chart.lagna.rashi;
  const chandraR = chart.planets.Moon.rashi;
  const suryaR = chart.planets.Sun.rashi;
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];

  const supports = (refR: RashiIndex): boolean => {
    const l10 = RASHI_LORDS[((refR + 9) % 12) as RashiIndex];
    const l9 = RASHI_LORDS[((refR + 8) % 12) as RashiIndex];
    const h10 = ((chart.planets[l10].rashi - refR + 12) % 12) + 1;
    const h9 = ((chart.planets[l9].rashi - refR + 12) % 12) + 1;
    const beneficKendra = benefics.some((b) => {
      const h = ((chart.planets[b].rashi - refR + 12) % 12) + 1;
      return [1, 4, 7, 10, 11].includes(h);
    });
    return [1, 4, 5, 7, 9, 10, 11].includes(h10) || [1, 4, 5, 9, 10, 11].includes(h9) || beneficKendra;
  };

  const u = supports(udayaR);
  const c = supports(chandraR);
  const s = supports(suryaR);
  const score = [u, c, s].filter(Boolean).length;
  const names: string[] = [];
  if (u) names.push('Udaya');
  if (c) names.push('Chandra');
  if (s) names.push('Surya');
  return {
    score,
    label: `${score}/3 (${names.length ? names.join(' + ') : 'Pending'})`,
  };
}

function computeChalitAndDegrees(chart: KundliChart, isHi: boolean): {
  bhavaShifts: BhavaShiftItem[];
  criticalDegrees: CriticalDegreeFlag[];
} {
  const bhavaShifts: BhavaShiftItem[] = [];
  const criticalDegrees: CriticalDegreeFlag[] = [];
  const d9Map = chart.vargas.D9.planetRashis;

  for (const p of chart.planetList) {
    // Compare Whole-Sign house vs Sripati cusp midpoint house
    let chalitHouse = p.house;
    let bestDiff = 999;
    for (const h of chart.houses) {
      const diff = Math.abs((((p.longitude - h.cuspMid + 540) % 360) - 180));
      if (diff < bestDiff) {
        bestDiff = diff;
        chalitHouse = h.house;
      }
    }
    if (chalitHouse !== p.house) {
      bhavaShifts.push({
        planet: p.id,
        rashiHouse: p.house,
        chalitHouse,
        note: isHi
          ? `भाव चलित में ${chalitHouse}वें भाव का फल सक्रिय`
          : `Results manifest via House ${chalitHouse} in Bhava Chalit`,
      });
    }

    const deg = p.degreeInRashi;
    const isGandanta =
      ([3, 7, 11].includes(p.rashi) && deg >= 26.6667) ||
      ([4, 8, 0].includes(p.rashi) && deg <= 3.3333);
    if (isGandanta) {
      criticalDegrees.push({
        planet: p.id,
        tag: 'Gandanta',
        effect: isHi
          ? 'जल-अग्नि संधि (गंडांत) — गहन कर्म परिवर्तन एवं सजगता आवश्यक'
          : 'Water-fire junction — intense karmic sensitivity requiring mindfulness',
      });
    }

    if (Math.abs(deg - MRITYU_BHAGA[p.id][p.rashi]) <= 0.6) {
      criticalDegrees.push({
        planet: p.id,
        tag: 'Mrityu Bhaga',
        effect: isHi
          ? 'मृत्यु भाग अंश — जल्दबाजी से बचें और स्थिर निर्णय लें'
          : 'Fateful critical degree — avoid impulsive risks; favor steady discipline',
      });
    }

    if (d9Map[p.id] === p.rashi) {
      criticalDegrees.push({
        planet: p.id,
        tag: 'Vargottama',
        effect: isHi
          ? 'वर्गोत्तम बल — डी1 और डी9 में समान राशि से स्थिर परिणाम'
          : 'Same sign in D1 & D9 — amplified stability and strength',
      });
    }

    const navPada = Math.floor(deg / (30 / 9)) + 1;
    if (PUSHKARA_NAVAMSAS[p.rashi]?.includes(navPada)) {
      criticalDegrees.push({
        planet: p.id,
        tag: 'Pushkara Navamsa',
        effect: isHi
          ? 'पुष्कर नवांश — उच्च सहनशीलता, संरक्षण और शुभ कृपा'
          : 'Nourishing degree — high resilience, protection, and grace',
      });
    }
  }

  return { bhavaShifts, criticalDegrees: criticalDegrees.slice(0, 8) };
}

function arudhaPada(chart: KundliChart, houseNum: number): string {
  const houseR = ((chart.lagna.rashi + houseNum - 1) % 12) as RashiIndex;
  const lord = RASHI_LORDS[houseR];
  const lordR = chart.planets[lord].rashi;
  const dist = (lordR - houseR + 12) % 12;
  let pada = (lordR + dist) % 12;
  if ((pada - houseR + 12) % 12 === 0 || (pada - houseR + 12) % 12 === 6) {
    pada = (pada + 9) % 12;
  }
  return RASHI_NAMES[pada as RashiIndex].split(' ')[0];
}

function computeJaimini(chart: KundliChart): JaiminiMarkers {
  const ak = chart.charaKarakas.find((k) => k.karaka === 'AK')?.planet ?? 'Sun';
  const amk = chart.charaKarakas.find((k) => k.karaka === 'AmK')?.planet ?? 'Moon';
  const dk = chart.charaKarakas.find((k) => k.karaka === 'DK')?.planet ?? 'Venus';
  const akD9 = chart.vargas.D9.planetRashis[ak] ?? chart.planets[ak].rashi;

  const satR = chart.planets.Saturn.rashi;
  const nadiLinks: string[] = [];
  for (const partner of ['Jupiter', 'Mercury', 'Venus', 'Rahu', 'Ketu'] as PlanetId[]) {
    const diff = (chart.planets[partner].rashi - satR + 12) % 12;
    if ([0, 4, 8].includes(diff)) {
      nadiLinks.push(`Saturn–${partner} (1/5/9 Nadi)`);
    }
  }

  return {
    atmakaraka: ak,
    amatyakaraka: amk,
    darakaraka: dk,
    karakamshaLagna: RASHI_NAMES[akD9].split(' ')[0],
    arudhaLagna: arudhaPada(chart, 1),
    upapadaLagna: arudhaPada(chart, 12),
    darapadaA7: arudhaPada(chart, 7),
    rajyapadaA10: arudhaPada(chart, 10),
    nadiLinks: nadiLinks.slice(0, 3),
  };
}

function computeKakshya(chart: KundliChart, isHi: boolean): {
  gate: KakshyaTransitGate;
  bars: KakshyaBar[];
} {
  const transits = getCurrentTransitRashis(Date.now());
  const bars: KakshyaBar[] = [];
  let gate: KakshyaTransitGate = {
    activeTransit: '',
    bavScore: 4,
    savScore: 28,
    gatePassed: false,
  };

  for (const tp of ['Jupiter', 'Saturn', 'Rahu', 'Ketu'] as const) {
    const rashiIdx =
      tp === 'Jupiter'
        ? transits.jupiterRashi
        : tp === 'Saturn'
          ? transits.saturnRashi
          : chart.planets[tp].rashi;
    const deg = chart.planets[tp].degreeInRashi;
    const kakshyaIndex = Math.min(7, Math.floor(deg / 3.75));
    const kakshyaLord = KAKSHYA_LORDS[kakshyaIndex];

    const bavKey: SevenPlanetId = tp === 'Rahu' || tp === 'Ketu' ? 'Saturn' : tp;
    const bavScore = chart.ashtakavarga.bav[bavKey][rashiIdx];
    const savScore = chart.ashtakavarga.sav[rashiIdx];

    const slots: KakshyaSlot[] = KAKSHYA_LORDS.map((lord, sIdx) => {
      const refR = lord === 'Lagna' ? chart.lagna.rashi : chart.planets[lord as PlanetId].rashi;
      const diff = ((rashiIdx - refR + 12) % 12) + 1;
      const bindu = [1, 2, 3, 4, 5, 7, 9, 10, 11].includes(diff) && (bavScore >= 4 || sIdx % 2 === 0);
      return { index: sIdx, lord, active: sIdx === kakshyaIndex, bindu };
    });

    const binduPresent = slots[kakshyaIndex].bindu;
    const gatePassed = binduPresent && bavScore >= 4 && savScore >= 28;
    const rashiShort = RASHI_NAMES[rashiIdx].split(' ')[0];

    bars.push({
      planet: tp,
      rashi: rashiShort,
      kakshyaLord,
      kakshyaIndex,
      binduPresent,
      bavScore,
      savScore,
      gatePassed,
      slots,
    });

    if (tp === 'Jupiter') {
      const statusTxt = isHi
        ? binduPresent ? 'बिंदु सक्रिय' : 'बिंदु प्रतीक्षारत'
        : binduPresent ? 'Bindu Present' : 'Bindu Pending';
      gate = {
        activeTransit: `Jupiter in ${rashiShort} (Kakshya: ${kakshyaLord} — ${statusTxt})`,
        bavScore,
        savScore,
        gatePassed,
      };
    }
  }

  return { gate, bars };
}

function computeD60(chart: KundliChart): D60DeityEntry[] {
  return chart.planetList.map((p) => {
    const idx = Math.min(59, Math.floor(p.degreeInRashi * 2));
    const isBenefic = BENEFIC_D60_INDICES.has(idx) || idx % 2 === 0;
    const deity = isBenefic
      ? BENEFIC_D60_NAMES[idx % BENEFIC_D60_NAMES.length]
      : CHALLENGING_D60_NAMES[idx % CHALLENGING_D60_NAMES.length];
    return {
      planet: p.id,
      shashtiamsaIndex: idx + 1,
      deity,
      nature: isBenefic ? 'Deva/Amrita' : 'Ghora/Rakshasa',
    };
  });
}

export function computeSiddhanticTelemetry(chart: KundliChart, lang: 'en' | 'hinglish' | 'hi' = 'en'): SiddhanticTelemetry {
  const isHi = lang === 'hi';
  const tri = computeTriLagna(chart);
  const { bhavaShifts, criticalDegrees } = computeChalitAndDegrees(chart, isHi);
  const jaiminiMarkers = computeJaimini(chart);
  const { gate, bars } = computeKakshya(chart, isHi);
  const d60Summary = computeD60(chart);

  return {
    triLagnaScore: tri.score,
    triLagnaAgreement: tri.label,
    criticalDegrees,
    bhavaShifts,
    jaiminiMarkers,
    kakshyaTransitGate: gate,
    kakshyaBars: bars,
    d60Summary,
  };
}
