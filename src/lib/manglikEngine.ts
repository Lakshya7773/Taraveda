import type { KundliChart } from './jyotishTypes';

export interface ManglikReferenceStatus {
  reference: 'Lagna' | 'Chandra' | 'Shukra' | 'Bhava Chalit';
  house: number;
  manglikNorth: boolean;
  manglikSouth: boolean;
}

export interface TriReferenceManglikResult {
  rawManglik: boolean;
  triggeredFrom: string[];
  effectiveDoshaLevel: 'None' | 'Low / Cancelled' | 'Moderate' | 'High';
  pariharaReasons: string[];
  regionalVariants: string[];
  borderlineLagnaAlert: string | null;
  references: ManglikReferenceStatus[];
  traditionalPanditNoteEn: string;
  traditionalPanditNoteHi: string;
}

const MANGLIK_NORTH = new Set([1, 2, 4, 7, 8, 12]);
const MANGLIK_SOUTH = new Set([1, 4, 7, 8, 12]);

function houseFrom(refRashi: number, targetRashi: number): number {
  return ((targetRashi - refRashi + 12) % 12) + 1;
}

function chalitHouseForMars(chart: KundliChart): number {
  const mars = chart.planets.Mars;
  let bestH = mars.house;
  let bestDiff = 999;
  for (const h of chart.houses) {
    const diff = Math.abs((((mars.longitude - h.cuspMid + 540) % 360) - 180));
    if (diff < bestDiff) {
      bestDiff = diff;
      bestH = h.house;
    }
  }
  return bestH;
}

/**
 * Evaluates Mangal Dosha across Udaya Lagna, Bhava Chalit (Sripati cusp),
 * Chandra Lagna (Moon), and Shukra Lagna (Venus), separating Raw Traditional
 * Status from Classical Parihara (cancellation).
 */
export function evaluateTriReferenceManglik(
  chart: KundliChart,
  partnerChart?: KundliChart
): TriReferenceManglikResult {
  const marsR = chart.planets.Mars.rashi;
  const lagnaDeg = chart.lagna.degreeInRashi;

  const hLagna = chart.planets.Mars.house;
  const hChalit = chalitHouseForMars(chart);
  const hChandra = houseFrom(chart.planets.Moon.rashi, marsR);
  const hShukra = houseFrom(chart.planets.Venus.rashi, marsR);

  const refs: Array<{ reference: ManglikReferenceStatus['reference']; house: number }> = [
    { reference: 'Lagna', house: hLagna },
    { reference: 'Chandra', house: hChandra },
    { reference: 'Shukra', house: hShukra },
    { reference: 'Bhava Chalit', house: hChalit },
  ];

  const triggeredFrom: string[] = [];
  const regionalVariants: string[] = [];
  const references: ManglikReferenceStatus[] = [];

  for (const r of refs) {
    const manglikNorth = MANGLIK_NORTH.has(r.house);
    const manglikSouth = MANGLIK_SOUTH.has(r.house);
    if (manglikNorth) {
      triggeredFrom.push(`${r.reference} (House ${r.house})`);
    }
    if (manglikNorth && !manglikSouth) {
      regionalVariants.push(
        `${r.reference} House 2: Manglik in North Indian convention; non-Manglik in South Indian convention.`
      );
    }
    references.push({
      reference: r.reference,
      house: r.house,
      manglikNorth,
      manglikSouth,
    });
  }

  const rawManglik = triggeredFrom.length > 0;

  const borderlineLagnaAlert =
    lagnaDeg <= 2.0 || lagnaDeg >= 28.0
      ? `Borderline Lagna (${lagnaDeg.toFixed(2)}°): slight birth-time variance shifts the Lagna house count.`
      : null;

  const pariharaReasons: string[] = [];
  if (rawManglik) {
    if (marsR === 0 || marsR === 7) {
      pariharaReasons.push(`Mars in own sign (${marsR === 0 ? 'Aries' : 'Scorpio'}) — BPHS exemption`);
    } else if (marsR === 9) {
      pariharaReasons.push('Mars exalted in Capricorn — classical Parihara');
    }

    const jupDiff = houseFrom(chart.planets.Jupiter.rashi, marsR);
    if ([1, 5, 7, 9].includes(jupDiff)) {
      pariharaReasons.push('Benefic Jupiter conjunction/aspect on Mars neutralizes Dosha');
    }

    if (hLagna === 2 && (marsR === 2 || marsR === 5)) {
      pariharaReasons.push('Mars in Gemini/Virgo 2nd house — classical North Indian exemption');
    }

    if (partnerChart) {
      const pRes = evaluateTriReferenceManglik(partnerChart);
      if (pRes.rawManglik) {
        pariharaReasons.push('Mutual Manglik cancellation between both partners');
      }
    }
  }

  let effectiveDoshaLevel: TriReferenceManglikResult['effectiveDoshaLevel'] = 'None';
  if (rawManglik) {
    if (pariharaReasons.length > 0) effectiveDoshaLevel = 'Low / Cancelled';
    else if (triggeredFrom.length >= 2) effectiveDoshaLevel = 'High';
    else effectiveDoshaLevel = 'Moderate';
  }

  const traditionalPanditNoteEn =
    rawManglik && pariharaReasons.length > 0
      ? `Traditional Kundlis classify this chart as Manglik via ${triggeredFrom.join(', ')}; classical Parihara rules neutralize negative effects.`
      : rawManglik
        ? `Traditional Kundlis classify this chart as Manglik via ${triggeredFrom.join(', ')}. Compare partner Manglik symmetry or practice calm communication Upayas.`
        : 'Non-Manglik across all 4 references (Lagna, Chandra, Shukra, and Bhava Chalit).';

  const traditionalPanditNoteHi =
    rawManglik && pariharaReasons.length > 0
      ? `पारंपरिक कुंडली में ${triggeredFrom.join(', ')} के कारण मांगलिक योग बनता है, किंतु शास्त्रीय परिहार नियमों से दोष शांत होता है।`
      : rawManglik
        ? `पारंपरिक कुंडली में ${triggeredFrom.join(', ')} से मांगलिक योग सक्रिय है। सहयोगी की कुंडली से मिलान एवं शांत संवाद का अभ्यास करें।`
        : 'चारों आधारों (लग्न, चंद्र, शुक्र एवं भाव चलित) से कुंडली अमांगलिक है।';

  return {
    rawManglik,
    triggeredFrom,
    effectiveDoshaLevel,
    pariharaReasons,
    regionalVariants,
    borderlineLagnaAlert,
    references,
    traditionalPanditNoteEn,
    traditionalPanditNoteHi,
  };
}
