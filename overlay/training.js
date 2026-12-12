/* Training scene overlay: chat typed onto a stat sheet, the song card and the goal insert.
   ?demo plays sample chat; ?preview adds an ink table and a stand-in for the skewed game capture. */
(() => {
  "use strict";
  const { $, params, wait, animate, connect, EASE_OUT, REDUCED } = Print;

  const rowsEl = $("#rows"), emptyEl = $("#empty");
  const KEEP = 30;
  const ROLE = { broadcaster: "STREAMER", mod: "MOD", vip: "VIP", sub: "SUB" };
  const EMOTE = (id) => `https://static-cdn.jtvnw.net/emoticons/v2/${encodeURIComponent(id)}/default/dark/2.0`;

  const { goal, nowplaying, rankchange } = Pieces({
    labelFit: [15, 11], titleFit: [48, 24], artistFit: [22, 15], enter: "0 -230px",
    rankFrom: "translate(0, -230px) rotate(-5deg)", rankExit: "translate(0, -230px) rotate(-3deg)",
  });

  if (params.has("preview")) {
    const game = document.createElement("div");
    game.className = "dev-game";
    game.style.backgroundImage = "url(dev/preview-bg.webp)";
    $("#stage").prepend(game);
  }

  /* ---------------------------------------------------------------- chat rows */
  const rows = new Map();
  const syncEmpty = () => { emptyEl.hidden = rows.size > 0; };

  function build(m) {
    const li = document.createElement("li");
    li.className = "row";
    li.classList.toggle("own", m.bot || m.role === "broadcaster");
    li.classList.toggle("cmd", m.command && !m.bot);
    const who = document.createElement("p");
    who.className = "row-who";
    const name = document.createElement("span");
    name.className = "row-name";
    name.textContent = m.name;
    who.append(name);
    const role = m.bot ? "BOT" : ROLE[m.role];
    if (role) {
      const chip = document.createElement("span");
      chip.className = "chip";
      chip.textContent = role;
      who.append(chip);
    }
    const line = document.createElement("p");
    line.className = "row-line";
    for (const part of m.parts ?? []) {
      if ("e" in part) {
        const img = new Image();
        img.src = EMOTE(part.e);
        img.alt = part.alt;
        img.decoding = "async";
        line.append(img);
      } else line.append(part.t);
    }
    li.append(who, line);
    return li;
  }

  /* each message is typed in: the row opens, the name lands, then the line runs out in typewriter steps */
  function add(m, still = false) {
    if (rows.has(m.id)) return;
    const li = build(m);
    rows.set(m.id, { li, user: m.user });
    rowsEl.append(li);
    syncEmpty();
    while (rows.size > KEEP) remove(rows.keys().next().value, true);
    if (still || REDUCED.matches) return;
    const h = li.offsetHeight;
    animate(li, [{ height: "0px", paddingTop: "0px", paddingBottom: "0px" }, { height: `${h}px` }], { duration: 260, easing: EASE_OUT });
    animate($(".row-who", li), [{ opacity: 0, translate: "-10px 0" }, { opacity: 1, translate: "0 0" }], { duration: 220, delay: 120, easing: EASE_OUT, fill: "backwards" });
    const line = $(".row-line", li);
    const chars = Math.min(line.textContent.length, 60) || 1;
    animate(line, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }],
      { duration: Math.min(140 + chars * 12, 620), delay: 260, easing: `steps(${Math.max(4, Math.min(chars, 24))}, end)`, fill: "backwards" });
  }

  /* a deleted message is struck through with the printer's red, then the row closes */
  function remove(id, quick = false) {
    const row = rows.get(id);
    if (!row) return;
    rows.delete(id);
    syncEmpty();
    if (quick || REDUCED.matches) return row.li.remove();
    row.li.classList.add("struck");
    setTimeout(() => {
      animate(row.li, [{ height: `${row.li.offsetHeight}px`, opacity: 1 }, { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: 0 }], { duration: 300, easing: EASE_OUT, fill: "forwards" })
        .finished.then(() => row.li.remove(), () => row.li.remove());
    }, 500);
  }

  const purge = (user) => { for (const [id, r] of rows) if (!user || r.user === user) remove(id); };
  const restore = (lines) => {
    for (const r of rows.values()) r.li.remove();
    rows.clear();
    for (const m of lines ?? []) add(m, true);
    syncEmpty();
  };

  /* ---------------------------------------------------------------- wiring */
  connect({
    snapshot: (d) => { goal(d.goal); nowplaying(d.nowplaying); restore(d.chat); },
    goal,
    nowplaying,
    rankchange: (r) => rankchange(r),
    "chat.message": (m) => add(m),
    "chat.delete": (d) => remove(d.id),
    "chat.purge": (d) => purge(d.user),
    "chat.clear": () => purge(null),
  });

  syncEmpty();
  if (params.has("demo")) {
    const t = (s) => [{ t: s }];
    const sample = [
      { name: "Mixel", user: "mixel", parts: t("ese flip reset fue limpísimo") },
      { name: "nyde_rl", user: "nyde_rl", role: "sub", command: true, parts: t("!rank") },
      { name: "pardo0101", user: "pardo0101", bot: true, parts: t("Pardo · Duelo D3 DIV IV (923) · Dobles C2 DIV I (1252) · Estándar C2 DIV III (1266)") },
      { name: "vxity", user: "vxity", role: "vip", parts: t("entrena air dribble que el torneo es en 9 días") },
      { name: "ashes", user: "ashes", parts: [{ t: "qué tema es este?? " }, { e: "25", alt: "Kappa" }] },
      { name: "M_Kaiser", user: "m_kaiser", role: "mod", parts: t("vamos a por GC") },
      { name: "Lucía_RL", user: "lucia_rl", parts: t("primera vez por aquí, ¡saludos desde Valencia!") },
    ];
    goal({ metric: "matches", label: "para el torneo", target: 100, value: 64, daysLeft: 9, done: false });
    nowplaying({ title: "Un Poco De Ruido", artist: "Artista de ejemplo", playing: true, art: Print.demoCover });
    (async () => {
      const hold = params.get("hold");
      for (const [i, m] of sample.entries()) {
        add({ id: `demo-${i}`, role: null, bot: false, command: false, ...m }, hold === "chat");
        if (hold !== "chat") await wait(700);
      }
      if (hold === "rank") rankchange({ playlist: "ESTÁNDAR 3V3", up: true, mmr: 1277,
        from: { tier: 17, rank: "C2", division: "DIV IV" }, to: { tier: 18, rank: "C3", division: "DIV I" } });
    })();
  }
})();
