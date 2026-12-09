# DESIGN.md — TaraVeda Design System

- **System Name:** Vedic Modernism + Celestial Twilight (Rishi-1 Proof Surfaces)
- **Surfaces:**
  - Light: `#FAF8F5` canvas, `#FFFFFF` cards (`rounded-3xl`, `1px solid #EAE4DC`, `p-5`)
  - Dark: `#0B0F19` canvas, `#131A2A` cards (`1px solid #1E293B`)
  - Rishi-1 Proof & Upaya Drawers: `#0E111D` canvas with `#D4AF37` Antique Gold accents
- **Typography:** `Newsreader` (serif headings) + `Plus Jakarta Sans` (UI/body) + `tabular-nums`
- **Interaction & Motion (`apple-design` / `emil-design-eng`):**
  - Minimum `44×44px` tap targets (`.tap-target`)
  - Immediate `:active` press feedback (`.pressable` → `scale(0.97)` over `100ms ease-out`)
  - 1:1 pointer-tracked `<SpringBottomSheet />` with velocity projection and rubber-banding
  - Android edge-to-edge `--safe-area-inset-top`, `--safe-area-inset-bottom`, and `--keyboard-inset-height`
