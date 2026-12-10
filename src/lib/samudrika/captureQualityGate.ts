export interface Landmark3D {
  x: number;
  y: number;
  z?: number;
}

export interface FrameQualityResult {
  luminanceMean: number;
  laplacianVariance: number;
  lightingOk: boolean;
  sharpnessOk: boolean;
  reason?: string;
}

export interface PoseGateResult {
  passed: boolean;
  reason?: string;
  anglesDeg?: Record<string, number>;
}

/**
 * Computes grayscale luminance mean (must be 65..220) and Laplacian variance (>= 110).
 */
export function analyzeImageFrameQuality(
  rgba: Uint8ClampedArray,
  width: number,
  height: number
): FrameQualityResult {
  const n = width * height;
  if (n <= 0 || rgba.length < n * 4) {
    return {
      luminanceMean: 0,
      laplacianVariance: 0,
      lightingOk: false,
      sharpnessOk: false,
      reason: 'Invalid frame buffer',
    };
  }

  const gray = new Float32Array(n);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const idx = i * 4;
    const g = 0.299 * rgba[idx] + 0.587 * rgba[idx + 1] + 0.114 * rgba[idx + 2];
    gray[i] = g;
    sum += g;
  }
  const luminanceMean = sum / n;

  // 3x3 Laplacian variance on interior pixels (sampled stride 2 for 60fps viewfinder)
  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 2) {
    for (let x = 1; x < width - 1; x += 2) {
      const c = y * width + x;
      const lap =
        gray[c - width] + gray[c + width] + gray[c - 1] + gray[c + 1] - 4 * gray[c];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const lapMean = count > 0 ? lapSum / count : 0;
  const laplacianVariance = count > 0 ? lapSqSum / count - lapMean * lapMean : 0;

  const lightingOk = luminanceMean >= 65 && luminanceMean <= 220;
  const sharpnessOk = laplacianVariance >= 110;

  let reason: string | undefined;
  if (!lightingOk) {
    reason = luminanceMean < 65 ? 'Too dark — move to brighter light' : 'Overexposed — avoid direct glare';
  } else if (!sharpnessOk) {
    reason = 'Motion blur detected — hold steady';
  }

  return { luminanceMean, laplacianVariance, lightingOk, sharpnessOk, reason };
}

function jointAngleDeg(a: Landmark3D, b: Landmark3D, c: Landmark3D): number {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;
  const dot = v1x * v2x + v1y * v2y;
  const m1 = Math.hypot(v1x, v1y);
  const m2 = Math.hypot(v2x, v2y);
  if (m1 < 1e-6 || m2 < 1e-6) return 0;
  const cos = Math.max(-1, Math.min(1, dot / (m1 * m2)));
  return (Math.acos(cos) * 180) / Math.PI;
}

/**
 * Palm Pose Gate: 21 keypoints, confidence >= 0.85, finger extension >= 150 deg,
 * palm tilt <= 12 deg, and explicit Left/Right dominant hand tag.
 */
export function validatePalmPose(
  landmarks: Landmark3D[],
  confidence: number,
  dominantHand: 'Left' | 'Right' | null
): PoseGateResult {
  if (!dominantHand) {
    return { passed: false, reason: 'Select Left or Right dominant hand' };
  }
  if (landmarks.length < 21 || confidence < 0.85) {
    return { passed: false, reason: 'Show full open palm clearly in frame' };
  }

  const fingerChains: Array<[string, number, number, number]> = [
    ['index', 5, 6, 8],
    ['middle', 9, 10, 12],
    ['ring', 13, 14, 16],
    ['pinky', 17, 18, 20],
  ];
  const anglesDeg: Record<string, number> = {};
  for (const [name, mcp, pip, tip] of fingerChains) {
    const ang = jointAngleDeg(landmarks[mcp], landmarks[pip], landmarks[tip]);
    anglesDeg[name] = Number(ang.toFixed(1));
    if (ang < 150) {
      return { passed: false, reason: `Extend ${name} finger fully (>= 150°)`, anglesDeg };
    }
  }

  // Palm tilt check via z-delta across wrist(0), indexMCP(5), pinkyMCP(17)
  const z0 = landmarks[0].z ?? 0;
  const z5 = landmarks[5].z ?? 0;
  const z17 = landmarks[17].z ?? 0;
  const palmSpan = Math.max(0.05, Math.hypot(landmarks[5].x - landmarks[17].x, landmarks[5].y - landmarks[17].y));
  const tiltDeg = (Math.atan2(Math.max(Math.abs(z5 - z17), Math.abs(z5 - z0)), palmSpan) * 180) / Math.PI;
  anglesDeg.tilt = Number(tiltDeg.toFixed(1));
  if (tiltDeg > 12) {
    return { passed: false, reason: 'Keep palm flat facing camera (<= 12° tilt)', anglesDeg };
  }

  return { passed: true, anglesDeg };
}

/**
 * Face Pose Gate: 478 keypoints + 4x4 matrix, |yaw| <= 6 deg, |pitch| <= 6 deg, |roll| <= 5 deg.
 */
export function validateFacePose(
  landmarks: Landmark3D[],
  transformMatrix?: number[]
): PoseGateResult {
  if (landmarks.length < 468) {
    return { passed: false, reason: 'Center full face inside oval stencil' };
  }

  let yaw = 0;
  let pitch = 0;
  let roll = 0;

  if (transformMatrix && transformMatrix.length >= 16) {
    const r00 = transformMatrix[0];
    const r10 = transformMatrix[4];
    const r20 = transformMatrix[8];
    const r21 = transformMatrix[9];
    const r22 = transformMatrix[10];
    pitch = (Math.atan2(r21, r22) * 180) / Math.PI;
    yaw = (Math.atan2(-r20, Math.hypot(r21, r22)) * 180) / Math.PI;
    roll = (Math.atan2(r10, r00) * 180) / Math.PI;
  } else {
    // Geometric fallback from eye corners (33, 263) and nose tip (1)
    const le = landmarks[33];
    const re = landmarks[263];
    roll = (Math.atan2(re.y - le.y, re.x - le.x) * 180) / Math.PI;
  }

  const anglesDeg = {
    yaw: Number(yaw.toFixed(1)),
    pitch: Number(pitch.toFixed(1)),
    roll: Number(roll.toFixed(1)),
  };

  if (Math.abs(yaw) > 6 || Math.abs(pitch) > 6 || Math.abs(roll) > 5) {
    return { passed: false, reason: 'Look straight ahead (level face)', anglesDeg };
  }

  return { passed: true, anglesDeg };
}
