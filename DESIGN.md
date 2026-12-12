---
name: pardo0101 stream overlays
description: Rocket League stream overlays printed as wax-pack trading cards, cracked open live for Spanish-speaking Twitch viewers.
colors:
  team-blue: "#1f5fd6"
  team-blue-deep: "#123c8f"
  team-orange: "#ee6519"
  team-orange-deep: "#9e3d0b"
  stock: "#efe8d8"
  stock-shade: "#d9cfb8"
  gum: "#a39e92"
  ink: "#17150f"
  rule-red: "#b8322a"
  spot-gold: "#d4a62a"
  tier-bronze: "#a0643c"
  tier-silver: "#b9bfc6"
  tier-gold: "#d9a93b"
  tier-platinum: "#67c6cf"
  tier-diamond: "#4b86e8"
  tier-champion: "#9a5ad8"
  tier-grand-champion: "#d8414a"
  tier-supersonic-legend: "#f4f4f4"
  deck-panel: "#1f1c15"
  deck-raised: "#2a261d"
  deck-line: "#3a3528"
  stock-soft: "#bdb5a3"
  blue-on-ink: "#7da6f0"
  orange-on-ink: "#f39a63"
  red-on-ink: "#ec7b72"
  state-up: "#8fcf8a"
  focus-gold: "#f3dc85"
typography:
  display-rank:
    fontFamily: "Alfa Slab One, Rockwell Extra Bold, serif"
    fontSize: "54px"
    fontWeight: 400
    lineHeight: 1
  display-figure:
    fontFamily: "Alfa Slab One, Rockwell Extra Bold, serif"
    fontSize: "48px"
    fontWeight: 400
    lineHeight: 1
    fontFeature: "tnum"
  headline:
    fontFamily: "Alfa Slab One, Rockwell Extra Bold, serif"
    fontSize: "34px"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.02em"
  title-name:
    fontFamily: "Alfa Slab One, Rockwell Extra Bold, serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "0.01em"
  label-tab:
    fontFamily: "Alfa Slab One, Rockwell Extra Bold, serif"
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1
  slab-line:
    fontFamily: "Zilla Slab, Rockwell, serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "0.03em"
  slab-spaced:
    fontFamily: "Zilla Slab, Rockwell, serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.12em"
  typewriter-row:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1
    fontFeature: "tnum"
  typewriter-label:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.12em"
  deck-body:
    fontFamily: "system-ui, Segoe UI, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.4
  deck-meta:
    fontFamily: "system-ui, Segoe UI, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
  deck-caption:
    fontFamily: "system-ui, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.06em"
  deck-figure:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "26px"
    fontWeight: 700
    lineHeight: 1.1
    fontFeature: "tnum"
rounded:
  print: "3px"
  sticker: "4px"
  tab: "6px"
  mini: "8px"
  card: "10px"
  disc: "50%"
spacing:
  hairline: "4px"
  tight: "8px"
  inset: "10px"
  gutter: "12px"
  deal-gap: "18px"
  stack-gap: "22px"
  edge: "24px"
components:
  card-front:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "4px"
    width: "260px"
    height: "364px"
  card-back:
    backgroundColor: "{colors.gum}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "0 12px 12px"
    width: "260px"
    height: "364px"
  card-back-header:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    padding: "10px 12px 9px"
  name-band-blue:
    backgroundColor: "{colors.team-blue}"
    textColor: "{colors.stock}"
    typography: "{typography.title-name}"
    padding: "5px 10px 8px"
  name-band-orange:
    backgroundColor: "{colors.team-orange-deep}"
    textColor: "{colors.stock}"
    typography: "{typography.title-name}"
    padding: "5px 10px 8px"
  rank-disc:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    typography: "{typography.display-rank}"
    rounded: "{rounded.disc}"
    size: "124px"
  rank-disc-corner:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    rounded: "{rounded.disc}"
    size: "82px"
  rank-disc-mini:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    rounded: "{rounded.disc}"
    size: "50px"
  smurf-ribbon:
    backgroundColor: "{colors.spot-gold}"
    textColor: "{colors.ink}"
    padding: "5px 0 4px"
    width: "210px"
  platform-chip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    typography: "{typography.typewriter-label}"
    padding: "3px 7px 2px"
  tab-you:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.team-blue-deep}"
    typography: "{typography.label-tab}"
    rounded: "{rounded.tab}"
    padding: "6px 12px 5px"
  tab-crown:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.rule-red}"
    rounded: "{rounded.tab}"
    padding: "6px 12px 5px"
  wrapper-band:
    backgroundColor: "{colors.rule-red}"
    textColor: "{colors.stock}"
    typography: "{typography.headline}"
    padding: "10px 30px 12px"
  team-sticker:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    typography: "{typography.headline}"
    rounded: "{rounded.sticker}"
    padding: "12px 24px 12px 18px"
  stack-tag:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    typography: "{typography.label-tab}"
    rounded: "{rounded.sticker}"
    padding: "7px 12px 6px"
  mini-card:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    rounded: "{rounded.mini}"
    padding: "0 14px 0 0"
    width: "316px"
    height: "78px"
  mini-flag:
    backgroundColor: "{colors.spot-gold}"
    textColor: "{colors.ink}"
    rounded: "{rounded.print}"
    padding: "4px 8px 3px"
---

# Design System: pardo0101 stream overlays

## Overview

**Creative North Star: "The Wax Pack"**

Every overlay is printed matter: a pack wrapper, a trading card, a sticker, a cardboard tab, a stat sheet. Nothing glows and nothing is glass. Thick team-colored borders hold a cream cardstock face; heavy slab caps name the player; a black rank disc sits where a position disc would on a baseball card; the back is a gum-gray stat sheet typed on ruled lines. The paper has grain, the gold is a flat spot ink, and the only red is the printer's hairline rule and the wrapper itself.

The stage is a fixed 1920x1080 broadcast canvas scaled to whatever size OBS gives the source, so every value in this file is in stage pixels. The Rocket League HUD owns the screen; overlays live in the regions it leaves free, and they get out of the way once the match starts. Density is low and type is very large: a viewer reads a card in under a second while the game moves.

Motion is the physical handling of cards and nothing else: a card is dealt, a card turns over, a sticker is slapped on, cards are gathered into a stack. Data drives the timing. A card shows its back until that player's numbers exist, and an unknown value prints as a dash or CONSULTANDO, never as a guess.

**Key Characteristics:**
- Printed objects on a transparent stage: cardstock, wrapper, sticker, tab, stat sheet.
- Team color is a border and a band, never a fill behind body text.
- Three type voices: Alfa Slab One for names and numbers, Zilla Slab for printed lines, Courier Prime for typed stats and labels.
- Soft cast shadows lift paper off the game; zero-offset spread rings print keylines.
- Data-gated motion: nothing flips, fills or counts until the source of truth answers.
- All viewer-facing copy is Spanish, in caps.

## Colors

A cardstock-and-ink palette with two team inks, one red rule, one flat spot gold, and the game's own rank-family colors.

### Primary
- **Dodger Team Blue** (team-blue): the blue team's card border, name band, mini-card border and sticker keyline. Paired with **Navy Press Blue** (team-blue-deep) for the portrait gradient's dark end, the TÚ tab text, numbers printed on cream for the blue team, and the shadow edges of a stack.
- **Safety Team Orange** (team-orange): the orange team's border, band and keyline. Paired with **Burnt Press Orange** (team-orange-deep) for the same deep roles; it is the only orange that may carry text on cream.

### Secondary
- **Printer's Rule Red** (rule-red): the wax wrapper band, the hairline that separates a card's numbers from its title, the crown tab's text, and the printer's own inserts: the goal insert's border and meter fill, the rank-up insert, and the note badge on album art. It is the only red, and it means "the printer," never "error" or "loss."

### Tertiary
- **Flat Spot Gold** (spot-gold): the ¿SMURF? ribbon and mini flag, and text selection. Always edged in ink, never shaded.
- **Rank-family rings** (tier-bronze through tier-supersonic-legend): painted only as the ring around a rank disc, matching the colors the game uses. They are data, not decoration, and never appear anywhere else.

### Neutral
- **Cream Cardstock** (stock): card fronts, stickers, tabs, mini-cards, and the light text inside team bands, ink bars and the wrapper.
- **Cardstock Shadow** (stock-shade): the second card edge peeking under a mini-card.
- **Gum Gray** (gum): the face of a card back (the stat sheet). Not a text color on cream; see Do's and Don'ts.
- **Press Ink** (ink): all body text on cream and gum, the rank disc, the back header bar, platform chips, the VS disc, and the 3px ink rule under a portrait.
- **Paper Grain** (`--grain`): an SVG fractal-noise tile (180px, 16% alpha, warm ink tint) laid over every stock and gum fill. It is not a color; it is the material.

### Named Rules
**The Border-Not-Fill Rule.** Team color frames the object (10px card border, 6px mini border, 3-4px keyline ring) and fills only the name band, the mini's rank strip, and the portrait screen. Reading text sits on cream or gum, never on a team field, apart from the name in its band.

**The Flat Spot Rule.** Gold is one flat ink with an ink edge. No metallic gradient, shimmer or foil sweep.

**The Ring Is the Rank Rule.** Rank-family colors appear only as the ring around a rank disc. A tier is never shown as a background, a border, or a text color.

**The Emblem Rule.** Inside the disc sits the game's own rank emblem (`overlay/ranks/<tier>.webp`, tier 0-22 as the ranks API numbers it, served locally, never hotlinked), on the ink field. On a full card a cream chip, ringed in 2px ink, straddles the disc's bottom edge and names the rank in print (C2 · DIV III): the emblem is recognised, the chip is read. Minis show the emblem alone. With no tier, the disc falls back to the printed rank in display type.

## Typography

**Display Font:** Alfa Slab One (with Rockwell Extra Bold, serif)
**Body Font:** Zilla Slab 700 (with Rockwell, serif)
**Label/Mono Font:** Courier Prime 700 (with Courier New, monospace)

**Character:** A fat poster slab for anything a viewer must read at a glance, a firm book slab for printed lines, and a typewriter for the stats someone typed onto the back of the card. All three are self-hosted in `overlay/fonts` and load with `font-display: block`, so the fallback never flashes on stream.

### Hierarchy
- **Display, rank** (400, 54px, 1): the rank inside a 124px disc. It drops to 34px in the 82px corner disc and 19px in the mini disc.
- **Display, figure** (400, 48px, 1, tabular): the MMR on a card front. Secondary figures (matches played) step down to 26px; the mini-card's MMR is 28px in the team's deep ink.
- **Headline** (400, 34px, 1, 0.02em): the wrapper headline and the team sticker. The VS disc uses the same face at 44px.
- **Title, name** (400, 32px, 1, 0.01em, uppercase): the player's name in the team band, fitted down to 18px so it never wraps or truncates. The back's name fits from 28px to 17px and the mini's from 25px to 16px.
- **Label, tab** (400, 20px, 1): TÚ tab and stack tag. The mini flag uses 16px.
- **Slab line** (700, 18px, 1.1, 0.03em, uppercase): the best-title line on a card front, fitted down to 13px. A title that carries the game's own colors (season rewards) prints as its in-game nameplate: an ink strip with the game's text color and glow. That glow is game data, like the rank emblem, and the only light on the cards. A title that still does not fit at 13px falls back to its compact form (rank words as D3, GC3).
- **Slab spaced** (700, 22px, 1, 0.12em): the wrapper's subline (mode · playlist).
- **Typewriter row** (700, 20px, 1, tabular): stat rows on the card back; card numbers (#01) at 18px; the sticker's MMR difference at 26px in the team's deep ink.
- **Typewriter label** (700, 14px, 1, 0.08-0.14em, uppercase): field labels (MMR, PARTIDAS), platform chips, card footers, the crown tab text at 15px, and table heads at 15px with 0.14em.

### Named Rules
**The Fit, Never Clip Rule.** Names and titles are single-line and shrink 1px at a time between a fixed max and min until they fit. They never wrap, and they never end in an ellipsis.

**The Typed Numbers Rule.** Every number is tabular. Big numbers a viewer compares (rank, MMR) are Alfa Slab One; supporting numbers on a stat sheet are Courier Prime.

## Layout

The stage is a fixed 1920x1080 box, centered in the viewport and scaled by `min(width/1920, height/1080)`. Everything is absolutely placed in stage pixels; there are no breakpoints. A future 9:16 layout would be a second stage, not a responsive reflow.

**HUD keep-out zones** (from the game, durable across every overlay):
- Top center: the score and clock, roughly the top 100px of the middle third. The wrapper band starts at 112px and the edge stacks at 106px to clear it.
- Bottom right: boost meter and nameplates.
- Bottom left: the spectator line.
- Center: the Tab scoreboard. Overlays may use the center only before kickoff (the lobby deal) and must leave it when the match starts.

**Spacing rhythm:** 4px hairline inset (card front padding), 8px tight (portrait chip insets, line padding), 10px inset (all text inside a card front), 12px gutter (back padding, mini column gap, tag padding), 18px between dealt cards, 22px between stacked mini-cards, 24px from the stage edge.

Long-lived in-match elements sit in the top-left and top-right corners at the 24px edge, under the scoreboard's height: the goal and now-playing strips in the band from y 12 to 82, the mini-card stacks from y 106. Intro-only elements may take the center row.

**Training stage:** the game capture, scaled to about 1400x790 and skewed by the streamer in OBS, sits in a transparent hole at x 40-1440, y 236-1026. The song card and the goal insert hold the band above it (y 20-196); the chat sheet holds the right edge (x 1472-1896).

## Elevation & Depth

Depth is physical: paper casts a soft shadow onto the game, and keylines are printed with zero-offset spread rings stacked outward (team, then ink). There are no glows, no inner shadows and no offset hard shadows. Stacks show thickness by drawing two card edges peeking out underneath, not by a heavier shadow.

### Shadow Vocabulary
- **Dealt card** (`box-shadow: 0 2px 3px rgba(0,0,0,.35), 0 22px 44px rgba(0,0,0,.45)`): a full card lying on the table: contact shadow plus a long cast.
- **Wrapper** (`filter: drop-shadow(0 10px 14px rgba(0,0,0,.35))`): a drop-shadow, not a box-shadow, so the crimped ends cast too.
- **Sticker** (`box-shadow: 0 0 0 4px <team>, 0 12px 26px rgba(0,0,0,.45)`): keyline ring plus cast.
- **Mini-card** (`box-shadow: 0 10px 22px rgba(0,0,0,.4)`): resting in a stack.
- **Stack tag** (`box-shadow: 0 0 0 3px <team>, 0 6px 14px rgba(0,0,0,.4)`).
- **Rank disc** (`box-shadow: 0 0 0 7px <tier>, 0 0 0 11px var(--ink), 0 10px 22px rgba(0,0,0,.4)`): tier ring, ink outer ring, cast. The corner disc uses 5px/8px rings and no cast; the mini disc a single 4px tier ring.
- **Tab** (`box-shadow: 0 -2px 6px rgba(0,0,0,.25)`): a tab casts upward because it stands above the card's top edge.

### Named Rules
**The Paper Casts Rule.** Every printed object casts a soft, downward, black shadow at 35-45% alpha. A shadow never has color, and it never sits on a hard offset.

## Shapes

Cards are rounded rectangles with gently softened corners (10px card, 8px mini). Printed accessories are nearly square (3-4px): stickers, tags, flags, the band's top corners. Tabs round only their top corners (6px 6px 0 0) because they are cut from the top edge of a card. Discs are perfect circles. The wrapper's ends are crimped: a 14px saw-tooth cut (12px repeat) made with a conic gradient, mirrored on the left.

Hand-dealt objects carry a small tilt: cards land at -3 to 3.5 degrees in a fixed sequence, stickers sit at -4 degrees, stack tags at -3 degrees. Only the ribbon is at 45 degrees, cutting across the portrait's top-right corner.

## Components

### Player Card
A 260x364 trading card that is dealt face-down and turns over when its data arrives.
- **Front:** cream face with grain inside a 10px team border, 4px inner padding. A team name band (3px top radius), then a 162px portrait window: a team-to-deep 160-degree gradient under a 7px cream halftone dot screen, closed by a 3px ink rule. Under it, the MMR and matches line, a red hairline, the best-title line (SIN TÍTULO in 62% ink when the player has none), and a typewriter footer with card number and team (AZUL / NARANJA).
- **Back:** gum stat sheet with grain inside the same team border. An ink header bar holds the card number and the name, already printed. A typewriter table (MODO / MMR; DUELO, DOBLES, ESTÁNDAR, PARTIDAS) on ruled lines: 3px ink under the head, 1px ink at 45% between rows. Values print as dashes, and CONSULTANDO with a blinking ellipsis sits at the foot.
- **Avatar:** with a real avatar the photo fills the portrait and the rank disc steps into the bottom-right corner at 82px. Without one, the disc is the portrait's hero at 124px.
- **Platform chip:** ink chip in the portrait's top-left (STEAM, EPIC, PSN, XBOX, SWITCH).

### Rank Disc
An ink circle with the rank in cream display type and the division in typewriter below, ringed in the tier color and then in ink. It is the system's sign for "rank," at three sizes: 124px hero, 82px corner, 50px mini.

### Smurf Ribbon
A flat spot-gold band, 210px long, rotated 45 degrees across the portrait's top-right corner, edged top and bottom with 2px ink, reading ¿SMURF? in display type. It is placed clear of the rank disc. On a mini-card the same flag becomes a small gold label hanging over the top-right edge.

### Tabs (TÚ and Crown)
Cream cardboard tabs standing 30px above a card's top edge, inset 14px. TÚ sits on the left in navy display type and marks the streamer's own card. The crown sits on the right: an inline SVG crown and MMR MÁS ALTO in red typewriter caps, marking the lobby's highest MMR. On mini-cards the crown shrinks to an icon-only tab, and the streamer's mini gets a 3px cream outline instead of a tab.

### Wrapper Band
The pack wrapper: a rule-red band with crimped ends, a cream display headline (SOBRE ABIERTO) and a spaced slab subline (mode · playlist). It unfurls from 15% width when the pack opens and fades out when the cards are collected.

### Team Sticker
A cream sticker with grain and a 4px team keyline, tilted -4 degrees, holding an inline SVG mark (chevron down, chevron up, or equals), the strength word (UNDERDOG, PAREJO, FAVORITOS) and the signed MMR difference in the team's deep ink. It is slapped under the streamer's team's cards.

### Mini-Card and Stack
A 316x78 mini-card: 6px team border, 8px radius, a 70px team strip holding the 50px rank disc, the fitted name, and the MMR in deep team ink. Two card edges peek out underneath (stock-shade then team-deep), so the stack has thickness. Minis stack 22px apart at the stage's top corners, blue on the left and orange on the right.

### Stack Tag
The team sticker reprinted small: a cream tag with a 3px keyline, tilted -3 degrees, overlapping the top mini by 10px. It carries the strength word and the MMR difference.

### Goal Strip and Goal Insert
The tournament goal, on screen in every scene. There is never a label above the count: the unit (PARTIDAS, VICTORIAS, GOLES, from the metric) and the purpose (the dashboard's "what it is for", default "para el torneo") ride the lines they belong to. In menu and match (`hud.html`) it is a 316x70 cream strip at the top-left edge, above the blue stack, with a 3px ink keyline: the count in display type (36px) over the target in typewriter, then the unit and purpose at 14px (the unit alone if a long purpose will not fit at 14px), a 14px meter, and the days left in rule-red typewriter. In training (`training.html`) it is a 546x176 insert card with a 10px rule-red border: `64 /100 PARTIDAS` with the count at 48px, an 18px meter, then the days left and the purpose in slab (FALTAN 9 DÍAS PARA EL TORNEO). The meter is stock-shade inside a 2px ink ring, filled flat rule-red to the value, with nine printed ticks marking tenths. A new count stamps in (the sticker's stamp); the fill travels in 900ms. Past the target it reads ¡CUMPLIDA!.

### Now Playing
The song as a trading card whose portrait window is the album art. In menu and match it is the goal strip's mirror at the top-right edge (54px art); in training, an 860x176 card in a 10px blue border with 128px art, the title at up to 48px and the artist in slab under a red hairline. A red note badge on the art's corner says "music" without an eyebrow label. With no art the window shows a drawn record in cream on ink. A new song turns the art over like a card; paused, the art goes gray and the artist line reads EN PAUSA, and after 15 seconds paused the strip slides away.

### Rank Insert
The rank-change moment as a compact insert card, never a takeover. A 10px rule-red border for a rank up, ink for a rank down, with the matching band or tab reading ¡SUBE DE RANGO! or BAJA DE RANGO. The disc shows the old emblem, then turns over (the flip) to the new one while the printed rank changes with it. It is dealt in from the edge, holds 7 seconds and leaves the way it came: at x 24, y 468 in `hud.html` (below the blue stack), and over the goal slot in `training.html`.

### Statfeed Sticker
A team sticker slapped beside a teammate's mini-card when the game's statfeed names them: cream with grain, a 4px team keyline, tilted 4 degrees toward the screen edge, in display type at 22px (26px for the exclamations ¡GOL!, ¡PARADÓN!, ¡CHILENA!, ¡TRIPLETE!). Only the streamer's team, only events with a Spanish name; it stamps in, holds 3.2 seconds, and fades up.

### Chat Stat Sheet
Training-scene chat typed onto the back of a card: a 424px gum sheet in a 10px blue border running the full height of the right edge, with the ink header bar (CHAT, PARDO0101), a 3px ink rule, then one row per message on 1px 45%-ink rules, newest at the bottom. A row is the name in typewriter caps (16px) with an ink role chip (STREAMER, MOD, VIP, SUB, BOT) and the line in Zilla Slab 22px; chat commands print in typewriter, Twitch emotes inline at 28px. The channel's own replies print on a cream slip that runs to the sheet's edges. Twitch's per-user name colors are not used. A message is typed in: the row opens, the name lands, then the line runs out in typewriter steps. A deleted message is struck through in rule-red and the row closes. The footer types the commands in one 14px line: ESCRIBE !RANK · !LOBBY · !TITLE · !SONG · !MMR.

### Motion vocabulary
Card handling only. All easing comes from two curves: **settle** (`cubic-bezier(.16,1,.3,1)`), an exponential ease-out for anything landing, and **travel** (`cubic-bezier(.65,0,.35,1)`) for moving between two places.
- **Deal:** each card rises 720px from below, fanned sideways and over-rotated four times its resting tilt, then settles: 560ms, 90ms stagger, 250ms start delay. The wrapper unfurls in 420ms; the VS disc pops in 360ms.
- **Flip:** a 3D Y-axis turn of 560ms on settle, with an 1800px perspective. The card lifts to 1.07 at 45% of the turn and sets back down. A card holds its back for at least 650ms after landing, so even instant data reads as a reveal.
- **Stamp:** a sticker drops from 1.7x, overshoots to 0.94 at 65%, and lands at 1 in 420ms. A stack tag repeats it from 1.6x to 0.95 in 380ms.
- **Collect:** each card travels 620ms (70ms stagger) to its mini-card slot, shrinking into the mini's rank strip and straightening its tilt. On arrival the mini unfolds from the strip by clip-path in 420ms. The wrapper, sticker and VS fade and rise 12px over 300ms.
- **Pending:** the CONSULTANDO ellipsis blinks dot by dot (1.2s stepped).
- **Reduced motion:** under `prefers-reduced-motion: reduce` the flip resolves in 1ms and the ellipsis stops. The cards still change state; they just don't turn.

## Do's and Don'ts

### Do:
- **Do** build every new surface (now playing, MMR delta, rank-up, statfeed toasts, goal bar, chat) from objects already in this pack: a card, a mini-card, a sticker, a tag, a wrapper band, a stat sheet, a rank disc.
- **Do** frame team-owned objects with the team border or keyline (10px card, 6px mini, 3-4px sticker ring) and print reading text on cream (stock) or gum.
- **Do** lay the grain over every stock and gum fill.
- **Do** keep every number tabular, and use Alfa Slab One for any number a viewer compares at a glance.
- **Do** fit names and titles to one line by shrinking between a fixed max and min.
- **Do** write every viewer-facing word in Spanish caps (AZUL, NARANJA, PARTIDAS, SIN TÍTULO). The operator's tablet dashboard is the one English surface.
- **Do** show pending data as a dash (—) or CONSULTANDO, and hold a card face-down until its data is real.
- **Do** place in-match elements at the 24px stage edge and clear of the HUD keep-out zones: top center, bottom right, bottom left, and the center once kickoff starts.
- **Do** time landings with settle (`cubic-bezier(.16,1,.3,1)`) and moves between places with travel (`cubic-bezier(.65,0,.35,1)`), and give every new animation a reduced-motion state that changes instantly.

### Don't:
- **Don't** show a number that the ranks API has not confirmed: no estimates, no placeholders that look like values, no counting up from zero.
- **Don't** use glows, neon, glass or blur panels. These overlays are printed paper, not light. (The one exception is a title's own in-game color and glow, which is the game's data.)
- **Don't** shade the spot gold into foil or metal, and don't put the rank-family colors anywhere but a disc ring.
- **Don't** use rule red for losses, errors or warnings; it is the printer's ink.
- **Don't** put a hard offset shadow under paper; shadows are soft, black and downward.
- **Don't** print gum (#a39e92) text on cream for anything a viewer must read; it falls to about 2.2:1.
- **Don't** set cream text on team orange below the 32px display name in the band; the pair is about 2.6:1 and holds only at heavy display size.
- **Don't** add a small spaced label line above a headline. Typewriter labels name a field on a stat line (MMR, PARTIDAS); they never introduce a heading.
- **Don't** use glyphs or emoji as icons; marks are inline SVG drawn in currentColor.
- **Don't** wrap or ellipsize a player name.

## Control Deck (tablet dashboard)

The dashboard (`dashboard/`, English, Operate mode) is the same pack turned over on a dark table: the tablet sits beside bright monitors in a dim room, so the surface is ink, not cardstock. Panels are **deck-panel**, controls and rows **deck-raised**, dividers **deck-line**. Primary actions are filled cardstock with ink text; secondary actions are raised ink. Team colors appear only as the ring around a player's rank emblem and in the team headings, lifted for dark ground (**blue-on-ink**, **orange-on-ink**). Positive MMR is **state-up**, negative **red-on-ink**; smurf flags keep the spot gold. The interface face is the platform sans (**deck-body**, **deck-meta**, **deck-caption**), Zilla Slab 700 for panel titles, Courier Prime for figures. Every target is at least 44px. Destructive actions (reset session, delete match) arm on the first tap and act on the second.

