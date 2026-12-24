# Hostel Ledger design rules

Every screen follows this file. The reference is `references/home-dark.png` (390 x 844).
The values live in `css/tokens.css`. Change them there, not inside a screen.

## Colours (dark theme, the default)

| Use | Colour | Token |
|---|---|---|
| Page background | `#0D0F12` | `--page` |
| Panels | `#1A1D22` | `--panel` |
| Icon buttons | `#2B3038` | `--button` |
| Dividers and empty bars | `#343943` | `--line` |
| Main text | `#F4F5F7` | `--text` |
| Secondary text | `#B3B9C2` | `--text-2` |
| Money I'll get | `#6FDD9B` | `--get` |
| Money I owe | `#FF9A7A` | `--owe` |
| Main action button | `#FFB52E`, text `#17130A` | `--action`, `--on-action` |

### Light theme

Main action colours stay the same. Text keeps at least 4.5 to 1 contrast.

| Use | Colour |
|---|---|
| Page background | `#F1F2F4` |
| Panels | `#FFFFFF` |
| Icon buttons | `#E6E8EC` |
| Dividers and empty bars | `#D5D8DE` |
| Main text | `#15181C` |
| Secondary text | `#565D68` |
| Money I'll get | `#127340` |
| Money I owe | `#B23A14` |

### Rules

- Green and orange are only for money. Always add words like "You owe", so colour is never the only clue.
- Yellow is only for the main action on a screen. Use it at most once per screen.

## Type

Anek Latin, saved in `assets/fonts`.

| Use | Size |
|---|---|
| Large amounts | 56px bold (the home "You owe" amount is 42px, as in the reference) |
| Page titles | 34px bold (the app name on the home screen is 24px, as in the reference) |
| Panel titles | 20px bold |
| List names | 19px semibold |
| Secondary text | 15 to 16px |

Large amounts shrink to fit their space. They never wrap or get cut off.

## Spacing and shape

- Side padding 16px, 14px between panels, 20px inside panels.
- Panel corners 24px. Icon buttons 62px with 20px corners.
- Main button 62px tall and fully rounded.
- Touch targets at least 44px.
- Respect the iPhone notch and home bar (safe areas).

## Icons

Lucide line icons only, 1.7px stroke, 30px in the menu. They live in `js/icons.js`.

## App icon

A ledger book with a longer green line and a shorter orange one. The drawing is `assets/icons/icon.svg`. The PNG files next to it are for phones.

## Choices

- Buttons for choosing people or options are 44px tall and sit in a wrapping row.
- A chosen one is light with dark text and has a tick, so colour is never the only clue. Never use yellow for it.

## Charts and QR codes

- Spending bars use the secondary text colour. Green and orange stay for money that is owed.
- A QR code is always black on white with an empty border, in every theme, so phones can scan it.

## Motion

- Only small, quick animations: screen change, button press, amount update.
- Turn them off when the phone asks for reduced motion.

## Screens

- Every screen except home has a back arrow, a large title, one line of help text and a list panel.
- Rows sit in one panel with thin dividers. No separate card around every row.
- Design the empty, error, long-name and very large amount states too.

## Avoid

- Gradients, glass effects, glowing shadows, emoji as icons.
- Filler text like "Take control of your finances".
