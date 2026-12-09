import type {
  BirthProfile,
  CandidateTime,
  ChartConfig,
  KundliChart,
  PlanetId,
} from './jyotishTypes';
import { computeKundliChart, findActiveDashaAt, RASHI_LORDS, RASHI_NAMES } from './jyotishEngine';

export interface CandidateDiffItem {
  candidate: CandidateTime;
  chart: KundliChart;
  lagnaRashi: string;
  lagnaNakshatraPada: string;
  planetHouseMap: Record<PlanetId, number>;
}

export interface CandidateDiffSummary {
  items: CandidateDiffItem[];
  lagnaChanges: boolean;
  padaChanges: boolean;
  shiftedPlanets: PlanetId[];
}

export interface YouthBtrAnswers {
  mode: 'youth';
  subjectStyle: 'STEM/Logic' | 'Creative/Arts' | 'Sports/Action' | 'Business/Organizing';
  familyPosition: 'Eldest child' | 'Have older sibling' | 'Youngest of 3+' | 'Only child';
  pressureReaction: 'Calm checklist' | 'Last-minute burst' | 'Quiet overthinker' | 'Highly competitive';
  recentShift: 'School/city/hostel move' | 'Health/fracture/glasses' | 'New sport/serious goal' | 'Steady at home';
}

export interface AdultBtrAnswers {
  mode: 'adult';
  careerPattern: 'Smooth early start' | 'Mid-20s switch/delay' | 'Self-started/business' | 'Currently building';
  livingLocation: 'Same birth city' | 'Moved within India' | 'Moved abroad / frequent travel' | 'Multiple relocations';
  moneyHabit: 'Cautious saver' | 'Growth reinvestor' | 'Burst earner/spender';
  stressResponse: 'Take charge head-on' | 'Analyze quietly first' | 'Talk through with trusted circle';
}

export type BtrAnswers = YouthBtrAnswers | AdultBtrAnswers;

export interface BtrCandidateScore {
  time: string; // HH:mm
  sourceLabel: string;
  score: number; // 0..100
  lagnaRashi: string;
  lagnaDms: string;
  lagnaPada: string;
  reasons: string[];
}

export interface BtrResult {
  mode: 'youth' | 'adult';
  age: number;
  winningTime: string;
  winningScore: number;
  topCandidates: BtrCandidateScore[];
  summaryReason: string;
}

export function detectBtrMode(dob: string, currentYear: number): { mode: 'youth' | 'adult'; age: number } {
  const birthYear = Number(dob.split('-')[0]);
  const age = Math.max(0, currentYear - birthYear);
  return {
    mode: age >= 18 ? 'adult' : 'youth',
    age,
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(totalMins: number): string {
  const norm = ((totalMins % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Compares up to 3 candidate birth times side-by-side.
 */
export function compareCandidateTimes(
  profile: BirthProfile,
  candidates: CandidateTime[],
  config: ChartConfig
): CandidateDiffSummary {
  const valid = candidates.filter((c) => /^\d{2}:\d{2}$/.test(c.time));
  const items: CandidateDiffItem[] = valid.map((c) => {
    const chart = computeKundliChart(profile, config, Date.now(), c.time);
    const planetHouseMap = {} as Record<PlanetId, number>;
    for (const p of chart.planetList) {
      planetHouseMap[p.id] = p.house;
    }
    return {
      candidate: c,
      chart,
      lagnaRashi: chart.lagna.rashiName,
      lagnaNakshatraPada: `${chart.lagna.nakshatra.name} P${chart.lagna.nakshatra.pada}`,
      planetHouseMap,
    };
  });

  if (items.length <= 1) {
    return { items, lagnaChanges: false, padaChanges: false, shiftedPlanets: [] };
  }

  const firstLagna = items[0].lagnaRashi;
  const firstPada = items[0].lagnaNakshatraPada;
  const lagnaChanges = items.some((i) => i.lagnaRashi !== firstLagna);
  const padaChanges = items.some((i) => i.lagnaNakshatraPada !== firstPada);

  const planetIds: PlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
  const shiftedPlanets = planetIds.filter((pid) => {
    const h0 = items[0].planetHouseMap[pid];
    return items.some((it) => it.planetHouseMap[pid] !== h0);
  });

  return { items, lagnaChanges, padaChanges, shiftedPlanets };
}

function scoreYouthChart(
  chart: KundliChart,
  profile: BirthProfile,
  answers: YouthBtrAnswers
): { score: number; reasons: string[] } {
  let score = 40;
  const reasons: string[] = [];

  const lagnaLord = chart.lagna.rashiLord;
  const h3Lord = RASHI_LORDS[chart.houses[2].rashi];
  const h4Lord = RASHI_LORDS[chart.houses[3].rashi];
  const h5Lord = RASHI_LORDS[chart.houses[4].rashi];
  const h10Lord = RASHI_LORDS[chart.houses[9].rashi];
  const h12Lord = RASHI_LORDS[chart.houses[11].rashi];
  const kpLagnaSub = chart.lagna.nakshatra.kpSubLord;

  // 1. Favorite Subject & Thinking Style (1st, 5th, 10th lords + Lagna KP Sub-Lord)
  const subjectSignatures: Record<YouthBtrAnswers['subjectStyle'], PlanetId[]> = {
    'STEM/Logic': ['Mercury', 'Saturn', 'Mars', 'Rahu'],
    'Creative/Arts': ['Venus', 'Moon', 'Jupiter'],
    'Sports/Action': ['Mars', 'Sun', 'Rahu'],
    'Business/Organizing': ['Mercury', 'Jupiter', 'Venus', 'Saturn'],
  };
  const targetSubj = subjectSignatures[answers.subjectStyle];
  const subjHits = [lagnaLord, h5Lord, h10Lord, kpLagnaSub].filter((p) => targetSubj.includes(p)).length;
  if (subjHits >= 2) {
    score += 16;
    reasons.push(
      `Your ${chart.lagna.rashiName.split(' ')[0]} rising sign (${lagnaLord}) and 5th-house lord (${h5Lord}) strongly match "${answers.subjectStyle}".`
    );
  } else if (subjHits === 1) {
    score += 9;
    reasons.push(`Lagna KP Sub-Lord (${kpLagnaSub}) and 5th-house rhythm support "${answers.subjectStyle}".`);
  }

  // 2. Family Position & Siblings (3rd = younger siblings, 11th = elder siblings)
  const h3Count = chart.houses[2].planets.length;
  const h11Count = chart.houses[10].planets.length;
  const marsHouse = chart.planets.Mars.house;
  let sibMatch = false;
  if (answers.familyPosition === 'Eldest child' && (h3Count > 0 || marsHouse === 3 || lagnaLord === 'Sun' || h3Lord === 'Mars')) {
    sibMatch = true;
  } else if (answers.familyPosition === 'Have older sibling' && (h11Count > 0 || marsHouse === 11 || h3Lord === 'Jupiter')) {
    sibMatch = true;
  } else if (answers.familyPosition === 'Youngest of 3+' && (h11Count > 0 || h3Count > 0)) {
    sibMatch = true;
  } else if (answers.familyPosition === 'Only child' && h3Count === 0 && h11Count === 0) {
    sibMatch = true;
  }
  if (sibMatch) {
    score += 14;
    reasons.push(`3rd/11th sibling-house balance aligns with "${answers.familyPosition}".`);
  }

  // 3. Pre-Exam / Pressure Reaction (1st house + Moon + Lagna Lord temperament)
  const pressureSignatures: Record<YouthBtrAnswers['pressureReaction'], PlanetId[]> = {
    'Calm checklist': ['Jupiter', 'Saturn', 'Mercury'],
    'Last-minute burst': ['Mars', 'Rahu', 'Sun'],
    'Quiet overthinker': ['Moon', 'Ketu', 'Saturn'],
    'Highly competitive': ['Mars', 'Sun', 'Jupiter'],
  };
  const targetPress = pressureSignatures[answers.pressureReaction];
  const pressHits = [lagnaLord, kpLagnaSub, chart.planets.Moon.nakshatra.lord].filter((p) => targetPress.includes(p)).length;
  if (pressHits >= 1) {
    score += pressHits >= 2 ? 15 : 9;
    reasons.push(`Rising temperament (${lagnaLord} / ${kpLagnaSub}) reflects "${answers.pressureReaction}" under pressure.`);
  }

  // 4. Biggest Recent Shift (4th/12th/1st/10th + Active Antardasha)
  const birthYear = Number(profile.dob.split('-')[0]);
  const recentMs = Date.UTC(Math.max(birthYear + 10, new Date().getUTCFullYear() - 1), 6, 1);
  const activeDasha = findActiveDashaAt(chart.dashas, recentMs);
  const adLord = activeDasha.ad.lord;
  let shiftMatch = false;
  if (answers.recentShift === 'School/city/hostel move' && ([h4Lord, h12Lord, 'Rahu', 'Moon'].includes(adLord) || chart.houses[11].planets.length > 0)) {
    shiftMatch = true;
  } else if (answers.recentShift === 'Health/fracture/glasses' && (['Mars', 'Saturn', 'Rahu', 'Ketu'].includes(adLord) || chart.houses[5].planets.length > 0)) {
    shiftMatch = true;
  } else if (answers.recentShift === 'New sport/serious goal' && ([lagnaLord, h10Lord, 'Mars', 'Sun'].includes(adLord))) {
    shiftMatch = true;
  } else if (answers.recentShift === 'Steady at home' && [h4Lord, 'Jupiter', 'Venus'].includes(adLord)) {
    shiftMatch = true;
  }
  if (shiftMatch) {
    score += 14;
    reasons.push(`Active ${activeDasha.md.lord}–${adLord} Antardasha activates the 4th/12th/10th axis for "${answers.recentShift}".`);
  }

  return { score: Math.min(99, score), reasons };
}

function scoreAdultChart(
  chart: KundliChart,
  profile: BirthProfile,
  answers: AdultBtrAnswers
): { score: number; reasons: string[] } {
  let score = 40;
  const reasons: string[] = [];

  const lagnaLord = chart.lagna.rashiLord;
  const h4Lord = RASHI_LORDS[chart.houses[3].rashi];
  const h10Lord = RASHI_LORDS[chart.houses[9].rashi];
  const h12Lord = RASHI_LORDS[chart.houses[11].rashi];
  const kpLagnaSub = chart.lagna.nakshatra.kpSubLord;
  const birthYear = Number(profile.dob.split('-')[0]);
  const careerAgeMs = Date.UTC(birthYear + 23, 6, 1);
  const careerDasha = findActiveDashaAt(chart.dashas, careerAgeMs);

  // 1. Career / Income Start Pattern (10th & 1st lords + early-20s Antardasha)
  const careerMatch =
    (answers.careerPattern === 'Smooth early start' && (['Jupiter', 'Sun', 'Mercury', 'Venus'].includes(h10Lord) || [h10Lord, lagnaLord].includes(careerDasha.ad.lord))) ||
    (answers.careerPattern === 'Mid-20s switch/delay' && (['Saturn', 'Rahu', 'Ketu'].includes(h10Lord) || ['Saturn', 'Rahu'].includes(careerDasha.ad.lord) || chart.houses[9].planets.includes('Saturn'))) ||
    (answers.careerPattern === 'Self-started/business' && (['Mars', 'Mercury', 'Rahu', 'Sun'].includes(h10Lord) || chart.houses[9].planets.length > 0)) ||
    (answers.careerPattern === 'Currently building' && ([lagnaLord, h10Lord, 'Saturn', 'Mercury'].includes(kpLagnaSub)));

  if (careerMatch) {
    score += 16;
    reasons.push(
      `10th-house lord (${h10Lord}) and ${careerDasha.md.lord}–${careerDasha.ad.lord} career cycle match "${answers.careerPattern}".`
    );
  }

  // 2. Living Location vs. Birthplace (4th & 12th house lords + Rahu/Moon)
  const h12Count = chart.houses[11].planets.length;
  const locMatch =
    (answers.livingLocation === 'Same birth city' && h12Count === 0 && ['Venus', 'Jupiter', 'Saturn'].includes(h4Lord)) ||
    (answers.livingLocation === 'Moved within India' && (['Moon', 'Mercury', 'Mars'].includes(h4Lord) || chart.houses[3].planets.length > 0)) ||
    (answers.livingLocation === 'Moved abroad / frequent travel' && (h12Count > 0 || ['Rahu', 'Moon', 'Jupiter'].includes(h12Lord))) ||
    (answers.livingLocation === 'Multiple relocations' && (chart.houses[3].planets.includes('Rahu') || chart.houses[11].planets.length > 0 || h4Lord === 'Moon'));

  if (locMatch) {
    score += 15;
    reasons.push(`4th/12th residence axis (${h4Lord}/${h12Lord}) matches "${answers.livingLocation}".`);
  }

  // 3. Money & Decision Habit (2nd/11th/5th lords + Lagna KP Sub-Lord)
  const h2Lord = RASHI_LORDS[chart.houses[1].rashi];
  const h11Lord = RASHI_LORDS[chart.houses[10].rashi];
  const moneySignatures: Record<AdultBtrAnswers['moneyHabit'], PlanetId[]> = {
    'Cautious saver': ['Saturn', 'Venus', 'Moon'],
    'Growth reinvestor': ['Jupiter', 'Mercury', 'Sun'],
    'Burst earner/spender': ['Mars', 'Rahu', 'Ketu'],
  };
  const moneyHits = [h2Lord, h11Lord, kpLagnaSub].filter((p) => moneySignatures[answers.moneyHabit].includes(p)).length;
  if (moneyHits >= 1) {
    score += moneyHits >= 2 ? 15 : 10;
    reasons.push(`2nd/11th wealth lords (${h2Lord}/${h11Lord}) reflect "${answers.moneyHabit}".`);
  }

  // 4. Core Stress Response (1st house lord + Lagna Rashi + Moon)
  const stressSignatures: Record<AdultBtrAnswers['stressResponse'], PlanetId[]> = {
    'Take charge head-on': ['Mars', 'Sun', 'Saturn'],
    'Analyze quietly first': ['Mercury', 'Saturn', 'Ketu'],
    'Talk through with trusted circle': ['Moon', 'Jupiter', 'Venus'],
  };
  const stressHits = [lagnaLord, kpLagnaSub, chart.planets.Moon.rashiLord].filter((p) => stressSignatures[answers.stressResponse].includes(p)).length;
  if (stressHits >= 1) {
    score += stressHits >= 2 ? 13 : 8;
    reasons.push(`${chart.lagna.rashiName.split(' ')[0]} Lagna (${lagnaLord}) aligns with "${answers.stressResponse}".`);
  }

  return { score: Math.min(99, score), reasons };
}

/**
 * Sweeps candidate minutes across the window + explicit family candidate times,
 * returning ranked rectified minutes with transparent plain-language reasoning.
 */
export function runBirthTimeRectification(
  profile: BirthProfile,
  answers: BtrAnswers,
  config: ChartConfig,
  sweepWindowMinutes = 30
): BtrResult {
  const { mode, age } = detectBtrMode(profile.dob, new Date().getFullYear());
  const baseMins = timeToMinutes(profile.tob);

  const candidateMap = new Map<string, string>(); // HH:mm -> label
  candidateMap.set(profile.tob, 'Primary Input');

  if (profile.candidateTimes) {
    for (const c of profile.candidateTimes) {
      if (/^\d{2}:\d{2}$/.test(c.time)) {
        candidateMap.set(c.time, c.label);
      }
    }
  }

  // Deterministic 3-minute sweep across ±sweepWindowMinutes
  for (let delta = -sweepWindowMinutes; delta <= sweepWindowMinutes; delta += 3) {
    const t = minutesToTime(baseMins + delta);
    if (!candidateMap.has(t)) {
      const sign = delta > 0 ? `+${delta}m` : `${delta}m`;
      candidateMap.set(t, `Sweep (${sign})`);
    }
  }

  const scored: BtrCandidateScore[] = [];
  for (const [timeStr, sourceLabel] of candidateMap.entries()) {
    const chart = computeKundliChart(profile, config, Date.now(), timeStr);
    const res =
      answers.mode === 'youth'
        ? scoreYouthChart(chart, profile, answers)
        : scoreAdultChart(chart, profile, answers);

    // Slight deterministic preference for exact family candidate times on tie
    const tieBoost = sourceLabel.startsWith('Sweep') ? 0 : 1;

    scored.push({
      time: timeStr,
      sourceLabel,
      score: Math.min(99, res.score + tieBoost),
      lagnaRashi: RASHI_NAMES[chart.lagna.rashi],
      lagnaDms: chart.lagna.dms,
      lagnaPada: `${chart.lagna.nakshatra.name} P${chart.lagna.nakshatra.pada}`,
      reasons:
        res.reasons.length > 0
          ? res.reasons
          : [`${chart.lagna.rashiName} Lagna with KP Sub-Lord ${chart.lagna.nakshatra.kpSubLord}.`],
    });
  }

  scored.sort((a, b) => b.score - a.score || a.time.localeCompare(b.time));

  const winner = scored[0];
  return {
    mode,
    age,
    winningTime: winner.time,
    winningScore: winner.score,
    topCandidates: scored.slice(0, 5),
    summaryReason: winner.reasons.join(' '),
  };
}
