/* Sample lobby for testing the overlay without the hub.
   lobby.html?demo            plays the intro on a loop
   lobby.html?demo&preview    same, over a game screenshot (dev/preview-bg.webp)
   lobby.html?demo&hold=front stops with every card face-up (for screenshots)
   lobby.html?demo&hold=match stops on the in-match edge stacks
   add &still to skip animations (used for review screenshots)
   All names, ranks and titles below are sample data. */
(() => {
  "use strict";
  const q = new URLSearchParams(location.search);
  if (!q.has("demo")) return;
  if (q.has("preview")) {
    document.body.classList.add("preview");
    document.body.style.backgroundImage = 'url("dev/preview-bg.webp")';
  }

  if (q.has("still")) {
    // screenshots: every animation jumps to its end state
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (frames, opts) {
      return animate.call(this, frames, { ...(typeof opts === "object" ? opts : {}), duration: 1, delay: 0 });
    };
    document.documentElement.style.setProperty("--flip-ms", "1ms");
  }

  const ME = "Steam|76561198000000001|0";
  const players = [
    { id: ME, name: "Pardo", team: 0 },
    { id: "Epic|a1b2c3d4|0", name: "mixel", team: 0 },
    { id: "Steam|76561198000000003|0", name: "Nyde", team: 0 },
    { id: "PS4|vxity|0", name: "vxity", team: 1 },
    { id: "Steam|76561198000000005|0", name: "ashes", team: 1 },
    { id: "XboxOne|2535400000000006|0", name: "m kaiser.", team: 1 },
  ];
  const data = {
    [ME]: { mmr: 1252, matches: 212, rank: "GC1", division: "DIV II", tier: 19, tierFamily: "gc", rankPlaylist: "2V2", title: "S23 Grand Champion", titleColor: "#FF2800", titleGlow: "#FF2800", ranks: { duel: 923, doubles: 1572, standard: 1252 } },
    "Epic|a1b2c3d4|0": { rank: "C3", division: "DIV I", tier: 18, tierFamily: "champion", mmr: 1341, matches: 388, rankPlaylist: "3V3", title: "S22 Grand Champion", titleColor: "#FF2800", titleGlow: "#FF2800", ranks: { duel: 1040, doubles: 1388, standard: 1341 } },
    "Steam|76561198000000003|0": { rank: "C2", division: "DIV IV", tier: 17, tierFamily: "champion", rankPlaylist: "2V2", mmr: 1266, matches: 240, title: null, ranks: { duel: 880, doubles: 1301, standard: 1266 } },
    "PS4|vxity|0": { rank: "GC1", division: "DIV II", tier: 19, tierFamily: "gc", mmr: 1438, matches: 14, rankPlaylist: "3V3", title: "JSTNCRDBL", smurf: true, ranks: { duel: null, doubles: 1402, standard: 1438 } },
    "Steam|76561198000000005|0": { rank: "C3", division: "DIV II", tier: 18, tierFamily: "champion", mmr: 1350, matches: 301, rankPlaylist: "3V3", title: "S24 Diamond Tournament Winner", titleShort: "S24 D3 Tournament Winner", ranks: { duel: 990, doubles: 1352, standard: 1350 } },
    "XboxOne|2535400000000006|0": { rank: "C1", division: "DIV III", tier: 16, tierFamily: "champion", mmr: 1211, matches: 176, rankPlaylist: "3V3", title: "Season 12 Grand Champion", titleColor: "#FFEB5C", titleGlow: "#FFA300", ranks: { duel: 870, doubles: 1190, standard: 1211 } },
  };
  // when each lookup "answers", in ms after the match loads; one player is slow on purpose
  const arrival = { [ME]: 900, "Epic|a1b2c3d4|0": 1300, "Steam|76561198000000003|0": 4200, "PS4|vxity|0": 1600, "Steam|76561198000000005|0": 2000, "XboxOne|2535400000000006|0": 2500 };
  const hold = q.get("hold");
  const { Lobby } = window;

  async function run() {
    Lobby.start({ me: ME, mode: "ESTÁNDAR 3V3", playlist: "CLASIFICATORIA", players });
    if (hold) {
      await Lobby.wait(1100);
      for (const p of players) Lobby.update(p.id, data[p.id]);
      await Lobby.wait(900);
      Lobby.strength({ team: 0, state: "underdog", diff: -47 });
      if (hold === "match") {
        await Lobby.wait(800); await Lobby.collect();
        Lobby.statfeed({ name: "EpicSave", player: players[0].name, team: 0, ally: true, mine: true }, true);
        Lobby.statfeed({ name: "Goal", player: players[2].name, team: 0, ally: true, mine: false }, true);
        Lobby.statfeed({ name: "Demolish", id: players[4].id, player: players[4].name, team: 1, ally: false, mine: false }, true);
      }
      return;
    }
    const arrivals = players.map((p) => Lobby.wait(arrival[p.id]).then(() => Lobby.update(p.id, data[p.id])));
    await Promise.all(arrivals);
    await Lobby.wait(900);
    Lobby.strength({ team: 0, state: "underdog", diff: -47 });
    await Lobby.wait(3500);
    await Lobby.collect();
    await Lobby.wait(6000);
    run();
  }
  document.fonts.ready.then(run);
})();
