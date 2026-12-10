import rawRules from '../../backend/rishi1/playbook_rules.json';
import type { KundliChart, PlanetId, RashiIndex, SevenPlanetId } from './jyotishTypes';
import { getCurrentTransitRashis, RASHI_LORDS } from './jyotishEngine';
import { computeSiddhanticTelemetry, type SiddhanticTelemetry } from './siddhanticEngine';
import { generateSafeUpayas, type SafeUpayaPacket } from './varshaUpayaEngine';
import { evaluateShastricCanon, type ShastricCanonPacket } from './shastricCanon';

export interface PlaybookRuleDef {
  rule_id: string;
  category: string;
  name_en: string;
  name_hi: string;
  classical_source: string;
  conditions: Record<string, unknown>;
  bhanga_conditions: string[];
  playbook_guidance_en: string;
  playbook_guidance_hi: string;
  remedy_principles: string[];
}

export interface EvaluatedRule {
  rule_id: string;
  category: string;
  name: string;
  classical_source: string;
  guidance: string;
  remedy_principles: string[];
  houses: number[];
  cancellation_reason?: string;
}

export interface TraceStep {
  step: number;
  layer: string;
  rule_ref: string;
  source_book?: string;
  citation?: string;
  finding: string;
  passed: boolean;
}

export interface Rishi1Packet {
  engine_version: string;
  convergence_score: string;
  confidence_tier: string;
  active_rules: EvaluatedRule[];
  cancelled_rules: EvaluatedRule[];
  trace_steps: TraceStep[];
  playbook_directives: string[];
  advanced_telemetry: SiddhanticTelemetry;
  safe_upaya: SafeUpayaPacket;
  shastric_canon: ShastricCanonPacket;
}

const RULES = rawRules as PlaybookRuleDef[];

const EXALT_RASHI: Partial<Record<PlanetId, RashiIndex>> = {
  Sun: 0, Moon: 1, Mars: 9, Mercury: 5, Jupiter: 3, Venus: 11, Saturn: 6,
};
const DEBIL_RASHI: Partial<Record<PlanetId, RashiIndex>> = {
  Sun: 6, Moon: 7, Mars: 3, Mercury: 11, Jupiter: 9, Venus: 5, Saturn: 0,
};

function isSeven(p: PlanetId): p is SevenPlanetId {
  return p !== 'Rahu' && p !== 'Ketu';
}

function shadbalaRatio(chart: KundliChart, planet: PlanetId): number {
  if (!isSeven(planet)) return 1.0;
  return chart.shadbala[planet].percentRequired / 100;
}

function hasNeechaBhanga(chart: KundliChart, planet: PlanetId): boolean {
  const p = chart.planets[planet];
  if (!p || DEBIL_RASHI[planet] !== p.rashi) return false;
  const debilLord = RASHI_LORDS[p.rashi];
  const exR = EXALT_RASHI[planet];
  const exaltLord = exR !== undefined ? RASHI_LORDS[exR] : null;
  const lagnaR = chart.lagna.rashi;
  const moonR = chart.planets.Moon.rashi;

  const inKendra = (tp: PlanetId | null) => {
    if (!tp) return false;
    const pr = chart.planets[tp].rashi;
    const hL = ((pr - lagnaR + 12) % 12) + 1;
    const hM = ((pr - moonR + 12) % 12) + 1;
    return [1, 4, 7, 10].includes(hL) || [1, 4, 7, 10].includes(hM);
  };
  const d9R = chart.vargas.D9.planetRashis[planet];
  return inKendra(debilLord) || inKendra(exaltLord) || EXALT_RASHI[planet] === d9R;
}

export function evaluateRishi1PlaybookClient(
  chart: KundliChart,
  lang: 'en' | 'hinglish' | 'hi' = 'en',
  targetMs: number = Date.now()
): Rishi1Packet {
  const isHi = lang === 'hi';
  const active_rules: EvaluatedRule[] = [];
  const cancelled_rules: EvaluatedRule[] = [];
  const playbook_directives: string[] = [];

  const moon = chart.planets.Moon;
  const moonR = moon.rashi;
  const lagnaR = chart.lagna.rashi;
  const transits = getCurrentTransitRashis(targetMs);

  for (const rule of RULES) {
    let triggered = false;
    let cancelled = false;
    let reason = '';
    let houses: number[] = [];

    const rid = rule.rule_id;
    const cond = rule.conditions;

    if (rid === 'YOGA_GAJAKESARI_01') {
      const jup = chart.planets.Jupiter;
      const rel = ((jup.rashi - moonR + 12) % 12) + 1;
      if ([1, 4, 7, 10].includes(rel)) {
        triggered = true;
        houses = [jup.house, moon.house];
        if (jup.combust) {
          cancelled = true;
          reason = 'Jupiter is combust.';
        } else if (jup.dignity === 'Debilitated' && !hasNeechaBhanga(chart, 'Jupiter')) {
          cancelled = true;
          reason = 'Jupiter is debilitated without Neecha Bhanga.';
        } else if ([6, 8, 12].includes(jup.house)) {
          cancelled = true;
          reason = `Jupiter sits in dusthana House ${jup.house} from Lagna.`;
        }
      }
    } else if (rid === 'YOGA_BUDHADITYA_02') {
      if (chart.planets.Sun.rashi === chart.planets.Mercury.rashi) {
        triggered = true;
        houses = [chart.planets.Sun.house];
        if (chart.planets.Sun.dignity === 'Debilitated' && !hasNeechaBhanga(chart, 'Sun')) {
          cancelled = true;
          reason = 'Sun is debilitated without Neecha Bhanga.';
        }
      }
    } else if (rid === 'YOGA_LAKSHMI_03') {
      const l9 = chart.houses[8].rashiLord;
      const l9H = chart.planets[l9].house;
      if ([1, 4, 5, 7, 9, 10].includes(l9H) && shadbalaRatio(chart, 'Venus') >= 0.95) {
        triggered = true;
        houses = [9, l9H, chart.planets.Venus.house];
        if (chart.planets.Venus.dignity === 'Debilitated' && !hasNeechaBhanga(chart, 'Venus')) {
          cancelled = true;
          reason = 'Venus is debilitated without Neecha Bhanga.';
        }
      }
    } else if (Array.isArray(cond.house_lord_linkage)) {
      const [ha, hb] = cond.house_lord_linkage as [number, number];
      const la = chart.houses[ha - 1].rashiLord;
      const lb = chart.houses[hb - 1].rashiLord;
      const pa = chart.planets[la];
      const pb = chart.planets[lb];
      if (pa.rashi === pb.rashi || Math.abs((pa.rashi - pb.rashi + 12) % 12) === 6) {
        triggered = true;
        houses = [ha, hb];
      }
    } else if (rid === 'YOGA_AMALA_06') {
      for (const ben of ['Jupiter', 'Venus', 'Mercury'] as PlanetId[]) {
        const p = chart.planets[ben];
        const hM = ((p.rashi - moonR + 12) % 12) + 1;
        if (p.house === 10 || hM === 10) {
          triggered = true;
          houses = [10];
          break;
        }
      }
    } else if (rid === 'YOGA_KARMA_10_07') {
      const l10 = chart.houses[9].rashiLord;
      const h10 = chart.planets[l10].house;
      if ([1, 4, 5, 7, 9, 10, 11].includes(h10)) {
        triggered = true;
        houses = [10, h10];
        if (chart.ashtakavarga.savByHouse[9] < 25) {
          cancelled = true;
          reason = '10th house SAV bindus below 25.';
        }
      }
    } else if (rule.category === 'mahapurusha') {
      const pid = cond.planet as PlanetId;
      const p = chart.planets[pid];
      if ([1, 4, 7, 10].includes(p.house) && (p.dignity === 'Exalted' || p.dignity === 'Own Sign')) {
        triggered = true;
        houses = [p.house];
        if (p.combust) {
          cancelled = true;
          reason = `${pid} is combust, neutralizing Mahapurusha strength.`;
        }
      }
    } else if (rid === 'YOGA_KENDRA_TRIKONA_13') {
      for (const kh of [1, 4, 7, 10]) {
        for (const th of [1, 5, 9]) {
          if (kh === th) continue;
          const lk = chart.houses[kh - 1].rashiLord;
          const lt = chart.houses[th - 1].rashiLord;
          if (chart.planets[lk].rashi === chart.planets[lt].rashi) {
            triggered = true;
            houses = [kh, th];
            break;
          }
        }
        if (triggered) break;
      }
    } else if (rule.name_en.includes('Vipareeta')) {
      const hl = cond.house_lord as number;
      const lord = chart.houses[hl - 1].rashiLord;
      const lh = chart.planets[lord].house;
      if ([6, 8, 12].includes(lh)) {
        triggered = true;
        houses = [hl, lh];
      }
    } else if (rid === 'ARISHTA_KEMADRUMA_17') {
      const offsets = new Set(
        chart.planetList
          .filter((p) => !['Sun', 'Moon', 'Rahu', 'Ketu'].includes(p.id))
          .map((p) => (p.rashi - moonR + 12) % 12)
      );
      if (!offsets.has(1) && !offsets.has(11)) {
        triggered = true;
        houses = [moon.house];
        const kendraLagna = chart.planetList.some(
          (p) => !['Moon', 'Rahu', 'Ketu'].includes(p.id) && [1, 4, 7, 10].includes(p.house)
        );
        const jupDiff = (moonR - chart.planets.Jupiter.rashi + 12) % 12;
        if (kendraLagna || [0, 4, 6, 8].includes(jupDiff)) {
          cancelled = true;
          reason = 'Kemadruma Bhanga: Planet in Kendra or Jupiter aspects Moon.';
        }
      }
    } else if (rid === 'ARISHTA_SAKATA_18') {
      const rel = ((moonR - chart.planets.Jupiter.rashi + 12) % 12) + 1;
      if ([6, 8, 12].includes(rel)) {
        triggered = true;
        houses = [moon.house, chart.planets.Jupiter.house];
        if ([1, 4, 7, 10].includes(moon.house) || ['Exalted', 'Own Sign'].includes(chart.planets.Jupiter.dignity)) {
          cancelled = true;
          reason = 'Sakata Bhanga: Moon in Kendra or Jupiter in Own/Exalted sign.';
        }
      }
    } else if (rid === 'DOSHA_MANGAL_19') {
      if ([1, 2, 4, 7, 8, 12].includes(chart.planets.Mars.house)) {
        triggered = true;
        houses = [chart.planets.Mars.house];
        if (chart.manglik.cancelled) {
          cancelled = true;
          reason = chart.manglik.reason;
        }
      }
    } else if (rid === 'TRANSIT_SADE_SATI_20') {
      const rel = ((transits.saturnRashi - moonR + 12) % 12) + 1;
      if ([12, 1, 2].includes(rel)) {
        triggered = true;
        houses = [moon.house];
        if (shadbalaRatio(chart, 'Saturn') >= 1.0 && chart.ashtakavarga.savByHouse[moon.house - 1] >= 28) {
          cancelled = true;
          reason = 'Mitigated by strong Natal Saturn Shadbala (>=100%) & SAV >= 28.';
        }
      }
    } else if (rid === 'VARGA_VARGOTTAMA_LAGNA_22') {
      if (chart.vargas.D9.lagnaRashi === lagnaR) {
        triggered = true;
        houses = [1];
      }
    } else if (rid === 'VARGA_VARGOTTAMA_MOON_23') {
      if (chart.vargas.D9.planetRashis.Moon === moonR) {
        triggered = true;
        houses = [moon.house];
      }
    } else if (rid === 'VARGA_NEECHA_BHANGA_25') {
      for (const pid of ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as PlanetId[]) {
        if (chart.planets[pid].dignity === 'Debilitated' && hasNeechaBhanga(chart, pid)) {
          triggered = true;
          houses = [chart.planets[pid].house];
          cancelled = true;
          reason = `Neecha Bhanga Raja Yoga: ${pid}'s debilitation is cancelled by Kendra/D9 dignity.`;
          break;
        }
      }
    } else if (rid === 'VARGA_D10_CAREER_26') {
      const l10 = chart.houses[9].rashiLord;
      if ([1, 4, 5, 7, 9, 10].includes(chart.vargas.D10.planetHouses[l10])) {
        triggered = true;
        houses = [10];
      }
    } else if (rule.category === 'strength') {
      const pid = cond.planet as PlanetId;
      if (shadbalaRatio(chart, pid) >= ((cond.min_shadbala_ratio as number) ?? 1.0)) {
        triggered = true;
        houses = [chart.planets[pid].house];
      }
    } else if (rule.category === 'ashtakavarga') {
      const h = cond.house as number;
      if (chart.ashtakavarga.savByHouse[h - 1] >= ((cond.min_sav_bindus as number) ?? 28)) {
        triggered = true;
        houses = [h];
      }
    } else if (rid === 'YOGA_CHANDRA_MANGALA_39') {
      const diff = (chart.planets.Mars.rashi - moonR + 12) % 12;
      if (diff === 0 || diff === 6) {
        triggered = true;
        houses = [moon.house, chart.planets.Mars.house];
      }
    }

    if (!triggered) continue;

    const item: EvaluatedRule = {
      rule_id: rule.rule_id,
      category: rule.category,
      name: isHi ? rule.name_hi : rule.name_en,
      classical_source: rule.classical_source,
      guidance: isHi ? rule.playbook_guidance_hi : rule.playbook_guidance_en,
      remedy_principles: rule.remedy_principles,
      houses: Array.from(new Set(houses)),
    };

    if (cancelled) {
      item.cancellation_reason = reason;
      cancelled_rules.push(item);
    } else {
      active_rules.push(item);
      playbook_directives.push(item.guidance);
    }
  }

  // 6-Step Siddhantic Convergence Trace
  const l10 = chart.houses[9].rashiLord;
  const l10Pos = chart.planets[l10];
  const d1Passed =
    [1, 4, 5, 7, 9, 10, 11].includes(l10Pos.house) ||
    ['Exalted', 'Own Sign', 'Friend'].includes(l10Pos.dignity);

  const adv = computeSiddhanticTelemetry(chart, lang);
  const chalitPassed =
    adv.bhavaShifts.length === 0 ||
    adv.bhavaShifts.some((s) => [1, 4, 5, 9, 10, 11].includes(s.chalitHouse));
  const triLagnaPassed = adv.triLagnaScore >= 2;

  const d10H = chart.vargas.D10.planetHouses[l10];
  const d9H = chart.vargas.D9.planetHouses[l10];
  const d60Benefics = adv.d60Summary.filter((d) => d.nature === 'Deva/Amrita').length;
  const vargaPassed =
    ([1, 4, 5, 7, 9, 10, 11].includes(d10H) || [1, 4, 5, 7, 9, 10].includes(d9H)) &&
    d60Benefics >= 4;

  const sbPct = isSeven(l10) ? chart.shadbala[l10].percentRequired : 100;
  const sav10 = chart.ashtakavarga.savByHouse[9];
  const strengthPassed = sbPct >= 100 && (sav10 >= 28 || adv.kakshyaTransitGate.gatePassed);

  const vim = chart.activeDasha;
  const yog = chart.activeYogini;
  const ch = chart.activeChara;
  const dashaHits = [
    [vim.md.lord, vim.ad.lord].includes(l10) || active_rules.length > 0,
    yog.md.lord === l10 || [vim.md.lord, vim.ad.lord].includes(yog.md.lord),
    ch.md.lord === l10 || [vim.md.lord, vim.ad.lord].includes(ch.md.lord),
  ].filter(Boolean).length;
  const dashaPassed = dashaHits >= 2;

  const trace_steps: TraceStep[] = [
    {
      step: 1,
      layer: isHi ? 'D1 लग्न व भाव प्रतिज्ञा' : 'D1 Natal Promise',
      rule_ref: 'BPHS Ch. 21',
      source_book: 'BPHS',
      citation: 'Ch. 21, V. 1',
      finding: `10th Lord ${l10} placed in House ${l10Pos.house} (${l10Pos.dignity})`,
      passed: d1Passed,
    },
    {
      step: 2,
      layer: isHi ? 'भाव चलित (श्रीपति स्पष्ट)' : 'Bhava Chalit (Sripati)',
      rule_ref: 'Sripati Bhava Madhya',
      source_book: 'Phaladeepika',
      citation: 'Bhava Madhya',
      finding:
        adv.bhavaShifts.length > 0
          ? `${adv.bhavaShifts.length} graha(s) shift house in Chalit`
          : 'All key grahas aligned between Rashi & Bhava Chalit',
      passed: chalitPassed,
    },
    {
      step: 3,
      layer: isHi ? 'सुदर्शन त्रि-लग्न पुष्टि' : 'Tri-Lagna (Sudarshana)',
      rule_ref: 'Udaya + Chandra + Surya',
      source_book: 'BPHS',
      citation: 'Sudarshana Chakra',
      finding: adv.triLagnaAgreement,
      passed: triLagnaPassed,
    },
    {
      step: 4,
      layer: isHi ? 'D9 / D10 / D60 षष्ट्यंश वर्ग' : 'D9 / D60 Vargas',
      rule_ref: 'Shodashvarga D9/D10/D60',
      source_book: 'Jaimini Sutras',
      citation: 'Shodashvarga',
      finding: `${l10} in D10 H${d10H}/D9 H${d9H} • ${d60Benefics}/9 Deva-Amrita D60`,
      passed: vargaPassed,
    },
    {
      step: 5,
      layer: isHi ? 'षड्बल एवं कक्ष्या गोचर' : 'Shadbala & Kakshya Gate',
      rule_ref: "Ashtakavarga Kakshya (3°45')",
      source_book: 'Brihat Samhita',
      citation: 'Kakshya Gochara',
      finding: `Shadbala ${sbPct}% • SAV H10 ${sav10} • ${adv.kakshyaTransitGate.activeTransit}`,
      passed: strengthPassed,
    },
    {
      step: 6,
      layer: isHi ? 'त्रि-दशा समय संरेखण' : 'Triple-Dasha Overlap',
      rule_ref: 'Vimshottari + Yogini + Chara',
      source_book: 'Prashna Marga',
      citation: 'Triple-Dasha Gate',
      finding: `${dashaHits}/3 systems aligned (${vim.md.lord}-${vim.ad.lord})`,
      passed: dashaPassed,
    },
  ];

  const passedCount = trace_steps.filter((s) => s.passed).length;
  const confidence_tier =
    passedCount >= 5
      ? isHi ? 'उच्च सिद्धांतिक संरेखण' : 'High Siddhantic Convergence'
      : passedCount >= 3
        ? isHi ? 'मध्यम संरेखण' : 'Moderate Convergence'
        : isHi ? 'धैर्य एवं समीक्षा काल' : 'Patience & Review Window';

  const safe_upaya = generateSafeUpayas(chart, vim.ad.lord, new Date().getDay(), false, lang);
  const shastric_canon = evaluateShastricCanon(chart, 'career');

  return {
    engine_version: 'Rishi-1 v3.0 Siddhantic (JPL DE440 • Lahiri)',
    convergence_score: `${passedCount}/6`,
    confidence_tier,
    active_rules,
    cancelled_rules,
    trace_steps,
    playbook_directives: playbook_directives.slice(0, 5),
    advanced_telemetry: adv,
    safe_upaya,
    shastric_canon,
  };
}
