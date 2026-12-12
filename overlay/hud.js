/* HUD overlay (menu and match scenes): the tournament goal strip, the now-playing strip, and the
   rank-change insert card. Driven by the hub; ?demo plays sample data, ?demo&hold=rank stops on the card. */
(() => {
  "use strict";
  const { params, wait, connect } = Print;


  const { goal, nowplaying, rankchange } = Pieces({});

  /* ---------------------------------------------------------------- wiring */
  connect({
    snapshot: (d) => { goal(d.goal); nowplaying(d.nowplaying); },
    goal,
    nowplaying,
    rankchange: (r) => rankchange(r),
  });

  if (params.has("demo")) {
    goal({ metric: "matches", label: "para el torneo", target: 100, value: 63, daysLeft: 9, done: false });
    nowplaying({ title: "Un Poco De Ruido", artist: "Artista de ejemplo", playing: true, art: Print.demoCover });
    (async () => {
      await wait(1500);
      goal({ metric: "matches", label: "para el torneo", target: 100, value: 64, daysLeft: 9, done: false });
      rankchange({ playlist: "ESTÁNDAR 3V3", up: true, mmr: 1277,
        from: { tier: 17, rank: "C2", division: "DIV IV" }, to: { tier: 18, rank: "C3", division: "DIV I" } });
    })();
  }
})();
