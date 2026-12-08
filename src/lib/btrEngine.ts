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
  stream: 'STEM/Math' | 'Commerce/Finance' | 'Arts/Humanities' | 'Sports/Design';
  relocationAge12to17: 'Yes' | 'No';
  injuryOrSurgeryYear: string; // e.g. '2023' or ''
  siblingOrder: 'Eldest' | 'Middle' | 'Youngest' | 'Only Child';
}

export interface AdultBtrAnswers {
  mode: 'adult';
  careerBreakthroughYear: string; // e.g. '2018' or ''
  relocationOrPropertyYear: string; // e.g. '2021' or ''
  marriageOrPartnershipYear: string; // e.g. '2022' or ''
  healthOrTurningPointYear: string; // e.g. '2019' or ''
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
    mode: age >= 21 ? 'adult' : 'youth',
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
  const house5Lord = RASHI_LORDS[chart.houses[4].rashi];
  const house10Lord = RASHI_LORDS[chart.houses[9].rashi];
  const kpLagnaSub = chart.lagna.nakshatra.kpSubLord;

  // 1. Academic stream check (5th/10th/Lagna planetary signature)
  const streamPlanets: Record<YouthBtrAnswers['stream'], PlanetId[]> = {
    'STEM/Math': ['Mercury', 'Mars', 'Saturn', 'Rahu', 'Sun'],
    'Commerce/Finance': ['Mercury', 'Jupiter', 'Venus'],
    'Arts/Humanities': ['Moon', 'Venus', 'Jupiter', 'Ketu'],
    'Sports/Design': ['Mars', 'Venus', 'Sun'],
  };
  const targetStream = streamPlanets[answers.stream];
  let streamHits = 0;
  if (targetStream.includes(house5Lord)) streamHits++;
  if (targetStream.includes(house10Lord)) streamHits++;
  if (targetStream.includes(kpLagnaSub)) streamHits++;
  if (chart.houses[4].planets.some((p) => targetStream.includes(p))) streamHits++;
  if (chart.houses[9].planets.some((p) => targetStream.includes(p))) streamHits++;

  if (streamHits >= 2) {
    score += 18;
    reasons.push(
      `5th/10th house (${house5Lord}/${house10Lord}) & Lagna KP Sub-Lord (${kpLagnaSub}) align with ${answers.stream}.`
    );
  } else if (streamHits === 1) {
    score += 9;
    reasons.push(`Partial planetary resonance for ${answers.stream} via ${kpLagnaSub}/${house5Lord}.`);
  }

  // 2. Relocation / hostel move ages 12-17 (4th/9th/12th houses)
  const birthYear = Number(profile.dob.split('-')[0]);
  const midTeenMs = Date.UTC(birthYear + 14, 6, 1);
  const teenDasha = findActiveDashaAt(chart.dashas, midTeenMs);
  const house4 = chart.houses[3];
  const house12 = chart.houses[11];
  const relocActive =
    house4.planets.includes('Rahu') ||
    house4.planets.includes('Saturn') ||
    house12.planets.length > 0 ||
    [RASHI_LORDS[house4.rashi], RASHI_LORDS[house12.rashi], 'Rahu'].includes(teenDasha.md.lord) ||
    [RASHI_LORDS[house4.rashi], RASHI_LORDS[house12.rashi]].includes(teenDasha.ad.lord);

  if (answers.relocationAge12to17 === 'Yes' && relocActive) {
    score += 14;
    reasons.push(
      `4th/12th axis and teen Dasha (${teenDasha.md.lord}-${teenDasha.ad.lord}) corroborate school/home shift.`
    );
  } else if (answers.relocationAge12to17 === 'No' && !house4.planets.includes('Rahu')) {
    score += 10;
    reasons.push('Stable 4th-house signature matches uninterrupted schooling.');
  }

  // 3. Injury / surgery year (6th/8th/1st house & Mars/Saturn/Rahu Dasha)
  const injYear = Number(answers.injuryOrSurgeryYear);
  if (injYear >= birthYear && injYear <= birthYear + 25) {
    const injMs = Date.UTC(injYear, 6, 1);
    const injDasha = findActiveDashaAt(chart.dashas, injMs);
    const h6Lord = RASHI_LORDS[chart.houses[5].rashi];
    const h8Lord = RASHI_LORDS[chart.houses[7].rashi];
    const maleficsIn168 =
      chart.houses[0].planets.some((p) => ['Mars', 'Saturn', 'Rahu', 'Ketu'].includes(p)) ||
      chart.houses[5].planets.length > 0 ||
      chart.houses[7].planets.length > 0;
    const dashaHit = [h6Lord, h8Lord, 'Mars', 'Saturn', 'Rahu'].includes(injDasha.ad.lord);
    if (maleficsIn168 && dashaHit) {
      score += 15;
      reasons.push(
        `${injYear} ${injDasha.md.lord}-${injDasha.ad.lord} Dasha activates 6th/8th axis (${h6Lord}/${h8Lord}) matching health event.`
      );
    } else if (dashaHit || maleficsIn168) {
      score += 8;
    }
  } else {
    score += 6;
  }

  // 4. Sibling birth order (3rd = younger, 11th = elder)
  const h3Count = chart.houses[2].planets.length;
  const h11Count = chart.houses[10].planets.length;
  const marsHouse = chart.planets.Mars.house;
  let sibMatch = false;
  if (answers.siblingOrder === 'Eldest' && (h3Count > 0 || marsHouse === 3 || lagnaLord === 'Sun')) {
    sibMatch = true;
  } else if (answers.siblingOrder === 'Youngest' && (h11Count > 0 || marsHouse === 11)) {
    sibMatch = true;
  } else if (answers.siblingOrder === 'Middle' && (h3Count > 0 || h11Count > 0)) {
    sibMatch = true;
  } else if (answers.siblingOrder === 'Only Child' && h3Count === 0 && h11Count === 0) {
    sibMatch = true;
  }
  if (sibMatch) {
    score += 13;
    reasons.push(`3rd/11th house balance supports "${answers.siblingOrder}" sibling position.`);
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
  const birthYear = Number(profile.dob.split('-')[0]);

  const checkYearAxis = (
    yearStr: string,
    houseIndices: number[],
    bonusPlanets: PlanetId[],
    label: string,
    weight: number
  ) => {
    const yr = Number(yearStr);
    if (!yr || yr < birthYear || yr > birthYear + 90) {
      score += Math.round(weight * 0.4);
      return;
    }
    const ms = Date.UTC(yr, 6, 1);
    const dasha = findActiveDashaAt(chart.dashas, ms);
    const lords = houseIndices.map((idx) => RASHI_LORDS[chart.houses[idx].rashi]);
    const occupants = houseIndices.flatMap((idx) => chart.houses[idx].planets);
    const kpSub = chart.lagna.nakshatra.kpSubLord;

    const mdHit = lords.includes(dasha.md.lord) || occupants.includes(dasha.md.lord) || bonusPlanets.includes(dasha.md.lord);
    const adHit = lords.includes(dasha.ad.lord) || occupants.includes(dasha.ad.lord) || bonusPlanets.includes(dasha.ad.lord);
    const kpHit = lords.includes(kpSub) || bonusPlanets.includes(kpSub);

    if (mdHit && adHit) {
      score += weight;
      reasons.push(
        `${yr} (${dasha.md.lord}-${dasha.ad.lord}) directly activates ${label} house lords (${lords.join('/')}).`
      );
    } else if (mdHit || adHit || kpHit) {
      score += Math.round(weight * 0.65);
      reasons.push(
        `${yr} (${dasha.md.lord}-${dasha.ad.lord}) shows supporting ${label} resonance.`
      );
    }
  };

  // 1. Career breakthrough (10th & 6th house)
  checkYearAxis(
    answers.careerBreakthroughYear,
    [9, 5],
    ['Sun', 'Saturn', 'Mercury'],
    '10th/6th career',
    16
  );

  // 2. Relocation / Property (4th & 12th house)
  checkYearAxis(
    answers.relocationOrPropertyYear,
    [3, 11],
    ['Moon', 'Rahu', 'Venus'],
    '4th/12th relocation',
    15
  );

  // 3. Marriage / Partnership (7th house + Venus/Jupiter)
  checkYearAxis(
    answers.marriageOrPartnershipYear,
    [6],
    ['Venus', 'Jupiter'],
    '7th partnership',
    16
  );

  // 4. Health / Turning point (1st/6th/8th axis)
  checkYearAxis(
    answers.healthOrTurningPointYear,
    [0, 5, 7],
    ['Saturn', 'Mars', 'Ketu'],
    '1st/6th/8th turning point',
    13
  );

  return { score: Math.min(99, score), reasons };
}

/**
 * Sweeps candidate minutes across the window + explicit family candidate times,
 * returning ranked rectified minutes with transparent reasoning.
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
