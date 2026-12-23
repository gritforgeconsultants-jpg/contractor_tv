# Design system

Source: `packages/ui`. Tokens: `packages/ui/src/styles.css`.

## Identity

The mark is a television with a gable roof in place of the antenna: the home and the screen in one shape. The play triangle doubles as the front door. Minimum size 20px. Do not recolor the roof separately from the frame. The wordmark is Archivo Expanded, with "TV" in electric blue (light surfaces) or white (navy).

## Color

| Token                         | Value                             | Use                                           |
| ----------------------------- | --------------------------------- | --------------------------------------------- |
| `navy-950` / `navy-900`       | `#0A1730` / `#0F2142`             | Primary navigation, marketing hero and footer |
| `brand`                       | `#1F5EFF`                         | Primary actions, links, focus, selection      |
| `positive`                    | `#047857` text, `#059669` marks   | Good performance only. Never decoration       |
| `caution` / `critical`        | `#92500A` / `#B42318`             | Always with an icon and words                 |
| `ink`, `ink-2`, `ink-3`       | `#101828`, `#475467`, `#5D6B82`   | Text. All meet 4.5:1 on white and on `canvas` |
| `canvas` / `surface` / `line` | `#F5F7FA` / `#FFFFFF` / `#E2E7EF` | Page, panels, borders                         |

Chart series, in fixed order: `#1F5EFF`, `#059669`, `#C2570C`, `#8B5CF6`. Checked for color-vision separation and 3:1 contrast on white. Maps use one blue ramp from light to dark.

## Type

Archivo (width axis at 112%) for headings, Hanken Grotesk for everything else. Numbers in tables use tabular figures. Body is 14px in the app and 17px on the marketing site.

## Provenance

`<ProvenanceBadge>` is the signature component. It uses shape and words, not only color:

| Kind        | Mark       | Meaning                                     |
| ----------- | ---------- | ------------------------------------------- |
| Actual      | solid dot  | Counted by a system of record               |
| Estimated   | hollow dot | Forecast or provider estimate               |
| Modeled     | half dot   | Calculated by us from partial signals       |
| Unavailable | dash       | We do not have it, and the tooltip says why |

## Interaction and accessibility

- WCAG 2.2 AA. Targets are at least 24px; primary controls 40px.
- Visible 2px focus ring with offset, never removed.
- Every input goes through `<Field>`, which wires label, hint and error with `aria-describedby`.
- Status is never color alone. Every map has an equivalent list and every chart has a table view.
- Drag is never the only way: scenes also reorder with buttons.
- Motion is limited to state changes and respects `prefers-reduced-motion`.

## Voice

Plain words for a busy owner. "Times each home saw your ad", not only "Frequency". Buttons say what happens: "Submit for review", not "Continue". Errors say what to fix.
