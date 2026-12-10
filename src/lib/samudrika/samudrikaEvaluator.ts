import rawRules from '../../../backend/rishi1/samudrika_rules.json';
import type { KundliChart, PlanetId, SevenPlanetId } from '../jyotishTypes';
import type { SamudrikaFeatureVector } from './featureExtractor';

export interface SamudrikaRuleDef {
  rule_id: string;
  domain: 'palm' | 'face';
  archetype?: string;
  metric: string;
  bucket: string;
  planet: PlanetId;
  classical_source: string;
  title_en: string;
  title_hi: string;
  insight_en: string;
  insight_hi: string;
}

export interface SamudrikaFinding {
  ruleId: string;
  title: string;
  insight: string;
  classicalSource: string;
  planet: PlanetId;
  chartConfirmed: boolean;
}

export interface SamudrikaReportPacket {
  engineVersion: string;
  scanType: 'palm' | 'face';
  archetype: string;
  scanReproducibilityScore: number;
  chartAlignmentStatus: 'Chart + Samudrika Confirmed' | 'Standalone Samudrika Verified';
  confirmedPlanets: PlanetId[];
  rectificationHint: string;
  quantizedBuckets: Record<string, 'low' | 'balanced' | 'prominent'>;
  findings: SamudrikaFinding[];
  narrativeText: string;
  dpdpNotice: string;
}

const RULES = rawRules as SamudrikaRuleDef[];

const THRESHOLDS: Record<string, [number, number]> = {
  index_to_ring: [0.92, 1.03],
  middle_to_palm: [0.72, 0.82],
  pinky_to_ring: [0.74, 0.84],
  thumb_span_angle: [36.0, 50.0],
  life_line_continuity: [0.45, 0.72],
  head_line_continuity: [0.45, 0.72],
  heart_line_continuity: [0.45, 0.72],
  fate_line_continuity: [0.4, 0.68],
  upper_zone_ratio: [0.3, 0.36],
  middle_zone_ratio: [0.31, 0.37],
  lower_zone_ratio: [0.3, 0.36],
  bilateral_symmetry_score: [0.78, 0.9],
  brow_eye_spacing: [0.14, 0.21],
  jaw_width_ratio: [0.72, 0.84],
  nasal_bridge_ratio: [0.3, 0.39],
};

function quantize(val: number, lo: number, hi: number): 'low' | 'balanced' | 'prominent' {
  if (val <= lo) return 'low';
  if (val >= hi) return 'prominent';
  return 'balanced';
}

function classifyHandElement(par: number, fpr: number): string {
  const longPalm = par >= 1.12;
  const longFingers = fpr >= 0.82;
  if (!longPalm && !longFingers) return 'Earth';
  if (!longPalm && longFingers) return 'Air';
  if (longPalm && !longFingers) return 'Fire';
  return 'Water';
}

export function evaluateSamudrikaShastra(
  fv: SamudrikaFeatureVector,
  natalChart?: KundliChart | null,
  lang: 'en' | 'hi' = 'en'
): SamudrikaReportPacket {
  const isHi = lang === 'hi';
  const metrics: Record<string, number> = {};
  let archetype = 'Balanced';

  if (fv.scanType === 'palm' && fv.palm) {
    archetype = classifyHandElement(fv.palm.palm_aspect_ratio, fv.palm.finger_to_palm_ratio);
    metrics.index_to_ring = fv.palm.index_to_ring;
    metrics.middle_to_palm = fv.palm.middle_to_palm;
    metrics.pinky_to_ring = fv.palm.pinky_to_ring;
    metrics.thumb_span_angle = fv.palm.thumb_span_angle;
    metrics.life_line_continuity = fv.palm.creases.life_line.continuity;
    metrics.head_line_continuity = fv.palm.creases.head_line.continuity;
    metrics.heart_line_continuity = fv.palm.creases.heart_line.continuity;
    metrics.fate_line_continuity = fv.palm.creases.fate_line.continuity;
  } else if (fv.scanType === 'face' && fv.face) {
    const { upper, middle, lower } = fv.face.trivarga_zones;
    archetype =
      upper >= middle && upper >= lower
        ? 'Visionary (Lalata)'
        : middle >= lower
          ? 'Executive (Madhya)'
          : 'Grounded (Adhara)';
    metrics.upper_zone_ratio = upper;
    metrics.middle_zone_ratio = middle;
    metrics.lower_zone_ratio = lower;
    metrics.bilateral_symmetry_score = fv.face.bilateral_symmetry_score;
    metrics.brow_eye_spacing = fv.face.brow_eye_spacing;
    metrics.jaw_width_ratio = fv.face.jaw_width_ratio;
    metrics.nasal_bridge_ratio = fv.face.nasal_bridge_ratio;
  }

  const quantizedBuckets: Record<string, 'low' | 'balanced' | 'prominent'> = {};
  const margins: number[] = [];
  for (const [k, val] of Object.entries(metrics)) {
    const [lo, hi] = THRESHOLDS[k] ?? [0.3, 0.7];
    quantizedBuckets[k] = quantize(val, lo, hi);
    const dist = Math.min(Math.abs(val - lo), Math.abs(val - hi)) / Math.max(1e-6, hi - lo);
    margins.push(Math.min(1, dist));
  }

  const scanReproducibilityScore = Math.min(
    99,
    Math.max(60, Math.round(75 + 25 * (margins.reduce((a, b) => a + b, 0) / Math.max(1, margins.length))))
  );

  const confirmedPlanets: PlanetId[] = [];
  const findings: SamudrikaFinding[] = [];

  for (const r of RULES) {
    if (r.metric === 'element') {
      if (r.bucket === archetype) {
        findings.push({
          ruleId: r.rule_id,
          title: isHi ? r.title_hi : r.title_en,
          insight: isHi ? r.insight_hi : r.insight_en,
          classicalSource: r.classical_source,
          planet: r.planet,
          chartConfirmed: false,
        });
      }
      continue;
    }
    if (quantizedBuckets[r.metric] === r.bucket) {
      let confirmed = false;
      if (natalChart) {
        const pPos = natalChart.planets[r.planet];
        const sb =
          r.planet !== 'Rahu' && r.planet !== 'Ketu'
            ? natalChart.shadbala[r.planet as SevenPlanetId].percentRequired
            : 100;
        if (sb >= 95 || ['Exalted', 'Own Sign', 'Friend'].includes(pPos.dignity)) {
          confirmed = true;
          if (!confirmedPlanets.includes(r.planet)) confirmedPlanets.push(r.planet);
        }
      }
      findings.push({
        ruleId: r.rule_id,
        title: isHi ? r.title_hi : r.title_en,
        insight: isHi ? r.insight_hi : r.insight_en,
        classicalSource: r.classical_source,
        planet: r.planet,
        chartConfirmed: confirmed,
      });
    }
  }

  const topFindings = findings.slice(0, 6);
  const lead = topFindings[0]?.insight ?? '';
  const second = topFindings[1]?.insight ?? '';
  const narrativeText = isHi
    ? `आपका स्कैन **${archetype}** प्रकृति दर्शाता है। ${lead}\n\n• **मुख्य संकेत:** ${second || 'संतुलित और स्थिर प्रयास आपके लिए लाभकारी हैं।'}\n• **अगला कदम:** अपने स्वाभाविक गुणों पर भरोसा रखें और नियमित दिनचर्या अपनाएं।`
    : `Your scan reflects an **${archetype}** archetype. ${lead}\n\n• **Key pattern:** ${second || 'Steady, intentional habits amplify your natural strengths.'}\n• **One practical next step:** Lean into your natural rhythm rather than forcing someone else's pace.`;

  return {
    engineVersion: 'Samudrika v1.0 (MediaPipe + Rishi-1)',
    scanType: fv.scanType,
    archetype,
    scanReproducibilityScore,
    chartAlignmentStatus: confirmedPlanets.length ? 'Chart + Samudrika Confirmed' : 'Standalone Samudrika Verified',
    confirmedPlanets,
    rectificationHint: confirmedPlanets.length
      ? `Physical markers strongly reinforce natal ${confirmedPlanets.join(', ')} — usable as ±15m BTR tie-breaker.`
      : 'Standalone geometric reading completed; link a birth chart for planetary cross-verification.',
    quantizedBuckets,
    findings: topFindings,
    narrativeText,
    dpdpNotice: 'Processed on-device • Photo discarded immediately',
  };
}
