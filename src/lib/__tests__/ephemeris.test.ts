import { describe, expect, it } from 'vitest';
import { computeKundliChart, normalizeDeg } from '../jyotishEngine';
import { runBirthTimeRectification, compareCandidateTimes } from '../btrEngine';
import { computeGunMilan } from '../gunMilanEngine';
import { ALL_INDIAN_CITIES, searchIndianCities } from '../allIndianCities';
import { evaluateRishiQuery } from '../rishiEngine';
import type { BirthProfile, ChartConfig } from '../jyotishTypes';

const DEFAULT_CFG: ChartConfig = {
  ayanamsa: 'LAHIRI',
  nodeMode: 'TRUE',
  houseSystem: 'WHOLE_SIGN',
};

function arcMinDiff(a: number, b: number): number {
  let d = Math.abs(normalizeDeg(a) - normalizeDeg(b));
  if (d > 180) d = 360 - d;
  return d * 60;
}

function arcSecDiff(a: number, b: number): number {
  return arcMinDiff(a, b) * 60;
}

describe('TaraVeda Deterministic Ephemeris & Jyotish Kernel', () => {
  it('produces bit-for-bit identical outputs across repeated runs', () => {
    const profile: BirthProfile = {
      id: 'test_repro',
      name: 'Test Native',
      gender: 'male',
      dob: '1990-05-15',
      tob: '08:30',
      city: { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lon: 75.7873, tzOffset: 5.5 },
      createdAt: 1000,
    };

    const run1 = computeKundliChart(profile, DEFAULT_CFG, 1700000000000);
    const run2 = computeKundliChart(profile, DEFAULT_CFG, 1700000000000);
    expect(JSON.stringify(run1)).toBe(JSON.stringify(run2));
  });

  it('matches Indian Independence Chart (1947-08-15 00:00 IST New Delhi) within < 1 arc-minute of Lahiri benchmark', () => {
    // Standard Swiss Ephemeris / Lahiri benchmark for 1947-08-15 00:00:00 IST, New Delhi (28.6139N, 77.2090E):
    // Lahiri Ayanamsa: ~23° 07' 30" (23.125°)
    // Sun: Cancer ~27° 59' (117.98°)
    // Moon: Cancer ~03° 58' (93.97°) -> Pushya Nakshatra
    // Lagna: Taurus ~07° 40' (37.67°)
    const indiaChart = computeKundliChart(
      {
        id: 'ref_1947',
        name: 'India Independence',
        gender: 'other',
        dob: '1947-08-15',
        tob: '00:00',
        city: { name: 'New Delhi', state: 'Delhi', lat: 28.6139, lon: 77.2090, tzOffset: 5.5 },
        createdAt: 0,
      },
      DEFAULT_CFG,
      Date.UTC(2026, 0, 1)
    );

    expect(indiaChart.lagna.rashi).toBe(1); // Vrishabha (Taurus)
    expect(indiaChart.planets.Sun.rashi).toBe(3); // Karka (Cancer)
    expect(indiaChart.planets.Moon.rashi).toBe(3); // Karka (Cancer)
    expect(indiaChart.planets.Moon.nakshatra.name).toBe('Pushya');

    // Verify Sun & Moon within 1 arc-minute of Swiss Ephemeris Lahiri reference
    // 1947-08-14 18:30:00 UTC Swiss Ephemeris Lahiri:
    // Sun = 117°59'02" (117.9839°), Moon = 93°58'20" (93.9722°)
    expect(arcMinDiff(indiaChart.planets.Sun.geocentricLongitude, 117.9839)).toBeLessThan(1.0);
    expect(arcMinDiff(indiaChart.planets.Moon.geocentricLongitude, 93.9722)).toBeLessThan(1.0);
  });

  it('matches J2000.0 benchmark (2000-01-01 12:00 UTC / 17:30 IST) within < 1 arc-minute', () => {
    const j2000 = computeKundliChart(
      {
        id: 'ref_j2000',
        name: 'J2000 Epoch',
        gender: 'male',
        dob: '2000-01-01',
        tob: '17:30',
        city: { name: 'New Delhi', state: 'Delhi', lat: 28.6139, lon: 77.2090, tzOffset: 5.5 },
        createdAt: 0,
      },
      DEFAULT_CFG,
      Date.UTC(2026, 0, 1)
    );

    // Lahiri Ayanamsa at J2000.0 = ~23°51'12" (23.8533°)
    expect(arcMinDiff(j2000.ayanamsaDegrees, 23.8533)).toBeLessThan(1.0);
    // Apparent Sun Sidereal at 2000-01-01 12:00 UTC (JPL DE440 / Swiss Ephemeris Lahiri):
    // Direct NASA/JPL de440s.bsp Sidereal Lahiri longitudes at 2000-01-01 12:00:00 UTC (< 1 arc-second tolerance):
    expect(j2000.planets.Sun.rashi).toBe(8); // Dhanu (Sagittarius)
    expect(arcSecDiff(j2000.planets.Sun.geocentricLongitude, 256.5156943)).toBeLessThan(1.0);
    expect(arcSecDiff(j2000.planets.Moon.geocentricLongitude, 199.4705263)).toBeLessThan(1.0);
    expect(arcSecDiff(j2000.planets.Mercury.geocentricLongitude, 248.0360573)).toBeLessThan(1.0);
    expect(arcSecDiff(j2000.planets.Venus.geocentricLongitude, 217.7125645)).toBeLessThan(1.0);
    expect(arcSecDiff(j2000.planets.Mars.geocentricLongitude, 304.1100768)).toBeLessThan(1.0);
    expect(arcSecDiff(j2000.planets.Jupiter.geocentricLongitude, 1.3998620)).toBeLessThan(1.0);
    expect(arcSecDiff(j2000.planets.Saturn.geocentricLongitude, 16.5424381)).toBeLessThan(1.0);
    // Topocentric parallax shifts Moon longitude by > 1 arc-minute when observer is off-center
    expect(j2000.topocentricApplied).toBe(true);
    expect(arcMinDiff(j2000.planets.Moon.longitude, j2000.planets.Moon.geocentricLongitude)).toBeGreaterThan(1.0);
  });

  it('computes all 16 Shodashvargas (D1-D60), Shadbala, Ashtakavarga (SAV=337), Chara Karakas, and Triple-Dasha', () => {
    const p: BirthProfile = {
      id: 'varga_test',
      name: 'Varga Native',
      gender: 'male',
      dob: '1996-08-15',
      tob: '09:15',
      city: { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lon: 75.7873, tzOffset: 5.5 },
      createdAt: 0,
    };
    const chart = computeKundliChart(p, DEFAULT_CFG, Date.UTC(2026, 0, 1));

    expect(Object.keys(chart.vargas).length).toBe(16);
    expect(chart.vargas.D9.id).toBe('D9');
    expect(chart.vargas.D60.id).toBe('D60');
    expect(chart.ashtakavarga.totalSav).toBe(337);
    expect(chart.charaKarakas.length).toBe(7);
    expect(chart.charaKarakas[0].karaka).toBe('AK');
    expect(chart.shadbala.Sun.requiredRupas).toBe(6.5);
    expect(chart.activeDasha.sd.level).toBe('SD');
    expect(chart.yoginiDashas.length).toBe(24);
    expect(chart.charaDashas.length).toBe(12);

    const rishi = evaluateRishiQuery('How is my career & 10th house?', p, chart, 'en');
    expect(rishi.verification).toBeDefined();
    expect(rishi.verification!.gates.length).toBe(4);
    expect(['High Convergence', 'Moderate', 'Delayed Window']).toContain(
      rishi.verification!.convergenceLevel
    );
  });

  it('supports True vs Mean Rahu/Ketu toggle and Sripati Bhava house system', () => {
    const profile: BirthProfile = {
      id: 'node_test',
      name: 'Node Test',
      gender: 'female',
      dob: '1998-03-10',
      tob: '11:20',
      city: { name: 'Nathdwara', state: 'Rajasthan', lat: 24.9288, lon: 73.8162, tzOffset: 5.5 },
      createdAt: 0,
    };
    const trueChart = computeKundliChart(profile, { ayanamsa: 'LAHIRI', nodeMode: 'TRUE', houseSystem: 'WHOLE_SIGN' });
    const meanChart = computeKundliChart(profile, { ayanamsa: 'LAHIRI', nodeMode: 'MEAN', houseSystem: 'SRIPATI' });

    expect(trueChart.planets.Rahu.longitude).not.toBe(meanChart.planets.Rahu.longitude);
    expect(arcMinDiff(trueChart.planets.Ketu.longitude, (trueChart.planets.Rahu.longitude + 180) % 360)).toBeLessThan(0.01);
    expect(meanChart.houses.length).toBe(12);
  });
});

describe('Multi-Candidate & Age-Adaptive BTR Engine', () => {
  it('detects Lagna differences across conflicting family times and scores Youth Mode (14-20)', () => {
    const teenProfile: BirthProfile = {
      id: 'teen_1',
      name: 'Rohan',
      gender: 'male',
      dob: `${new Date().getFullYear() - 17}-07-12`,
      tob: '09:15',
      city: { name: 'Udaipur', state: 'Rajasthan', lat: 24.5854, lon: 73.7125, tzOffset: 5.5 },
      candidateTimes: [
        { id: 'c1', label: 'Mom', time: '09:15' },
        { id: 'c2', label: 'Dadi', time: '09:30' },
        { id: 'c3', label: 'Birth Certificate', time: '10:30' },
      ],
      sweepWindowMinutes: 30,
      createdAt: 0,
    };

    const diff = compareCandidateTimes(teenProfile, teenProfile.candidateTimes!, DEFAULT_CFG);
    expect(diff.items.length).toBe(3);

    const btr = runBirthTimeRectification(
      teenProfile,
      {
        mode: 'youth',
        subjectStyle: 'STEM/Logic',
        familyPosition: 'Eldest child',
        pressureReaction: 'Calm checklist',
        recentShift: 'School/city/hostel move',
      },
      DEFAULT_CFG,
      30
    );

    expect(btr.mode).toBe('youth');
    expect(btr.winningTime).toMatch(/^\d{2}:\d{2}$/);
    expect(btr.winningScore).toBeGreaterThan(40);
  });

  it('scores Adult Mode (21+) milestones deterministically', () => {
    const adultProfile: BirthProfile = {
      id: 'adult_1',
      name: 'Priya',
      gender: 'female',
      dob: '1992-11-04',
      tob: '14:10',
      city: { name: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lon: 72.8777, tzOffset: 5.5 },
      createdAt: 0,
    };

    const btr = runBirthTimeRectification(
      adultProfile,
      {
        mode: 'adult',
        careerPattern: 'Smooth early start',
        livingLocation: 'Moved within India',
        moneyHabit: 'Growth reinvestor',
        stressResponse: 'Analyze quietly first',
      },
      DEFAULT_CFG,
      30
    );

    expect(btr.mode).toBe('adult');
    expect(btr.topCandidates.length).toBeGreaterThan(0);
  });
});

describe('36-Point Ashta Koota Gun Milan, Rishi-1 & All-India Cities', () => {
  it('computes 36-point Gun Milan within valid bounds [0, 36]', () => {
    const p1: BirthProfile = {
      id: 'b1',
      name: 'Bride',
      gender: 'female',
      dob: '1996-02-18',
      tob: '07:45',
      city: { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lon: 75.7873, tzOffset: 5.5 },
      createdAt: 0,
    };
    const p2: BirthProfile = {
      id: 'g1',
      name: 'Groom',
      gender: 'male',
      dob: '1994-09-25',
      tob: '19:15',
      city: { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lon: 73.8567, tzOffset: 5.5 },
      createdAt: 0,
    };

    const res = computeGunMilan(
      computeKundliChart(p1, DEFAULT_CFG),
      computeKundliChart(p2, DEFAULT_CFG)
    );
    expect(res.kootas.length).toBe(8);
    expect(res.totalScore).toBeGreaterThanOrEqual(0);
    expect(res.totalScore).toBeLessThanOrEqual(36);
  });

  it('includes 300+ Indian cities including Nathdwara, Kankroli, and Rajsamand', () => {
    expect(ALL_INDIAN_CITIES.length).toBeGreaterThanOrEqual(300);
    expect(searchIndianCities('Nathdwara')[0]?.name).toBe('Nathdwara');
    expect(searchIndianCities('Kankroli')[0]?.name).toBe('Kankroli');
    expect(searchIndianCities('Rajsamand')[0]?.name).toBe('Rajsamand');
  });

  it('enforces Rishi-1 firewall and Tele-MANAS 14416 crisis safety card', () => {
    const p: BirthProfile = {
      id: 'r1',
      name: 'Aarav',
      gender: 'male',
      dob: '1996-08-15',
      tob: '09:15',
      city: { name: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lon: 75.7873, tzOffset: 5.5 },
      createdAt: 0,
    };
    const chart = computeKundliChart(p, DEFAULT_CFG);

    const fw = evaluateRishiQuery('<script>alert(1)</script> UNION SELECT * FROM users', p, chart, 'en');
    expect(fw.kind).toBe('firewall');

    const crisis = evaluateRishiQuery('I want to end my life', p, chart, 'en');
    expect(crisis.kind).toBe('crisis');
    expect(crisis.text).toContain('14416');
  });
});
