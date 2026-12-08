import * as Astronomy from 'astronomy-engine';
import type { BirthProfile, KundliChart, RashiIndex } from './jyotishTypes';
import {
  findActiveDashaAt,
  formatDMS,
  getCurrentTransitRashis,
  normalizeDeg,
  RASHI_NAMES,
} from './jyotishEngine';
import { interpolateDe440J2000Longitude, isWithinDe440Span } from './de440Interpolator';
import { computePanchang, type PanchangData } from './panchangEngine';
import {
  evaluateFourPointGateAtDate,
  type ConvergenceBreakdown,
  type RishiLanguage,
} from './rishiEngine';
import { formatHumanDate } from './plainLanguageNarrator';

export type ConfidenceTier =
  | 'Strong Tailwinds'
  | 'Balanced / Steady'
  | 'Patience & Review Required';

export interface DayTimelineEntry {
  dateStr: string;
  humanDate: string;
  confidence: ConfidenceTier;
  panchang: PanchangData;
  transitMoonRashi: RashiIndex;
  transitMoonDms: string;
  moonTransitHouse: number; // 1..12 from Natal Lagna
  chandrashtama: boolean;
  activeVimshottari: string;
  convergence: ConvergenceBreakdown;
  plainSummary: string;
  dos: string[];
  donts: string[];
  astronomicalProof: string;
}

export interface MonthDayCell {
  dateStr: string;
  dayNum: number;
  confidence: ConfidenceTier;
  chandrashtama: boolean;
  tithiName: string;
}

export interface MonthTimelineSummary {
  year: number;
  monthIndex: number; // 0..11
  monthLabel: string;
  cells: MonthDayCell[];
  careerNote: string;
  financeNote: string;
  relationshipNote: string;
  strongDaysCount: number;
  cautionDaysCount: number;
}

export interface RangeChapter {
  id: string;
  startDate: string;
  endDate: string;
  humanRange: string;
  dashaLabel: string;
  transitLabel: string;
  confidence: ConfidenceTier;
  plainGuidance: string;
  convergence: ConvergenceBreakdown;
}

const MONTH_FULL = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

export function dateStrToNoonUtcMs(dateStr: string, tzOffsetHours: number): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 12, 0, 0) - tzOffsetHours * 3600 * 1000;
}

export function msToYmd(ms: number, tzOffsetHours: number): string {
  const d = new Date(ms + tzOffsetHours * 3600 * 1000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
}

function mapConvergenceToConfidence(
  conv: ConvergenceBreakdown,
  chandrashtama: boolean,
  taraFav: boolean
): ConfidenceTier {
  if (chandrashtama || conv.gatesPassed <= 1) return 'Patience & Review Required';
  if (conv.gatesPassed >= 3 && taraFav) return 'Strong Tailwinds';
  return 'Balanced / Steady';
}

export function evaluateDayTimeline(
  dateStr: string,
  profile: BirthProfile,
  chart: KundliChart,
  lang: RishiLanguage
): DayTimelineEntry {
  const targetMs = dateStrToNoonUtcMs(dateStr, profile.city.tzOffset);
  const panchang = computePanchang(targetMs, profile.city, chart);

  const t = Astronomy.MakeTime(new Date(targetMs));
  const lahiriJ2000 = 23 + 51 / 60 + 25.532 / 3600;
  const moonSid = isWithinDe440Span(t)
    ? normalizeDeg(interpolateDe440J2000Longitude('Moon', t) - lahiriJ2000)
    : chart.planets.Moon.longitude;
  const transitMoonRashi = (Math.floor(moonSid / 30) % 12) as RashiIndex;
  const moonTransitHouse = ((transitMoonRashi - chart.lagna.rashi + 12) % 12) + 1;

  const { md, ad, pd, sd } = findActiveDashaAt(chart.dashas, targetMs);
  const convergence = evaluateFourPointGateAtDate(chart, 10, 'D10', targetMs);
  const confidence = mapConvergenceToConfidence(
    convergence,
    panchang.personalMuhurta.chandrashtama,
    panchang.personalMuhurta.taraBala.favorable
  );

  const transits = getCurrentTransitRashis(targetMs);

  const plainSummary =
    lang === 'hi'
      ? confidence === 'Strong Tailwinds'
        ? `यह दिन नए कार्यों, महत्वपूर्ण निर्णय और प्रगति के लिए अत्यंत अनुकूल है (चंद्रमा आपके ${moonTransitHouse}वें भाव में गोचर कर रहा है)।`
        : confidence === 'Patience & Review Required'
          ? `आज चंद्रबल कमजोर है (अष्टम चंद्र या विलंबित गोचर)। बड़े निर्णय टालें और नियमित कार्यों पर ध्यान दें।`
          : `यह दिन संतुलित है। शांत योजना और नियमित कार्य सुचारू रूप से पूरे होंगे।`
      : lang === 'hinglish'
        ? confidence === 'Strong Tailwinds'
          ? `Aaj ka din naye kaam, important decisions aur growth ke liye bahut supportive hai (Moon House ${moonTransitHouse} mein transit kar raha hai).`
          : confidence === 'Patience & Review Required'
            ? `Aaj thoda sabr rakhein (Chandrashtama / review window). Bade financial ya risky commitments aaj avoid karein.`
            : `Aaj steady aur balanced din hai. Routine work aur clear planning smoothly chalegi.`
        : confidence === 'Strong Tailwinds'
          ? `High-support day for bold initiatives, important conversations, and steady progress (transiting Moon activates your House ${moonTransitHouse} themes).`
          : confidence === 'Patience & Review Required'
            ? `Slower, reflective day (${panchang.personalMuhurta.chandrashtama ? 'Chandrashtama active' : 'low convergence'}). Favor routine work, review, and rest over high-stakes commitments.`
            : `Balanced, steady day. Focused execution during Abhijit Muhurta (${panchang.abhijitMuhurta.start}–${panchang.abhijitMuhurta.end}) yields reliable progress.`;

  const dos =
    lang === 'hi'
      ? [
          `अभिजित मुहूर्त (${panchang.abhijitMuhurta.start}–${panchang.abhijitMuhurta.end}) में मुख्य कार्य करें।`,
          `${md.lord}–${ad.lord} दशा के अनुरूप धैर्यपूर्ण प्रयास करें।`,
        ]
      : lang === 'hinglish'
        ? [
            `Main kaam Abhijit Muhurta (${panchang.abhijitMuhurta.start}–${panchang.abhijitMuhurta.end}) mein schedule karein.`,
            `${md.lord}–${ad.lord} phase ke hisaab se steady steps lein.`,
          ]
        : [
            `Schedule key priorities inside Abhijit Muhurta (${panchang.abhijitMuhurta.start}–${panchang.abhijitMuhurta.end}).`,
            `Lean into ${md.lord}–${ad.lord} focus areas with steady follow-through.`,
          ];

  const donts =
    lang === 'hi'
      ? [
          `राहु काल (${panchang.rahuKaal.start}–${panchang.rahuKaal.end}) में नए अनुबंध से बचें।`,
          panchang.personalMuhurta.chandrashtama
            ? 'आज चंद्रमा अष्टम भाव में है — आवेगपूर्ण निर्णय न लें।'
            : 'जल्दबाजी या अधूरी जानकारी पर निर्णय न लें।',
        ]
      : lang === 'hinglish'
        ? [
            `Rahu Kaal (${panchang.rahuKaal.start}–${panchang.rahuKaal.end}) mein naye commitments avoid karein.`,
            panchang.personalMuhurta.chandrashtama
              ? 'Chandrashtama active hai — emotional decisions aaj na lein.'
              : 'Bina facts check kiye jaldbazi na karein.',
          ]
        : [
            `Avoid signing new agreements during Rahu Kaal (${panchang.rahuKaal.start}–${panchang.rahuKaal.end}).`,
            panchang.personalMuhurta.chandrashtama
              ? 'Chandrashtama active — avoid impulsive emotional or financial commitments.'
              : 'Avoid rushing unverified decisions.',
          ];

  return {
    dateStr,
    humanDate: formatHumanDate(dateStr),
    confidence,
    panchang,
    transitMoonRashi,
    transitMoonDms: formatDMS(moonSid % 30),
    moonTransitHouse,
    chandrashtama: panchang.personalMuhurta.chandrashtama,
    activeVimshottari: `${md.lord}-${ad.lord}-${pd.lord}-${sd.lord}`,
    convergence,
    plainSummary,
    dos,
    donts,
    astronomicalProof: `DE440 Moon: ${RASHI_NAMES[transitMoonRashi]} ${formatDMS(moonSid % 30)} (H${moonTransitHouse}) | Jupiter: ${RASHI_NAMES[transits.jupiterRashi].split(' ')[0]} | Saturn: ${RASHI_NAMES[transits.saturnRashi].split(' ')[0]} | SAV(H10): ${convergence.savBindus} | ${convergence.vimshottariActive}`,
  };
}

export function evaluateWeekTimeline(
  anchorDateStr: string,
  profile: BirthProfile,
  chart: KundliChart,
  lang: RishiLanguage
): DayTimelineEntry[] {
  const anchorMs = dateStrToNoonUtcMs(anchorDateStr, profile.city.tzOffset);
  const out: DayTimelineEntry[] = [];
  for (let i = 0; i < 7; i++) {
    const dStr = msToYmd(anchorMs + i * 86400_000, profile.city.tzOffset);
    out.push(evaluateDayTimeline(dStr, profile, chart, lang));
  }
  return out;
}

export function evaluateMonthTimeline(
  year: number,
  monthIndex: number,
  profile: BirthProfile,
  chart: KundliChart,
  lang: RishiLanguage
): MonthTimelineSummary {
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: MonthDayCell[] = [];
  let strongDaysCount = 0;
  let cautionDaysCount = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const entry = evaluateDayTimeline(dStr, profile, chart, lang);
    if (entry.confidence === 'Strong Tailwinds') strongDaysCount++;
    if (entry.confidence === 'Patience & Review Required') cautionDaysCount++;
    cells.push({
      dateStr: dStr,
      dayNum: day,
      confidence: entry.confidence,
      chandrashtama: entry.chandrashtama,
      tithiName: entry.panchang.tithi.name,
    });
  }

  const midMs = dateStrToNoonUtcMs(
    `${year}-${String(monthIndex + 1).padStart(2, '0')}-15`,
    profile.city.tzOffset
  );
  const careerConv = evaluateFourPointGateAtDate(chart, 10, 'D10', midMs);
  const finConv = evaluateFourPointGateAtDate(chart, 2, 'D2', midMs);
  const relConv = evaluateFourPointGateAtDate(chart, 7, 'D9', midMs);

  const careerNote =
    lang === 'hi'
      ? `करियर: ${careerConv.convergenceLevel} (${careerConv.gatesPassed}/4 सत्यापित)`
      : lang === 'hinglish'
        ? `Career: ${careerConv.convergenceLevel} (${careerConv.gatesPassed}/4 gates)`
        : `Career: ${careerConv.convergenceLevel} (${careerConv.gatesPassed}/4 gates active)`;

  const financeNote =
    lang === 'hi'
      ? `वित्त: ${finConv.convergenceLevel} (${finConv.gatesPassed}/4 सत्यापित)`
      : lang === 'hinglish'
        ? `Finance: ${finConv.convergenceLevel} (${finConv.gatesPassed}/4 gates)`
        : `Finance: ${finConv.convergenceLevel} (${finConv.gatesPassed}/4 gates active)`;

  const relationshipNote =
    lang === 'hi'
      ? `संबंध: ${relConv.convergenceLevel} (${relConv.gatesPassed}/4 सत्यापित)`
      : lang === 'hinglish'
        ? `Relationships: ${relConv.convergenceLevel} (${relConv.gatesPassed}/4 gates)`
        : `Relationships: ${relConv.convergenceLevel} (${relConv.gatesPassed}/4 gates active)`;

  return {
    year,
    monthIndex,
    monthLabel: `${MONTH_FULL[monthIndex]} ${year}`,
    cells,
    careerNote,
    financeNote,
    relationshipNote,
    strongDaysCount,
    cautionDaysCount,
  };
}

/**
 * Scans a custom date range [startDateStr, endDateStr] and splits it into chronological chapters
 * whenever Vimshottari AD/PD or Jupiter/Saturn Double Transit sign changes.
 */
export function evaluateRangeTimeline(
  startDateStr: string,
  endDateStr: string,
  profile: BirthProfile,
  chart: KundliChart,
  lang: RishiLanguage
): RangeChapter[] {
  const startMs = dateStrToNoonUtcMs(startDateStr, profile.city.tzOffset);
  const endMs = Math.max(startMs, dateStrToNoonUtcMs(endDateStr, profile.city.tzOffset));
  const totalDays = Math.min(730, Math.max(1, Math.round((endMs - startMs) / 86400_000)));
  const stepDays = totalDays > 180 ? 7 : 3;

  const chapters: RangeChapter[] = [];
  let prevSig = '';
  let curStartStr = startDateStr;

  const pushChapter = (cStart: string, cEnd: string, sampleMs: number) => {
    const { md, ad, pd } = findActiveDashaAt(chart.dashas, sampleMs);
    const tr = getCurrentTransitRashis(sampleMs);
    const conv = evaluateFourPointGateAtDate(chart, 10, 'D10', sampleMs);
    const confidence = mapConvergenceToConfidence(conv, false, true);
    const jupSign = RASHI_NAMES[tr.jupiterRashi].split(' ')[0];
    const satSign = RASHI_NAMES[tr.saturnRashi].split(' ')[0];

    const plainGuidance =
      lang === 'hi'
        ? `${md.lord}–${ad.lord}–${pd.lord} चरण के साथ गुरु (${jupSign}) और शनि (${satSign}) का गोचर ${confidence === 'Strong Tailwinds' ? 'उत्तम प्रगति' : confidence === 'Balanced / Steady' ? 'स्थिर कार्य' : 'धैर्य व समीक्षा'} का संकेत देता है।`
        : lang === 'hinglish'
          ? `${md.lord}–${ad.lord}–${pd.lord} phase aur Jupiter (${jupSign}) / Saturn (${satSign}) transit ${confidence === 'Strong Tailwinds' ? 'strong progress' : confidence === 'Balanced / Steady' ? 'steady execution' : 'patience aur review'} dikhate hain.`
          : `${md.lord}–${ad.lord}–${pd.lord} sub-period paired with Jupiter in ${jupSign} & Saturn in ${satSign} indicates ${confidence === 'Strong Tailwinds' ? 'strong forward momentum' : confidence === 'Balanced / Steady' ? 'steady, methodical progress' : 'a period for patience and consolidation'}.`;

    chapters.push({
      id: `ch_${cStart}_${cEnd}`,
      startDate: cStart,
      endDate: cEnd,
      humanRange: `${formatHumanDate(cStart)} – ${formatHumanDate(cEnd)}`,
      dashaLabel: `${md.lord} → ${ad.lord} → ${pd.lord}`,
      transitLabel: `Jupiter in ${jupSign} • Saturn in ${satSign}`,
      confidence,
      plainGuidance,
      convergence: conv,
    });
  };

  let lastSampleMs = startMs;
  for (let d = 0; d <= totalDays; d += stepDays) {
    const ms = startMs + d * 86400_000;
    const { md, ad, pd } = findActiveDashaAt(chart.dashas, ms);
    const tr = getCurrentTransitRashis(ms);
    const sig = `${md.lord}-${ad.lord}-${pd.lord}|${tr.jupiterRashi}-${tr.saturnRashi}`;
    const dStr = msToYmd(ms, profile.city.tzOffset);

    if (!prevSig) {
      prevSig = sig;
      curStartStr = dStr;
      lastSampleMs = ms;
    } else if (sig !== prevSig) {
      const prevEndStr = msToYmd(ms - 86400_000, profile.city.tzOffset);
      pushChapter(curStartStr, prevEndStr, lastSampleMs);
      prevSig = sig;
      curStartStr = dStr;
      lastSampleMs = ms;
    }
  }

  pushChapter(curStartStr, endDateStr, lastSampleMs);
  return chapters;
}
