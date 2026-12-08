export type Gender = 'male' | 'female' | 'other';

export type AyanamsaType = 'LAHIRI';
export type NodeMode = 'TRUE' | 'MEAN';
export type HouseSystem = 'WHOLE_SIGN' | 'SRIPATI';

export type PlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn'
  | 'Rahu'
  | 'Ketu';

export type SevenPlanetId =
  | 'Sun'
  | 'Moon'
  | 'Mars'
  | 'Mercury'
  | 'Jupiter'
  | 'Venus'
  | 'Saturn';

export type RashiIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export type DignityStatus =
  | 'Exalted'
  | 'Moolatrikona'
  | 'Own Sign'
  | 'Friend'
  | 'Neutral'
  | 'Enemy'
  | 'Debilitated';

export type VargaId =
  | 'D1' | 'D2' | 'D3' | 'D4' | 'D7' | 'D9' | 'D10' | 'D12'
  | 'D16' | 'D20' | 'D24' | 'D27' | 'D30' | 'D40' | 'D45' | 'D60';

export interface CityRecord {
  name: string;
  state: string;
  lat: number;
  lon: number;
  tzOffset: number; // hours, e.g. 5.5 for IST
}

export interface CandidateTime {
  id: string;
  label: string;
  time: string; // HH:mm
}

export interface BirthProfile {
  id: string;
  name: string;
  gender: Gender;
  dob: string; // YYYY-MM-DD
  tob: string; // HH:mm
  city: CityRecord;
  candidateTimes?: CandidateTime[];
  sweepWindowMinutes?: number;
  rectifiedTime?: string;
  rectifiedReason?: string;
  createdAt: number;
}

export interface ChartConfig {
  ayanamsa: AyanamsaType;
  nodeMode: NodeMode;
  houseSystem: HouseSystem;
  topocentric?: boolean; // default true
}

export interface NakshatraInfo {
  index: number; // 0..26
  name: string;
  sanskritName: string;
  lord: PlanetId;
  pada: 1 | 2 | 3 | 4;
  kpSubLord: PlanetId;
  degreesInNakshatra: number;
}

export interface PlanetPosition {
  id: PlanetId;
  shortCode: string;
  sanskritName: string;
  longitude: number; // 0..360 sidereal (topocentric when enabled)
  geocentricLongitude: number; // 0..360 sidereal geocentric
  rashi: RashiIndex;
  rashiName: string;
  rashiLord: PlanetId;
  degreeInRashi: number; // 0..30
  dms: string; // DD°MM'SS"
  house: number; // 1..12
  retrograde: boolean;
  combust: boolean;
  dignity: DignityStatus;
  nakshatra: NakshatraInfo;
}

export interface HouseCusp {
  house: number; // 1..12
  rashi: RashiIndex;
  rashiName: string;
  rashiLord: PlanetId;
  cuspStart: number;
  cuspMid: number;
  cuspEnd: number;
  dms: string;
  planets: PlanetId[];
}

export interface DashaPeriod {
  level: 'MD' | 'AD' | 'PD' | 'SD';
  lord: PlanetId;
  startDate: string;
  endDate: string;
  startMs: number;
  endMs: number;
  years: number;
  children?: DashaPeriod[];
}

export interface YoginiDashaPeriod {
  level: 'MD' | 'AD';
  yogini: string;
  lord: PlanetId;
  startDate: string;
  endDate: string;
  startMs: number;
  endMs: number;
  years: number;
  children?: YoginiDashaPeriod[];
}

export interface CharaDashaPeriod {
  level: 'MD' | 'AD';
  rashi: RashiIndex;
  rashiName: string;
  lord: PlanetId;
  startDate: string;
  endDate: string;
  startMs: number;
  endMs: number;
  years: number;
  children?: CharaDashaPeriod[];
}

export interface VargaChart {
  id: VargaId;
  name: string;
  lagnaRashi: RashiIndex;
  planetRashis: Record<PlanetId, RashiIndex>;
  planetHouses: Record<PlanetId, number>; // 1..12 from Varga Lagna
}

export interface ShadbalaEntry {
  planet: SevenPlanetId;
  sthanaBala: number;
  digBala: number;
  kalaBala: number;
  cheshtaBala: number;
  naisargikaBala: number;
  drikBala: number;
  totalVirupas: number;
  totalRupas: number;
  requiredRupas: number;
  percentRequired: number;
  meetsMinimum: boolean;
}

export interface AshtakavargaData {
  bav: Record<SevenPlanetId, number[]>; // 12 rashis (0..11) -> bindus 0..8
  sav: number[]; // 12 rashis (0..11) -> total bindus
  savByHouse: number[]; // House 1..12 -> total bindus
  totalSav: number; // 337
}

export interface CharaKarakaEntry {
  karaka: 'AK' | 'AmK' | 'BK' | 'MK' | 'PK' | 'GK' | 'DK';
  title: string;
  planet: SevenPlanetId;
  degreeInRashi: number;
  dms: string;
}

export interface YogaResult {
  name: string;
  sanskritName: string;
  present: boolean;
  category: 'Raj Yoga' | 'Dhan Yoga' | 'Mahapurusha' | 'Special' | 'Dosha';
  strength: 'Strong' | 'Moderate' | 'Cancelled' | 'Absent';
  description: string;
  involvedPlanets: PlanetId[];
}

export interface KundliChart {
  profileId: string;
  computedAtIso: string;
  deltaTSeconds: number;
  topocentricApplied: boolean;
  config: ChartConfig;
  ayanamsaDegrees: number;
  ayanamsaDms: string;
  julianDayUT: number;
  lagna: {
    longitude: number;
    rashi: RashiIndex;
    rashiName: string;
    rashiLord: PlanetId;
    degreeInRashi: number;
    dms: string;
    nakshatra: NakshatraInfo;
  };
  mcLongitude: number;
  planets: Record<PlanetId, PlanetPosition>;
  planetList: PlanetPosition[];
  houses: HouseCusp[];
  dashas: DashaPeriod[];
  activeDasha: {
    md: DashaPeriod;
    ad: DashaPeriod;
    pd: DashaPeriod;
    sd: DashaPeriod;
  };
  yoginiDashas: YoginiDashaPeriod[];
  activeYogini: {
    md: YoginiDashaPeriod;
    ad: YoginiDashaPeriod;
  };
  charaDashas: CharaDashaPeriod[];
  activeChara: {
    md: CharaDashaPeriod;
    ad: CharaDashaPeriod;
  };
  vargas: Record<VargaId, VargaChart>;
  shadbala: Record<SevenPlanetId, ShadbalaEntry>;
  ashtakavarga: AshtakavargaData;
  charaKarakas: CharaKarakaEntry[];
  yogas: YogaResult[];
  manglik: {
    isManglik: boolean;
    cancelled: boolean;
    reason: string;
    housesChecked: number[];
  };
}
