# TaraVeda (`taraveda.app`) — Brand Guidelines

**Owner:** Capexa Technologies  
**Package ID:** `in.taraveda.app`  
**Brand Archetype:** *The Luminous Astronomer* — scholarly precision meets warm, everyday clarity.

---

## 1. Brand Positioning & Promise
> **Tagline:** *Your Kundli. Verified by Astronomy. Kept Strictly on Your Device.*

TaraVeda is a 100% offline-first, zero-login, zero-paywall Vedic Astrology & Panchang studio powered by **JPL DE440** ephemeris interpolation and **Lahiri (Chitra Paksha)** ayanamsa. Every chart, Dasha period, birth-time rectification, and **Rishi-1** answer is deterministic, mathematically verifiable, and stored exclusively on the user's phone.

### Core Brand Pillars
1. **Astronomical Truth:** Sub-arcsecond JPL DE440 planetary longitudes, Topocentric parallax, `SAV = 337`, Shodashvarga (`D1–D60`), and 6-step Siddhantic convergence.
2. **Zero-Jargon Clarity:** Complex Jyotish translated into calm, actionable English, Hinglish, and Hindi (`हिन्दी`) for real life.
3. **Sovereign Privacy (DPDP 2023):** Zero servers, zero trackers, zero login gates, and 1-tap `PURGE` local erasure.
4. **Ethical Guidance:** Classical behavioral, mantra, and *seva* Upayas—strictly blocking commercial gemstone upsells for Dusthana (`6/8/12`) and Maraka (`2/7`) lords.

---

## 2. Brand Voice & Messaging Framework
- **Tone:** Calm, grounded, respectful, and transparent. Never fatalistic, superstitious, or alarmist.
- **Show Your Work:** Never state a prediction without its deterministic basis (Dasha dates, House/Varga, SAV bindus, or Kakshya gate).
- **Words We Use:** *Deterministic, Verified, Convergence, Chapter, Window, Discipline, Reflection, Sovereign Vault.*
- **Words We Never Use:** *Curse, Doom, Guaranteed Miracle, Buy This Gem, Unlock Pro, Sign In to Continue.*

---

## 3. Visual Identity ("Vedic Modernism")

### Color Palette
| Token | Hex | Role |
| --- | --- | --- |
| `--bg-canvas` (Light) | `#FAF8F5` | Warm Parchment primary canvas |
| `--bg-card` (Light) | `#FFFFFF` | Card surface (`1px solid #EAE4DC`) |
| `--text-primary` (Light) | `#1C1917` | Primary Stone Ink |
| `--bg-canvas` (Dark) | `#0B0F19` | Deep Indigo-Obsidian canvas (never `#000000`) |
| `--bg-card` (Dark) | `#131A2A` | Dark card surface (`1px solid #1E293B`) |
| `--accent-saffron-fill` | `#D97706` | Primary CTAs, active tabs, Nakshatra diamond |
| `--accent-kumkum` | `#C2410C` | Rahu Kaal, Dosha alerts, destructive `PURGE` |
| `--accent-sage` | `#15803D` | Abhijit Muhurta, Shubh windows, Verified badges |
| Rishi-1 Proof Surface | `#0E111D` | Celestial Twilight backdrop for Proof & Upaya drawers |
| Rishi-1 Gold Accent | `#D4AF37` | Antique Gold borders, tabs, and classical badges |

### Typography
- **Editorial Display:** `Newsreader` (`500`, `600`, `700`) — tight optical tracking (`-0.02em`), line-height `1.15`.
- **UI & Body Copy:** `Plus Jakarta Sans` (`400`, `500`, `600`, `700`) — self-hosted `.woff2` in `public/fonts/`.
- **Telemetry & Degrees:** `font-variant-numeric: tabular-nums` enforced on all `DD°MM'SS"`, Dasha dates, SAV bindus, and Koota scores.

---

## 4. Logo Emblem ("Nakshatra Diamond")
The TaraVeda emblem combines:
- **Outer Diamond:** The classic North Indian Kundli *Lagna* geometry (`45°` rotated square).
- **Inner 4-Point Star (*Tara*):** Radiating star representing *Jyotish* ("science of light").
- **Clearspace:** Minimum `25%` of emblem width on all sides; Android adaptive icon foreground centered inside the `66×66dp` safe zone of the `108×108dp` canvas.
