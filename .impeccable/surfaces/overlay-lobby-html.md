---
version: 1
slug: "overlay-lobby-html"
primary_target: "overlay/lobby.html"
related_targets: []
---

# Lobby overlay (OBS browser source, 1920x1080)

Mode: Experience. Viewers watch the stream; the game leads, and the overlay only frames the lobby moment and then gets out of the way.

Audience and job: Spanish-speaking Twitch viewers. In about a second they should know who Pardo is playing with and against, how strong each player is, and whether anyone looks like a smurf. All on-screen copy is in Spanish.

Constraints: the Rocket League HUD owns top center (score and clock), bottom right (boost and nameplates), and center (the Tab scoreboard). The center may only be used during the intro, before kickoff. Ranks arrive late and unevenly: a pending player is shown as pending, never guessed.

## Direction contract

THESIS: Every lobby is a pack you crack open. Six player cards are dealt face-down with only the name printed on the stat back, and each flips to its face the moment the ranks API answers. This refuses the category default: glowing side panels with rank emblems and a VS badge.

OWN-WORLD: Wax-pack sports cards. Thick team-color borders (dodger blue, orange) around a cream cardstock face. Slab-serif caps in a team-color name band. A rank disc in the corner, like a position disc. Gum-gray stat backs with typewriter rows on ruled lines. Rookie-gold foil ribbon for ¿SMURF?. Red hairline rules. The flip is the only motion vocabulary, apart from the deal and the collect.

STORY: Viewers see a pack being opened. Cards land, and each flips as its rank is known: rank, MMR, and best title. A sticker slaps onto Pardo's team stack: UNDERDOG, PAREJO or FAVORITOS. The cards then collect into small stacks at the screen edges, where they stay for the match.

FIRST VIEWPORT: A wrapper band under the game scoreboard reads "SOBRE ABIERTO · ESTÁNDAR 3V3 · CLASIFICATORIA". Six 260x364 cards sit in one row across the center: three blue, a VS disc, three orange. A team sticker sits under the blue stack. After the hold, the cards collect into two vertical stacks of 300px mini-cards in the top-left and top-right corners.

FORM: Wax-pack trading cards (catalog challenger pop-culture-shelf-wax-pack-card, chosen over the assigned split-flap board), seed:15c7ac29185eec2e. Signature interaction: the deal, back-up, then a per-card flip when that player's data lands. Motion grammar: a deal slide with an exponential ease-out, a 3D flip of about 520ms, a stamp overshoot for the sticker, and a collect that scales into the edge stacks.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

- Real rank emblem images (the ranks API `iconUrl` points at a third-party CDN). The prototype uses the drawn rank disc only.
- The Rocket League event that triggers the collect (countdown start). The prototype collects on a timer.
