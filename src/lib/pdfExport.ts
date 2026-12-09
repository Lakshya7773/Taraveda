import type { BirthProfile, KundliChart } from './jyotishTypes';
import type { Rishi1Packet } from './rishi1Playbook';
import { computeTajikaVarshaphala } from './varshaUpayaEngine';

function asciiSafe(input: string): string {
  return input
    .replace(/°/g, 'd ')
    .replace(/'/g, "'")
    .replace(/"/g, '"')
    .replace(/–|—/g, '-')
    .replace(/•/g, '*')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pdfEscape(str: string): string {
  return asciiSafe(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfBytes(pages: string[][]): Uint8Array {
  // Minimal, standards-compliant PDF 1.4 writer (Helvetica & Helvetica-Bold)
  const objects: string[] = [];
  const addObj = (body: string): number => {
    objects.push(body);
    return objects.length;
  };

  const catalogId = addObj(''); // placeholder 1
  const pagesId = addObj(''); // placeholder 2
  const fontRegId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds: number[] = [];
  for (const lines of pages) {
    const streamLines: string[] = ['BT', '/F2 13 Tf', '44 792 Td', `(${pdfEscape(lines[0] ?? '')}) Tj`, '/F1 9.5 Tf', '0 -18 Td'];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('## ')) {
        streamLines.push('/F2 10.5 Tf', '0 -6 Td', `(${pdfEscape(line.slice(3))}) Tj`, '/F1 9 Tf', '0 -13 Td');
      } else {
        streamLines.push(`(${pdfEscape(line)}) Tj`, '0 -12 Td');
      }
    }
    streamLines.push('ET');
    const stream = streamLines.join('\n');
    const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let out = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefOffset = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  return new TextEncoder().encode(out);
}

/**
 * Generates a 100% offline A4 Janam Kundli PDF dossier (no network, no external libs).
 */
export function generateFullKundliPdf(
  profile: BirthProfile,
  chart: KundliChart,
  packet?: Rishi1Packet
): { blob: Blob; filename: string; bytes: Uint8Array } {
  const varsha = computeTajikaVarshaphala(profile, chart, new Date().getFullYear(), 'en');
  const activeTime = profile.rectifiedTime ?? profile.tob;

  const page1: string[] = [
    `TARAVEDA - JANAM KUNDLI DOSSIER (${profile.name})`,
    `Engine: JPL DE440 Ephemeris | Lahiri Ayanamsa (${chart.ayanamsaDms}) | 100% Offline`,
    `Birth: ${profile.dob} at ${activeTime}${profile.rectifiedTime ? ' (Rectified)' : ''} | ${profile.city.name}, ${profile.city.state}`,
    `Coordinates: ${profile.city.lat.toFixed(4)}N, ${profile.city.lon.toFixed(4)}E (IST +${profile.city.tzOffset}h)`,
    `Lagna: ${chart.lagna.rashiName} ${chart.lagna.dms} (${chart.lagna.nakshatra.name} P${chart.lagna.nakshatra.pada}, KP Sub: ${chart.lagna.nakshatra.kpSubLord})`,
    `Moon Sign: ${chart.planets.Moon.rashiName} | Janma Nakshatra: ${chart.planets.Moon.nakshatra.name} Pada ${chart.planets.Moon.nakshatra.pada}`,
    '## PLANETARY POSITIONS (SIDEREAL LAHIRI)',
    'Planet     Rashi          Degree       House  Nakshatra (Pada)     KP Sub   Dignity   Flags',
    ...chart.planetList.map((p) => {
      const flags = [p.retrograde ? 'R' : '', p.combust ? 'C' : ''].filter(Boolean).join(',') || '-';
      return `${p.id.padEnd(10)} ${p.rashiName.split(' ')[0].padEnd(14)} ${p.dms.padEnd(12)} H${String(p.house).padEnd(5)} ${(p.nakshatra.name + ' P' + p.nakshatra.pada).padEnd(20)} ${p.nakshatra.kpSubLord.padEnd(8)} ${p.dignity.padEnd(9)} ${flags}`;
    }),
    '## SHADBALA & SARVASHTAKAVARGA (SAV = 337)',
    ...(['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn'] as const).map((pid) => {
      const sb = chart.shadbala[pid];
      return `${pid.padEnd(10)} ${sb.totalRupas.toFixed(2)} Rupas (${sb.percentRequired}% required) | Status: ${sb.meetsMinimum ? 'Strong' : 'Developing'}`;
    }),
    `SAV By House (H1-H12): ${chart.ashtakavarga.savByHouse.join(' | ')}`,
  ];

  const { md, ad, pd } = chart.activeDasha;
  const page2: string[] = [
    `TARAVEDA - DASHA, VARSHAPHALA & RISHI-1 VERIFICATION (${profile.name})`,
    `Active Vimshottari: ${md.lord} MD (${md.startDate} to ${md.endDate}) > ${ad.lord} AD > ${pd.lord} PD`,
    `Active Yogini: ${chart.activeYogini.md.yogini} (${chart.activeYogini.md.lord}) | Jaimini Chara: ${chart.activeChara.md.rashiName}`,
    '## 120-YEAR VIMSHOTTARI MAHADASHA TIMELINE',
    ...chart.dashas.map((d) => `${d.lord.padEnd(10)} ${d.startDate} to ${d.endDate} (${d.years.toFixed(1)} yrs)`),
    '## YOGAS, DOSHAS & TAJIKA VARSHAPHALA',
    `Manglik Check: ${chart.manglik.isManglik ? 'Active Kuja Dosha' : chart.manglik.cancelled ? 'Cancelled (Dosha Bhanga)' : 'None'} - ${chart.manglik.reason}`,
    ...chart.yogas.slice(0, 5).map((y) => `${y.name} [${y.present ? 'ACTIVE' : 'INACTIVE'}]: ${y.description}`),
    `Varshaphala ${varsha.targetYear}: Varsheshvara ${varsha.varsheshvara} | Varsha Lagna ${varsha.varshaLagna} | Muntha ${varsha.munthaRashi} (H${varsha.munthaHouse})`,
  ];

  if (packet) {
    page2.push(
      '## RISHI-1 v3.0 SIDDHANTIC TELEMETRY & ETHICAL UPAYA',
      `Convergence: ${packet.convergence_score} (${packet.confidence_tier}) | Tri-Lagna: ${packet.advanced_telemetry.triLagnaAgreement}`,
      `Jaimini AK: ${packet.advanced_telemetry.jaiminiMarkers.atmakaraka} | Karakamsha: ${packet.advanced_telemetry.jaiminiMarkers.karakamshaLagna} | UL: ${packet.advanced_telemetry.jaiminiMarkers.upapadaLagna}`,
      `Ethical Upaya (${packet.safe_upaya.targetPlanet}): ${packet.safe_upaya.behavioralUpaya}`,
      `Mantra: ${packet.safe_upaya.mantraUpaya} | ${packet.safe_upaya.trustBadge}`
    );
  }

  const bytes = buildPdfBytes([page1, page2]);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const filename = `${profile.name.replace(/\s+/g, '_')}_Janam_Kundli.pdf`;
  return { blob, filename, bytes };
}

export function triggerPdfDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
