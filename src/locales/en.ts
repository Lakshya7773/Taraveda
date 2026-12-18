export const enCopy = {
  brand: {
    name: 'TaraVeda',
    subtitle: 'ज्योतिष',
    tagline: 'Your Planetary Mentor',
    shareFooter: 'TaraVeda • Your Planetary Mentor',
    shareDomain: 'taraveda.app',
  },
  nav: {
    today: 'Today',
    kundli: 'Kundli',
    timeline: 'Timeline',
    rishi: 'Rishi-1',
  },
  onboarding: {
    badge: 'NASA JPL DE440 • On-Device',
    headline: 'Your birth chart, calculated to the arc-second.',
    subhead:
      'Built on Sidereal Lahiri coordinates, 31-minute birth-time rectification, and 5 classical treatises—with zero gemstone upsells.',
    step1Title: '1. Who is this kundli for?',
    nameLabel: 'Full Name',
    namePlaceholder: 'e.g. Aarav Sharma',
    genderLabel: 'Gender',
    continueBtn: 'Save & Continue',
    step2Title: '2. Birth Date & Time',
    timeHelper:
      'Exact birth time sets your Ascendant (Lagna). Birthplace coordinates derive the exact historical timezone.',
    unknownToggle: 'Time Unknown / Family Estimates',
    unknownReassure:
      'No problem—enter up to 3 family estimates or launch the 31-Minute Rectification Solver after creating the chart.',
    step3Title: '3. Birthplace',
    cityHelper: 'Select your birth city or nearest town across India.',
    generateBtn: 'Generate Kundli',
  },
  today: {
    eyebrowPrefix: 'What Today Means for You',
    listen: 'Listen',
    stop: 'Stop',
    shareParchment: 'Share Parchment',
    samudrikaTitle: 'Samudrika Scan',
    samudrikaSub: 'On-device analysis • Photo never saved',
    samudrikaBadge: 'On-device',
    matchTitle: 'Kundli Match',
    matchSub: '4-Reference Manglik & Parihara Check',
    matchBadge: '36-Pt • 4-Ref',
    quickAskHeader: 'Ask Rishi-1 Directly',
    openMentor: 'Open Mentor →',
    chapterHeader: 'Current Dasha Chapter',
    calibrateTime: 'Calibrate Birth Time',
    moreTools: 'Panchang, Choghadiya & Mala',
    offlineBanner: "You're offline — showing your saved chart & local ephemeris.",
  },
  kundli: {
    northStyle: 'North Indian (Diamond)',
    southStyle: 'South Indian (Grid)',
    subTabs: {
      summary: 'Summary',
      planets: 'Planets',
      dashas: 'Dashas',
      vargas: 'Vargas & Strength',
      btr: 'BTR Solver',
    },
    vargaLabels: {
      D1: 'D1 Birth Chart',
      D9: 'D9 Marriage & Dharma',
      D10: 'D10 Career & Standing',
      D2: 'D2 Wealth (Hora)',
      D24: 'D24 Learning',
      CHALIT: 'Bhava Chalit',
    },
    askAboutHouse: 'Ask Rishi-1 about this House',
  },
  rishi: {
    emptyHeadline: "Ask your chart anything—or challenge a verdict with 'What if...'",
    placeholder: "Ask your chart anything, or counter with 'What if...'",
    classicalProof: 'Classical Proof',
    upayaTab: 'Upaya',
    readAloud: 'Listen',
    thinkingSteps: [
      'Checking your house lords & active Dasha...',
      'Cross-checking today’s Gochar bindus...',
      'Verifying classical Bhanga & Parihara rules...',
    ],
    upayaLabels: {
      action: 'Practical Action',
      mantra: 'Mantra',
      seva: 'Seva',
    },
    resonance: {
      accurate: 'Accurate',
      partly: 'Partly',
      off: 'Off',
    },
  },
  timeline: {
    currentChapterPrefix: 'Current Chapter',
    until: 'until',
    varshaphalaTitle: 'Tajika Varshaphala (Annual Solar Return)',
    munthaLabel: 'Muntha House',
    varsheshvaraLabel: 'Year Lord',
  },
  vault: {
    title: 'Sovereign Privacy Vault',
    subtitle: '100% On-Device DPDP Custody • All Features Unlocked',
    offlineStatus: 'Zero cloud tracking. Birth charts and Samudrika scans stay strictly on this device.',
    purgeLabel: 'Erase All Local Data',
  },
} as const;

export type LocaleCopy = {
  brand: {
    name: string;
    subtitle: string;
    tagline: string;
    shareFooter: string;
    shareDomain: string;
  };
  nav: {
    today: string;
    kundli: string;
    timeline: string;
    rishi: string;
  };
  onboarding: {
    badge: string;
    headline: string;
    subhead: string;
    step1Title: string;
    nameLabel: string;
    namePlaceholder: string;
    genderLabel: string;
    continueBtn: string;
    step2Title: string;
    timeHelper: string;
    unknownToggle: string;
    unknownReassure: string;
    step3Title: string;
    cityHelper: string;
    generateBtn: string;
  };
  today: {
    eyebrowPrefix: string;
    listen: string;
    stop: string;
    shareParchment: string;
    samudrikaTitle: string;
    samudrikaSub: string;
    samudrikaBadge: string;
    matchTitle: string;
    matchSub: string;
    matchBadge: string;
    quickAskHeader: string;
    openMentor: string;
    chapterHeader: string;
    calibrateTime: string;
    moreTools: string;
    offlineBanner: string;
  };
  kundli: {
    northStyle: string;
    southStyle: string;
    subTabs: {
      summary: string;
      planets: string;
      dashas: string;
      vargas: string;
      btr: string;
    };
    vargaLabels: {
      D1: string;
      D9: string;
      D10: string;
      D2: string;
      D24: string;
      CHALIT: string;
    };
    askAboutHouse: string;
  };
  rishi: {
    emptyHeadline: string;
    placeholder: string;
    classicalProof: string;
    upayaTab: string;
    readAloud: string;
    thinkingSteps: readonly string[];
    upayaLabels: {
      action: string;
      mantra: string;
      seva: string;
    };
    resonance: {
      accurate: string;
      partly: string;
      off: string;
    };
  };
  timeline: {
    currentChapterPrefix: string;
    until: string;
    varshaphalaTitle: string;
    munthaLabel: string;
    varsheshvaraLabel: string;
  };
  vault: {
    title: string;
    subtitle: string;
    offlineStatus: string;
    purgeLabel: string;
  };
};
