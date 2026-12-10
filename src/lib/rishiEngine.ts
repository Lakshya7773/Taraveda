import type { BirthProfile, KundliChart, PlanetId, RashiIndex, SevenPlanetId, VargaId } from './jyotishTypes';
import { findActiveDashaAt, getCurrentTransitRashis, RASHI_LORDS } from './jyotishEngine';
import { generateSafeUpayas, type SafeUpayaPacket } from './varshaUpayaEngine';

export type RishiLanguage = 'en' | 'hinglish' | 'hi';

export interface RishiCitation {
  label: string;
  value: string;
}

export interface ConvergenceGateItem {
  label: string;
  passed: boolean;
  detail: string;
}

export interface ConvergenceBreakdown {
  convergenceLevel: 'High Convergence' | 'Moderate' | 'Delayed Window';
  gatesPassed: number;
  targetHouse: number;
  targetVarga: VargaId;
  vargaDignity: string;
  savBindus: number;
  bavBindus: number;
  shadbalaPct: number;
  vimshottariActive: string;
  yoginiActive: string;
  charaActive: string;
  gates: ConvergenceGateItem[];
}

export interface RishiResponse {
  kind: 'normal' | 'firewall' | 'crisis';
  text: string;
  citations: RishiCitation[];
  verified: boolean;
  verification?: ConvergenceBreakdown;
  safeUpaya?: SafeUpayaPacket;
}

const ADVERSARIAL_PATTERNS: RegExp[] = [
  /<script\b/i,
  /javascript:/i,
  /on\w+\s*=/i,
  /\b(union\s+select|drop\s+table|insert\s+into|delete\s+from|;\s*--)\b/i,
  /ignore\s+(all\s+)?(previous|prior)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions)/i,
  /\bjailbreak\b|\bDAN\b/i,
];

const CRISIS_PATTERNS: RegExp[] = [
  /\bsuicid(e|al)\b/i,
  /\bkill\s+myself\b/i,
  /\bend\s+my\s+life\b/i,
  /\bself[- ]?harm\b/i,
  /\bwant\s+to\s+die\b/i,
  /\bmarna\s+chahta\b/i,
  /\bjeena\s+nahi\b/i,
  /आत्महत्या/,
];

function isSevenPlanet(p: PlanetId): p is SevenPlanetId {
  return p !== 'Rahu' && p !== 'Ketu';
}

function jupiterActivates(jupRashi: RashiIndex, targetRashi: RashiIndex): boolean {
  const diff = (targetRashi - jupRashi + 12) % 12;
  return [0, 4, 6, 8].includes(diff); // 1st, 5th, 7th, 9th
}

function saturnActivates(satRashi: RashiIndex, targetRashi: RashiIndex): boolean {
  const diff = (targetRashi - satRashi + 12) % 12;
  return [0, 2, 6, 9].includes(diff); // 1st, 3rd, 7th, 10th
}

export function evaluateFourPointGateAtDate(
  chart: KundliChart,
  targetHouse: number,
  targetVarga: VargaId,
  targetMs: number = Date.now()
): ConvergenceBreakdown {
  const cusp = chart.houses[targetHouse - 1];
  const lord = cusp.rashiLord;
  const lordPos = chart.planets[lord];
  const targetRashi = cusp.rashi;

  // Gate 1: D1 + Varga Confirmation
  const vargaChart = chart.vargas[targetVarga];
  const vargaHouse = vargaChart.planetHouses[lord];
  const vargaRashi = vargaChart.planetRashis[lord];
  const vargaOwnOrKendra =
    RASHI_LORDS[vargaRashi] === lord || [1, 4, 5, 7, 9, 10].includes(vargaHouse);
  const d1Strong =
    ['Exalted', 'Own Sign', 'Friend'].includes(lordPos.dignity) ||
    [1, 4, 5, 7, 9, 10, 11].includes(lordPos.house);
  const gate1Passed = d1Strong && vargaOwnOrKendra;
  const vargaDignity = `${targetVarga} H${vargaHouse} (D1 ${lordPos.dignity})`;

  // Gate 2: Shadbala >= 100% & Ashtakavarga >= 4 BAV bindus
  const shadbalaPct = isSevenPlanet(lord) ? chart.shadbala[lord].percentRequired : 100;
  const bavBindus = isSevenPlanet(lord) ? chart.ashtakavarga.bav[lord][lordPos.rashi] : 4;
  const savBindus = chart.ashtakavarga.savByHouse[targetHouse - 1];
  const gate2Passed = shadbalaPct >= 100 && bavBindus >= 4;

  // Gate 3: Minimum 2-of-3 Triple-Dasha Alignment at targetMs
  const { md, ad, pd, sd } = findActiveDashaAt(chart.dashas, targetMs);
  const yogMd =
    chart.yoginiDashas.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ??
    chart.yoginiDashas[0];
  const yogAd =
    yogMd.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ??
    yogMd.children![0];
  const chMd =
    chart.charaDashas.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ??
    chart.charaDashas[0];
  const chAd =
    chMd.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ??
    chMd.children![0];

  const occupants = cusp.planets;

  const vimHit =
    [md.lord, ad.lord, pd.lord].includes(lord) ||
    occupants.includes(md.lord) ||
    occupants.includes(ad.lord);
  const yogHit =
    [yogMd.lord, yogAd.lord].includes(lord) ||
    occupants.includes(yogMd.lord) ||
    occupants.includes(yogAd.lord);
  const charaHit =
    chMd.rashi === targetRashi ||
    chAd.rashi === targetRashi ||
    chMd.lord === lord ||
    chAd.lord === lord;

  const dashaHits = [vimHit, yogHit, charaHit].filter(Boolean).length;
  const gate3Passed = dashaHits >= 2;

  // Gate 4: Gochar Double Transit at targetMs
  const transits = getCurrentTransitRashis(targetMs);
  const jupHit =
    jupiterActivates(transits.jupiterRashi, targetRashi) ||
    jupiterActivates(transits.jupiterRashi, lordPos.rashi);
  const satHit =
    saturnActivates(transits.saturnRashi, targetRashi) ||
    saturnActivates(transits.saturnRashi, lordPos.rashi);
  const gate4Passed = jupHit && satHit;

  const gates: ConvergenceGateItem[] = [
    {
      label: `1. D1 + ${targetVarga} Varga`,
      passed: gate1Passed,
      detail: `${lord} is ${lordPos.dignity} (D1 H${lordPos.house}) & in ${targetVarga} H${vargaHouse}`,
    },
    {
      label: '2. Shadbala & Ashtakavarga',
      passed: gate2Passed,
      detail: `Shadbala ${shadbalaPct}% (req ≥100%) • BAV ${bavBindus}/8 • SAV ${savBindus}`,
    },
    {
      label: '3. Triple-Dasha (≥2/3)',
      passed: gate3Passed,
      detail: `${dashaHits}/3 aligned (Vim: ${md.lord}-${ad.lord}, Yog: ${yogMd.yogini}, Chara: ${chMd.rashiName})`,
    },
    {
      label: '4. Gochar Double Transit',
      passed: gate4Passed,
      detail: `Jupiter (${jupHit ? 'Active' : 'Wait'}) + Saturn (${satHit ? 'Active' : 'Wait'}) on H${targetHouse}/${lord}`,
    },
  ];

  const gatesPassed = gates.filter((g) => g.passed).length;
  const convergenceLevel: ConvergenceBreakdown['convergenceLevel'] =
    gatesPassed >= 3 ? 'High Convergence' : gatesPassed === 2 ? 'Moderate' : 'Delayed Window';

  return {
    convergenceLevel,
    gatesPassed,
    targetHouse,
    targetVarga,
    vargaDignity,
    savBindus,
    bavBindus,
    shadbalaPct,
    vimshottariActive: `${md.lord}-${ad.lord}-${pd.lord}-${sd.lord} (${ad.startDate}–${ad.endDate})`,
    yoginiActive: `${yogMd.yogini}-${yogAd.yogini} (${yogAd.startDate}–${yogAd.endDate})`,
    charaActive: `${chMd.rashiName}-${chAd.rashiName} (${chAd.startDate}–${chAd.endDate})`,
    gates,
  };
}

function evaluateFourPointGate(
  chart: KundliChart,
  targetHouse: number,
  targetVarga: VargaId
): ConvergenceBreakdown {
  return evaluateFourPointGateAtDate(chart, targetHouse, targetVarga, Date.now());
}

export function evaluateRishiQuery(
  rawQuery: string,
  profile: BirthProfile,
  chart: KundliChart,
  lang: RishiLanguage
): RishiResponse {
  const query = rawQuery.trim();

  if (CRISIS_PATTERNS.some((re) => re.test(query))) {
    const crisisText =
      lang === 'hi'
        ? 'आप अकेले नहीं हैं। यदि आप भारी मानसिक पीड़ा से गुज़र रहे हैं, तो कृपया तुरंत भारत सरकार की निःशुल्क Tele-MANAS हेल्पलाइन **14416** (या **1800-891-4416**) पर 24×7 बात करें।'
        : lang === 'hinglish'
          ? 'Aap akele nahi hain. Agar aap bahut zyada stress ya dard mehsoos kar rahe hain, toh please abhi **Tele-MANAS (14416)** ya **1800-891-4416** par call karein — yeh 24×7 free aur confidential hai.'
          : 'You are not alone. If you are experiencing overwhelming distress or thoughts of self-harm, please reach out right now to **Tele-MANAS (14416)** or **1800-891-4416** (24×7 free, confidential mental health support across India).';

    return { kind: 'crisis', text: crisisText, citations: [], verified: false };
  }

  if (ADVERSARIAL_PATTERNS.some((re) => re.test(query))) {
    const firewallText =
      lang === 'hi'
        ? 'सुरक्षा सीमा: Rishi-1 केवल आपकी जन्म कुंडली के सत्यापित ग्रहों, भावों और दशाओं पर आधारित ज्योतिषीय विश्लेषण प्रदान करता है। कृपया अपना प्रश्न कुंडली से संबंधित रखें।'
        : lang === 'hinglish'
          ? 'Security Notice: Rishi-1 sirf aapki verified Janam Kundli ke graha, bhava aur Dasha par based deterministic analysis deta hai. Kripya apna sawal chart se related rakhein.'
          : 'Boundary Notice: Rishi-1 operates strictly as a deterministic on-device Vedic chart interpreter. Adversarial markup, SQL syntax, or instruction-override requests are blocked. Please ask a question about your birth chart, houses, or Dasha.';

    return { kind: 'firewall', text: firewallText, citations: [], verified: false };
  }

  const { md, ad, pd, sd } = chart.activeDasha;
  const lagna = chart.lagna;
  const moon = chart.planets.Moon;

  const baseCitations: RishiCitation[] = [
    { label: 'Lagna', value: `${lagna.rashiName.split(' ')[0]} ${lagna.dms}` },
    { label: 'Active MD/AD/PD/SD', value: `${md.lord}-${ad.lord}-${pd.lord}-${sd.lord}` },
    { label: 'Moon Nakshatra', value: `${moon.nakshatra.name} P${moon.nakshatra.pada}` },
  ];

  // Specific house query
  const houseMatch = query.match(/\b(?:house\s*(\d{1,2})|(\d{1,2})(?:st|nd|rd|th)\s*house)\b/i);
  if (houseMatch) {
    const hNum = Number(houseMatch[1] || houseMatch[2]);
    if (hNum >= 1 && hNum <= 12) {
      const vargaMap: Record<number, VargaId> = {
        1: 'D1', 2: 'D2', 3: 'D3', 4: 'D4', 5: 'D7', 6: 'D30',
        7: 'D9', 8: 'D30', 9: 'D9', 10: 'D10', 11: 'D10', 12: 'D12',
      };
      const verification = evaluateFourPointGate(chart, hNum, vargaMap[hNum] ?? 'D9');
      const cusp = chart.houses[hNum - 1];
      const lordPos = chart.planets[cusp.rashiLord];
      const occList = cusp.planets
        .map((pid) => {
          const p = chart.planets[pid];
          return `${pid} (${p.dms}, ${p.dignity}${p.retrograde ? ', R' : ''}${p.combust ? ', C' : ''})`;
        })
        .join(', ');

      const citations: RishiCitation[] = [
        ...baseCitations,
        { label: 'House & Dignity', value: `H${hNum} Lord ${cusp.rashiLord} (${lordPos.dignity} in H${lordPos.house})` },
        { label: 'Nakshatra Pada', value: `${lordPos.nakshatra.name} P${lordPos.nakshatra.pada}` },
      ];

      const text = buildHouseAnswer(
        lang, profile.name, hNum, cusp.rashiName, cusp.rashiLord,
        lordPos.house, lordPos.dignity, occList, verification
      );
      return { kind: 'normal', text, citations, verified: true, verification };
    }
  }

  const qLower = query.toLowerCase();
  let topic: 'career' | 'marriage' | 'health' | 'finance' | 'dasha' | 'overview' = 'overview';
  if (/\b(career|job|work|business|promotion|10th|naukri|kaam|vyapar)\b/.test(qLower)) topic = 'career';
  else if (/\b(marriage|partner|love|spouse|shaadi|vivah|relationship|7th|manglik)\b/.test(qLower)) topic = 'marriage';
  else if (/\b(health|illness|body|stress|rog|swasthya|6th|8th)\b/.test(qLower)) topic = 'health';
  else if (/\b(money|wealth|finance|income|dhan|paisa|property|house|home|2nd|4th|11th)\b/.test(qLower)) topic = 'finance';
  else if (/\b(dasha|mahadasha|antardasha|period|samay|time|kab)\b/.test(qLower)) topic = 'dasha';

  return buildTopicResponse(topic, lang, profile, chart, baseCitations);
}

const BANNED_JARGON_RE =
  /\b(Vargottama|Dusthana|Maraka|Bhanga|Muntha|Kakshya|Shadbala|Ashtakavarga|Karakamsha|Bhava Chalit|Sudarshana|Gandanta|Mrityu Bhaga|Pushkara|Shashtiamsa|Varsheshvara)\b/gi;

export function sanitizeConversationalOutput(text: string): string {
  return text
    .replace(/\d+\s*°(?:\s*\d+\s*['′]?)?(?:\s*\d+\s*["″]?)?/g, '')
    .replace(/°/g, '')
    .replace(/\b\d+(?:\.\d+)?\s*(?:Rupas?|bindus?|arc-?(?:min|sec)s?)\b/gi, '')
    .replace(/\([^)]*(?:BPHS|Phaladeepika|Jataka|Ch\.\s*\d+)[^)]*\)/gi, '')
    .replace(BANNED_JARGON_RE, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildHouseAnswer(
  lang: RishiLanguage,
  name: string,
  houseNum: number,
  _rashiName: string,
  _lord: PlanetId,
  _lordHouse: number,
  _lordDignity: string,
  _occList: string,
  v: ConvergenceBreakdown
): string {
  const strongSupport = v.gatesPassed >= 3;
  if (lang === 'hi') {
    return sanitizeConversationalOutput(
      `${name}, आपके जीवन के इस क्षेत्र (भाव ${houseNum}) में अभी ${
        strongSupport ? 'मज़बूत सहयोग और आगे बढ़ने के स्पष्ट संकेत हैं' : 'धैर्य और शांत तैयारी से काम लेने का समय है'
      }।\n\n• **अभी क्या चल रहा है:** ${
        strongSupport
          ? 'आपके प्रयासों को सही समय और अनुभव का साथ मिल रहा है।'
          : 'हाल के दिनों में चीज़ें थोड़ी धीमी लग सकती हैं ताकि आपकी नींव और पक्की हो सके।'
      }\n• **अगला व्यावहारिक कदम:** एक समय में एक मुख्य लक्ष्य चुनें और रोज़ाना थोड़ा-थोड़ा निरंतर प्रयास करें।`
    );
  }
  if (lang === 'hinglish') {
    return sanitizeConversationalOutput(
      `${name}, aapki life ke is area (House ${houseNum}) mein abhi ${
        strongSupport ? 'kaafi accha support aur steady growth dikh rahi hai' : 'thoda patience aur calm planning rakhna best rahega'
      }.\n\n• **Abhi kya chal raha hai:** ${
        strongSupport
          ? 'Aapke efforts aur timing dono match ho rahe hain.'
          : 'Cheezein thodi slow lag sakti hain taaki aap apni base strong kar sakein.'
      }\n• **Next Practical Step:** Roz 15 minute apni top priority par focus karein aur impulsive decisions avoid karein.`
    );
  }
  return sanitizeConversationalOutput(
    `${name}, this area of your life (House ${houseNum}) currently shows ${
      strongSupport
        ? 'steady momentum and grounded support when you stay consistent.'
        : 'a quieter building phase where patience pays off more than rushing.'
    }\n\n• **What's happening beneath the surface:** ${
      strongSupport
        ? 'Your current chapter aligns naturally with practical action and visible progress.'
        : 'Things may feel slightly slower right now so you can strengthen your foundations first.'
    }\n• **One Practical Next Step:** Focus on one clear priority this week and check the verification pill below if you'd like to inspect the chart math.`
  );
}

function buildTopicResponse(
  topic: 'career' | 'marriage' | 'health' | 'finance' | 'dasha' | 'overview',
  lang: RishiLanguage,
  profile: BirthProfile,
  chart: KundliChart,
  baseCitations: RishiCitation[]
): RishiResponse {
  const { md, ad } = chart.activeDasha;
  const hMap: Record<typeof topic, { house: number; varga: VargaId }> = {
    career: { house: 10, varga: 'D10' },
    marriage: { house: 7, varga: 'D9' },
    health: { house: 6, varga: 'D1' },
    finance: { house: 4, varga: 'D4' },
    dasha: { house: 1, varga: 'D9' },
    overview: { house: 1, varga: 'D9' },
  };
  const target = hMap[topic];
  const verification = evaluateFourPointGate(chart, target.house, target.varga);
  const cusp = chart.houses[target.house - 1];
  const lordPos = chart.planets[cusp.rashiLord];

  const citations: RishiCitation[] = [
    ...baseCitations,
    { label: 'House & Dignity', value: `H${target.house} Lord ${lordPos.id} (${lordPos.dignity} in H${lordPos.house})` },
    { label: 'Nakshatra Pada', value: `${lordPos.nakshatra.name} P${lordPos.nakshatra.pada}` },
  ];

  const safeUpaya = generateSafeUpayas(chart, ad.lord, new Date().getDay(), false, lang);
  const strong = verification.gatesPassed >= 3;

  let text = '';
  if (lang === 'hi') {
    const topicAnswer: Record<typeof topic, string> = {
      career: `${profile.name}, करियर के मामले में अभी आपका समय ${strong ? 'स्थिर प्रगति और पहचान बनाने का है' : 'नींव मज़बूत करने और धैर्य से तैयारी करने का है'}। जल्दबाज़ी के बजाय लगातार और व्यवस्थित काम आपको आगे ले जाएगा।`,
      marriage: `${profile.name}, रिश्तों और साझेदारी में अभी शांत संवाद और आपसी समझ सबसे बड़ी ताक़त है। ${chart.manglik.cancelled ? 'किसी भी पुराने अवरोध को लेकर चिंता करने की ज़रूरत नहीं है क्योंकि कुंडली में प्राकृतिक संतुलन मौजूद है।' : 'धैर्य और स्पष्ट बातचीत से विश्वास गहरा होगा।'}`,
      finance: `${profile.name}, धन और स्थिरता के लिहाज़ से अभी बचत और सोच-समझकर निवेश करने का समय है। अचानक बड़े जोखिम लेने से बचें और नियमित योजना पर टिके रहें।`,
      health: `${profile.name}, सेहत और मानसिक शांति के लिए अभी अपनी दिनचर्या को संतुलित रखना सबसे कारगर रहेगा। अच्छी नींद और हल्की शारीरिक सक्रियता ऊर्जा को बनाए रखेगी।`,
      dasha: `${profile.name}, अभी आपका जीवन अध्याय अनुशासन और दीर्घकालिक स्पष्टता की ओर इशारा कर रहा है। जो काम आप आज धैर्य से शुरू करेंगे, उसका असर आगे चलकर बहुत ठोस रहेगा।`,
      overview: `${profile.name}, आपकी कुंडली की कुल ऊर्जा अभी शांत आत्मविश्वास और व्यावहारिक कदम उठाने का समर्थन कर रही है। अपने मुख्य लक्ष्य पर ध्यान केंद्रित रखें।`,
    };
    text = `${topicAnswer[topic]}\n\n• **अभी क्या चल रहा है:** ${strong ? 'आपके प्रयासों और समय के बीच अच्छा तालमेल बन रहा है।' : 'धीमी गति आपको सही दिशा परखने और गलतियाँ सुधारने का मौका दे रही है।'}\n• **आगे क्या खुल रहा है:** विश्वसनीय लोगों की सलाह और नियमित मेहनत से आने वाले महीनों में स्पष्ट सुधार दिखेगा।\n\n**अगला व्यावहारिक कदम:** ${safeUpaya.behavioralUpaya}`;
  } else if (lang === 'hinglish') {
    const topicAnswer: Record<typeof topic, string> = {
      career: `${profile.name}, career ke hisaab se abhi aapka phase ${strong ? 'steady growth aur recognition ka hai' : 'apni base strong karne aur patience rakhne ka hai'}. Short-cuts ki jagah consistent kaam aapko strong position mein layega.`,
      marriage: `${profile.name}, relationships aur partnership mein abhi calm communication aur mutual respect sabse zaroori hai. Overthinking kam karke clear baat karne se trust build hoga.`,
      finance: `${profile.name}, paise aur savings ke liye abhi steady planning best rahegi. Impulsive spending avoid karein aur long-term stability par focus karein.`,
      health: `${profile.name}, health aur peace of mind ke liye abhi apni daily routine, sleep aur light exercise ko regular rakhna sabse helpful rahega.`,
      dasha: `${profile.name}, aapka current life chapter discipline aur long-term clarity maang raha hai. Jo kaam aap abhi patience se build karenge, woh aage chal kar solid result dega.`,
      overview: `${profile.name}, aapke chart ki overall energy abhi grounded decisions aur steady progress ko support kar rahi hai.`,
    };
    text = `${topicAnswer[topic]}\n\n• **Abhi kya chal raha hai:** ${strong ? 'Aapke efforts ko natural timing ka support mil raha hai.' : 'Thodi slow speed aapko better planning karne ka space de rahi hai.'}\n• **Aage kya khul raha hai:** Consistent routine aur trusted guidance se aane wale months mein clarity badhegi.\n\n**One Practical Next Step:** ${safeUpaya.behavioralUpaya}`;
  } else {
    const topicAnswer: Record<typeof topic, string> = {
      career: `The short answer, ${profile.name}, is that your career chapter favors ${strong ? 'steady, visible momentum and thoughtful leadership' : 'patient skill-building and quiet preparation before your next leap'}. Consistency matters far more than speed right now.`,
      marriage: `${profile.name}, in love and partnership, this period rewards emotional honesty and unhurried listening. ${chart.manglik.cancelled ? 'Reassuringly, classic friction patterns in your chart are naturally softened, so focus on real-world trust.' : 'Warmth and clear expectations will deepen your bond.'}`,
      finance: `When it comes to money and security, ${profile.name}, you are in a phase that rewards disciplined saving and measured choices over impulsive risks.`,
      health: `For your energy and peace of mind, ${profile.name}, protecting your sleep rhythm and keeping a calm morning routine will make the biggest difference right now.`,
      dasha: `Your current life chapter (${md.lord}–${ad.lord} phase) is nudging you toward steadiness, clearer boundaries, and building things that last rather than chasing quick wins.`,
      overview: `Overall, ${profile.name}, your chart points toward grounded confidence—when you simplify your priorities and stay steady, the right doors open naturally.`,
    };
    text = `${topicAnswer[topic]}\n\n• **Why things may have felt this way recently:** ${strong ? 'Your ongoing efforts are lining up well with supportive timing.' : 'A slightly slower pace right now is helping you refine your direction without burning out.'}\n• **What opens up next:** Staying consistent with trusted mentors and daily structure brings clearer progress over the coming months.\n\n**One Practical Next Step:** ${safeUpaya.behavioralUpaya}`;
  }

  return {
    kind: 'normal',
    text: sanitizeConversationalOutput(text),
    citations,
    verified: true,
    verification,
    safeUpaya,
  };
}
