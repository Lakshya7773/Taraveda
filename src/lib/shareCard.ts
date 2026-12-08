import type { BirthProfile, KundliChart } from './jyotishTypes';

/**
 * Generates a privacy-safe 1080x1350 (4:5) HTML5 Canvas PNG Share Card.
 * Intentionally strips exact birth time and GPS coordinates for family-group privacy.
 */
export async function generatePrivacySafeShareCard(
  profile: BirthProfile,
  chart: KundliChart
): Promise<Blob> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  // Warm Parchment Background
  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative border
  ctx.strokeStyle = '#EAE4DC';
  ctx.lineWidth = 4;
  ctx.strokeRect(40, 40, width - 80, height - 80);

  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Brand header
  ctx.fillStyle = '#D97706';
  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('TARAVEDA • JANAM KUNDLI SUMMARY', 96, 130);

  // Name
  ctx.fillStyle = '#1C1917';
  ctx.font = '700 64px "Newsreader", Georgia, serif';
  ctx.fillText(profile.name, 96, 220);

  // City & State only (no GPS, no exact birth time)
  ctx.fillStyle = '#57534E';
  ctx.font = '500 30px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${profile.city.name}, ${profile.city.state} • Birth Time & GPS Protected`, 96, 274);

  // Divider
  ctx.strokeStyle = '#EAE4DC';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(96, 320);
  ctx.lineTo(width - 96, 320);
  ctx.stroke();

  const cards: { label: string; value: string; sub: string }[] = [
    {
      label: 'LAGNA (ASCENDANT)',
      value: chart.lagna.rashiName,
      sub: `Lord: ${chart.lagna.rashiLord} • ${chart.lagna.nakshatra.name} Pada ${chart.lagna.nakshatra.pada}`,
    },
    {
      label: 'CHANDRA RASHI (MOON SIGN)',
      value: chart.planets.Moon.rashiName,
      sub: `Lord: ${chart.planets.Moon.rashiLord} • ${chart.planets.Moon.dignity}`,
    },
    {
      label: 'JANMA NAKSHATRA',
      value: `${chart.planets.Moon.nakshatra.name} (Pada ${chart.planets.Moon.nakshatra.pada})`,
      sub: `Nakshatra Lord: ${chart.planets.Moon.nakshatra.lord} • KP Sub-Lord: ${chart.planets.Moon.nakshatra.kpSubLord}`,
    },
    {
      label: 'ACTIVE VIMSHOTTARI DASHA',
      value: `${chart.activeDasha.md.lord} Mahadasha`,
      sub: `Antardasha: ${chart.activeDasha.ad.lord} • Pratyantardasha: ${chart.activeDasha.pd.lord}`,
    },
  ];

  let y = 370;
  for (const card of cards) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(96, y, width - 192, 180);
    ctx.strokeStyle = '#EAE4DC';
    ctx.lineWidth = 2;
    ctx.strokeRect(96, y, width - 192, 180);

    ctx.fillStyle = '#D97706';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(card.label, 132, y + 48);

    ctx.fillStyle = '#1C1917';
    ctx.font = '700 40px "Newsreader", Georgia, serif';
    ctx.fillText(card.value, 132, y + 104);

    ctx.fillStyle = '#57534E';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(card.sub, 132, y + 148);

    y += 206;
  }

  // Footer
  ctx.fillStyle = '#15803D';
  ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('✓ Deterministic Lahiri (Chitra Paksha) Ephemeris', 96, height - 105);

  ctx.fillStyle = '#57534E';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('taraveda.app', width - 240, height - 105);

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export PNG'));
    }, 'image/png');
  });
}
