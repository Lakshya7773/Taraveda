import type { KundliChart, PlanetId, RashiIndex } from './jyotishTypes';
import { RASHI_LORDS } from './jyotishEngine';
import { evaluateTriReferenceManglik, type TriReferenceManglikResult } from './manglikEngine';

export interface KootaScore {
  name: string;
  sanskrit: string;
  obtained: number;
  max: number;
  brideAttr: string;
  groomAttr: string;
  note: string;
  exceptionApplied?: boolean;
}

export interface GunMilanResult {
  totalScore: number;
  maxScore: 36;
  verdict: 'Uttam (Excellent)' | 'Madhyam (Good)' | 'Sadharana (Average)' | 'Chintaniya (Low)';
  kootas: KootaScore[];
  manglikSymmetry: {
    brideManglik: boolean;
    groomManglik: boolean;
    compatible: boolean;
    note: string;
    partnerAManglik: TriReferenceManglikResult;
    partnerBManglik: TriReferenceManglikResult;
  };
}

// Varna by Rashi (0=Ari..11=Pis): Brahmin=4 (Can,Sco,Pis), Kshatriya=3 (Ari,Leo,Sag), Vaishya=2 (Tau,Vir,Cap), Shudra=1 (Gem,Lib,Aqu)
const RASHI_VARNA: readonly number[] = [3, 2, 1, 4, 3, 2, 1, 4, 3, 2, 1, 4];
const VARNA_LABELS: Record<number, string> = {
  4: 'Brahmin',
  3: 'Kshatriya',
  2: 'Vaishya',
  1: 'Shudra',
};

// Vashya group by Rashi: 0=Chatushpada, 1=Manava, 2=Jalachara, 3=Vanachara, 4=Keeta
const RASHI_VASHYA: readonly string[] = [
  'Chatushpada', 'Chatushpada', 'Manava', 'Jalachara',
  'Vanachara', 'Manava', 'Manava', 'Keeta',
  'Manava', 'Jalachara', 'Manava', 'Jalachara',
];

// Yoni (0..26 Nakshatra -> animal + gender)
const NAK_YONI: readonly [string, 'M' | 'F'][] = [
  ['Horse', 'M'], ['Elephant', 'M'], ['Sheep', 'F'], ['Serpent', 'M'], ['Serpent', 'F'],
  ['Dog', 'F'], ['Cat', 'F'], ['Sheep', 'M'], ['Cat', 'M'], ['Rat', 'M'],
  ['Rat', 'F'], ['Cow', 'M'], ['Buffalo', 'F'], ['Tiger', 'F'], ['Buffalo', 'M'],
  ['Tiger', 'M'], ['Deer', 'F'], ['Deer', 'M'], ['Dog', 'M'], ['Monkey', 'M'],
  ['Mongoose', 'M'], ['Monkey', 'F'], ['Lion', 'F'], ['Horse', 'F'], ['Lion', 'M'],
  ['Cow', 'F'], ['Elephant', 'F'],
];

const YONI_ENEMIES: Record<string, string> = {
  Horse: 'Buffalo', Buffalo: 'Horse',
  Elephant: 'Lion', Lion: 'Elephant',
  Sheep: 'Monkey', Monkey: 'Sheep',
  Serpent: 'Mongoose', Mongoose: 'Serpent',
  Dog: 'Deer', Deer: 'Dog',
  Cat: 'Rat', Rat: 'Cat',
  Cow: 'Tiger', Tiger: 'Cow',
};

// Gana (0..26): Deva, Manushya, Rakshasa
type GanaType = 'Deva' | 'Manushya' | 'Rakshasa';
const NAK_GANA: readonly GanaType[] = [
  'Deva', 'Manushya', 'Rakshasa', 'Manushya', 'Deva', 'Manushya', 'Deva', 'Deva', 'Rakshasa',
  'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa', 'Deva', 'Rakshasa',
  'Rakshasa', 'Manushya', 'Manushya', 'Deva', 'Rakshasa', 'Rakshasa', 'Manushya', 'Manushya', 'Deva',
];

// Nadi (0..26): Adi, Madhya, Antya
type NadiType = 'Adi' | 'Madhya' | 'Antya';
const NAK_NADI: readonly NadiType[] = [
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
  'Adi', 'Madhya', 'Antya', 'Antya', 'Madhya', 'Adi', 'Adi', 'Madhya', 'Antya',
];

const PLANET_FRIENDSHIP: Record<PlanetId, { friends: PlanetId[]; neutral: PlanetId[]; enemies: PlanetId[] }> = {
  Sun: { friends: ['Moon', 'Mars', 'Jupiter'], neutral: ['Mercury'], enemies: ['Venus', 'Saturn', 'Rahu', 'Ketu'] },
  Moon: { friends: ['Sun', 'Mercury'], neutral: ['Mars', 'Jupiter', 'Venus', 'Saturn'], enemies: ['Rahu', 'Ketu'] },
  Mars: { friends: ['Sun', 'Moon', 'Jupiter'], neutral: ['Venus', 'Saturn'], enemies: ['Mercury', 'Rahu', 'Ketu'] },
  Mercury: { friends: ['Sun', 'Venus'], neutral: ['Mars', 'Jupiter', 'Saturn'], enemies: ['Moon', 'Rahu', 'Ketu'] },
  Jupiter: { friends: ['Sun', 'Moon', 'Mars'], neutral: ['Saturn'], enemies: ['Mercury', 'Venus', 'Rahu', 'Ketu'] },
  Venus: { friends: ['Mercury', 'Saturn'], neutral: ['Mars', 'Jupiter'], enemies: ['Sun', 'Moon', 'Rahu', 'Ketu'] },
  Saturn: { friends: ['Mercury', 'Venus'], neutral: ['Jupiter'], enemies: ['Sun', 'Moon', 'Mars', 'Rahu', 'Ketu'] },
  Rahu: { friends: ['Mercury', 'Venus', 'Saturn'], neutral: ['Jupiter'], enemies: ['Sun', 'Moon', 'Mars', 'Ketu'] },
  Ketu: { friends: ['Mars', 'Jupiter'], neutral: ['Venus', 'Saturn'], enemies: ['Sun', 'Moon', 'Mercury', 'Rahu'] },
};

function relation(a: PlanetId, b: PlanetId): 'friend' | 'neutral' | 'enemy' {
  if (a === b) return 'friend';
  if (PLANET_FRIENDSHIP[a].friends.includes(b)) return 'friend';
  if (PLANET_FRIENDSHIP[a].neutral.includes(b)) return 'neutral';
  return 'enemy';
}

export function computeGunMilan(brideChart: KundliChart, groomChart: KundliChart): GunMilanResult {
  const bMoon = brideChart.planets.Moon;
  const gMoon = groomChart.planets.Moon;
  const bRashi: RashiIndex = bMoon.rashi;
  const gRashi: RashiIndex = gMoon.rashi;
  const bNak = bMoon.nakshatra.index;
  const gNak = gMoon.nakshatra.index;

  const kootas: KootaScore[] = [];

  // 1. Varna (1 pt)
  const bVarna = RASHI_VARNA[bRashi];
  const gVarna = RASHI_VARNA[gRashi];
  const varnaPts = gVarna >= bVarna ? 1 : 0;
  kootas.push({
    name: 'Varna',
    sanskrit: 'वर्ण',
    obtained: varnaPts,
    max: 1,
    brideAttr: VARNA_LABELS[bVarna],
    groomAttr: VARNA_LABELS[gVarna],
    note: varnaPts === 1 ? 'Compatible spiritual & work temperament.' : 'Varna mismatch (minor weight).',
  });

  // 2. Vashya (2 pts)
  const bVashya = RASHI_VASHYA[bRashi];
  const gVashya = RASHI_VASHYA[gRashi];
  let vashyaPts = 0;
  if (bVashya === gVashya) vashyaPts = 2;
  else if (
    (bVashya === 'Manava' && (gVashya === 'Jalachara' || gVashya === 'Chatushpada')) ||
    (gVashya === 'Manava' && (bVashya === 'Jalachara' || bVashya === 'Chatushpada'))
  ) {
    vashyaPts = 1;
  } else if (bVashya !== 'Vanachara' && gVashya !== 'Vanachara') {
    vashyaPts = 1;
  }
  kootas.push({
    name: 'Vashya',
    sanskrit: 'वश्य',
    obtained: vashyaPts,
    max: 2,
    brideAttr: bVashya,
    groomAttr: gVashya,
    note: vashyaPts === 2 ? 'Strong mutual magnetic affinity.' : 'Moderate mutual adaptability.',
  });

  // 3. Tara (3 pts)
  const t1 = (((gNak - bNak + 27) % 27) % 9) + 1;
  const t2 = (((bNak - gNak + 27) % 27) % 9) + 1;
  const badTaras = [3, 5, 7];
  const ok1 = !badTaras.includes(t1);
  const ok2 = !badTaras.includes(t2);
  const taraPts = ok1 && ok2 ? 3 : ok1 || ok2 ? 1.5 : 0;
  kootas.push({
    name: 'Tara',
    sanskrit: 'तारा',
    obtained: taraPts,
    max: 3,
    brideAttr: bMoon.nakshatra.name,
    groomAttr: gMoon.nakshatra.name,
    note: taraPts === 3 ? 'Auspicious Tara Bala from both sides.' : 'Mixed Tara rhythm; check Dasha alignment.',
  });

  // 4. Yoni (4 pts)
  const [bAnimal] = NAK_YONI[bNak];
  const [gAnimal] = NAK_YONI[gNak];
  let yoniPts = 2;
  if (bAnimal === gAnimal) yoniPts = 4;
  else if (YONI_ENEMIES[bAnimal] === gAnimal) yoniPts = 0;
  else if (
    (['Cow', 'Buffalo', 'Sheep'].includes(bAnimal) && ['Cow', 'Buffalo', 'Sheep'].includes(gAnimal)) ||
    (['Horse', 'Deer'].includes(bAnimal) && ['Horse', 'Deer'].includes(gAnimal))
  ) {
    yoniPts = 3;
  }
  kootas.push({
    name: 'Yoni',
    sanskrit: 'योनि',
    obtained: yoniPts,
    max: 4,
    brideAttr: bAnimal,
    groomAttr: gAnimal,
    note: yoniPts >= 3 ? 'Harmonious physical & emotional intimacy.' : yoniPts === 0 ? 'Opposing Yoni instincts.' : 'Balanced Yoni compatibility.',
  });

  // 5. Graha Maitri (5 pts)
  const bLord = RASHI_LORDS[bRashi];
  const gLord = RASHI_LORDS[gRashi];
  const r1 = relation(bLord, gLord);
  const r2 = relation(gLord, bLord);
  let maitriPts = 0;
  if (r1 === 'friend' && r2 === 'friend') maitriPts = 5;
  else if ((r1 === 'friend' && r2 === 'neutral') || (r2 === 'friend' && r1 === 'neutral')) maitriPts = 4;
  else if (r1 === 'neutral' && r2 === 'neutral') maitriPts = 3;
  else if ((r1 === 'friend' && r2 === 'enemy') || (r2 === 'friend' && r1 === 'enemy')) maitriPts = 1;
  else if ((r1 === 'neutral' && r2 === 'enemy') || (r2 === 'neutral' && r1 === 'enemy')) maitriPts = 0.5;
  kootas.push({
    name: 'Graha Maitri',
    sanskrit: 'ग्रह मैत्री',
    obtained: maitriPts,
    max: 5,
    brideAttr: bLord,
    groomAttr: gLord,
    note: maitriPts >= 4 ? 'Strong mental & intellectual friendship.' : 'Requires conscious communication.',
  });

  // 6. Gana (6 pts)
  const bGana = NAK_GANA[bNak];
  const gGana = NAK_GANA[gNak];
  let ganaPts = 0;
  if (bGana === gGana) ganaPts = 6;
  else if ((bGana === 'Deva' && gGana === 'Manushya') || (gGana === 'Deva' && bGana === 'Manushya')) ganaPts = 5;
  else if (bGana === 'Rakshasa' || gGana === 'Rakshasa') ganaPts = bGana === 'Manushya' || gGana === 'Manushya' ? 1 : 0;
  kootas.push({
    name: 'Gana',
    sanskrit: 'गण',
    obtained: ganaPts,
    max: 6,
    brideAttr: bGana,
    groomAttr: gGana,
    note: ganaPts >= 5 ? 'Aligned daily temperament and values.' : 'Contrasting temperament styles.',
  });

  // 7. Bhakoot (7 pts) + Exceptions
  const bToG = ((gRashi - bRashi + 12) % 12) + 1;
  const gToB = ((bRashi - gRashi + 12) % 12) + 1;
  const badBhakoot = [2, 12, 5, 9, 6, 8];
  let bhakootPts = 7;
  let bhakootException = false;
  let bhakootNote = 'Prosperous Rashi axis (1-7, 3-11, or 4-10).';

  if (badBhakoot.includes(bToG) && bRashi !== gRashi) {
    // Classical exceptions: same Rashi lord or mutual friends
    if (bLord === gLord || (r1 === 'friend' && r2 === 'friend')) {
      bhakootPts = 7;
      bhakootException = true;
      bhakootNote = `Bhakoot ${bToG}-${gToB} Dosha cancelled due to Moon Rashi lord friendship (${bLord}/${gLord}).`;
    } else {
      bhakootPts = 0;
      bhakootNote = `Bhakoot ${bToG}-${gToB} axis requires patience around finances/family.`;
    }
  }
  kootas.push({
    name: 'Bhakoot',
    sanskrit: 'भकूट',
    obtained: bhakootPts,
    max: 7,
    brideAttr: `${bMoon.rashiName.split(' ')[0]}`,
    groomAttr: `${gMoon.rashiName.split(' ')[0]}`,
    note: bhakootNote,
    exceptionApplied: bhakootException,
  });

  // 8. Nadi (8 pts) + Exceptions
  const bNadi = NAK_NADI[bNak];
  const gNadi = NAK_NADI[gNak];
  let nadiPts = bNadi !== gNadi ? 8 : 0;
  let nadiException = false;
  let nadiNote = nadiPts === 8 ? 'Distinct Nadis support vitality and progeny.' : 'Same Nadi detected.';

  if (bNadi === gNadi) {
    // Classical Nadi Dosha exceptions:
    // 1. Same Rashi, different Nakshatra
    // 2. Same Nakshatra, different Pada
    // 3. Same or mutually friendly Moon Rashi lords
    const sameRashiDiffNak = bRashi === gRashi && bNak !== gNak;
    const sameNakDiffPada = bNak === gNak && bMoon.nakshatra.pada !== gMoon.nakshatra.pada;
    const friendlyLords = bLord === gLord || (r1 === 'friend' && r2 === 'friend');
    if (sameRashiDiffNak || sameNakDiffPada || friendlyLords) {
      nadiPts = 8;
      nadiException = true;
      nadiNote = sameRashiDiffNak
        ? 'Nadi Dosha cancelled: Same Rashi with different Nakshatras.'
        : sameNakDiffPada
          ? 'Nadi Dosha cancelled: Same Nakshatra with different Padas.'
          : `Nadi Dosha Parihara: Friendly Moon Rashi lords (${bLord}/${gLord}).`;
    }
  }
  kootas.push({
    name: 'Nadi',
    sanskrit: 'नाड़ी',
    obtained: nadiPts,
    max: 8,
    brideAttr: bNadi,
    groomAttr: gNadi,
    note: nadiNote,
    exceptionApplied: nadiException,
  });

  const totalScore = kootas.reduce((acc, k) => acc + k.obtained, 0);
  let verdict: GunMilanResult['verdict'] = 'Chintaniya (Low)';
  if (totalScore >= 28) verdict = 'Uttam (Excellent)';
  else if (totalScore >= 21) verdict = 'Madhyam (Good)';
  else if (totalScore >= 18) verdict = 'Sadharana (Average)';

  const partnerAManglik = evaluateTriReferenceManglik(brideChart, groomChart);
  const partnerBManglik = evaluateTriReferenceManglik(groomChart, brideChart);
  const bManglik = partnerAManglik.effectiveDoshaLevel === 'High' || partnerAManglik.effectiveDoshaLevel === 'Moderate';
  const gManglik = partnerBManglik.effectiveDoshaLevel === 'High' || partnerBManglik.effectiveDoshaLevel === 'Moderate';
  const manglikCompatible = bManglik === gManglik || (!bManglik && !gManglik);

  return {
    totalScore,
    maxScore: 36,
    verdict,
    kootas,
    manglikSymmetry: {
      brideManglik: bManglik,
      groomManglik: gManglik,
      compatible: manglikCompatible,
      partnerAManglik,
      partnerBManglik,
      note: manglikCompatible
        ? partnerAManglik.rawManglik && partnerBManglik.rawManglik
          ? 'Both charts trigger Raw Manglik — Mutual Manglik Parihara applies.'
          : partnerAManglik.rawManglik || partnerBManglik.rawManglik
            ? 'Raw Manglik detected in traditional reference; Classical Parihara neutralizes the Dosha.'
            : 'Non-Manglik across Lagna, Chandra, Shukra, and Bhava Chalit.'
        : 'Asymmetric Kuja Dosha: one partner is uncancelled Manglik; review 7th-lord strength & Parihara.',
    },
  };
}
