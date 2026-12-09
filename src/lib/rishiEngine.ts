import type { BirthProfile, KundliChart, PlanetId, RashiIndex, SevenPlanetId, VargaId } from './jyotishTypes';
import { findActiveDashaAt, getCurrentTransitRashis, RASHI_LORDS } from './jyotishEngine';
import { computeSiddhanticTelemetry } from './siddhanticEngine';
import {
  applyDeshaKalaPatraFilter,
  computeTajikaVarshaphala,
  generateSafeUpayas,
  type SafeUpayaPacket,
} from './varshaUpayaEngine';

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

function buildHouseAnswer(
  lang: RishiLanguage,
  name: string,
  houseNum: number,
  rashiName: string,
  lord: PlanetId,
  lordHouse: number,
  lordDignity: string,
  occList: string,
  v: ConvergenceBreakdown
): string {
  if (lang === 'hi') {
    return `${name} की कुंडली में **भाव ${houseNum}** में **${rashiName}** है, जिसके स्वामी **${lord}** भाव ${lordHouse} में **${lordDignity}** हैं।\n\n• **भाव में ग्रह:** ${occList || 'कोई ग्रह नहीं'}\n• **4-पॉइंट सत्यापन:** **${v.convergenceLevel}** (${v.gatesPassed}/4 गेट उत्तीर्ण • ${v.targetVarga}: ${v.vargaDignity} • SAV: ${v.savBindus} बिंदु)`;
  }
  if (lang === 'hinglish') {
    return `${name} ke chart mein **House ${houseNum}** mein **${rashiName}** hai aur lord **${lord}** House ${lordHouse} mein **${lordDignity}** hain.\n\n• **Occupants:** ${occList || 'Empty house'}\n• **4-Point Convergence:** **${v.convergenceLevel}** (${v.gatesPassed}/4 gates • ${v.targetVarga}: ${v.vargaDignity} • SAV: ${v.savBindus} bindus)`;
  }
  return `In ${name}'s chart, **House ${houseNum}** holds **${rashiName}**, ruled by **${lord}** in **House ${lordHouse}** (**${lordDignity}**).\n\n• **Occupants:** ${occList || 'Unoccupied — governed by house lord & aspects.'}\n• **4-Point Convergence:** **${v.convergenceLevel}** (${v.gatesPassed}/4 gates • ${v.targetVarga}: ${v.vargaDignity} • SAV: ${v.savBindus} bindus).`;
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

  let text = '';
  if (topic === 'career') {
    text =
      lang === 'hi'
        ? `**करियर एवं दशम भाव (D1 + D10):** दशमेश **${lordPos.id}** भाव ${lordPos.house} (${lordPos.dignity}) में हैं और **Shadbala ${verification.shadbalaPct}%** है।\n\n• **सक्रिय त्रि-दशा:** विंशोत्तरी **${md.lord}-${ad.lord}**, योगिनी **${chart.activeYogini.md.yogini}**, चर **${chart.activeChara.md.rashiName}**।\n• **निष्कर्ष:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 सत्यापित)।`
        : lang === 'hinglish'
          ? `**Career (D1 + D10 Dashamsa):** 10th Lord **${lordPos.id}** D1 House ${lordPos.house} (${lordPos.dignity}) mein aur **Shadbala ${verification.shadbalaPct}%** par hai.\n\n• **Triple-Dasha:** Vimshottari **${md.lord}-${ad.lord}**, Yogini **${chart.activeYogini.md.yogini}**, Chara **${chart.activeChara.md.rashiName}**.\n• **Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates passed).`
          : `**Career & Vocation (D1 + D10 Dashamsa):** 10th Lord **${lordPos.id}** is in House ${lordPos.house} (**${lordPos.dignity}**) with **${verification.shadbalaPct}%** Shadbala and **${verification.savBindus}** SAV bindus.\n\n• **Convergence Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates verified across D10, Shadbala/SAV, Triple-Dasha, and Gochar Double Transit).`;
  } else if (topic === 'marriage') {
    const manglikNote = chart.manglik.isManglik
      ? 'Active Kuja Dosha (check partner symmetry).'
      : chart.manglik.cancelled
        ? 'Kuja Dosha cancelled via Dosha Bhanga.'
        : 'No Kuja Dosha.';
    text =
      lang === 'hi'
        ? `**विवाह एवं सप्तम भाव (D1 + D9 नवांश):** सप्तमेश **${lordPos.id}** भाव ${lordPos.house} (${lordPos.dignity}) में हैं।\n\n• **मांगलिक स्थिति:** ${chart.manglik.reason}\n• **निष्कर्ष:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 गेट)।`
        : lang === 'hinglish'
          ? `**Marriage & D9 Navamsa:** 7th Lord **${lordPos.id}** House ${lordPos.house} (${lordPos.dignity}) mein aur D9 mein ${verification.vargaDignity} par hai.\n\n• **Manglik Check:** ${manglikNote}\n• **Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates).`
          : `**Partnership & Marriage (D1 + D9 Navamsa):** 7th Lord **${lordPos.id}** sits in House ${lordPos.house} (**${lordPos.dignity}**) with **${verification.shadbalaPct}%** Shadbala.\n\n• **Manglik Status:** ${manglikNote}\n• **Convergence Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates verified).`;
  } else if (topic === 'finance') {
    text = `**Property & Wealth (D1 + D4 Chaturthamsa):** 4th Lord **${lordPos.id}** occupies House ${lordPos.house} (**${lordPos.dignity}**) with **${verification.savBindus}** SAV bindus and **${verification.shadbalaPct}%** Shadbala.\n\n• **Convergence Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates verified).`;
  } else if (topic === 'health') {
    text = `**Vitality & Resilience (1st & 6th Axis):** 6th Lord **${lordPos.id}** is in House ${lordPos.house} (**${lordPos.dignity}**), with Lagna Lord **${chart.lagna.rashiLord}** at **${chart.shadbala[isSevenPlanet(chart.lagna.rashiLord) ? chart.lagna.rashiLord : 'Sun'].percentRequired}%** Shadbala.\n\n• **Convergence Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates verified).`;
  } else if (topic === 'dasha') {
    text = `**Triple-Dasha Alignment:**\n• **Vimshottari:** ${verification.vimshottariActive}\n• **Yogini:** ${verification.yoginiActive}\n• **Jaimini Chara:** ${verification.charaActive}\n\n• **Convergence Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates verified).`;
  } else {
    const ak = chart.charaKarakas[0];
    text = `**${profile.name}'s Verified Chart Summary:** Lagna **${chart.lagna.rashiName}** (${chart.lagna.dms}), Moon **${chart.planets.Moon.rashiName}** (${chart.planets.Moon.nakshatra.name} P${chart.planets.Moon.nakshatra.pada}), Atmakaraka **${ak.planet}** (${ak.dms}).\n\n• **Convergence Verdict:** **${verification.convergenceLevel}** (${verification.gatesPassed}/4 gates verified).`;
  }

  const adv = computeSiddhanticTelemetry(chart, lang);
  const birthYear = Number(profile.dob.split('-')[0]) || 1995;
  const ageYears = Math.max(0, new Date().getFullYear() - birthYear);
  const dkp = applyDeshaKalaPatraFilter(target.house, { ageYears }, lang);
  const varsha = computeTajikaVarshaphala(profile, chart, new Date().getFullYear(), lang);
  const safeUpaya = generateSafeUpayas(chart, ad.lord, new Date().getDay(), false, lang);

  const shiftLine =
    adv.bhavaShifts.length > 0
      ? lang === 'hi'
        ? ` भाव चलित में **${adv.bhavaShifts[0].planet}** ${adv.bhavaShifts[0].chalitHouse}वें भाव में फलित है।`
        : ` In Bhava Chalit, **${adv.bhavaShifts[0].planet}** shifts from House ${adv.bhavaShifts[0].rashiHouse} to **House ${adv.bhavaShifts[0].chalitHouse}**.`
      : '';
  const siddhanticTail =
    lang === 'hi'
      ? `\n\n• **सिद्धांतिक v3.0:** त्रि-लग्न **${adv.triLagnaAgreement}** • आत्मकारक **${adv.jaiminiMarkers.atmakaraka}** (कारकांश ${adv.jaiminiMarkers.karakamshaLagna}) • कक्ष्या: **${adv.kakshyaTransitGate.activeTransit}**।${shiftLine}\n• **ताजिक वर्षफल:** ${varsha.summary}\n• **देश-काल-पात्र:** ${dkp}`
      : `\n\n• **Siddhantic v3.0:** Tri-Lagna **${adv.triLagnaAgreement}** • Jaimini AK **${adv.jaiminiMarkers.atmakaraka}** (Karakamsha ${adv.jaiminiMarkers.karakamshaLagna}, UL ${adv.jaiminiMarkers.upapadaLagna}) • Kakshya: **${adv.kakshyaTransitGate.activeTransit}**.${shiftLine}\n• **Varshaphala:** ${varsha.summary}\n• **Context:** ${dkp}`;

  return { kind: 'normal', text: `${text}${siddhanticTail}`, citations, verified: true, verification, safeUpaya };
}
