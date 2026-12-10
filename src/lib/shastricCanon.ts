import type { KundliChart, PlanetId, RashiIndex, SevenPlanetId } from './jyotishTypes';
import { getCurrentTransitRashis, RASHI_LORDS } from './jyotishEngine';

export interface ThreePillarsResult {
  domain: 'career' | 'marriage' | 'wealth' | 'health' | 'education';
  house: number;
  bhavaOk: boolean;
  bhavesha: PlanetId;
  bhaveshaOk: boolean;
  karaka: PlanetId;
  karakaOk: boolean;
  alignedCount: number;
  grahaDrishti: PlanetId[];
  rashiDrishti: PlanetId[];
  karakoBhavaNashayaTriggered: boolean;
  lineage: string[];
}

export interface GrahaAvasthaEntry {
  planet: PlanetId;
  baladiAvastha: 'Bala' | 'Kumara' | 'Yuva' | 'Vriddha' | 'Mrita';
  vakri: boolean;
  combust: boolean;
  inGrahaYuddha: boolean;
}

export interface ShastricCanonPacket {
  threePillars: ThreePillarsResult;
  grahaAvasthas: GrahaAvasthaEntry[];
  grahaYuddhaPairs: string[];
  doubleTransitActive: boolean;
  prashnaTarabala: string;
  prashnaFavorable: boolean;
  badges: string[];
  scripturalLineage: string[];
}

const DOMAIN_SPEC: Record<
  ThreePillarsResult['domain'],
  { house: number; karakas: PlanetId[]; lineage: string[] }
> = {
  career: { house: 10, karakas: ['Sun', 'Saturn', 'Mercury'], lineage: ['BPHS Ch. 21', 'Saravali'] },
  marriage: { house: 7, karakas: ['Venus', 'Jupiter'], lineage: ['BPHS Ch. 18', 'Brihat Jataka'] },
  wealth: { house: 2, karakas: ['Jupiter'], lineage: ['BPHS Ch. 13', 'Phaladeepika'] },
  health: { house: 6, karakas: ['Sun', 'Mars'], lineage: ['BPHS Ch. 17', 'Saravali'] },
  education: { house: 5, karakas: ['Mercury', 'Jupiter'], lineage: ['Uttara Kalamrita', 'BPHS Ch. 16'] },
};

const BALADI_ODD = ['Bala', 'Kumara', 'Yuva', 'Vriddha', 'Mrita'] as const;
const BALADI_EVEN = ['Mrita', 'Vriddha', 'Yuva', 'Kumara', 'Bala'] as const;

const COMBUST_THRESHOLDS: Partial<Record<PlanetId, number>> = {
  Moon: 12,
  Mars: 17,
  Mercury: 14,
  Jupiter: 11,
  Venus: 10,
  Saturn: 15,
};

const TARABALA_NAMES = [
  'Janma', 'Sampat', 'Vipat', 'Kshema', 'Pratyak', 'Sadhaka', 'Naidhana', 'Mitra', 'Atimitra',
] as const;

function circDist(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

function grahaAspects(planet: PlanetId, fromRashi: number): number[] {
  const set = new Set<number>([(fromRashi + 6) % 12]);
  if (planet === 'Mars') {
    set.add((fromRashi + 3) % 12);
    set.add((fromRashi + 7) % 12);
  } else if (planet === 'Jupiter') {
    set.add((fromRashi + 4) % 12);
    set.add((fromRashi + 8) % 12);
  } else if (planet === 'Saturn') {
    set.add((fromRashi + 2) % 12);
    set.add((fromRashi + 9) % 12);
  }
  return Array.from(set);
}

function jaiminiRashiDrishti(fromRashi: number): number[] {
  const mod = fromRashi % 3;
  if (mod === 0) return [1, 4, 7, 10].filter((r) => (r - fromRashi + 12) % 12 !== 1);
  if (mod === 1) return [0, 3, 6, 9].filter((r) => (fromRashi - r + 12) % 12 !== 1);
  return [2, 5, 8, 11].filter((r) => r !== fromRashi);
}

export function evaluateShastricCanon(
  chart: KundliChart,
  domain: ThreePillarsResult['domain'] = 'career',
  nowMs: number = Date.now()
): ShastricCanonPacket {
  const spec = DOMAIN_SPEC[domain];
  const targetRashi = ((chart.lagna.rashi + spec.house - 1) % 12) as RashiIndex;
  const lord = RASHI_LORDS[targetRashi];
  const benefics: PlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon'];

  const occupants = chart.houses[spec.house - 1].planets;
  const grahaDrishti = chart.planetList
    .filter((p) => grahaAspects(p.id, p.rashi).includes(targetRashi))
    .map((p) => p.id);
  const rashiDrishti = chart.planetList
    .filter((p) => jaiminiRashiDrishti(p.rashi).includes(targetRashi))
    .map((p) => p.id);

  const bhavaOk =
    occupants.length > 0 || [...occupants, ...grahaDrishti].some((p) => benefics.includes(p));

  const lordPos = chart.planets[lord];
  const d9Retained = chart.vargas.D9.planetRashis[lord] === lordPos.rashi;
  const bhaveshaOk =
    ['Exalted', 'Own Sign', 'Moolatrikona', 'Friend'].includes(lordPos.dignity) || d9Retained;

  const karaka = spec.karakas[0];
  const karakaPos = chart.planets[karaka];
  const karakoBhavaNashayaTriggered =
    karakaPos.house === spec.house && (domain === 'marriage' || domain === 'wealth');
  const karakaSb =
    karaka !== 'Rahu' && karaka !== 'Ketu'
      ? chart.shadbala[karaka as SevenPlanetId].percentRequired
      : 100;
  const karakaOk =
    (karakaSb >= 95 || ['Exalted', 'Own Sign', 'Friend'].includes(karakaPos.dignity)) &&
    !karakoBhavaNashayaTriggered;

  const alignedCount = [bhavaOk, bhaveshaOk, karakaOk].filter(Boolean).length;

  // Graha Avasthas + Combustion + Graha Yuddha (within 1 deg)
  const taraGrahas: PlanetId[] = ['Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  const grahaYuddhaPairs: string[] = [];
  for (let i = 0; i < taraGrahas.length; i++) {
    for (let j = i + 1; j < taraGrahas.length; j++) {
      const p1 = taraGrahas[i];
      const p2 = taraGrahas[j];
      if (circDist(chart.planets[p1].longitude, chart.planets[p2].longitude) <= 1.0) {
        grahaYuddhaPairs.push(`${p1}–${p2}`);
      }
    }
  }

  const sunLon = chart.planets.Sun.longitude;
  const badges: string[] = [];
  if (grahaYuddhaPairs.length > 0) {
    badges.push(`Graha Yuddha: ${grahaYuddhaPairs.join(', ')}`);
  }

  const grahaAvasthas: GrahaAvasthaEntry[] = chart.planetList.map((p) => {
    const bracket = Math.min(4, Math.floor(p.degreeInRashi / 6));
    const isOdd = p.rashi % 2 === 0;
    const baladiAvastha = isOdd ? BALADI_ODD[bracket] : BALADI_EVEN[bracket];
    const vakri = p.retrograde && p.id !== 'Rahu' && p.id !== 'Ketu';
    const thresh = COMBUST_THRESHOLDS[p.id];
    const combust = p.combust || (thresh !== undefined && circDist(p.longitude, sunLon) <= thresh);

    if (baladiAvastha === 'Yuva' && ['Jupiter', 'Saturn', 'Mercury', 'Venus', 'Sun'].includes(p.id)) {
      badges.push(`${p.id}: Yuva Avastha • Full Strength`);
    }
    if (vakri) badges.push(`${p.id}: Vakri (Inner Intensity)`);
    if (combust) badges.push(`${p.id}: Astangata (Combust)`);

    return {
      planet: p.id,
      baladiAvastha,
      vakri,
      combust,
      inGrahaYuddha: grahaYuddhaPairs.some((pair) => pair.includes(p.id)),
    };
  });

  // Guru-Shani Double Transit
  const transits = getCurrentTransitRashis(nowMs);
  const jupSet = new Set([transits.jupiterRashi, ...grahaAspects('Jupiter', transits.jupiterRashi)]);
  const satSet = new Set([transits.saturnRashi, ...grahaAspects('Saturn', transits.saturnRashi)]);
  const doubleTransitActive =
    (jupSet.has(targetRashi) || jupSet.has(lordPos.rashi)) &&
    (satSet.has(targetRashi) || satSet.has(lordPos.rashi));
  if (doubleTransitActive) {
    badges.unshift('Double Transit Active');
  }

  // Prashna Marga Tarabala
  const ist = new Date(nowMs + 5.5 * 3600_000);
  const dayOfYear = Math.floor((nowMs - Date.UTC(ist.getUTCFullYear(), 0, 0)) / 86400_000);
  const queryNak = (dayOfYear + Math.floor(ist.getUTCHours() / 6)) % 27;
  const taraIdx = (queryNak - chart.planets.Moon.nakshatra.index + 27) % 9;
  const prashnaTarabala = TARABALA_NAMES[taraIdx];
  const prashnaFavorable = ['Sampat', 'Kshema', 'Sadhaka', 'Mitra', 'Atimitra'].includes(prashnaTarabala);
  if (prashnaFavorable) {
    badges.push(`Prashna Tarabala: ${prashnaTarabala}`);
  }

  return {
    threePillars: {
      domain,
      house: spec.house,
      bhavaOk,
      bhavesha: lord,
      bhaveshaOk,
      karaka,
      karakaOk,
      alignedCount,
      grahaDrishti,
      rashiDrishti,
      karakoBhavaNashayaTriggered,
      lineage: spec.lineage,
    },
    grahaAvasthas,
    grahaYuddhaPairs,
    doubleTransitActive,
    prashnaTarabala,
    prashnaFavorable,
    badges: badges.slice(0, 6),
    scripturalLineage: Array.from(
      new Set([...spec.lineage, 'Brihat Jataka', 'Uttara Kalamrita', 'Prashna Marga'])
    ),
  };
}
