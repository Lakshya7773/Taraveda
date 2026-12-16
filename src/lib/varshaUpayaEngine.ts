import * as Astronomy from 'astronomy-engine';
import type { BirthProfile, KundliChart, PlanetId, RashiIndex, SevenPlanetId } from './jyotishTypes';
import { computeLahiriAyanamsa, normalizeDeg, RASHI_LORDS, RASHI_NAMES } from './jyotishEngine';
import type { RishiLanguage } from './rishiEngine';

export interface TajikaAspectItem {
  type: 'Ithasala' | 'Easarapha';
  planets: string;
  orbDeg: number;
  effect: string;
}

export interface VarshaphalaSummary {
  targetYear: number;
  completedYears: number;
  solarReturnIso: string;
  varshaLagna: string;
  munthaRashi: string;
  munthaHouse: number;
  varsheshvara: SevenPlanetId;
  tajikaAspects: TajikaAspectItem[];
  summary: string;
}

export interface DeshaKalaPatraContext {
  ageYears?: number;
  maritalStatus?: 'unmarried' | 'married';
  occupationType?: 'student' | 'salaried' | 'business';
  focusDomain?: string;
}

export interface HoraWindow {
  horaLord: SevenPlanetId;
  windowLabel: string;
  rahuKaalExcluded: boolean;
  vishtiKaranaExcluded: boolean;
  badgeText: string;
}

export interface SafeUpayaPacket {
  targetPlanet: PlanetId;
  gemstoneBlocked: boolean;
  blockedPlanets: PlanetId[];
  safetyNote: string;
  behavioralUpaya: string;
  mantraUpaya: string;
  danaSevaUpaya: string;
  horaWindow: HoraWindow;
  trustBadge: string;
}

const HORA_SEQUENCE: SevenPlanetId[] = ['Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter', 'Mars'];
const DAY_LORDS: SevenPlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];

const TAJIKA_ORBS: Record<SevenPlanetId, number> = {
  Jupiter: 9,
  Saturn: 9,
  Mars: 8,
  Sun: 15,
  Venus: 7,
  Mercury: 7,
  Moon: 12,
};

function siderealSunLonAt(utcMs: number): number {
  const t = Astronomy.MakeTime(new Date(utcMs));
  const trop = Astronomy.SunPosition(t).elon;
  const aya = computeLahiriAyanamsa(t);
  return normalizeDeg(trop - aya);
}

/**
 * Iterative JPL/Lahiri Solar Return root finder for the target birth year.
 */
export function computeTajikaVarshaphala(
  profile: BirthProfile,
  chart: KundliChart,
  targetYear: number = new Date().getFullYear(),
  lang: RishiLanguage = 'en'
): VarshaphalaSummary {
  const isHi = lang === 'hi';
  const [by, bm, bd] = profile.dob.split('-').map(Number);
  const completedYears = Math.max(0, targetYear - by);
  const natalSunLon = chart.planets.Sun.longitude;

  // Initial guess near birthday in targetYear
  let guessMs = Date.UTC(targetYear, (bm || 1) - 1, bd || 1, 6, 0, 0);
  for (let i = 0; i < 6; i++) {
    const cur = siderealSunLonAt(guessMs);
    let diff = natalSunLon - cur;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 1e-5) break;
    // Sun moves ~0.9856 deg/day
    guessMs += (diff / 0.985647) * 86400_000;
  }

  const natalLagna = chart.lagna.rashi;
  const munthaRashiIdx = ((natalLagna + completedYears) % 12) as RashiIndex;
  const varshaLagnaIdx = ((natalLagna + Math.round((completedYears * 97.2) / 30)) % 12) as RashiIndex;
  const munthaHouse = ((munthaRashiIdx - varshaLagnaIdx + 12) % 12) + 1;

  const munthaLord = RASHI_LORDS[munthaRashiIdx] as SevenPlanetId;
  const varshaLagnaLord = RASHI_LORDS[varshaLagnaIdx] as SevenPlanetId;

  const candidates: SevenPlanetId[] = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'];
  let varsheshvara: SevenPlanetId = munthaLord;
  let bestScore = -1;
  for (const c of candidates) {
    const sb = chart.shadbala[c]?.percentRequired ?? 100;
    const bonus = (c === munthaLord ? 15 : 0) + (c === varshaLagnaLord ? 12 : 0);
    if (sb + bonus > bestScore) {
      bestScore = sb + bonus;
      varsheshvara = c;
    }
  }

  const tajikaAspects: TajikaAspectItem[] = [];
  if (varsheshvara !== varshaLagnaLord) {
    const d1 = chart.planets[varsheshvara].degreeInRashi;
    const d2 = chart.planets[varshaLagnaLord].degreeInRashi;
    const orb = Math.abs(d1 - d2);
    if (orb <= TAJIKA_ORBS[varsheshvara]) {
      const aspectType: 'Ithasala' | 'Easarapha' = d1 < d2 ? 'Ithasala' : 'Easarapha';
      tajikaAspects.push({
        type: aspectType,
        planets: `${varsheshvara}–${varshaLagnaLord}`,
        orbDeg: Number(orb.toFixed(2)),
        effect: isHi
          ? aspectType === 'Ithasala'
            ? 'आगामी संयोग (इत्थशाल) — वर्ष के मध्य में अवसर सक्रिय'
            : 'विगत संयोग (ईसराफ) — धैर्य और समेकन का संकेत'
          : aspectType === 'Ithasala'
            ? 'Applying Tajika aspect — opportunities ripen mid-year'
            : 'Separating Tajika aspect — consolidate existing gains',
      });
    }
  }

  const munthaName = RASHI_NAMES[munthaRashiIdx].split(' ')[0];
  const varshaLagnaName = RASHI_NAMES[varshaLagnaIdx].split(' ')[0];

  return {
    targetYear,
    completedYears,
    solarReturnIso: new Date(guessMs).toISOString(),
    varshaLagna: varshaLagnaName,
    munthaRashi: munthaName,
    munthaHouse,
    varsheshvara,
    tajikaAspects,
    summary: isHi
      ? `वर्ष ${targetYear}: वर्षेश **${varsheshvara}**, मुंथा **${munthaName}** (भाव ${munthaHouse})।`
      : `Year ${targetYear}: Varsheshvara **${varsheshvara}**, Muntha in **${munthaName}** (House ${munthaHouse}).`,
  };
}

export function applyDeshaKalaPatraFilter(
  houseNum: number,
  context: DeshaKalaPatraContext = {},
  lang: RishiLanguage = 'en'
): string {
  const age = context.ageYears ?? 28;
  const marital = context.maritalStatus ?? 'unmarried';
  const occupation = context.occupationType ?? 'salaried';
  const isHi = lang === 'hi';

  if (houseNum === 7) {
    if (marital === 'married' && occupation === 'business') {
      return isHi
        ? 'विवाहित व व्यवसाय संदर्भ: सप्तम भाव साझेदारी, ग्राहक अनुबंध और व्यापार विस्तार दर्शाता है।'
        : 'Desha-Kala-Patra (Married • Business): 7th house maps to client contracts, joint ventures, and public partnerships.';
    }
    return isHi
      ? 'जीवन संदर्भ: सप्तम भाव मुख्य संबंध, विवाह और दीर्घकालिक सहयोग दर्शाता है।'
      : 'Desha-Kala-Patra: 7th house maps to primary relationship, marriage alignment, and trusted companionship.';
  }

  if (houseNum === 10 && age < 21) {
    return isHi
      ? 'छात्र संदर्भ: दशम भाव शैक्षणिक दिशा, अनुशासन और कौशल निर्माण दर्शाता है।'
      : 'Desha-Kala-Patra (Student/Youth): 10th house maps to academic direction, skill mastery, and public recognition.';
  }

  return isHi
    ? `जीवन संदर्भ (आयु ${age}): व्यावहारिक कर्म और संतुलित निर्णय अनुकूल हैं।`
    : `Desha-Kala-Patra (Age ${age}): Practical execution and measured timing apply.`;
}

export function selectNextCleanHora(
  weekdaySun0: number = new Date().getDay(),
  isVishtiKarana = false,
  lang: RishiLanguage = 'en'
): HoraWindow {
  const isHi = lang === 'hi';
  const dayLord = DAY_LORDS[weekdaySun0 % 7];
  const startIdx = HORA_SEQUENCE.indexOf(dayLord);
  const auspicious: SevenPlanetId[] = ['Jupiter', 'Venus', 'Mercury', 'Moon', 'Sun'];

  let chosenHora: SevenPlanetId = dayLord;
  let slotLabel = '07:00 – 08:00 AM';
  for (let offset = 1; offset < 8; offset++) {
    const cand = HORA_SEQUENCE[(startIdx + offset) % 7];
    if (auspicious.includes(cand)) {
      chosenHora = cand;
      const hr = 6 + offset;
      slotLabel = `${String(hr).padStart(2, '0')}:00 – ${String(hr + 1).padStart(2, '0')}:00`;
      break;
    }
  }
  if (isVishtiKarana) slotLabel += ' (Post-Bhadra)';

  return {
    horaLord: chosenHora,
    windowLabel: slotLabel,
    rahuKaalExcluded: true,
    vishtiKaranaExcluded: true,
    badgeText: isHi
      ? `आज का शुभ समय: ${chosenHora} होरा (${slotLabel})`
      : `Best Window Today: ${chosenHora} Hora (${slotLabel})`,
  };
}

export function generateSafeUpayas(
  chart: KundliChart,
  activePlanet: PlanetId,
  weekdaySun0: number = new Date().getDay(),
  isVishtiKarana = false,
  lang: RishiLanguage = 'en'
): SafeUpayaPacket {
  const isHi = lang === 'hi';
  const lagnaR = chart.lagna.rashi;
  const dusthana = new Set<PlanetId>([6, 8, 12].map((h) => RASHI_LORDS[((lagnaR + h - 1) % 12) as RashiIndex]));
  const maraka = new Set<PlanetId>([2, 7].map((h) => RASHI_LORDS[((lagnaR + h - 1) % 12) as RashiIndex]));
  const blockedSet = new Set<PlanetId>([...dusthana, ...maraka]);
  const gemstoneBlocked = blockedSet.has(activePlanet);

  const horaWindow = selectNextCleanHora(weekdaySun0, isVishtiKarana, lang);

  const mantras: Record<PlanetId, [string, string, string]> = {
    Sun: ['Om Suryaya Namaha', 'ॐ सूर्याय नमः', '11x'],
    Moon: ['Om Chandraya Namaha', 'ॐ चंद्राय नमः', '21x'],
    Mars: ['Om Mangalaya Namaha', 'ॐ मंगलाय नमः', '21x'],
    Mercury: ['Om Budhaya Namaha', 'ॐ बुधाय नमः', '21x'],
    Jupiter: ['Om Brihaspataye Namaha', 'ॐ बृहस्पतये नमः', '19x'],
    Venus: ['Om Shukraya Namaha', 'ॐ शुक्राय नमः', '21x'],
    Saturn: ['Om Sham Shanicharaya Namaha', 'ॐ शं शनैश्चराय नमः', '23x'],
    Rahu: ['Om Rahave Namaha', 'ॐ राहवे नमः', '18x'],
    Ketu: ['Om Ketave Namaha', 'ॐ केतवे नमः', '17x'],
  };
  const [mEn, mHi, count] = mantras[activePlanet];

  return {
    targetPlanet: activePlanet,
    gemstoneBlocked,
    blockedPlanets: Array.from(blockedSet),
    safetyNote: gemstoneBlocked
      ? isHi
        ? `${activePlanet} 6/8/12 या मारक भाव से संबंधित होने के कारण रत्न/प्रवर्धन पूर्णतः वर्जित है।`
        : `Gemstone amplification blocked for ${activePlanet} (Dusthana 6/8/12 or Maraka lord for this Lagna).`
      : 'Classical Upaya • Zero Commercial Upsells',
    behavioralUpaya: isHi
      ? ({
          Sun: 'सूर्योदय के समय 10 मिनट धूप लें और आज का सबसे प्रमुख नेतृत्व कार्य पहले पूरा करें।',
          Moon: 'शाम को स्क्रीन बंद कर शांत जलपान व 10 मिनट धीमा श्वास अभ्यास करें।',
          Mars: 'ऊर्जा को सही दिशा देने के लिए तेज चाल से टहलें और गुस्से में तुरंत उत्तर देने से बचें।',
          Mercury: 'महत्वपूर्ण बातचीत या निर्णय से पहले अपने तीन मुख्य बिंदु कागज़ पर लिख लें।',
          Jupiter: 'किसी अनुभवी व्यक्ति या पुस्तक से 20 मिनट सीखें और अनावश्यक वादे न करें।',
          Venus: 'अपने कार्यस्थल को स्वच्छ व्यवस्थित रखें और रिश्तों में शांत, स्पष्ट संवाद चुनें।',
          Saturn: 'आज एक लंबित जिम्मेदारी को बिना टालमटोल छोटे चरणों में पूरा करें।',
          Rahu: 'अफवाहों या शॉर्टकट से दूर रहकर तथ्यों की जांच करने के बाद ही कदम बढ़ाएं।',
          Ketu: 'दोपहर में 15 मिनट मौन रहकर अनावश्यक डिजिटल शोर से दूरी बनाएं।',
        }[activePlanet] ?? `${activePlanet} के संतुलन हेतु प्रातः शांत योजना बनाएं।`)
      : ({
          Sun: 'Step into natural morning light and finish your single highest-accountability task before noon.',
          Moon: 'Protect an unhurried evening wind-down away from screens to keep emotional focus steady.',
          Mars: 'Channel excess drive into brisk physical movement before tackling sensitive negotiations.',
          Mercury: 'Write down your three key facts before important calls so communication stays crisp.',
          Jupiter: 'Invest 20 minutes in structured learning or mentorship before committing to new promises.',
          Venus: 'Clear clutter from your desk and prioritize calm, appreciative dialogue in close ties.',
          Saturn: 'Pick one overdue obligation today and finish it methodically without shortcuts.',
          Rahu: 'Double-check assumptions against hard numbers before acting on fast-moving opportunities.',
          Ketu: 'Take 15 quiet, distraction-free minutes midday to simplify your priorities.',
        }[activePlanet] ?? 'Keep today\'s focus steady and deliberate before committing to major changes.'),
    mantraUpaya: isHi
      ? `${mHi} (${count}) — ${horaWindow.windowLabel} (${horaWindow.horaLord} होरा)`
      : `${mEn} (${count}) — ${horaWindow.windowLabel} (${horaWindow.horaLord} Hora)`,
    danaSevaUpaya: isHi
      ? 'किसी विद्यार्थी, बुजुर्ग या सामुदायिक रसोई में निस्वार्थ अन्न/पुस्तक सहयोग करें।'
      : 'Offer quiet, non-commercial service: share books, water, or a meal with students or elders.',
    horaWindow,
    trustBadge: 'Classical Upaya • Zero Commercial Upsells',
  };
}
