# Techkriti'27 app — design direction ("Programme")

Rev 2, 30 Nov 2026. Replaces "Signal" (rejected: too colourful, gradients/glows read as generic AI UI).

## Principle
Look like a well-set **printed festival programme / engineering spec sheet**, not a dribbble shot.
Hierarchy comes from **type size, weight, spacing and hairlines**. Colour is a *signal*, not decoration.

## Research that drove this
- Linear's UI (third-party breakdowns + Linear's own refresh post): near-black canvas, grey text levels,
  **one accent used only for focus/primary action**, hierarchy via surface lift and hairline borders,
  no second chromatic colour, no atmospheric gradients.
- "Anti AI-slop" checklists: the tells are gradients, glows, glass, emoji, tinted cards, everything rounded
  the same, default Inter/Space-Grotesk typography, muted low-contrast grey text. Fix = restraint + type hierarchy.
- Festival UX write-ups (session 4): schedule first, high contrast outdoors, pass one tap away,
  changes impossible to miss. Those survive; only the styling changes.

## Rules
| | Rule |
|---|---|
| Colour | Greys only. **One signal colour (orange `#FF5B1F`)** for: live / now, changed (delayed, moved), the now-line, unread alerts. Red only for SOS / cancelled / errors. Green only for "valid / confirmed". Nothing else is coloured. |
| Primary action | Inverted button (white on black in dark, black on white in light). No gradient buttons. |
| Surfaces | Flat. No gradients, glows, blur, tinted tiles, dot grids. Lists with hairline dividers; a bordered box only to group a form or the pass. |
| Radius | 10 px for boxes, 8 for buttons/chips. Not pills everywhere. |
| Type | **IBM Plex Sans** (UI + titles) and **IBM Plex Mono** (times, IDs, codes, counters). One superfamily, engineering heritage, not the default-AI fonts. Big confident titles (32–40), small uppercase mono labels for sections. |
| Icons | Outline, single colour (text or dim). No coloured icon squares. |
| Emoji | None in UI. |
| Motion | Press feedback (opacity) + haptics only. |
| Map | The one place colour is functional: venue = text colour, food = signal, medical = red, other = grey. |
| Admin mode | Red "ORGANISER" label + red active tab so modes can't be confused. |

## Rev 3 additions (user feedback, 30 Nov 2026)
- **Text contrast up.** Washed-out mid-grey secondary text also reads as generic AI UI. Primary text is near-white; "dim" is a light grey (`#D0D0D2`); "mute" only for timestamps/tertiary.
- **Liquid glass for floating chrome only** (reference: WhatsApp's iOS 26 tab bar). Tab bar = floating glass capsule with a glass "lens" that slides to the selected tab. Also glass: map search/filters/place sheet, back/close buttons on full-bleed screens. **Never** on content cards.
- **Glassy background (user request):** every screen sits on `AppBackdrop` (`ui/backdrop.tsx`): near-black with three soft, static, neutral light blooms (white + a hint of slate; warm-grey in light mode). Content cards, home tiles and the "next for you" panel are **frosted glass panels** (`Glass lite`: translucent fill + light edge + top sheen, no live blur → cheap enough for every card). Live blur stays reserved for floating chrome. The Pass ticket stays solid for scan contrast.
- Implementation: `expo-glass-effect` `GlassView` (native Liquid Glass, iOS 26+); fallback on Android/web/older iOS = `expo-blur` + translucent fill + hairline light edge + top specular sheen. Component: `src/components/ui/glass.tsx`.

## Sources
- https://linear.app/blog/behind-the-latest-design-refresh
- https://www.shadcn.io/design/linear
- https://github.com/Laith0003/ux-skill/wiki/Anti-AI-slop-ban-list
- https://uxplanet.org/how-to-spot-ai-generated-design-697aaabe76c8
- https://www.producthunt.com/products/interfaces-ds/launches (minimal DS reference)
- Festival UX sources from session 4: Ticket Fairy, Guidebook, CM.com event app.
