import type { Landmark3D } from './captureQualityGate';

export interface CreaseMetrics {
  continuity: number; // 0..1
  curvature: number;
  forks: number;
}

export interface PalmFeatureMetrics {
  palm_aspect_ratio: number;
  finger_to_palm_ratio: number;
  index_to_ring: number;
  middle_to_palm: number;
  pinky_to_ring: number;
  thumb_span_angle: number;
  creases: {
    life_line: CreaseMetrics;
    head_line: CreaseMetrics;
    heart_line: CreaseMetrics;
    fate_line: CreaseMetrics;
  };
}

export interface FaceFeatureMetrics {
  trivarga_zones: {
    upper: number;
    middle: number;
    lower: number;
  };
  brow_eye_spacing: number;
  jaw_width_ratio: number;
  nasal_bridge_ratio: number;
  bilateral_symmetry_score: number;
}

export interface SamudrikaFeatureVector {
  scanType: 'palm' | 'face';
  dominantHand?: 'Left' | 'Right';
  palm?: PalmFeatureMetrics;
  face?: FaceFeatureMetrics;
  extractedAtIso: string;
}

function dist2D(a: Landmark3D, b: Landmark3D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Canonical 512x512 affine alignment anchored on wrist(0), indexMCP(5), pinkyMCP(17)
 * so camera distance and rotation cancel out.
 */
export function normalizePalmTo512(landmarks: Landmark3D[]): Landmark3D[] {
  const wrist = landmarks[0];
  const idxMcp = landmarks[5];
  const pkyMcp = landmarks[17];
  const midX = (idxMcp.x + pkyMcp.x) / 2;
  const midY = (idxMcp.y + pkyMcp.y) / 2;
  const dx = midX - wrist.x;
  const dy = midY - wrist.y;
  const scale = 220 / Math.max(1e-5, Math.hypot(dx, dy));
  const rot = -Math.PI / 2 - Math.atan2(dy, dx);
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);

  return landmarks.map((lm) => {
    const tx = (lm.x - wrist.x) * scale;
    const ty = (lm.y - wrist.y) * scale;
    return {
      x: 256 + tx * cos - ty * sin,
      y: 410 + tx * sin + ty * cos,
      z: lm.z,
    };
  });
}

function extractCreaseFromGreenRoi(
  rgba: Uint8ClampedArray | null,
  width: number,
  height: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): CreaseMetrics {
  if (!rgba || width <= 0 || height <= 0) {
    return { continuity: 0.72, curvature: 0.35, forks: 0 };
  }
  const rx0 = Math.max(0, Math.min(width - 1, Math.floor(x0)));
  const rx1 = Math.max(rx0 + 1, Math.min(width, Math.floor(x1)));
  const ry0 = Math.max(0, Math.min(height - 1, Math.floor(y0)));
  const ry1 = Math.max(ry0 + 1, Math.min(height, Math.floor(y1)));

  // Green channel local contrast ridge count
  let darkSum = 0;
  let total = 0;
  let minG = 255;
  let maxG = 0;
  for (let y = ry0; y < ry1; y++) {
    for (let x = rx0; x < rx1; x++) {
      const g = rgba[(y * width + x) * 4 + 1];
      if (g < minG) minG = g;
      if (g > maxG) maxG = g;
      total++;
    }
  }
  const span = Math.max(1, maxG - minG);
  const thresh = minG + span * 0.38;
  for (let y = ry0; y < ry1; y++) {
    for (let x = rx0; x < rx1; x++) {
      const g = rgba[(y * width + x) * 4 + 1];
      if (g <= thresh) darkSum++;
    }
  }
  const ratio = Math.min(1, (darkSum / Math.max(1, total)) * 2.4);
  return {
    continuity: Number(Math.max(0.35, Math.min(0.95, ratio)).toFixed(3)),
    curvature: Number((0.25 + (span / 255) * 0.4).toFixed(3)),
    forks: ratio > 0.65 ? 1 : 0,
  };
}

export function extractPalmFeatures(
  landmarks: Landmark3D[],
  dominantHand: 'Left' | 'Right',
  rgbaFrame: Uint8ClampedArray | null = null,
  width = 0,
  height = 0
): SamudrikaFeatureVector {
  const norm = normalizePalmTo512(landmarks);
  const palmLen = dist2D(norm[0], norm[9]);
  const palmWidth = Math.max(1, dist2D(norm[5], norm[17]));

  const indexLen = dist2D(norm[5], norm[8]);
  const middleLen = dist2D(norm[9], norm[12]);
  const ringLen = Math.max(1, dist2D(norm[13], norm[16]));
  const pinkyLen = dist2D(norm[17], norm[20]);

  const vThumbX = norm[4].x - norm[2].x;
  const vThumbY = norm[4].y - norm[2].y;
  const vIdxX = norm[8].x - norm[5].x;
  const vIdxY = norm[8].y - norm[5].y;
  const dot = vThumbX * vIdxX + vThumbY * vIdxY;
  const cos = Math.max(-1, Math.min(1, dot / Math.max(1e-5, Math.hypot(vThumbX, vThumbY) * Math.hypot(vIdxX, vIdxY))));
  const thumbSpanAngle = (Math.acos(cos) * 180) / Math.PI;

  return {
    scanType: 'palm',
    dominantHand,
    palm: {
      palm_aspect_ratio: Number((palmLen / palmWidth).toFixed(3)),
      finger_to_palm_ratio: Number((middleLen / Math.max(1, palmLen)).toFixed(3)),
      index_to_ring: Number((indexLen / ringLen).toFixed(3)),
      middle_to_palm: Number((middleLen / Math.max(1, palmLen)).toFixed(3)),
      pinky_to_ring: Number((pinkyLen / ringLen).toFixed(3)),
      thumb_span_angle: Number(thumbSpanAngle.toFixed(2)),
      creases: {
        life_line: extractCreaseFromGreenRoi(rgbaFrame, width, height, width * 0.3, height * 0.45, width * 0.52, height * 0.75),
        head_line: extractCreaseFromGreenRoi(rgbaFrame, width, height, width * 0.32, height * 0.42, width * 0.68, height * 0.56),
        heart_line: extractCreaseFromGreenRoi(rgbaFrame, width, height, width * 0.35, height * 0.32, width * 0.72, height * 0.44),
        fate_line: extractCreaseFromGreenRoi(rgbaFrame, width, height, width * 0.45, height * 0.38, width * 0.55, height * 0.76),
      },
    },
    extractedAtIso: new Date().toISOString(),
  };
}

export function extractFaceFeatures(landmarks: Landmark3D[]): SamudrikaFeatureVector {
  // Inter-pupillary distance normalized to 1.0 unit (33 left outer, 263 right outer)
  const ipd = Math.max(1e-5, dist2D(landmarks[33], landmarks[263]));
  const top = landmarks[10]; // Forehead top
  const brow = landmarks[9]; // Glabella / brow center
  const subnasale = landmarks[2];
  const chin = landmarks[152];

  const upperRaw = dist2D(top, brow);
  const middleRaw = dist2D(brow, subnasale);
  const lowerRaw = dist2D(subnasale, chin);
  const totalFace = Math.max(1e-5, upperRaw + middleRaw + lowerRaw);

  const browEyeSpacing = dist2D(landmarks[105], landmarks[159]) / ipd;
  const jawWidthRatio = dist2D(landmarks[234], landmarks[454]) / ipd;
  const nasalBridgeRatio = dist2D(landmarks[6], landmarks[2]) / ipd;

  // Bilateral symmetry across midline x = landmarks[1].x
  const midX = landmarks[1].x;
  const pairs: Array<[number, number]> = [[33, 263], [61, 291], [234, 454], [105, 334]];
  let symErr = 0;
  for (const [lIdx, rIdx] of pairs) {
    const dl = Math.abs(midX - landmarks[lIdx].x);
    const dr = Math.abs(landmarks[rIdx].x - midX);
    symErr += Math.abs(dl - dr) / ipd;
  }
  const symmetry = Math.max(0.5, Math.min(0.99, 1 - symErr / pairs.length));

  return {
    scanType: 'face',
    face: {
      trivarga_zones: {
        upper: Number((upperRaw / totalFace).toFixed(3)),
        middle: Number((middleRaw / totalFace).toFixed(3)),
        lower: Number((lowerRaw / totalFace).toFixed(3)),
      },
      brow_eye_spacing: Number(browEyeSpacing.toFixed(3)),
      jaw_width_ratio: Number(jawWidthRatio.toFixed(3)),
      nasal_bridge_ratio: Number(nasalBridgeRatio.toFixed(3)),
      bilateral_symmetry_score: Number(symmetry.toFixed(3)),
    },
    extractedAtIso: new Date().toISOString(),
  };
}

/**
 * Zero-Storage Memory Purge: clears canvas pixels and revokes any temporary blob URLs.
 */
export function purgeSamudrikaBuffers(
  canvas?: HTMLCanvasElement | null,
  objectUrls: string[] = []
): void {
  if (canvas) {
    const ctx = canvas.getContext('2d');
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
    canvas.width = 0;
    canvas.height = 0;
  }
  for (const url of objectUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
}
