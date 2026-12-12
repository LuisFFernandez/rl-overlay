# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

TypeScript hub (Node) on a Linux home server, run with Docker Compose. Overlays and the control dashboard are plain Vite pages served by the hub. The Rocket League ranks API client is copied from `C:\dev\rocket league\packages\core\src\rl-api\client.ts`, with `titles.ts` and `tiers.ts` from the same package. The user confirmed this stack.

## Users

- **Pardo (pardo0101), the streamer and operator.** Plays Rocket League on a Windows PC and streams to Twitch. He runs the stream alone, so he controls everything from an Android tablet (about 11") next to his setup while playing. He reads the dashboard in English.
- **Twitch viewers.** Spanish-speaking only. They see the overlays in OBS and use chat commands. Everything they read (on-screen labels, command replies) is in Spanish.

## Product Purpose

A self-hosted stream overlay system for Rocket League on Twitch. It shows who is in the lobby and how strong they are, tracks Pardo's MMR across the stream, and tracks progress toward a practice goal. The team is preparing for a tournament and must reach a set number of matches (or wins, or goals) before a due date. Streaming that grind is the main reason the channel exists right now. Success means viewers understand every match at a glance and the goal tracker never shows a wrong number.

## Positioning

Lobby ranks, best titles, and smurf flags come from Pardo's own ranks API. The live game feed comes from Rocket League's official Stats API. Off-the-shelf overlays have neither, and they lean on paid music widgets this one replaces.

## Operating Context

- **Machines.** The Windows gaming PC runs Rocket League, OBS, Streamer.bot and a small agent that reads the Windows media session for now-playing music. The Linux server runs the hub and reaches the Rocket League Stats API (TCP, port 49123) directly; the user has confirmed this works. The tablet opens the dashboard in Chrome on the same LAN.
- **Scenes.** There are three game states: menu, training, and match. Each maps to an OBS scene, switched by Streamer.bot on the hub's request. The training scene has a chat overlay beside the game.
- **Rocket League HUD.** The overlay must avoid what the game already draws: the scoreboard at top center, the boost meter and nameplates at bottom right, the Tab scoreboard in the center, and the spectator line at bottom left.

## Capabilities and Constraints

- **Lobby intro and ranks.** When a match loads, players appear (by `PrimaryId`, format `Steam|<id>|0`) with ranks, MMR and their best unlocked title. Names appear first; ranks fill in as lookups return. "Best title" is ranked by our own order. It is not the equipped title, which no API exposes.
- **Player avatars.** Steam players show their Steam avatar, fetched by the hub with the user's Steam Web API key (`STEAM_API_KEY`, server-side only). Epic, PlayStation, Xbox and Switch players get a designed fallback portrait.
- **Team strength tag.** Pardo's team gets `UNDERDOG`, `FAVORED` or `EVEN` from average MMR, plus a marker on the highest-MMR player in the lobby. There is no win-probability percentage.
- **Smurf checker.** Flags players whose rank is high but whose match history is thin, for example C2+ with very few matches. The thresholds are adjustable on the dashboard. Available signals: tier, `matchesPlayed` this season, title count, and whether past-season rank titles exist. Lifetime wins are not in the ranks API contract (v1.3).
- **MMR tracking.** Starting MMR is recorded per playlist when the stream starts. Each match's delta and the running total come from ranks API snapshots, never from counting Stats API events. The hub asks the ranks API after a delay once a match ends, because ranks update later than the match does.
- **Rank-up / rank-down moment.** Fires when the tier changes between snapshots. It can be replayed from the dashboard.
- **Goal tracker.** A progress bar toward a target by a due date. Its metric is matches played, wins, or goals. Matches and wins come from ranks API `matchesPlayed` and rating deltas. Goals count only for matches the ranks API confirms happened.
- **Statfeed toasts.** Shown only for Pardo and his teammates.
- **Now playing.** Title, artist and cover art from the Windows media session, without Spotify's paid API.
- **Chat overlay** for the training scene, fed by Streamer.bot's Twitch chat events.
- **Chat commands (Spanish replies):** `!rank`, `!lobby`, `!title <name>`, `!song`, `!mmr`. Streamer.bot serves them through GET requests to the hub.
- **Dashboard (English).** One page on the Android tablet with a fullscreen button. It covers scene auto/manual override, goal setup, smurf thresholds, rank-change replay, and visibility toggles. There is no PWA.
- **Out of scope:**
  - Session stats (wins, losses, goals, saves per stream). The previous project counted training and replay scrubbing as matches.
  - Twitch predictions.
  - Win-probability numbers.
  - TikTok, for now. It comes later as a separate 9:16 layout.
- **Security.** The ranks API key stays on the hub. Nothing is exposed to the internet.

## Brand Commitments

Channel name: pardo0101 (Twitch). There is no existing logo or palette; the overlay design sets the look. The user offered the PGL Major Singapore 2026 CS2 broadcast as visual inspiration (reference only, not to be copied).

## Evidence on Hand

- `C:\dev\rocket league\apirl.json`: a sample ranks payload for the player "Pardo".
- Ranks API types: `C:\dev\rocket league\packages\core\src\rl-api\types.ts`.
- `C:\dev\overlay\rocket-league-broadcast-studio` (MIT): a reference for Stats API framing and kickoff countdown timing.
- Rocket League HUD and PGL inspiration screenshots were shared in conversation and are not saved in the repo.

No tournament name, due date, match target or logo has been given yet. Do not invent them.

## Product Principles

1. **Never show a wrong number.** The ranks API is the source of truth for matches and MMR. When data is pending, show pending; never show a guess.
2. **Glanceable mid-match.** Viewers read the overlay in under a second while the game moves. Pardo reads the dashboard out of the corner of his eye.
3. **Stay out of the game's way.** Use only screen regions the Rocket League HUD leaves free.
4. **The operator is also playing.** Every dashboard control works with one tap, and automation has a manual override.
5. **The grind is the story.** The goal tracker and MMR progress are what returning viewers come back for.
