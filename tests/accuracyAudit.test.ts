import { describe, expect, it } from 'vitest';
import { computeDeltaTSeconds, computeKundliChart, normalizeDeg } from '../src/lib/jyotishEngine';
import { runBirthTimeRectification, compareCandidateTimes } from '../src/lib/btrEngine';
import { computeGunMilan } from '../src/lib/gunMilanEngine';
import { generatePlainLanguageBlueprint } from '../src/lib/plainLanguageNarrator';
import { evaluateRishi1PlaybookClient } from '../src/lib/rishi1Playbook';
import {
  applyDeshaKalaPatraFilter,
  computeTajikaVarshaphala,
  generateSafeUpayas,
} from '../src/lib/varshaUpayaEngine';
import { generateFullKundliPdf } from '../src/lib/pdfExport';
import { evaluateRishiQuery } from '../src/lib/rishiEngine';
import { analyzeImageFrameQuality, validatePalmPose } from '../src/lib/samudrika/captureQualityGate';
import { extractPalmFeatures } from '../src/lib/samudrika/featureExtractor';
import { evaluateSamudrikaShastra } from '../src/lib/samudrika/samudrikaEvaluator';
import {
  evaluateDayTimeline,
  evaluateMonthTimeline,
  evaluateRangeTimeline,
  evaluateWeekTimeline,
} from '../src/lib/timelineEngine';
import type { BirthProfile, ChartConfig, SevenPlanetId, VargaId } from '../src/lib/jyotishTypes';

const DEFAULT_CFG: ChartConfig = {
  ayanamsa: 'LAHIRI',
  nodeMode: 'TRUE',
  houseSystem: 'WHOLE_SIGN',
  topocentric: true,
};

const SRIPATI_CFG: ChartConfig = {
  ayanamsa: 'LAHIRI',
  nodeMode: 'MEAN',
  houseSystem: 'SRIPATI',
  topocentric: true,
};

function arcSecDiff(a: number, b: number): number {
  let d = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  if (d > 180) d = 360 - d;
  return d * 3600;
}

const REFERENCE_CHARTS: {
  label: string;
  profile: BirthProfile;
  de440Ref: Record<SevenPlanetId, number>;
}[] = [
  {
    label: 'Chart 1: J2000.0 Epoch (Ujjain)',
    profile: {
      id: 'ref_ujjain_2000',
      name: 'Ujjain J2000',
      gender: 'male',
      dob: '2000-01-01',
      tob: '17:30',
      city: { name: 'Ujjain', state: 'Madhya Pradesh', lat: 23.1765, lon: 75.7885, tzOffset: 5.5 },
      createdAt: 0,
    },
    de440Ref: {
      Sun: 256.515695,
      Moon: 199.4705343,
      Mercury: 248.0360584,
      Venus: 217.7125653,
      Mars: 304.1100773,
      Jupiter: 1.3998621,
      Saturn: 16.5424381,
    },
  },
  {
    label: 'Chart 2: New Delhi (1990-05-15 06:15 IST)',
    profile: {
      id: 'ref_delhi_1990',
      name: 'Delhi 1990',
      gender: 'female',
      dob: '1990-05-15',
      tob: '06:15',
      city: { name: 'New Delhi', state: 'Delhi', lat: 28.6139, lon: 77.2090, tzOffset: 5.5 },
      createdAt: 0,
    },
    de440Ref: {
      Sun: 30.2182697,
      Moon: 267.669395,
      Mercury: 14.3513479,
      Venus: 348.5580255,
      Mars: 324.2598854,
      Jupiter: 75.7274067,
      Saturn: 271.5313741,
    },
  },
  {
    label: 'Chart 3: Nathdwara, Rajasthan (1997-06-09 14:20 IST)',
    profile: {
      id: 'ref_nathdwara_1997',
      name: 'Nathdwara 1997',
      gender: 'male',
      dob: '1997-06-09',
      tob: '14:20',
      city: { name: 'Nathdwara', state: 'Rajasthan', lat: 24.9277, lon: 73.8165, tzOffset: 5.5 },
      createdAt: 0,
    },
    de440Ref: {
      Sun: 54.7397136,
      Moon: 102.7457302,
      Mercury: 36.8677096,
      Venus: 72.5244876,
      Mars: 152.0946778,
      Jupiter: 298.1193082,
      Saturn: 354.2300858,
    },
  },
  {
    label: 'Chart 4: Chennai, South India (1985-11-28 22:45 IST)',
    profile: {
      id: 'ref_chennai_1985',
      name: 'Chennai 1985',
      gender: 'female',
      dob: '1985-11-28',
      tob: '22:45',
      city: { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lon: 80.2707, tzOffset: 5.5 },
      createdAt: 0,
    },
    de440Ref: {
      Sun: 222.7649395,
      Moon: 55.7459578,
      Mercury: 223.2313932,
      Venus: 210.2825029,
      Mars: 176.3828198,
      Jupiter: 288.3063314,
      Saturn: 217.7262904,
    },
  },
  {
    label: 'Chart 5: Guwahati, East India (2008-03-19 04:10 IST)',
    profile: {
      id: 'ref_guwahati_2008',
      name: 'Guwahati 2008',
      gender: 'male',
      dob: '2008-03-19',
      tob: '04:10',
      city: { name: 'Guwahati', state: 'Assam', lat: 26.1445, lon: 91.7362, tzOffset: 5.5 },
      createdAt: 0,
    },
    de440Ref: {
      Sun: 334.7364534,
      Moon: 121.267608,
      Mercury: 311.7299682,
      Venus: 313.432564,
      Mars: 71.2351446,
      Jupiter: 264.4898392,
      Saturn: 129.3844256,
    },
  },
];

describe('Phase 1: Astronomical & Jyotish Accuracy Audit', () => {
  for (const item of REFERENCE_CHARTS) {
    it(`${item.label} matches JPL DE440 Lahiri within < 1.0 arc-second & satisfies all invariants`, () => {
      const chart = computeKundliChart(item.profile, DEFAULT_CFG, Date.UTC(2026, 0, 1));
      const planets: SevenPlanetId[] = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'];

      for (const pid of planets) {
        const diffSec = arcSecDiff(chart.planets[pid].geocentricLongitude, item.de440Ref[pid]);
        expect(diffSec).toBeLessThan(1.0);
        expect(chart.planets[pid].dms).toMatch(/^\d{2}°\d{2}'\d{2}"$/);
      }

      // Topocentric Lunar parallax delta
      expect(chart.topocentricApplied).toBe(true);
      const moonParallaxArcMin =
        arcSecDiff(chart.planets.Moon.longitude, chart.planets.Moon.geocentricLongitude) / 60;
      expect(moonParallaxArcMin).toBeGreaterThan(0.05);
      expect(moonParallaxArcMin).toBeLessThan(65);

      // Shodashvarga D1-D60
      const vargaIds = Object.keys(chart.vargas) as VargaId[];
      expect(vargaIds.length).toBe(16);
      for (const vid of vargaIds) {
        expect(chart.vargas[vid].lagnaRashi).toBeGreaterThanOrEqual(0);
        expect(chart.vargas[vid].lagnaRashi).toBeLessThanOrEqual(11);
      }

      // SAV total = 337
      expect(chart.ashtakavarga.totalSav).toBe(337);

      // Shadbala finite & positive
      for (const pid of planets) {
        const sb = chart.shadbala[pid];
        expect(Number.isFinite(sb.totalVirupas)).toBe(true);
        expect(sb.totalVirupas).toBeGreaterThan(0);
        expect(Number.isFinite(sb.totalRupas)).toBe(true);
      }

      // Jaimini Chara Karakas strictly descending by degreeInRashi
      expect(chart.charaKarakas.length).toBe(7);
      for (let i = 0; i < 6; i++) {
        expect(chart.charaKarakas[i].degreeInRashi).toBeGreaterThanOrEqual(
          chart.charaKarakas[i + 1].degreeInRashi
        );
      }

      // Triple-Dasha spans
      const vimTotalYears = chart.dashas.reduce((acc, d) => acc + d.years, 0);
      expect(vimTotalYears).toBeCloseTo(120.0, 5);
      const yogCycleYears = chart.yoginiDashas.slice(0, 8).reduce((acc, d) => acc + d.years, 0);
      expect(yogCycleYears).toBeCloseTo(36.0, 5);
      expect(chart.charaDashas.length).toBe(12);
    });
  }

  it('verifies Sripati Bhava cusps, Delta-T continuity (1985-2008), and Moon Nakshatra boundary on Delhi 1990', () => {
    const delhi = computeKundliChart(REFERENCE_CHARTS[1].profile, DEFAULT_CFG);
    expect(['Uttara Ashadha', 'Shravana']).toContain(delhi.planets.Moon.nakshatra.name);

    const nathdwaraSripati = computeKundliChart(REFERENCE_CHARTS[2].profile, SRIPATI_CFG);
    expect(nathdwaraSripati.houses.length).toBe(12);
    expect(nathdwaraSripati.houses[0].dms).toMatch(/^\d{2}°\d{2}'\d{2}"$/);

    const dt1985 = computeDeltaTSeconds(1985.9);
    const dt2008 = computeDeltaTSeconds(2008.2);
    expect(dt1985).toBeGreaterThan(50);
    expect(dt2008).toBeGreaterThan(dt1985);
  });

  it('verifies Multi-Candidate BTR determinism for Adult (29) and Teen (16) profiles', () => {
    const curYear = new Date().getFullYear();
    const makeProfile = (age: number): BirthProfile => ({
      id: `btr_${age}`,
      name: `Native_${age}`,
      gender: 'male',
      dob: `${curYear - age}-08-15`,
      tob: '09:15',
      city: { name: 'Nathdwara', state: 'Rajasthan', lat: 24.9288, lon: 73.8162, tzOffset: 5.5 },
      candidateTimes: [
        { id: 'c1', label: 'Mom', time: '09:15' },
        { id: 'c2', label: 'Dadi', time: '09:30' },
        { id: 'c3', label: 'Birth Certificate', time: '10:30' },
      ],
      sweepWindowMinutes: 30,
      createdAt: 0,
    });

    const adultP = makeProfile(29);
    const teenP = makeProfile(16);

    const diff = compareCandidateTimes(adultP, adultP.candidateTimes!, DEFAULT_CFG);
    expect(diff.items.length).toBe(3);

    const a1 = runBirthTimeRectification(
      adultP,
      {
        mode: 'adult',
        careerPattern: 'Smooth early start',
        livingLocation: 'Moved within India',
        moneyHabit: 'Growth reinvestor',
        stressResponse: 'Analyze quietly first',
      },
      DEFAULT_CFG,
      30
    );
    const a2 = runBirthTimeRectification(
      adultP,
      {
        mode: 'adult',
        careerPattern: 'Smooth early start',
        livingLocation: 'Moved within India',
        moneyHabit: 'Growth reinvestor',
        stressResponse: 'Analyze quietly first',
      },
      DEFAULT_CFG,
      30
    );
    expect(JSON.stringify(a1)).toBe(JSON.stringify(a2));
    expect(a1.mode).toBe('adult');

    const t1 = runBirthTimeRectification(
      teenP,
      {
        mode: 'youth',
        subjectStyle: 'STEM/Logic',
        familyPosition: 'Eldest child',
        pressureReaction: 'Calm checklist',
        recentShift: 'School/city/hostel move',
      },
      DEFAULT_CFG,
      30
    );
    expect(t1.mode).toBe('youth');
  });

  it('verifies 36-Point Ashta Koota Gun Milan bounds and Nadi/Bhakoot exception handling', () => {
    const c1 = computeKundliChart(REFERENCE_CHARTS[1].profile, DEFAULT_CFG);
    const c2 = computeKundliChart(REFERENCE_CHARTS[2].profile, DEFAULT_CFG);
    const gm = computeGunMilan(c1, c2);
    expect(gm.kootas.length).toBe(8);
    expect(gm.totalScore).toBeGreaterThanOrEqual(0);
    expect(gm.totalScore).toBeLessThanOrEqual(36);
    expect(gm.manglikSymmetry.partnerAManglik.references.length).toBe(4);
    expect(gm.manglikSymmetry.partnerBManglik.references.length).toBe(4);
    expect(gm.manglikSymmetry.partnerAManglik.traditionalPanditNoteHi).toMatch(/[\u0900-\u097F]/);
  });

  it('generates deterministic English, Hinglish, and Hindi plain-language blueprints and multi-date calendar transitions', () => {
    const profile = REFERENCE_CHARTS[2].profile; // Nathdwara 1997
    const chart = computeKundliChart(profile, DEFAULT_CFG, Date.UTC(2026, 5, 1));

    const en = generatePlainLanguageBlueprint(profile, chart, 'en', Date.UTC(2026, 5, 1));
    const hi = generatePlainLanguageBlueprint(profile, chart, 'hi', Date.UTC(2026, 5, 1));
    const hg = generatePlainLanguageBlueprint(profile, chart, 'hinglish', Date.UTC(2026, 5, 1));

    expect(en.pillars.length).toBe(5);
    expect(hi.pillars.length).toBe(5);
    expect(hg.pillars.length).toBe(5);
    expect(en.currentChapter.practicalActions.length).toBe(3);
    expect(hi.personalityHeadline).toMatch(/[\u0900-\u097F]/); // Devanagari Hindi

    const day = evaluateDayTimeline('2026-12-08', profile, chart, 'en');
    expect(day.astronomicalProof).toContain('DE440 Moon');
    expect(evaluateWeekTimeline('2026-12-08', profile, chart, 'en').length).toBe(7);

    const month = evaluateMonthTimeline(2026, 11, profile, chart, 'en');
    expect(month.cells.length).toBe(31);

    const chapters = evaluateRangeTimeline('2027-01-01', '2027-12-31', profile, chart, 'en');
    expect(chapters.length).toBeGreaterThanOrEqual(2); // At least 2 PD/transit chapters in 1 year
  });

  it('computes Rishi-1 v3.0 Siddhantic 6/6 convergence, Tri-Lagna, Jaimini Arudha, D60, and Kakshya bars', () => {
    const chart = computeKundliChart(REFERENCE_CHARTS[2].profile, DEFAULT_CFG, Date.UTC(2026, 5, 1));
    const pkt = evaluateRishi1PlaybookClient(chart, 'en');
    expect(pkt.engine_version).toContain('v3.0 Siddhantic');
    expect(pkt.convergence_score).toMatch(/^\d\/6$/);
    expect(pkt.trace_steps.length).toBe(6);
    expect(pkt.advanced_telemetry.triLagnaAgreement).toContain('/3');
    expect(pkt.advanced_telemetry.jaiminiMarkers.atmakaraka).toBeTruthy();
    expect(pkt.advanced_telemetry.kakshyaBars.length).toBe(4);
    expect(pkt.advanced_telemetry.d60Summary.length).toBe(9);
    expect(pkt.safe_upaya.trustBadge).toBe('Classical Upaya • Zero Commercial Upsells');
    expect(pkt.shastric_canon.threePillars.house).toBe(10);
    expect(pkt.shastric_canon.scripturalLineage.length).toBeGreaterThanOrEqual(3);
  });

  it('computes Tajika Varshaphala Muntha, Desha-Kala-Patra, and Dusthana Upaya gemstone blocking', () => {
    const profile = REFERENCE_CHARTS[2].profile; // Nathdwara 1997
    const chart = computeKundliChart(profile, DEFAULT_CFG, Date.UTC(2026, 5, 1));
    const varsha = computeTajikaVarshaphala(profile, chart, 2026, 'en');
    expect(varsha.completedYears).toBe(29);
    expect(varsha.munthaHouse).toBeGreaterThanOrEqual(1);
    expect(varsha.munthaHouse).toBeLessThanOrEqual(12);

    const dkp = applyDeshaKalaPatraFilter(7, { ageYears: 32, maritalStatus: 'married', occupationType: 'business' }, 'en');
    expect(dkp).toContain('client contracts');

    // Block gemstone amplification for 8th lord of this Lagna
    const h8Lord = chart.houses[7].rashiLord;
    const upaya = generateSafeUpayas(chart, h8Lord, 4, true, 'en');
    expect(upaya.gemstoneBlocked).toBe(true);
    expect(upaya.horaWindow.windowLabel).toContain('Post-Bhadra');

    // Verify 100% offline binary PDF dossier export
    const pkt = evaluateRishi1PlaybookClient(chart, 'en');
    const pdf = generateFullKundliPdf(profile, chart, pkt);
    const pdfText = new TextDecoder().decode(pdf.bytes);
    expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
    expect(pdfText).toContain('%%EOF');
    expect(pdfText).toContain('TARAVEDA - JANAM KUNDLI DOSSIER');
    expect(pdfText).toContain('SAV = 337');

    // Verify Conversational Rishi-1 outputs zero raw degrees or jargon in main body
    const rishiEn = evaluateRishiQuery('When will my career grow?', profile, chart, 'en');
    const rishiHi = evaluateRishiQuery('मेरा करियर कैसा रहेगा?', profile, chart, 'hi');
    expect(rishiEn.text).not.toContain('°');
    expect(rishiEn.text).not.toMatch(/\b(Vargottama|Dusthana|Maraka|Bhanga|Muntha|Rupas|bindus)\b/i);
    expect(rishiHi.text).not.toContain('°');
  });

  it('evaluates Samudrika capture quality gate, canonical normalization, and ±2% noise reproducibility', () => {
    // Frame quality rejection on dark frame
    const dark = new Uint8ClampedArray(32 * 32 * 4).fill(20);
    const fq = analyzeImageFrameQuality(dark, 32, 32);
    expect(fq.lightingOk).toBe(false);

    // Valid open palm landmarks
    const pts = new Array(21).fill(null).map(() => ({ x: 0.5, y: 0.5, z: 0 }));
    pts[0] = { x: 0.5, y: 0.82, z: 0 };
    pts[2] = { x: 0.33, y: 0.65, z: 0 };
    pts[4] = { x: 0.22, y: 0.5, z: 0 };
    pts[5] = { x: 0.41, y: 0.54, z: 0 };
    pts[6] = { x: 0.4, y: 0.41, z: 0 };
    pts[8] = { x: 0.38, y: 0.21, z: 0 };
    pts[9] = { x: 0.49, y: 0.52, z: 0 };
    pts[10] = { x: 0.49, y: 0.37, z: 0 };
    pts[12] = { x: 0.49, y: 0.16, z: 0 };
    pts[13] = { x: 0.57, y: 0.54, z: 0 };
    pts[14] = { x: 0.58, y: 0.41, z: 0 };
    pts[16] = { x: 0.6, y: 0.22, z: 0 };
    pts[17] = { x: 0.64, y: 0.58, z: 0 };
    pts[18] = { x: 0.67, y: 0.48, z: 0 };
    pts[20] = { x: 0.71, y: 0.32, z: 0 };

    const pose = validatePalmPose(pts, 0.95, 'Right');
    expect(pose.passed).toBe(true);
    const fv1 = extractPalmFeatures(pts, 'Right');
    const fv2 = {
      ...fv1,
      palm: fv1.palm ? { ...fv1.palm, index_to_ring: fv1.palm.index_to_ring * 1.01 } : undefined,
    };
    const chart = computeKundliChart(REFERENCE_CHARTS[2].profile, DEFAULT_CFG, Date.UTC(2026, 5, 1));
    const rep1 = evaluateSamudrikaShastra(fv1, chart, 'en');
    const rep2 = evaluateSamudrikaShastra(fv2, chart, 'en');
    expect(rep1.quantizedBuckets).toEqual(rep2.quantizedBuckets);
    expect(rep1.dpdpNotice).toContain('discarded immediately');
  });
});
