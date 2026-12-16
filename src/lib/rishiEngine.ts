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
  suggestedWhatIf?: string;
}

interface MentorDecisionState {
  lastDomain: string;
  recommendedOption: string;
  alternateOption: string;
  breakthroughDate: string;
}

const MENTOR_STATE_STORE = new Map<string, MentorDecisionState>();

function dedupeTrigramsClient(text: string): string {
  const seen = new Set<string>();
  return text
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      const words = trimmed.toLowerCase().match(/[a-z0-9\u0900-\u097F]+/g) ?? [];
      const tris: string[] = [];
      for (let i = 0; i <= words.length - 3; i++) {
        tris.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
      }
      const overlap = tris.filter((t) => seen.has(t));
      if (overlap.length >= 2 && trimmed.startsWith('•')) {
        const sents = trimmed.split(/(?<=[.!?])\s+/);
        const kept = sents.filter((s) => {
          const sw = s.toLowerCase().match(/[a-z0-9\u0900-\u097F]+/g) ?? [];
          for (let i = 0; i <= sw.length - 3; i++) {
            if (seen.has(`${sw[i]} ${sw[i + 1]} ${sw[i + 2]}`)) return false;
          }
          return true;
        });
        tris.forEach((t) => seen.add(t));
        return kept.length > 0 ? kept.join(' ') : '';
      }
      tris.forEach((t) => seen.add(t));
      return line;
    })
    .filter((l, idx, arr) => l !== '' || (idx > 0 && arr[idx - 1] !== ''))
    .join('\n');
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

  const qClean = query.toLowerCase().replace(/[^\w\s'\u0900-\u097F]/g, ' ').replace(/\s+/g, ' ').trim();
  const qTokens = qClean.split(/\s+/).filter((t) => t.length >= 2);
  const qLower = ` ${qClean} `;
  const priorState = MENTOR_STATE_STORE.get(profile.id);

  // Check Counterfactual "What If" Query first
  const whatIfMarkers = [
    'what if', 'suppose', 'instead', 'still choose', 'still do', 'still go',
    'what about', 'other option', 'other one', 'kya hoga agar', 'agar main',
    'but i want to', "don't wait", 'dont wait',
  ];
  const isWhatIf =
    whatIfMarkers.some((m) => qLower.includes(m)) ||
    (priorState &&
      priorState.alternateOption
        .toLowerCase()
        .split(/\s+/)
        .filter((t) => t.length >= 3)
        .some((t) => qLower.includes(` ${t} `)) &&
      (query.includes('?') || qLower.includes(' still ') || qLower.includes(' if ')));

  if (isWhatIf) {
    const targetOpt = qLower.includes(' job ') || qLower.includes(' naukri ') || qLower.includes(' salaried ')
      ? 'Conventional Salaried Job'
      : qLower.includes(' business ') || qLower.includes(' vyapar ') || qLower.includes(' startup ')
        ? 'Independent Business / Enterprise'
        : qLower.includes(' wait ') || qLower.includes(' now ') || qLower.includes(' immediate ')
          ? `Proceeding Immediately (before ${priorState?.breakthroughDate ?? 'the peak window'})`
          : priorState?.alternateOption ?? 'Conventional Salaried Job';

    const btDate = priorState?.breakthroughDate ?? 'the next Dasha shift';
    const adHouse = chart.planets[ad.lord].house;
    const mdHouse = chart.planets[md.lord].house;
    const is68 = [6, 8].includes(((adHouse - mdHouse + 12) % 12) + 1);
    const l6 = chart.houses[5].rashiLord;
    const l7 = chart.houses[6].rashiLord;
    const l10 = chart.houses[9].rashiLord;
    const l6Pos = chart.planets[l6];
    const l10Pos = chart.planets[l10];
    const sav11 = chart.ashtakavarga.savByHouse[10] ?? 28;
    const isJob = targetOpt.toLowerCase().includes('job') || targetOpt.toLowerCase().includes('salaried');
    const isBiz = targetOpt.toLowerCase().includes('business') || targetOpt.toLowerCase().includes('enterprise');

    const safeUpayaCf = generateSafeUpayas(chart, ad.lord, new Date().getDay(), false, lang);
    let cfText = '';
    if (lang === 'hi') {
      cfText = isJob
        ? `${profile.name}, यदि आप **${targetOpt}** चुनते हैं, तो आपकी ${md.lord}–${ad.lord} दशा इसे स्थिर आय कवच की तरह चलाएगी, पर स्वतंत्रता की चाह बनी रहेगी।\n\n• **पक्ष (Pros — कुंडली का सहारा):** षष्ठ भाव (${l6}) शुरुआती नकदी प्रवाह को सुरक्षित रखता है और अनावश्यक उतार-चढ़ाव से बचाता है।\n• **चुनौतियाँ (Cons — संभावित घर्षण):** दशमेश ${l10} और ${is68 ? '6/8 कोणीय दबाव' : 'वर्तमान दशा'} के कारण कठोर नियम 8–10 महीनों में बेचैनी दे सकते हैं।\n\n**इसे सुरक्षित कैसे बनाएं (Smart Guardrail):** नौकरी को ${btDate} तक पूंजी जोड़ने के 12-माह के पुल (runway) की तरह उपयोग करें; लंबे बॉन्ड साइन न करें।`
        : `${profile.name}, यदि आप **${targetOpt}** का रास्ता चुनते हैं, तो ${md.lord}–${ad.lord} दशा तेज़ सीख देगी पर नकदी अनुशासन की परीक्षा लेगी।\n\n• **पक्ष (Pros — कुंडली का सहारा):** लाभ भाव (${sav11} बल) और ${l7} स्वतंत्र पहचान बनाने की मजबूत क्षमता देते हैं।\n• **चुनौतियाँ (Cons — संभावित घर्षण):** ${is68 ? '6/8 दशा कोण' : 'अस्थायी गोचर दबाव'} भुगतान में देरी ला सकता है।\n\n**इसे सुरक्षित कैसे बनाएं (Smart Guardrail):** ${btDate} तक कम-लागत मॉडल रखें और बिना जांचे बड़ा कर्ज न लें।`;
    } else {
      cfText = isJob
        ? `${profile.name}, if you still choose **${targetOpt}**, your active ${md.lord}–${ad.lord} cycle treats it as a steady income shield rather than your permanent ceiling.\n\n• **Pros (What supports you in your chart):** Your 6th-house service structure (${l6} in House ${l6Pos.house}) protects monthly cashflow and insulates you from early revenue volatility.\n• **Cons (Where you will face friction):** Because your 10th lord (${l10} in House ${l10Pos.house}) and ${is68 ? '6/8 angular pressure' : 'current Dasha tension'} push for autonomy, rigid hierarchy can trigger restlessness after 8–10 months.\n\n**How to Make It Work (Smart Guardrail):** Use a salaried role strictly as a 12-month capital runway until ${btDate}, without signing long lock-in bonds.`
        : isBiz
          ? `${profile.name}, if you jump into **${targetOpt}** right now, your ${md.lord}–${ad.lord} cycle rewards initiative while testing cashflow patience.\n\n• **Pros (What supports you in your chart):** Your 7th/11th enterprise indicators (${l7} and ${sav11} SAV support) back direct client ownership and scalable upside.\n• **Cons (Where you will face friction):** ${is68 ? 'A 6/8 Dasha angle' : 'Transitional transit pressure'} can stretch payment cycles and test early partner agreements.\n\n**How to Make It Work (Smart Guardrail):** Keep your venture asset-light with zero unhedged debt until ${btDate}, validating revenue on small pilots first.`
          : `${profile.name}, if you proceed with **${targetOpt}**, your ${md.lord}–${ad.lord} cycle gives fast real-world feedback alongside clear guardrails.\n\n• **Pros (What supports you in your chart):** Immediate action removes guesswork and tests assumptions in real life.\n• **Cons (Where you will face friction):** ${is68 ? '6/8 sub-period friction' : 'Transitional timing'} requires extra patience before results compound.\n\n**How to Make It Work (Smart Guardrail):** Keep commitments modular and reversible until ${btDate}.`;
    }

    return {
      kind: 'normal',
      text: sanitizeConversationalOutput(dedupeTrigramsClient(cfText)),
      citations: baseCitations,
      verified: true,
      verification: evaluateFourPointGate(chart, 10, 'D10'),
      safeUpaya: safeUpayaCf,
    };
  }

  type ClientDomain = 'career' | 'marriage' | 'family_mother' | 'wealth' | 'education' | 'health' | 'social' | 'general_live_transit';
  const domainKeywords: Record<Exclude<ClientDomain, 'general_live_transit'>, string[]> = {
    marriage: ['marriage', 'marry', 'marrige', 'marraige', 'wedding', 'partner', 'love', 'arranged', 'spouse', 'wife', 'husband', 'compatibility', 'shaadi', 'shadi', 'vivah', 'rishta', 'विवाह', 'शादी', 'जीवनसाथी'],
    family_mother: ['mom', 'mother', 'maa', 'mummy', 'parents', 'family', 'home', 'ghar', 'upset', 'angry', 'fight', 'argument', 'माँ', 'मम्मी', 'परिवार', 'घर'],
    health: ['sick', 'ill', 'illness', 'health', 'helth', 'fever', 'pain', 'weak', 'tired', 'energy', 'stress', 'sleep', 'stamina', 'vitality', 'fitness', 'recovery', 'sehat', 'tabiyat', 'bimari', 'सेहत', 'स्वास्थ्य', 'तबीयत'],
    wealth: ['money', 'mony', 'wealth', 'finance', 'financial', 'saving', 'savings', 'investing', 'investment', 'property', 'house', 'car', 'debt', 'loan', 'profit', 'income', 'paisa', 'dhan', 'पैसा', 'धन', 'बचत', 'निवेश'],
    education: ['higher studies', 'study', 'studies', 'exam', 'exams', 'college', 'degree', 'upsc', 'competitive', 'research', 'school', 'padhai', 'पढ़ाई', 'परीक्षा', 'शिक्षा'],
    career: ['career', 'carrier', 'job', 'business', 'work', 'profession', 'promotion', 'boss', 'startup', 'interview', 'naukri', 'vyapar', 'kaam', 'करियर', 'नौकरी', 'व्यापार'],
    social: ['travel', 'abroad', 'videsh', 'relocate', 'relocating', 'relocation', 'move', 'moving', 'stay', 'staying', 'friends', 'reputation', 'social', 'विदेश', 'यात्रा'],
  };

  const editDist = (a: string, b: string): number => {
    const dp: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) dp[i][0] = i;
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
      for (let j = 1; j <= b.length; j++) {
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
        );
      }
    }
    return dp[a.length][b.length];
  };

  let topic: ClientDomain = 'general_live_transit';
  let bestScore = 0;
  for (const [dom, words] of Object.entries(domainKeywords) as [Exclude<ClientDomain, 'general_live_transit'>, string[]][]) {
    let sc = 0;
    for (const w of words) {
      if (w.includes(' ') && qLower.includes(` ${w} `)) sc += 2;
    }
    for (const tok of qTokens) {
      if (words.includes(tok)) {
        sc += 1.5;
      } else if (tok.length >= 4) {
        const fuzzy = words.some((w) => !w.includes(' ') && w.length >= 4 && 1 - editDist(tok, w) / Math.max(tok.length, w.length) >= 0.78);
        if (fuzzy) sc += 1.0;
      }
    }
    if (sc > bestScore) {
      bestScore = sc;
      topic = dom;
    }
  }
  const hasBinaryConnector = /\b(or|vs|versus|ya|between|better|suitable|choose)\b|या|अथवा/.test(qLower);
  const hasCareerPoles =
    /\b(job|service|naukri|employment)\b|नौकरी/.test(qLower) &&
    /\b(business|startup|vyapar|freelance|venture|enterprise)\b|व्यापार/.test(qLower);
  if (hasCareerPoles && hasBinaryConnector) {
    topic = 'career';
  }

  const queryMode: 'binary_choice' | 'timing_window' | 'open_guidance' =
    hasCareerPoles || /\b(or|vs|versus|ya|better)\b|या|अथवा/.test(qLower)
      ? 'binary_choice'
      : /\b(when|kab|timing|succeed|success|struggle|breakthrough|safalta|happens|happen)\b|this year|next month|कब|सफलता|संघर्ष/.test(qLower)
        ? 'timing_window'
        : 'open_guidance';

  return buildTopicResponse(topic, queryMode, lang, profile, chart, baseCitations);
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

const RASHI_SHORT_EN = [
  'Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo',
  'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces',
];
const LAGNA_VOICE_EN = [
  'decisive, action-first', 'resourceful, value-building', 'communicative, multi-threaded',
  'protective, intuitive', 'expressive, leadership-minded', 'analytical, systems-focused',
  'diplomatic, partnership-driven', 'investigative, resilient', 'principled, big-picture',
  'structured, long-horizon', 'inventive, community-oriented', 'empathetic, reflective',
];
const HOUSE_THEME_CLIENT_EN: Record<number, string> = {
  1: 'personal initiative', 2: 'savings and voice', 3: 'self-effort and communication',
  4: 'home and foundational assets', 5: 'creative judgment and learning', 6: 'daily discipline and service',
  7: 'partnerships and public dealing', 8: 'deep research and shared resources', 9: 'mentors and long-range vision',
  10: 'visible leadership and reputation', 11: 'networks and steady gains', 12: 'foreign links and quiet strategy',
};

function buildTopicResponse(
  topic: 'career' | 'marriage' | 'family_mother' | 'wealth' | 'education' | 'health' | 'social' | 'general_live_transit',
  queryMode: 'binary_choice' | 'timing_window' | 'open_guidance',
  lang: RishiLanguage,
  profile: BirthProfile,
  chart: KundliChart,
  baseCitations: RishiCitation[]
): RishiResponse {
  const { md, ad } = chart.activeDasha;
  const hMap: Record<typeof topic, { house: number; varga: VargaId }> = {
    career: { house: 10, varga: 'D10' },
    marriage: { house: 7, varga: 'D9' },
    family_mother: { house: 4, varga: 'D4' },
    wealth: { house: 11, varga: 'D2' },
    education: { house: 5, varga: 'D24' },
    health: { house: 6, varga: 'D30' },
    social: { house: 9, varga: 'D4' },
    general_live_transit: { house: 1, varga: 'D9' },
  };
  const target = hMap[topic];
  const verification = evaluateFourPointGate(chart, target.house, target.varga);
  const cusp = chart.houses[target.house - 1];
  const lordPos = chart.planets[cusp.rashiLord];
  const lagnaIdx = chart.lagna.rashi;
  const lagnaName = RASHI_SHORT_EN[lagnaIdx];
  const lagnaVoice = LAGNA_VOICE_EN[lagnaIdx];
  const mdHouses = chart.houses.filter((h) => h.rashiLord === md.lord).map((h) => HOUSE_THEME_CLIENT_EN[h.house]);
  const adHouses = chart.houses.filter((h) => h.rashiLord === ad.lord).map((h) => HOUSE_THEME_CLIENT_EN[h.house]);
  const mdTheme = mdHouses[0] ?? 'personal direction';
  const adTheme = adHouses[0] ?? 'daily execution';

  const citations: RishiCitation[] = [
    ...baseCitations,
    { label: 'House & Dignity', value: `H${target.house} Lord ${lordPos.id} (${lordPos.dignity} in H${lordPos.house})` },
    { label: 'Nakshatra Pada', value: `${lordPos.nakshatra.name} P${lordPos.nakshatra.pada}` },
  ];

  const upayaPlanet: PlanetId =
    topic === 'family_mother'
      ? 'Moon'
      : topic === 'health'
        ? chart.houses[0].rashiLord
        : topic === 'marriage'
          ? 'Venus'
          : ad.lord;
  const safeUpaya = generateSafeUpayas(chart, upayaPlanet, new Date().getDay(), false, lang);
  const strong = verification.gatesPassed >= 3;

  // Binary-Choice Chart Delta Scoring across all 6 domains
  const h10Lord = chart.planets[chart.houses[9].rashiLord];
  const h7Lord = chart.planets[chart.houses[6].rashiLord];
  const h5Lord = chart.planets[chart.houses[4].rashiLord];
  const h4Lord = chart.planets[chart.houses[3].rashiLord];
  const h2Lord = chart.planets[chart.houses[1].rashiLord];
  const h11Lord = chart.planets[chart.houses[10].rashiLord];

  let verdictEn = '';
  let verdictHi = '';
  let chartShowEn = '';
  let chartShowHi = '';

  if (topic === 'career') {
    const bizScore = ([3, 7, 11, 9].includes(h10Lord.house) ? 2 : 0) + (['Mercury', 'Rahu', 'Mars', 'Venus'].includes(md.lord) ? 2 : 0) + chart.houses[6].planets.length + chart.houses[10].planets.length;
    const jobScore = ([6, 10, 2, 1].includes(h10Lord.house) ? 2 : 0) + (['Saturn', 'Sun', 'Moon', 'Jupiter'].includes(md.lord) ? 2 : 0) + chart.houses[5].planets.length + chart.houses[9].planets.length;
    const favorBiz = bizScore > jobScore;
    if (queryMode === 'binary_choice') {
      verdictEn = favorBiz
        ? `${profile.name}, for your ${lagnaName} chart in ${md.lord}–${ad.lord}, **independent Business / Enterprise** holds the stronger edge over a conventional job right now.`
        : `${profile.name}, for your ${lagnaName} chart in ${md.lord}–${ad.lord}, **structured Job / Service leadership** outperforms solo business risk right now.`;
      verdictHi = favorBiz
        ? `${profile.name}, आपकी ${lagnaName} लग्न और ${md.lord}–${ad.lord} दशा में अभी **स्वतंत्र व्यवसाय (Business)** नौकरी से अधिक अनुकूल है।`
        : `${profile.name}, आपकी ${lagnaName} लग्न और ${md.lord}–${ad.lord} दशा में अभी **संगठित नौकरी (Job/Leadership)** अधिक स्थिर प्रगति देगी।`;
    } else {
      verdictEn = `${profile.name}, your ${lagnaName} career axis in ${md.lord}–${ad.lord} rewards steady execution around ${HOUSE_THEME_CLIENT_EN[h10Lord.house]}.`;
      verdictHi = `${profile.name}, आपकी ${lagnaName} लग्न और ${md.lord}–${ad.lord} दशा में कार्यक्षेत्र की उन्नति ${HOUSE_THEME_CLIENT_EN[h10Lord.house]} से जुड़कर आगे बढ़ रही है।`;
    }
    chartShowEn = `Your ${lagnaVoice} temperament channels career growth through ${HOUSE_THEME_CLIENT_EN[h10Lord.house]}, backed by ${chart.charaKarakas.find((k) => k.karaka === 'AmK')?.planet ?? lordPos.id} as your skill driver.`;
    chartShowHi = `आपकी कार्यक्षमता ${HOUSE_THEME_CLIENT_EN[h10Lord.house]} से जुड़कर बढ़ती है और आपका ${md.lord}–${ad.lord} चरण इसी क्षेत्र को सक्रिय कर रहा है।`;
  } else if (topic === 'marriage') {
    const favorLove = ([1, 5, 7, 11].includes(h5Lord.house) || [1, 5, 11].includes(h7Lord.house)) && ['Venus', 'Rahu', 'Moon', 'Mercury'].includes(md.lord);
    verdictEn = favorLove
      ? `${profile.name}, your ${lagnaName} chart and ${md.lord}–${ad.lord} phase lean toward **self-chosen / Love partnership** built on genuine emotional resonance.`
      : `${profile.name}, your ${lagnaName} chart and ${md.lord}–${ad.lord} phase favor **family-guided / Arranged alignment** for steady domestic harmony.`;
    verdictHi = favorLove
      ? `${profile.name}, आपकी ${lagnaName} कुंडली और ${md.lord}–${ad.lord} दशा **स्व-पसंद / प्रेम विवाह** के पक्ष में अधिक स्पष्ट संकेत दे रही है।`
      : `${profile.name}, आपकी ${lagnaName} कुंडली और ${md.lord}–${ad.lord} दशा **परिवार-समर्थित (Arranged) विवाह** में बेहतर स्थिरता दिखाती है।`;
    chartShowEn = `Relationship bonds anchor through ${HOUSE_THEME_CLIENT_EN[h7Lord.house]} with ${chart.manglik.cancelled ? 'natural Mars balance (Parihara) already softening friction' : 'clear mutual expectations needed'}.`;
    chartShowHi = `रिश्तों का तालमेल ${HOUSE_THEME_CLIENT_EN[h7Lord.house]} से जुड़ा है${chart.manglik.cancelled ? ' और मंगल प्रभाव का प्राकृतिक संतुलन मौजूद है।' : '।'}`;
  } else if (topic === 'wealth') {
    const favorInvest = [2, 5, 9, 11].includes(h11Lord.house) && [2, 5, 9, 11].includes(h2Lord.house) && strong;
    verdictEn = favorInvest
      ? `${profile.name}, with ${md.lord}–${ad.lord} supporting your ${lagnaName} gain axis, **measured Investing & asset growth** beats sitting purely in cash.`
      : `${profile.name}, for your ${lagnaName} chart in ${md.lord}–${ad.lord}, **Saving & reserve protection** beats aggressive investing right now.`;
    verdictHi = favorInvest
      ? `${profile.name}, ${md.lord}–${ad.lord} दशा में अभी **समझदारी भरा निवेश (Investing)** केवल बचत से अधिक फलदायी है।`
      : `${profile.name}, ${md.lord}–${ad.lord} दशा में अभी **सुरक्षित बचत (Saving)** आक्रामक निवेश से बेहतर है।`;
    chartShowEn = `Accumulated wealth ties to ${HOUSE_THEME_CLIENT_EN[h2Lord.house]} while cashflow scales via ${HOUSE_THEME_CLIENT_EN[h11Lord.house]}.`;
    chartShowHi = `आपकी बचत ${HOUSE_THEME_CLIENT_EN[h2Lord.house]} और आय प्रवाह ${HOUSE_THEME_CLIENT_EN[h11Lord.house]} से संचालित होता है।`;
  } else if (topic === 'education') {
    const favorStudy = [1, 4, 5, 9].includes(h5Lord.house) || ['Mercury', 'Jupiter', 'Sun', 'Moon'].includes(md.lord);
    verdictEn = favorStudy
      ? `${profile.name}, your ${lagnaName} learning profile in ${md.lord}–${ad.lord} favors **Higher Studies / Structured Certification** right now.`
      : `${profile.name}, your ${lagnaName} chart in ${md.lord}–${ad.lord} rewards **Practical Applied Work & Skill-Building** over purely theoretical study.`;
    verdictHi = favorStudy
      ? `${profile.name}, आपकी ${lagnaName} कुंडली में अभी **उच्च अध्ययन / परीक्षा तैयारी (Higher Studies)** अधिक लाभकारी है।`
      : `${profile.name}, आपकी ${lagnaName} कुंडली में अभी **व्यावहारिक कार्य और कौशल (Applied Work)** अधिक तेजी से आगे बढ़ाएगा।`;
    chartShowEn = `Your ${lagnaVoice} mind absorbs deepest through ${HOUSE_THEME_CLIENT_EN[h5Lord.house]} and ${HOUSE_THEME_CLIENT_EN[h4Lord.house]}.`;
    chartShowHi = `आपकी सीखने की क्षमता ${HOUSE_THEME_CLIENT_EN[h5Lord.house]} से जुड़कर सबसे अच्छा परिणाम देती है।`;
  } else if (topic === 'family_mother') {
    verdictEn = `${profile.name}, recent tension with your mother and at home stems from fast-moving transit pressure hitting your ${lagnaName} 4th-house and Natal Moon axis over the past two months.`;
    verdictHi = `${profile.name}, पिछले कुछ समय में माता और घर-परिवार से जुड़ा तनाव आपके चतुर्थ भाव व चंद्रमा पर अस्थायी गोचर दबाव के कारण बढ़ा है।`;
    chartShowEn = `Your 4th-house lord (${h4Lord.id}) sits in ${HOUSE_THEME_CLIENT_EN[h4Lord.house]}, making unspoken family expectations feel unusually heavy until this short Moon transit clears in 4–6 weeks.`;
    chartShowHi = `चतुर्थेश (${h4Lord.id}) ${HOUSE_THEME_CLIENT_EN[h4Lord.house]} से जुड़ने के कारण घर में भावनात्मक संवेदनशीलता अधिक महसूस हो रही है।`;
  } else if (topic === 'health') {
    verdictEn = `${profile.name}, feeling under the weather or fatigued this month reflects a temporary dip in your ${lagnaName} 1st/6th-house vitality axis (lifestyle guidance only, not medical advice).`;
    verdictHi = `${profile.name}, इस महीने तबीयत या ऊर्जा में कमी लगना आपके लग्न व षष्ठ भाव पर अस्थायी गोचर दबाव का संकेत है (केवल जीवनशैली मार्गदर्शन, चिकित्सीय सलाह नहीं)।`;
    chartShowEn = `Physical stamina tracks ${HOUSE_THEME_CLIENT_EN[chart.planets[chart.houses[0].rashiLord].house]} alongside ${chart.charaKarakas.find((k) => k.karaka === 'AK')?.planet ?? md.lord} recovery pacing.`;
    chartShowHi = `आपकी शारीरिक सहनशक्ति ${HOUSE_THEME_CLIENT_EN[chart.planets[chart.houses[0].rashiLord].house]} के संतुलन पर निर्भर करती है।`;
  } else if (topic === 'general_live_transit') {
    const transitsNow = getCurrentTransitRashis();
    const jupHouse = ((transitsNow.jupiterRashi - lagnaIdx + 12) % 12) + 1;
    const satHouse = ((transitsNow.saturnRashi - lagnaIdx + 12) % 12) + 1;
    verdictEn = `${profile.name}, in your ${lagnaName} chart right now, live transits are spotlighting ${HOUSE_THEME_CLIENT_EN[jupHouse]} and ${HOUSE_THEME_CLIENT_EN[satHouse]}.`;
    verdictHi = `${profile.name}, आपकी ${lagnaName} कुंडली में अभी मुख्य गोचर ${HOUSE_THEME_CLIENT_EN[jupHouse]} और ${HOUSE_THEME_CLIENT_EN[satHouse]} को सक्रिय कर रहा है।`;
    chartShowEn = `Your ${lagnaVoice} temperament channels ${md.lord}–${ad.lord} energy best through ${HOUSE_THEME_CLIENT_EN[jupHouse]}.`;
    chartShowHi = `आपका ${md.lord}–${ad.lord} चरण इस समय ${HOUSE_THEME_CLIENT_EN[jupHouse]} में स्पष्ट प्रगति दे रहा है।`;
  } else {
    const favorRelocate = [3, 9, 11, 12].includes(h4Lord.house) || ['Rahu', 'Venus', 'Saturn', 'Mercury'].includes(md.lord);
    verdictEn = favorRelocate
      ? `${profile.name}, for your ${lagnaName} chart in ${md.lord}–${ad.lord}, **Relocating / expanding into a new environment** offers stronger momentum than staying static.`
      : `${profile.name}, for your ${lagnaName} chart in ${md.lord}–${ad.lord}, **Consolidating at Home / Staying Put** outperforms a disruptive move right now.`;
    verdictHi = favorRelocate
      ? `${profile.name}, आपकी ${lagnaName} लग्न और ${md.lord}–${ad.lord} दशा में **स्थान परिवर्तन / नई जगह जाना (Relocation)** अधिक प्रगति देगा।`
      : `${profile.name}, आपकी ${lagnaName} लग्न और ${md.lord}–${ad.lord} दशा में अभी **मौजूदा स्थान व परिवार को मजबूत करना** बेहतर रहेगा।`;
    chartShowEn = `Home roots and social reputation link directly to ${HOUSE_THEME_CLIENT_EN[h4Lord.house]}.`;
    chartShowHi = `घर-परिवार और सामाजिक दायरा ${HOUSE_THEME_CLIENT_EN[h4Lord.house]} से सीधे जुड़ा है।`;
  }

  const nowMs = Date.now();
  const horizonMs = nowMs + 36 * 30.4375 * 86400 * 1000;
  const fmtMY = (ms: number, useHi: boolean) =>
    new Date(ms).toLocaleDateString(useHi ? 'hi-IN' : 'en-US', { month: 'long', year: 'numeric' });
  const allAds = chart.dashas.flatMap((m) => m.children ?? []);
  const currAd = allAds.find((a) => nowMs >= a.startMs && nowMs <= a.endMs) ?? ad;
  const currEndLabel = fmtMY(currAd.endMs, lang === 'hi');
  const upcomingAds = allAds.filter((a) => a.startMs >= currAd.endMs - 86400000 && a.startMs <= horizonMs);
  const winningAd =
    upcomingAds.find((a) => {
      const ruled = chart.houses.filter((h) => h.rashiLord === a.lord).map((h) => h.house);
      const hPos = chart.planets[a.lord].house;
      return ruled.some((h) => [1, 4, 5, 7, 9, 10, 11].includes(h)) || [1, 5, 9, 10, 11].includes(hPos);
    }) ??
    upcomingAds[0] ??
    currAd;
  const winRange = `${fmtMY(winningAd.startMs, lang === 'hi')} – ${fmtMY(Math.min(winningAd.endMs, horizonMs), lang === 'hi')}`;
  const trigTheme = HOUSE_THEME_CLIENT_EN[chart.planets[winningAd.lord].house] ?? 'personal growth';
  const currRelDiff = ((chart.planets[currAd.lord].house - chart.planets[md.lord].house + 12) % 12) + 1;
  const shadashtaka = currRelDiff === 6 || currRelDiff === 8;

  let suggestedWhatIf: string | undefined;
  if (topic === 'career' && queryMode === 'binary_choice') {
    const bizScore = ([3, 7, 11, 9].includes(h10Lord.house) ? 2 : 0) + (['Mercury', 'Rahu', 'Mars', 'Venus'].includes(md.lord) ? 2 : 0) + chart.houses[6].planets.length + chart.houses[10].planets.length;
    const jobScore = ([6, 10, 2, 1].includes(h10Lord.house) ? 2 : 0) + (['Saturn', 'Sun', 'Moon', 'Jupiter'].includes(md.lord) ? 2 : 0) + chart.houses[5].planets.length + chart.houses[9].planets.length;
    const favorBiz = bizScore > jobScore;
    const recOpt = favorBiz ? 'Independent Business / Enterprise' : 'Conventional Salaried Job';
    const altOpt = favorBiz ? 'Conventional Salaried Job' : 'Independent Business / Enterprise';
    suggestedWhatIf = favorBiz ? 'What if I choose Job instead?' : 'What if I start Business instead?';
    MENTOR_STATE_STORE.set(profile.id, {
      lastDomain: 'career',
      recommendedOption: recOpt,
      alternateOption: altOpt,
      breakthroughDate: currEndLabel,
    });
  } else if (queryMode === 'timing_window') {
    suggestedWhatIf = `What if I don't wait until ${currEndLabel}?`;
    MENTOR_STATE_STORE.set(profile.id, {
      lastDomain: topic,
      recommendedOption: `Wait until ${currEndLabel}`,
      alternateOption: 'Proceeding Immediately',
      breakthroughDate: currEndLabel,
    });
  }

  let text = '';
  if (queryMode === 'timing_window') {
    const domainTimingLeadEn =
      topic === 'marriage'
        ? `${profile.name}, your chart points to a supportive **marriage & partnership window between ${winRange}**, when ${winningAd.lord} activates your 7th-house and Navamsa bond.`
        : topic === 'family_mother'
          ? `${profile.name}, emotional harmony with your mother eases steadily into **${winRange}**, once the short-term 4th-house and Moon transit clears.`
          : topic === 'health'
            ? `${profile.name}, your vitality and recovery rhythm strengthen cleanly into **${winRange}**, as your Lagna and 6th-house cycle stabilizes (lifestyle guidance only, not medical advice).`
            : `${profile.name}, your chart points to a clear breakthrough window between **${winRange}**, when the ${winningAd.lord} cycle activates ${trigTheme}.`;

    const domainTimingAvoidEn =
      topic === 'marriage'
        ? `Avoid forcing relationship ultimatums before **${currEndLabel}** or spending on paid marriage rituals.`
        : topic === 'family_mother'
          ? `Avoid defending yourself sharply or re-opening old family arguments before **${currEndLabel}**.`
          : topic === 'health'
            ? `Avoid late nights, skipped meals, or ignoring persistent symptoms before **${currEndLabel}**—consult a doctor whenever needed.`
            : `Avoid impulsive commitments or unhedged risk before **${currEndLabel}**.`;

    if (lang === 'hi') {
      text = `${profile.name}, आपकी कुंडली के अनुसार प्रमुख सकारात्मक बदलाव काल **${winRange}** के बीच बन रहा है।\n\n• **अभी ऐसा क्यों लग रहा है:** ${chartShowHi}\n• **यह चरण कब तक रहेगा:** वर्तमान दबाव वाला चरण **${currEndLabel}** तक धीरे-धीरे कम होकर सहज होगा।\n• **क्या करें (What to Lean Into):** ${md.lord}–${currAd.lord} के इस दौर में धैर्य, नियमित संवाद और संतुलित दिनचर्या बनाए रखें।\n• **क्या टालें (What to Avoid):** ${currEndLabel} से पहले जल्दबाजी में भावनात्मक प्रतिक्रिया या बड़ा जोखिम न लें।`;
    } else if (lang === 'hinglish') {
      text = `${domainTimingLeadEn}\n\n• **Abhi aisa kyun lag raha hai:** ${chartShowEn}\n• **Yeh phase kab tak chalega:** Yeh testing sub-period **${currEndLabel}** tak taper off ho jayega.\n• **What to Lean Into:** Steady routine aur calm conversation maintain karein.\n• **What to Avoid:** ${domainTimingAvoidEn}`;
    } else {
      text = `${domainTimingLeadEn}\n\n• **Why this is happening right now:** Inside ${md.lord}, the active ${currAd.lord} sub-period puts ${shadashtaka ? 'angular friction' : 'quiet groundwork'} across ${adTheme}, making this month feel heavier than usual.\n• **How long this current phase lasts:** This testing phase tapers off by **${currEndLabel}**, clearing space for calmer progress.\n• **What to Lean Into:** ${chartShowEn}\n• **What to Avoid:** ${domainTimingAvoidEn}`;
    }
  } else if (lang === 'hi') {
    text = `${verdictHi}\n\n• **कुंडली का संकेत:** ${chartShowHi}\n• **वर्तमान दशा और अवधि:** ${md.lord}–${ad.lord} दशा ${mdTheme} पर केंद्रित है और वर्तमान चरण **${currEndLabel}** तक चलेगा।\n• **क्या करें (What to Lean Into):** ${strong ? 'अपनी मुख्य योजना को नियमित रूप से आगे बढ़ाएं।' : 'कौशल और आधार को शांत ढंग से मजबूत करें।'}\n• **क्या टालें (What to Avoid):** ${currEndLabel} से पहले बिना सोचे-समझे बड़ा बदलाव न करें।`;
  } else if (lang === 'hinglish') {
    text = `${verdictEn}\n\n• **Chart kya dikhata hai:** ${chartShowEn}\n• **Current Dasha & timing:** ${md.lord}–${ad.lord} cycle abhi ${mdTheme} par focus kar raha hai aur yeh phase **${currEndLabel}** tak chalega.\n• **What to Lean Into:** Apni strengths par steady execution rakhein.\n• **What to Avoid:** ${currEndLabel} se pehle impulsive commitments avoid karein.`;
  } else {
    const dashaPhrase = mdTheme === HOUSE_THEME_CLIENT_EN[h10Lord.house] ? adTheme : mdTheme;
    text = `${verdictEn}\n\n• **What your chart shows:** ${chartShowEn}\n• **Current Dasha & timing:** Your active ${md.lord}–${ad.lord} chapter emphasizes ${dashaPhrase} (${strong ? 'supporting steady execution' : 'favoring structured preparation'}) and this phase runs until **${currEndLabel}**.\n• **What to Lean Into:** Build measurable proof of skill and lean on trusted advisors.\n• **What to Avoid:** Avoid impulsive switches or unhedged financial commitments before **${currEndLabel}**.${suggestedWhatIf ? `\n\n*Considering the other route? Ask "${suggestedWhatIf}" for exact chart-backed pros and cons.*` : ''}`;
  }

  return {
    kind: 'normal',
    text: sanitizeConversationalOutput(dedupeTrigramsClient(text)),
    citations,
    verified: true,
    verification,
    safeUpaya,
    suggestedWhatIf,
  };
}
