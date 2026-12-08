import type { BirthProfile, KundliChart, PlanetId, RashiIndex, SevenPlanetId } from './jyotishTypes';
import type { RishiLanguage } from './rishiEngine';
import { RASHI_LORDS, RASHI_NAMES } from './jyotishEngine';

export interface LifePillarNarrative {
  id: 'career' | 'money' | 'love' | 'health' | 'luck';
  title: string;
  headline: string;
  summary: string;
  mathBasis: string;
}

export interface DashaChapterNarrative {
  title: string;
  dateRange: string;
  focusText: string;
  smoothOrChallenging: string;
  practicalActions: [string, string, string];
  mathBasis: string;
}

export interface PlainLanguageBlueprint {
  language: RishiLanguage;
  personalityHeadline: string;
  personalitySummary: string;
  personalityMathBasis: string;
  pillars: LifePillarNarrative[];
  currentChapter: DashaChapterNarrative;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

export function formatHumanDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return `${String(d).padStart(2, '0')} ${MONTHS_SHORT[m - 1]} ${y}`;
}

function isSeven(p: PlanetId): p is SevenPlanetId {
  return p !== 'Rahu' && p !== 'Ketu';
}

const LAGNA_PERSONALITY: Record<RashiIndex, Record<RishiLanguage, { headline: string; body: string }>> = {
  0: {
    en: { headline: 'Bold Initiator & Natural Pioneer', body: 'You move fastest when you can take the lead, solve problems hands-on, and turn fresh ideas into action before others finish debating.' },
    hinglish: { headline: 'Tez Shuruat Karne Wale & Natural Leader', body: 'Aap tab sabse best perform karte hain jab aapko lead lene aur naye ideas ko turant action mein badalne ki azaadi milti hai.' },
    hi: { headline: 'साहसी नेतृत्वकर्ता एवं पहल करने वाले', body: 'जब आपको स्वयं आगे बढ़कर नए कार्यों की शुरुआत करने और सीधे समाधान निकालने का अवसर मिलता है, तब आपकी प्रतिभा सबसे अधिक निखरती है।' },
  },
  1: {
    en: { headline: 'Steady Builder of Lasting Value', body: 'You value calm consistency, tactile quality, and financial security. Once you commit to a goal, your patience outlasts almost everyone around you.' },
    hinglish: { headline: 'Sthirta aur Value Banane Wale', body: 'Aapko shanti, quality aur long-term security pasand hai. Ek baar aap kisi goal ko pakad lein, toh aapka patience sabko peeche chhod deta hai.' },
    hi: { headline: 'स्थायी मूल्य और स्थिरता के निर्माता', body: 'आप धैर्य, गुणवत्ता और दीर्घकालिक सुरक्षा को महत्व देते हैं। एक बार किसी लक्ष्य को चुन लेने के बाद आपकी निरंतरता आपको सफलता दिलाती है।' },
  },
  2: {
    en: { headline: 'Quick-Minded Communicator & Connector', body: 'Curiosity drives you. You learn rapidly, connect dots across unrelated fields, and thrive in conversations, writing, and strategy.' },
    hinglish: { headline: 'Tez Dimag aur Baatcheet ke Maahir', body: 'Aapki curiosity aapko aage badhati hai. Aap nayi cheezein jaldi seekhte hain aur alag-alag fields ke logon ko aasani se jod lete hain.' },
    hi: { headline: 'तीव्र बुद्धि एवं कुशल संवादकर्ता', body: 'जिज्ञासा आपकी सबसे बड़ी शक्ति है। आप नई बातें तेजी से सीखते हैं और अलग-अलग विषयों के बीच सहज संबंध जोड़कर संवाद व रणनीति में आगे रहते हैं।' },
  },
  3: {
    en: { headline: 'Protective Nurturer with Deep Intuition', body: 'You read emotional undercurrents accurately and create a sense of home wherever you work. Your instincts about people rarely miss.' },
    hinglish: { headline: 'Gehri Samajh aur Care Karne Wale', body: 'Aap logon ke emotions ko bina bole samajh lete hain aur jahan bhi kaam karte hain wahan apnapan bana dete hain.' },
    hi: { headline: 'संवेदनशील संरक्षक एवं गहरी अंतर्दृष्टि', body: 'आप लोगों की भावनाओं को गहराई से समझते हैं और अपने आसपास सुरक्षा व अपनेपन का वातावरण बना लेते हैं।' },
  },
  4: {
    en: { headline: 'Warm Authority & Creative Presence', body: 'You carry natural dignity and inspire confidence in rooms you walk into. Generous leadership and creative pride bring out your best.' },
    hinglish: { headline: 'Garima aur Creative Leadership', body: 'Aapki personality mein natural confidence hai jo doosron ko inspire karta hai. Jab aapko respect aur creative freedom milti hai, aap shine karte hain.' },
    hi: { headline: 'गरिमामय नेतृत्व एवं रचनात्मक तेज', body: 'आपके व्यक्तित्व में स्वाभाविक आत्मविश्वास और गरिमा है। जब आपको सम्मान और रचनात्मक स्वतंत्रता मिलती है, तो आप दूसरों के लिए प्रेरणा बनते हैं।' },
  },
  5: {
    en: { headline: 'Sharp Analyst & Quiet Problem-Solver', body: 'You naturally spot details others miss and build trust through structured, reliable execution.' },
    hinglish: { headline: 'Barikiyon ke Maahir & Reliable Executor', body: 'Aap woh chhoti details turant pakad lete hain jo baaki log miss kar dete hain, aur apne systematic kaam se bharosa jeet lete hain.' },
    hi: { headline: 'सूक्ष्म विश्लेषक एवं विश्वसनीय कार्यशैली', body: 'आप बारीकियों को तुरंत पकड़ लेते हैं और अपने व्यवस्थित काम से लोगों का भरोसा जीतते हैं।' },
  },
  6: {
    en: { headline: 'Graceful Diplomat & Fairness Seeker', body: 'You instinctively look for balance, win-win partnerships, and refined aesthetics. People turn to you to mediate and bring harmony.' },
    hinglish: { headline: 'Santulan aur Partnership ke Maahir', body: 'Aap har situation mein balance aur fairness dhoondhte hain. Log aapse salah lene aur maamle suljhane aate hain.' },
    hi: { headline: 'संतुलित कूटनीतिज्ञ एवं न्यायप्रिय व्यक्तित्व', body: 'आप हर परिस्थिति में संतुलन, सौंदर्य और निष्पक्षता खोजते हैं। लोग आपसे सलाह लेने और सामंजस्य बनाने की अपेक्षा रखते हैं।' },
  },
  7: {
    en: { headline: 'Focused Strategist with Quiet Resilience', body: 'You rarely share everything you know, preferring deep research and decisive transformation. Setbacks only sharpen your resolve.' },
    hinglish: { headline: 'Gehre Sochne Wale & Strong Strategist', body: 'Aap kam bolte hain par gehra sochte hain. Mushkil waqt aapko todta nahi, balki aur mazboot aur focused bana deta hai.' },
    hi: { headline: 'गहन रणनीतिकार एवं अडिग धैर्य', body: 'आप सतही बातों से दूर रहकर गहन शोध और ठोस निर्णय पर विश्वास रखते हैं। चुनौतियाँ आपके संकल्प को और मजबूत बनाती हैं।' },
  },
  8: {
    en: { headline: 'Optimistic Explorer & Purpose-Driven Mentor', body: 'You need a big "why" behind your work. Teaching, travel, ethics, and big-picture vision keep your energy alive.' },
    hinglish: { headline: 'Bade Vision aur Seekhne ke Shaukeen', body: 'Aapke kaam ke peeche ek bada maksad hona zaroori hai. Naya gyan, travel aur doosron ko guide karna aapko energy deta hai.' },
    hi: { headline: 'आशावादी अन्वेषक एवं उद्देश्यपूर्ण मार्गदर्शक', body: 'आपके कार्यों के पीछे एक बड़ा उद्देश्य होना आवश्यक है। ज्ञान, यात्रा और सही मार्गदर्शन आपकी ऊर्जा को जीवंत रखते हैं।' },
  },
  9: {
    en: { headline: 'Disciplined Architect of Long-Term Mastery', body: 'You earn respect slowly and permanently. Practical planning, patience, and taking responsibility early are your hidden superpowers.' },
    hinglish: { headline: 'Mehnat aur Planning se Kamyabi Paane Wale', body: 'Aapki kamyabi dheere par pakki hoti hai. Practical planning aur zimmedari nibhana aapki sabse badi taqat hai.' },
    hi: { headline: 'अनुशासित शिल्पकार एवं दीर्घकालिक सिद्धि', body: 'आपकी सफलता धीरे-धीरे परंतु अत्यंत स्थायी होती है। व्यावहारिक योजना और धैर्यपूर्वक दायित्व निभाना आपकी सबसे बड़ी शक्ति है।' },
  },
  10: {
    en: { headline: 'Independent Thinker & Systems Innovator', body: 'You question outdated rules and spot future trends early. Community causes and original ideas fuel your best chapters.' },
    hinglish: { headline: 'Alag Soch aur Future-Ready Innovator', body: 'Aap purane rules ko blindly follow nahi karte aur naye trends jaldi samajh lete hain. Original ideas aapki pehchan hain.' },
    hi: { headline: 'स्वतंत्र चिंतक एवं भविष्यदृष्टा नवप्रवर्तक', body: 'आप पुरानी लकीरों से हटकर सोचते हैं और आने वाले बदलावों को समय से पहले भांप लेते हैं। मौलिक विचार आपकी पहचान हैं।' },
  },
  11: {
    en: { headline: 'Empathetic Visionary & Creative Healer', body: 'You blend imagination with quiet compassion. Music, reflection, and meaningful service recharge you deeply.' },
    hinglish: { headline: 'Kalpanasheel aur Dayalu Personality', body: 'Aapmein creativity aur compassion ka sundar sangam hai. Shanti, music aur meaningful kaam aapko andar se recharge karte hain.' },
    hi: { headline: 'संवेदनशील स्वप्नदृष्टा एवं करुणामय हृदय', body: 'आपके भीतर कल्पनाशक्ति और करुणा का सुंदर संगम है। शांत चिंतन, कला और सार्थक सेवा आपको भीतर से ऊर्जा देते हैं।' },
  },
};

const PLANET_FOCUS: Record<PlanetId, Record<RishiLanguage, { focus: string; actions: [string, string, string] }>> = {
  Sun: {
    en: {
      focus: 'Stepping into visibility, owning your authority, and clarifying your core life direction.',
      actions: ['Keep a consistent morning wake-up routine before 7:00 AM.', 'Take clear ownership of one stalled responsibility at work.', 'Offer water to the morning sun or spend 10 minutes in early sunlight.'],
    },
    hinglish: {
      focus: 'Apni pehchan banana, confidence ke saath lead lena aur life direction clear karna.',
      actions: ['Subah 7 baje se pehle uthne ka regular routine rakhein.', 'Kaam par kisi ek atki hui zimmedari ki ownership khud lein.', 'Subah ki dhoop mein 10 minute bitayein ya Surya ko jal dein.'],
    },
    hi: {
      focus: 'अपनी पहचान बनाना, आत्मविश्वास से नेतृत्व संभालना और जीवन की दिशा स्पष्ट करना।',
      actions: ['प्रातः 7 बजे से पहले उठने की नियमित दिनचर्या रखें।', 'कार्यक्षेत्र में किसी एक रुके हुए दायित्व की जिम्मेदारी स्वयं लें।', 'प्रातःकालीन सूर्य की धूप में 10 मिनट बिताएं या सूर्य को अर्घ्य दें।'],
    },
  },
  Moon: {
    en: {
      focus: 'Emotional balance, home harmony, nurturing key relationships, and trusting your intuition.',
      actions: ['Protect 7–8 hours of restful sleep and stay well hydrated.', 'Have an unhurried, supportive conversation with family this week.', 'Spend quiet time near water or practice 5 minutes of slow breathing before bed.'],
    },
    hinglish: {
      focus: 'Mann ki shanti, ghar-parivar mein sukh aur apne intuition par bharosa rakhna.',
      actions: ['7–8 ghante ki poori neend aur paani peene par dhyan dein.', 'Is hafte parivar ke saath bina jaldbazi ke achhi baatcheet karein.', 'Sone se pehle 5 minute deep breathing ya shant dhyan karein.'],
    },
    hi: {
      focus: 'मानसिक संतुलन, पारिवारिक सुख, आत्मीय संबंध और अपनी अंतर्ज्ञान शक्ति पर विश्वास।',
      actions: ['प्रतिदिन 7–8 घंटे की शांत नींद और पर्याप्त जल सेवन का ध्यान रखें।', 'इस सप्ताह परिवार के साथ बिना जल्दबाजी के आत्मीय संवाद करें।', 'सोने से पहले 5 मिनट धीमा प्राणायाम या शांत ध्यान करें।'],
    },
  },
  Mars: {
    en: {
      focus: 'Channeling raw energy into disciplined execution, fitness, and decisive action without impatience.',
      actions: ['Schedule 30 minutes of physical movement daily to burn restless energy.', 'Pause 10 seconds before replying when provoked.', 'Finish one concrete physical or technical task start-to-finish today.'],
    },
    hinglish: {
      focus: 'Apni energy ko gusse mein nahi balki fitness, focus aur fast execution mein lagana.',
      actions: ['Roz 30 minute physical exercise ya brisk walk zaroor karein.', 'Gussa aane par reply karne se pehle 10 second rukhein.', 'Aaj kisi ek pending practical kaam ko shuru se end tak poora karein.'],
    },
    hi: {
      focus: 'ऊर्जा को क्रोध के बजाय शारीरिक स्वास्थ्य, अनुशासन और ठोस कार्यसिद्धि में लगाना।',
      actions: ['प्रतिदिन 30 मिनट व्यायाम या तेज सैर अवश्य करें।', 'तनाव या उकसावे की स्थिति में उत्तर देने से पहले 10 सेकंड रुकें।', 'आज किसी एक अधूरे व्यावहारिक कार्य को आरंभ से अंत तक पूर्ण करें।'],
    },
  },
  Mercury: {
    en: {
      focus: 'Learning new skills, organizing finances, clear writing/speaking, and smart networking.',
      actions: ['Write down your top 3 priorities and track expenses cleanly.', 'Reach out to a mentor, peer, or client with a crisp message.', 'Read or study something practical for 20 minutes daily.'],
    },
    hinglish: {
      focus: 'Nayi skills seekhna, hisaab-kitab saaf rakhna aur smart communication se aage badhna.',
      actions: ['Apni top 3 priorities likh kar rakhein aur kharchon ka hisaab track karein.', 'Kisi mentor ya colleague ko ek clear, helpful message bhejein.', 'Roz 20 minute koi practical skill ya book padhein.'],
    },
    hi: {
      focus: 'नए कौशल सीखना, आर्थिक हिसाब व्यवस्थित रखना और स्पष्ट संवाद से प्रगति करना।',
      actions: ['अपनी शीर्ष 3 प्राथमिकताएँ लिखें और व्यय का स्पष्ट हिसाब रखें।', 'किसी मार्गदर्शक या सहयोगी से स्पष्ट और सार्थक संवाद करें।', 'प्रतिदिन 20 मिनट किसी उपयोगी विषय या पुस्तक का अध्ययन करें।'],
    },
  },
  Jupiter: {
    en: {
      focus: 'Growth, wise expansion, ethical wealth, mentorship, and long-term luck through generosity.',
      actions: ['Say yes to a learning opportunity, teaching role, or wise counsel.', 'Invest time in long-term plans rather than short-term shortcuts.', 'Express gratitude or share knowledge freely with someone younger.'],
    },
    hinglish: {
      focus: 'Growth, sahi gyan, imaandari se tarakki aur bade goals par kaam karna.',
      actions: ['Seekhne, sikhane ya achhi salah lene ke mauke ko haan kahein.', 'Short-cut ke bajay long-term stable planning par focus karein.', 'Kisi chhote ya junior ki bina swarth madad ya guidance karein.'],
    },
    hi: {
      focus: 'विकास, सद्बुद्धि, नैतिक समृद्धि, मार्गदर्शन और दीर्घकालिक उन्नति।',
      actions: ['सीखने, सिखाने या किसी अनुभवी व्यक्ति से सलाह लेने के अवसर को स्वीकार करें।', 'तात्कालिक शॉर्टकट के बजाय दीर्घकालिक योजनाओं में समय लगाएं।', 'किसी कनिष्ठ या विद्यार्थी का निःस्वार्थ मार्गदर्शन करें।'],
    },
  },
  Venus: {
    en: {
      focus: 'Harmony in relationships, creative refinement, comfort, and appreciating beauty in daily life.',
      actions: ['Declutter and refresh your workspace or bedroom for calm aesthetics.', 'Plan a thoughtful gesture for your partner or close loved ones.', 'Avoid impulse luxury spending; invest in lasting quality instead.'],
    },
    hinglish: {
      focus: 'Rishton mein mithas, creativity, sukoon aur apni lifestyle ko sundar banana.',
      actions: ['Apne kaam karne ki jagah ya kamre ko saaf aur pleasant rakhein.', 'Partner ya close family ke liye koi pyaara gesture plan karein.', 'Bina soche kharch se bachein; sirf lasting quality par invest karein.'],
    },
    hi: {
      focus: 'संबंधों में मधुरता, रचनात्मक सौंदर्य, सुख-सुविधा और संतुलित जीवनशैली।',
      actions: ['अपने कार्यस्थल या कक्ष को स्वच्छ और सुव्यवस्थित रखें।', 'जीवनसाथी या प्रियजनों के लिए कोई आत्मीय समय या भेंट नियोजित करें।', 'आवेगपूर्ण खर्च से बचें और टिकाऊ गुणवत्ता में निवेश करें।'],
    },
  },
  Saturn: {
    en: {
      focus: 'Steady discipline, building unshakeable foundations, patience, and cutting away distractions.',
      actions: ['Show up consistently on boring, foundational tasks—they compound now.', 'Respect deadlines and honor commitments to elders or team members.', 'Keep Saturdays simple, organized, and free of unnecessary clutter.'],
    },
    hinglish: {
      focus: 'Lagatar mehnat, mazboot foundation banana, sabr rakhna aur distractions hatana.',
      actions: ['Jo boring par zaroori kaam hain unhe roz bina skip kiye karein.', 'Deadlines aur badon se kiye vaadon ko poori imaandari se nibhayein.', 'Shanivar ko sadgi aur planning ke saath bitayein.'],
    },
    hi: {
      focus: 'निरंतर अनुशासन, सुदृढ़ नींव का निर्माण, धैर्य और व्यर्थ के भटकाव से दूरी।',
      actions: ['दैनिक आवश्यक कार्यों को बिना आलस्य के नियमित रूप से पूरा करें।', 'समय-सीमाओं और बड़ों या सहकर्मियों से किए गए वादों का सम्मान करें।', 'शनिवार को सादगी, व्यवस्था और आत्मचिंतन के साथ बिताएं।'],
    },
  },
  Rahu: {
    en: {
      focus: 'Breaking out of comfort zones, unconventional breakthroughs, technology, and global thinking.',
      actions: ['Verify facts twice before trusting sudden promises or hype.', 'Channel curiosity into modern skills, tech, or cross-cultural work.', 'Keep a grounding daily routine so rapid changes do not scatter your focus.'],
    },
    hinglish: {
      focus: 'Comfort zone se bahar nikalna, naye trends/tech seekhna aur unconventional growth.',
      actions: ['Kisi bhi badi ya achanak offer par bharosa karne se pehle facts check karein.', 'Apni curiosity ko modern skills ya technology mein lagayein.', 'Tez badlaav ke beech apna daily routine grounded rakhein.'],
    },
    hi: {
      focus: 'सीमित दायरे से बाहर निकलना, आधुनिक तकनीक व नए क्षेत्रों में अनूठी प्रगति।',
      actions: ['किसी भी अचानक मिलने वाले बड़े प्रस्ताव की तथ्यात्मक जांच अवश्य करें।', 'अपनी जिज्ञासा को आधुनिक कौशल, तकनीक या नए अवसरों में लगाएं।', 'तेज बदलावों के बीच अपनी दैनिक दिनचर्या को स्थिर बनाए रखें।'],
    },
  },
  Ketu: {
    en: {
      focus: 'Inner clarity, simplifying your life, letting go of what no longer fits, and deep mastery.',
      actions: ['Let go of one draining habit or unnecessary obligation this week.', 'Spend 10 minutes in quiet reflection, journaling, or meditation daily.', 'Focus on depth and craftsmanship rather than chasing external applause.'],
    },
    hinglish: {
      focus: 'Andar ki clarity, simple living, bekaar ki cheezon ko chhodna aur deep focus.',
      actions: ['Is hafte kisi ek thakane wali aadat ya faltu zimmedari ko chhodein.', 'Roz 10 minute shant dhyan ya journaling ke liye nikaalein.', 'Bahari dikhawe ke bajay kaam ki gehrai par dhyan dein.'],
    },
    hi: {
      focus: 'आंतरिक स्पष्टता, सरल जीवन, अनुपयोगी बोझ से मुक्ति और गहन एकाग्रता।',
      actions: ['इस सप्ताह किसी एक थकाने वाली आदत या अनावश्यक दायित्व को छोड़ें।', 'प्रतिदिन 10 मिनट मौन ध्यान या आत्मचिंतन के लिए निकालें।', 'बाहरी प्रशंसा के बजाय अपने कार्य की गहराई और गुणवत्ता पर ध्यान दें।'],
    },
  },
};

export function generatePlainLanguageBlueprint(
  _profile: BirthProfile,
  chart: KundliChart,
  lang: RishiLanguage,
  targetMs: number = Date.now()
): PlainLanguageBlueprint {
  const lagnaRashi = chart.lagna.rashi;
  const pers = LAGNA_PERSONALITY[lagnaRashi][lang];
  const d9Lagna = RASHI_NAMES[chart.vargas.D9.lagnaRashi];
  const personalityMathBasis = `D1 Lagna: ${chart.lagna.rashiName} (${chart.lagna.dms}), Lord ${chart.lagna.rashiLord} in H${chart.planets[chart.lagna.rashiLord].house}; D9 Navamsa Lagna: ${d9Lagna}.`;

  // 5 Everyday Life Pillars
  const h10Lord = RASHI_LORDS[chart.houses[9].rashi];
  const h10Pos = chart.planets[h10Lord];
  const amk = chart.charaKarakas.find((c) => c.karaka === 'AmK')!;
  const careerSav = chart.ashtakavarga.savByHouse[9];
  const careerSb = isSeven(h10Lord) ? chart.shadbala[h10Lord].percentRequired : 100;

  const h2Lord = RASHI_LORDS[chart.houses[1].rashi];
  const h11Lord = RASHI_LORDS[chart.houses[10].rashi];
  const moneySav = Math.round((chart.ashtakavarga.savByHouse[1] + chart.ashtakavarga.savByHouse[10]) / 2);

  const h7Lord = RASHI_LORDS[chart.houses[6].rashi];
  const dk = chart.charaKarakas.find((c) => c.karaka === 'DK')!;
  const d9H7LordHouse = chart.vargas.D9.planetHouses[h7Lord];

  const moonPos = chart.planets.Moon;
  const lagnaSb = isSeven(chart.lagna.rashiLord) ? chart.shadbala[chart.lagna.rashiLord].percentRequired : 100;

  const h9Lord = RASHI_LORDS[chart.houses[8].rashi];
  const jupSb = chart.shadbala.Jupiter.percentRequired;

  const pillars: LifePillarNarrative[] = [
    {
      id: 'career',
      title: lang === 'hi' ? 'करियर, कार्य एवं पहचान' : lang === 'hinglish' ? 'Career, Kaam aur Pehchan' : 'Career, Work & Recognition',
      headline: careerSb >= 100 ? (lang === 'hi' ? 'सुदृढ़ कार्यक्षमता' : 'Strong Professional Momentum') : (lang === 'hi' ? 'निरंतर परिश्रम से प्रगति' : 'Steady Climb Through Consistency'),
      summary:
        lang === 'hi'
          ? `आपका कार्यक्षेत्र व्यवस्थित प्रयास और ${amk.planet} के गुणों से आगे बढ़ता है। कार्यभाव में ${careerSav} शुभ बिंदु और ${careerSb}% ग्रह बल दीर्घकालिक पहचान का संकेत देते हैं।`
          : lang === 'hinglish'
            ? `Aapka career steady effort aur ${amk.planet} ki practical skills se grow karta hai. Career zone mein ${careerSav} SAV bindus aur ${careerSb}% strength strong growth dikhate hain.`
            : `Your work thrives when you lean into ${amk.planet}-style craftsmanship and steady responsibility. With ${careerSav} supportive bindus and ${careerSb}% strength, lasting recognition comes from reliable delivery.`,
      mathBasis: `10th Lord ${h10Lord} in H${h10Pos.house} (${h10Pos.dignity}), D10 H${chart.vargas.D10.planetHouses[h10Lord]}, AmK: ${amk.planet}, SAV(H10): ${careerSav}, Shadbala: ${careerSb}%.`,
    },
    {
      id: 'money',
      title: lang === 'hi' ? 'धन, बचत एवं संपत्ति' : lang === 'hinglish' ? 'Paisa, Bachat aur Property' : 'Money, Savings & Assets',
      headline: moneySav >= 28 ? (lang === 'hi' ? 'मजबूत आय प्रवाह' : 'Healthy Resource Flow') : (lang === 'hi' ? 'अनुशासित बचत लाभकारी' : 'Disciplined Accumulation'),
      summary:
        lang === 'hi'
          ? `आपकी आर्थिक स्थिति धीमी किंतु टिकाऊ बचत से मजबूत होती है। आय और संचय क्षेत्र का औसत बल ${moneySav} बिंदु है, जो सुनियोजित निवेश का समर्थन करता है।`
          : lang === 'hinglish'
            ? `Aapki financial stability smart savings aur consistent income planning se aati hai. Wealth zone mein average ${moneySav} bindus steady growth support karte hain.`
            : `Your wealth builds best through steady saving and avoiding impulsive risks. An average of ${moneySav} supportive bindus across income and savings favors structured assets over speculation.`,
      mathBasis: `2nd Lord ${h2Lord} (H${chart.planets[h2Lord].house}) & 11th Lord ${h11Lord} (H${chart.planets[h11Lord].house}), Avg SAV(H2/H11): ${moneySav}.`,
    },
    {
      id: 'love',
      title: lang === 'hi' ? 'प्रेम, विवाह एवं पारिवारिक सुख' : lang === 'hinglish' ? 'Pyaar, Shaadi aur Parivar' : 'Love, Marriage & Family Harmony',
      headline: chart.manglik.isManglik ? (lang === 'hi' ? 'सजग संवाद आवश्यक' : 'Passionate Bond • Clear Communication') : (lang === 'hi' ? 'सामंजस्यपूर्ण संबंध' : 'Balanced Partnership Potential'),
      summary:
        lang === 'hi'
          ? `साझेदारी में ईमानदार संवाद और धैर्य आपके रिश्तों को गहरा बनाते हैं। ${chart.manglik.isManglik ? 'कुंडली मिलान और स्पष्ट अपेक्षाएँ विशेष लाभ देंगी।' : 'पारिवारिक सहयोग और आत्मीयता का अच्छा योग है।'}`
          : lang === 'hinglish'
            ? `Relationships mein open communication aur mutual respect sabse zaroori hai. ${chart.manglik.isManglik ? 'Matching aur patience se rishte aur strong honge.' : 'Family aur partner ka achha support milta hai.'}`
            : `Honest communication and shared values anchor your closest bonds. ${chart.manglik.isManglik ? 'Taking time to align temperaments and expectations keeps partnerships harmonious.' : 'Your chart supports steady, loyal companionship and warm family roots.'}`,
      mathBasis: `7th Lord ${h7Lord} (D9 H${d9H7LordHouse}), DK: ${dk.planet}, Manglik: ${chart.manglik.isManglik ? 'Active' : chart.manglik.cancelled ? 'Cancelled' : 'None'}.`,
    },
    {
      id: 'health',
      title: lang === 'hi' ? 'स्वास्थ्य, ऊर्जा एवं मानसिक शांति' : lang === 'hinglish' ? 'Health, Energy aur Mental Peace' : 'Health, Energy & Mental Peace',
      headline: lagnaSb >= 100 ? (lang === 'hi' ? 'उत्तम जीवनी शक्ति' : 'Resilient Daily Vitality') : (lang === 'hi' ? 'नियमित विश्राम आवश्यक' : 'Pace Yourself & Protect Sleep'),
      summary:
        lang === 'hi'
          ? `आपका मन ${moonPos.nakshatra.name} नक्षत्र की संवेदनशीलता से चलता है। नियमित नींद, हल्का व्यायाम और प्राणायाम आपकी ऊर्जा को संतुलित रखते हैं।`
          : lang === 'hinglish'
            ? `Aapka mind ${moonPos.nakshatra.name} rhythm par chalta hai. Regular sleep, hydration aur thodi physical activity aapki energy high rakhegi.`
            : `Your emotional rhythm follows ${moonPos.nakshatra.name} sensitivity. Protecting consistent sleep, hydration, and daily movement keeps your ${lagnaSb}% baseline vitality steady.`,
      mathBasis: `Lagna Lord ${chart.lagna.rashiLord} Shadbala: ${lagnaSb}%, Moon: ${moonPos.rashiName} (${moonPos.nakshatra.name} P${moonPos.nakshatra.pada}).`,
    },
    {
      id: 'luck',
      title: lang === 'hi' ? 'भाग्य, शिक्षा एवं यात्रा' : lang === 'hinglish' ? 'Kismat, Padhai aur Travel' : 'Luck, Learning & Travel',
      headline: jupSb >= 100 ? (lang === 'hi' ? 'गुरु कृपा एवं विस्तार' : 'Fortunate Mentorship & Growth') : (lang === 'hi' ? 'प्रयास से भाग्योदय' : 'Fortune Follows Preparation'),
      summary:
        lang === 'hi'
          ? `जब आप निरंतर सीखते रहते हैं और अनुभवी लोगों का मार्गदर्शन लेते हैं, तब नए अवसर और सार्थक यात्राएँ स्वतः खुलती हैं।`
          : lang === 'hinglish'
            ? `Jab aap naya seekhte rehte hain aur mentors se judte hain, tab luck aur travel opportunities khud chal kar aati hain.`
            : `Doors open widest for you through continuous learning, ethical choices, and mentors. Travel or higher study brings timely perspective shifts.`,
      mathBasis: `9th Lord ${h9Lord} (H${chart.planets[h9Lord].house}), Jupiter Shadbala: ${jupSb}% (${chart.planets.Jupiter.dignity}).`,
    },
  ];

  // Active Chapter (MD -> AD -> PD at targetMs)
  const md = chart.dashas.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? chart.dashas[0];
  const ad = md.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? md.children![0];
  const pd = ad.children?.find((d) => targetMs >= d.startMs && targetMs <= d.endMs) ?? ad.children![0];

  const mdPos = chart.planets[md.lord];
  const mdSb = isSeven(md.lord) ? chart.shadbala[md.lord].percentRequired : 100;
  const d9MdHouse = chart.vargas.D9.planetHouses[md.lord];
  const isSmooth = mdSb >= 100 && !mdPos.combust && ['Exalted', 'Own Sign', 'Friend'].includes(mdPos.dignity);

  const focusMeta = PLANET_FOCUS[md.lord][lang];
  const smoothText =
    lang === 'hi'
      ? isSmooth
        ? `यह समय अपेक्षाकृत सहज और सहयोगी है क्योंकि ${md.lord} की शक्ति (${mdSb}%) और नवांश स्थिति अनुकूल है।`
        : `यह चरण धैर्य और परिपक्वता मांगता है (${md.lord} बल ${mdSb}%${mdPos.retrograde ? ', वक्री' : ''}${mdPos.combust ? ', अस्त' : ''}), जिससे स्थायी अनुभव मिलता है।`
      : lang === 'hinglish'
        ? isSmooth
          ? `Yeh daur kaafi smooth aur supportive feel hota hai kyunki ${md.lord} ki strength (${mdSb}%) aur D9 position strong hai.`
          : `Yeh phase thoda patience aur discipline maangta hai (${md.lord} ${mdSb}%${mdPos.retrograde ? ', Retrograde' : ''}${mdPos.combust ? ', Combust' : ''}), par long-term mein pakka faayda deta hai.`
        : isSmooth
          ? `This chapter feels smoother and more supportive because ${md.lord} carries ${mdSb}% strength and solid Navamsa backing.`
          : `This chapter asks for extra patience and structure (${md.lord} at ${mdSb}% strength${mdPos.retrograde ? ', Retrograde' : ''}${mdPos.combust ? ', Combust' : ''}), turning steady effort into durable wisdom.`;

  return {
    language: lang,
    personalityHeadline: pers.headline,
    personalitySummary: pers.body,
    personalityMathBasis,
    pillars,
    currentChapter: {
      title:
        lang === 'hi'
          ? `${md.lord} महादशा • ${ad.lord} अंतरदशा`
          : lang === 'hinglish'
            ? `${md.lord} Chapter (${ad.lord} Sub-Phase)`
            : `${md.lord} Main Chapter • ${ad.lord} Sub-Phase`,
      dateRange: `${formatHumanDate(ad.startDate)} – ${formatHumanDate(ad.endDate)}`,
      focusText: focusMeta.focus,
      smoothOrChallenging: smoothText,
      practicalActions: focusMeta.actions,
      mathBasis: `MD: ${md.lord} (${formatHumanDate(md.startDate)}–${formatHumanDate(md.endDate)}), AD: ${ad.lord}, PD: ${pd.lord} (${formatHumanDate(pd.startDate)}–${formatHumanDate(pd.endDate)}), Shadbala: ${mdSb}%, D9 H${d9MdHouse}.`,
    },
  };
}
