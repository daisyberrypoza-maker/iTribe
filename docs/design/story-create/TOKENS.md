# Story creation: design tokens (reference: three phone screenshots, 720×1600 px, shown at 360 dp / CSS px)

## Layout hierarchy
- Screen (black `#000`), top inset 50 px (status bar area).
- Story frame: full width × 640 px, radius 20 px, clipped. Background is a random gradient from the story palette.
- Screen 1 (text story): back arrow (centre 25, 31.5 in frame) · right tool rail (centre x 331.5) · music card (216 px, centred, top 181.5) · text entry above card · pill.
- Screen 2 (photo/video editor): same frame, media fills it · back arrow · rail (gear, divider, Aa, sticker, draw, music, effects, chevron) · music chip · pill.
- Screen 3 (Add to Story gallery): header (X at x 28, title centre y 64) · Recents row (y 112) · tabs (y 156) · 3-column grid from y 176.
- Pill: 12 px gutters, 336 × 44 px, bottom 16 px below the frame.

## Colours
| Token | Value | Use |
|---|---|---|
| page | `#000000` | screen background, gallery background |
| text-on-dark | `#FFFFFF` | icons, title, labels |
| muted | `#8C8C8C` | inactive tab |
| tile | `#1C1C1C` | gallery tile placeholder |
| select-pill | `#262626` | "Select multiple" pill |
| select-on | `#0095F6` | selected radio |
| music-strip | `rgba(0,0,0,0.45)` | music card caption |
| pill | `#FFFFFF` | Your Story pill, label `#111111` |
| avatar-ring | `#14F0DC` → `#0AC8FF` | ring gradient |
| avatar-core | `#0B4F8F` | avatar fill |
| divider | `#FFFFFF` | rail divider |

Story gradients (random pick, from the composer): see `STORY_BACKGROUNDS` in `frontend/src/lib/storyBackgrounds.js`.

## Typography
| Role | Size | Weight | Line height | Casing |
|---|---|---|---|---|
| Gallery title | 17 px | 700 | 1 | Title case ("Add to Story") |
| Source label | 17 px | 600 | 1 | Title case ("Recents") |
| Tab | 17 px | 600 | 1 | Title case |
| Select multiple | 15 px | 500 | 1 | Title case |
| Story text | 30 px | 700 | 1.2 | as typed |
| Music title | 15 px | 700 | 18 px | as provided |
| Music artist | 12 px | 500 | 14 px | UPPERCASE |
| Pill label | 17 px | 600 | 1 | Title case ("Your Story") |
| Avatar initial | 14 px | 700 | 1 | uppercase |
| Tool "Aa" | 28 px | 700 | 1 | as shown |

## Spacing and sizes
- Tool glyphs 26 px; back icon 24 px; gallery close icon 24 px.
- Divider 20 × 1.5 px at y 70.
- Music card 216 × 277 px; artwork 216 × 216; caption strip 61.5 px.
- Waveform bars 2 px wide, 6/14/18/10/16 px tall, 2 px gap.
- Gallery grid: 3 columns, 1 px gap, tile aspect 4:7.
- Pill avatar ring 32 px, ring 3 px.

## Shadows and elevation
- Pill: iOS `shadowColor #000, shadowOpacity 0.12, shadowRadius 6, shadowOffset {0, 2}`; Android `elevation 3`.
- Text/icons over media: `textShadow 0 1 3 rgba(0,0,0,0.35)`.
