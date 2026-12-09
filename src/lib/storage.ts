import type { BirthProfile, ChartConfig } from './jyotishTypes';

const DB_NAME = 'taraveda_local_v1';
const DB_VERSION = 1;
const STORE_PROFILES = 'profiles';
const STORE_CALIBRATION = 'calibrations';
const STORE_SVG_CACHE = 'svg_cache';

const LS_ACTIVE_ID = 'taraveda_active_profile_id';
const LS_THEME = 'taraveda_theme';
const LS_CHART_STYLE = 'taraveda_chart_style';
const LS_CONFIG = 'taraveda_chart_config';
const LS_MALA_COUNT = 'taraveda_mala_count';

export interface CalibrationEntry {
  id: string;
  profileId: string;
  dateStr: string;
  rating: 'spot_on' | 'partially' | 'off_today';
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROFILES)) {
        db.createObjectStore(STORE_PROFILES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_CALIBRATION)) {
        db.createObjectStore(STORE_CALIBRATION, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SVG_CACHE)) {
        db.createObjectStore(STORE_SVG_CACHE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadProfiles(): Promise<BirthProfile[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_PROFILES, 'readonly');
      const store = tx.objectStore(STORE_PROFILES);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as BirthProfile[]).sort((a, b) => a.createdAt - b.createdAt);
        resolve(list.slice(0, 4));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    const raw = localStorage.getItem('taraveda_profiles_fallback');
    return raw ? (JSON.parse(raw) as BirthProfile[]).slice(0, 4) : [];
  }
}

export async function saveProfile(profile: BirthProfile): Promise<BirthProfile[]> {
  const existing = await loadProfiles();
  const without = existing.filter((p) => p.id !== profile.id);
  const next = [...without, profile].slice(0, 4);

  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROFILES, 'readwrite');
      const store = tx.objectStore(STORE_PROFILES);
      store.clear();
      for (const p of next) store.put(p);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem('taraveda_profiles_fallback', JSON.stringify(next));
  }
  return next;
}

export async function deleteProfile(id: string): Promise<BirthProfile[]> {
  const existing = await loadProfiles();
  const next = existing.filter((p) => p.id !== id);
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROFILES, 'readwrite');
      tx.objectStore(STORE_PROFILES).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    localStorage.setItem('taraveda_profiles_fallback', JSON.stringify(next));
  }
  return next;
}

export async function saveCalibration(entry: CalibrationEntry): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CALIBRATION, 'readwrite');
      tx.objectStore(STORE_CALIBRATION).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadCalibrations(profileId: string): Promise<CalibrationEntry[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_CALIBRATION, 'readonly');
      const req = tx.objectStore(STORE_CALIBRATION).getAll();
      req.onsuccess = () => {
        const all = (req.result as CalibrationEntry[]).filter((c) => c.profileId === profileId);
        resolve(all.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function cacheSvgPayload(id: string, svg: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_SVG_CACHE, 'readwrite');
      tx.objectStore(STORE_SVG_CACHE).put({ id, svg, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function getActiveProfileId(): string | null {
  return localStorage.getItem(LS_ACTIVE_ID);
}

export function setActiveProfileId(id: string | null): void {
  if (id) localStorage.setItem(LS_ACTIVE_ID, id);
  else localStorage.removeItem(LS_ACTIVE_ID);
}

export function getThemePref(): 'light' | 'dark' {
  return localStorage.getItem(LS_THEME) === 'dark' ? 'dark' : 'light';
}

export function setThemePref(theme: 'light' | 'dark'): void {
  localStorage.setItem(LS_THEME, theme);
}

export function getChartStylePref(): 'north' | 'south' {
  return localStorage.getItem(LS_CHART_STYLE) === 'south' ? 'south' : 'north';
}

export function setChartStylePref(style: 'north' | 'south'): void {
  localStorage.setItem(LS_CHART_STYLE, style);
}

export function getChartConfigPref(): ChartConfig {
  try {
    const raw = localStorage.getItem(LS_CONFIG);
    if (raw) return JSON.parse(raw) as ChartConfig;
  } catch {
    // ignore
  }
  return { ayanamsa: 'LAHIRI', nodeMode: 'TRUE', houseSystem: 'WHOLE_SIGN' };
}

export function setChartConfigPref(cfg: ChartConfig): void {
  localStorage.setItem(LS_CONFIG, JSON.stringify(cfg));
}

export function getMalaCount(): number {
  return Number(localStorage.getItem(LS_MALA_COUNT) || '0');
}

export function setMalaCount(count: number): void {
  localStorage.setItem(LS_MALA_COUNT, String(count));
}

export interface ResonanceTraceEntry {
  id: string;
  profileId: string;
  surface: 'today' | 'timeline' | 'rishi';
  rating: 'helpful' | 'partial' | 'off';
  ruleId: string;
  convergenceScore: string;
  birthTimeConfidence: 'rectified' | 'unrectified';
  recordedAt: number;
}

const LS_RESONANCE = 'taraveda_resonance_traces_v1';

export function loadResonanceTraces(profileId?: string): ResonanceTraceEntry[] {
  try {
    const raw = localStorage.getItem(LS_RESONANCE);
    const list: ResonanceTraceEntry[] = raw ? (JSON.parse(raw) as ResonanceTraceEntry[]) : [];
    return profileId ? list.filter((t) => t.profileId === profileId) : list;
  } catch {
    return [];
  }
}

export function saveResonanceTrace(entry: ResonanceTraceEntry): void {
  try {
    const list = loadResonanceTraces().filter((t) => t.id !== entry.id);
    list.unshift(entry);
    localStorage.setItem(LS_RESONANCE, JSON.stringify(list.slice(0, 100)));
  } catch {
    // ignore
  }
}
