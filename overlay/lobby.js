/* Lobby overlay: the pack is dealt face-down, each card flips when its ranks arrive,
   then every card travels into its slot in the edge stacks and unfolds into a mini-card
   for the match. The hub drives it through window.Lobby; demo.js drives it with sample
   data when the URL carries ?demo. */
(() => {
  "use strict";

  const STAGE_W = 1920, STAGE_H = 1080;
  const EASE_OUT = "cubic-bezier(.16, 1, .3, 1)";
  const EASE_TRAVEL = "cubic-bezier(.65, 0, .35, 1)";
  const MIN_BACK_MS = 650;          // a card shows its back at least this long after landing
  const FLIP_MS = 560;
  const TEAM = ["b", "o"];
  const TEAM_NAME = ["AZUL", "NARANJA"];

  const $ = (sel, root = document) => root.querySelector(sel);
  const stage = $("#stage");
  const deal = $("#deal");
  const wrapper = $("#wrapper");
  const sticker = $("#sticker");
  const stacks = [$("#stack-b"), $("#stack-o")];
  const tplCard = $("#tpl-card");
  const tplMini = $("#tpl-mini");

  /* ---------------------------------------------------------------- scale to the source size */
  const fit = () => stage.style.setProperty("--s", Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
  addEventListener("resize", fit);
  fit();

  /* ---------------------------------------------------------------- helpers */
  const PLATFORM = { steam: "STEAM", epic: "EPIC", ps4: "PSN", psn: "PSN", xboxone: "XBOX", xbox: "XBOX", switch: "SWITCH" };
  const platformOf = (id) => PLATFORM[String(id).split("|")[0].toLowerCase()] ?? "";

  const STRENGTH = {
    underdog: { label: "UNDERDOG", icon: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M7 11l10 12 10-12" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>' },
    favored: { label: "FAVORITOS", icon: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M7 23l10-12 10 12" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/></svg>' },
    even: { label: "PAREJO", icon: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M7 13h20M7 21h20" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/></svg>' },
  };

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* reduced motion: every animation still reaches its end state, it just gets there at once */
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");
  /* instant: rebuild a state without playing it (an OBS source reloading mid-match) */
  let instant = false;
  const still = () => REDUCED.matches || instant;
  const motion = (ms) => (still() ? 1 : ms);
  const animate = (el, keyframes, opts) =>
    el.animate(keyframes, still() ? { ...opts, duration: 1, delay: 0 } : opts);
  const fitText = (el, max, min, prop) => {
    el.style.setProperty(prop, `${max}px`);
    let size = max;
    while (el.scrollWidth > el.clientWidth && size > min) {
      size -= 1;
      el.style.setProperty(prop, `${size}px`);
    }
  };
  /* ranks API tier 0-22 -> family (ring color) and emblem file */
  const FAMILIES = ["bronze", "silver", "gold", "platinum", "diamond", "champion", "gc"];
  const familyOf = (tier) => (tier == null ? "" : tier <= 0 ? "unranked" : tier >= 22 ? "ssl" : FAMILIES[Math.floor((tier - 1) / 3)]);
  const setEmblem = (root, data) => {
    const tier = Number.isInteger(data?.tier) ? Math.max(0, Math.min(22, data.tier)) : null;
    let img = $(".emblem", root);
    if (tier == null) img?.remove();
    else {
      if (!img) {
        img = new Image();
        img.className = "emblem";
        img.alt = "";
        img.decoding = "async";
        root.prepend(img);
      }
      img.src = `ranks/${tier}.webp`;
    }
    root.dataset.tier = data?.tierFamily ?? familyOf(tier);
    root.classList.toggle("has-emblem", tier != null);
  };
  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
  const diffText = (diff) => (diff ? `${signed(diff)} MMR` : "");

  /* ---------------------------------------------------------------- state */
  let lobby = null; // { me, players: Map<id, entry>, strength }
  let collected = false;

  function makeCard(p, index) {
    const card = tplCard.content.firstElementChild.cloneNode(true);
    card.classList.add(TEAM[p.team]);
    card.dataset.id = p.id;
    const no = `#${String(index + 1).padStart(2, "0")}`;
    $(".no", card).textContent = no;
    $(".back-name", card).textContent = p.name;
    $(".name", card).textContent = p.name;
    $(".platform", card).textContent = platformOf(p.id);
    $(".foot", card).innerHTML = `<span>${no}</span><span>${TEAM_NAME[p.team]}</span>`;
    if (p.id === lobby.me) $(".you", card).hidden = false;
    return card;
  }

  function fillFront(entry) {
    const { card, data } = entry;
    // the best rank across playlists; the chip names the playlist it is from
    $(".rk", card).textContent = data.rank ?? "—";
    $(".div", card).textContent = data.rankPlaylist || data.division || "";
    $(".disc", card).classList.toggle("has-playlist", Boolean(data.rankPlaylist));
    setEmblem($(".disc", card), data);
    $(".disc", card).setAttribute("aria-label", [data.rank, data.division, data.rankPlaylist].filter(Boolean).join(" "));
    $(".mmr dd", card).textContent = data.mmr ?? "—";
    $(".gp dd", card).textContent = data.matches ?? "—";
    // the title prints as the game's own nameplate: its text color and glow on an ink strip
    const title = $(".title", card);
    title.textContent = data.title ?? "";
    const styled = Boolean(data.title && (data.titleColor || data.titleGlow));
    title.classList.toggle("styled", styled);
    title.style.setProperty("--title-color", styled ? data.titleColor || "#FFFFFF" : "");
    title.style.setProperty("--title-glow", styled && data.titleGlow ? data.titleGlow : "transparent");
    $(".ribbon", card).hidden = !data.smurf;
    $(".back-wait", card).hidden = true;
    if (data.avatarUrl) {
      const portrait = $(".portrait", card);
      if (!$(":scope > img", portrait)) {
        const img = new Image();
        img.alt = "";
        img.decoding = "async";
        img.src = data.avatarUrl;
        portrait.prepend(img);
      }
    }
    const rows = card.querySelectorAll(".rows tbody td");
    const r = data.ranks ?? {};
    [r.duel, r.doubles, r.standard, data.matches].forEach((v, i) => (rows[i].textContent = v ?? "—"));
    fitText($(".name", card), 32, 18, "--name-size");
    fitText(title, 18, 13, "--title-size");
    // still too long at the smallest size: the compact form ("S24 D3 TOURNAMENT WINNER")
    if (title.scrollWidth > title.clientWidth && data.titleShort && data.titleShort !== data.title) {
      title.textContent = data.titleShort;
      fitText(title, 18, 13, "--title-size");
    }
    if (entry.mini) fillMini(entry);
  }

  function flip(entry) {
    const delay = Math.max(0, entry.landedAt + motion(MIN_BACK_MS) - performance.now());
    clearTimeout(entry.timer);
    entry.timer = setTimeout(() => {
      if (entry.card.classList.contains("is-front")) return;
      entry.card.classList.add("is-front");
      // the card lifts off the table while it turns
      animate(entry.card, [{ scale: 1 }, { scale: 1.07, offset: .45 }, { scale: 1 }], { duration: FLIP_MS, easing: "ease-out" });
    }, delay);
  }

  function makeMini(entry) {
    const mini = tplMini.content.firstElementChild.cloneNode(true);
    mini.classList.add(TEAM[entry.p.team]);
    if (entry.p.id === lobby.me) mini.classList.add("is-you");
    $(".mini-name", mini).textContent = entry.p.name;
    entry.mini = mini;
    return mini;
  }

  function fillMini(entry) {
    const { mini, data } = entry;
    $(".rk", mini).textContent = data?.rank ?? "—";
    setEmblem($(".mini-disc", mini), data);
    $(".mini-mmr", mini).textContent = data?.mmr ?? "";
    $(".mini-flag", mini).hidden = !data?.smurf;
    $(".mini-crown", mini).hidden = !entry.best;
    if (mini.isConnected) fitText($(".mini-name", mini), 25, 16, "--mini-size");
  }

  function markBest() {
    let best = null;
    for (const e of lobby.players.values()) {
      e.best = false;
      if (e.data?.mmr != null && (!best || e.data.mmr > best.data.mmr)) best = e;
    }
    for (const e of lobby.players.values()) $(".crown", e.card).hidden = true;
    if (!best) return;
    best.best = true;
    $(".crown", best.card).hidden = false;
    if (best.mini) fillMini(best);
  }

  /* ---------------------------------------------------------------- public API */
  function start({ me, mode, playlist, players }) {
    reset();
    lobby = { me, players: new Map(), strength: null };
    $("#wrapper-mode").textContent = [mode, playlist].filter(Boolean).join(" · ");
    wrapper.hidden = false;
    animate(wrapper, 
      [{ transform: "scaleX(.15)", opacity: 0 }, { transform: "none", opacity: 1 }],
      { duration: 420, easing: EASE_OUT },
    );

    const ordered = [...players].sort((a, b) => a.team - b.team);
    ordered.forEach((p, i) => {
      if (i > 0 && ordered[i - 1].team !== p.team) {
        const vs = document.createElement("span");
        vs.className = "vs";
        vs.textContent = "VS";
        deal.append(vs);
        animate(vs, [{ scale: 0, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 360, delay: 250 + i * 90, easing: EASE_OUT, fill: "backwards" });
      }
      const entry = { p, card: makeCard(p, i), mini: null, landedAt: Infinity, data: null, timer: 0, best: false };
      lobby.players.set(p.id, entry);
      // dealt by hand: each card keeps a small tilt where it lands
      const tilt = [-3, 1.5, -1, 2.5, -2, 3.5][i % 6];
      entry.card.style.setProperty("--tilt", `${tilt}deg`);
      deal.append(entry.card);
      fitText($(".back-name", entry.card), 28, 17, "--back-size");
      const delay = motion(250 + i * 90), duration = motion(560);
      animate(entry.card, 
        [{ transform: `translate(${(2.5 - i) * 60}px, 720px) rotate(${tilt * 4}deg)` }, { transform: "none" }],
        { duration, delay, easing: EASE_OUT, fill: "backwards" },
      );
      entry.landedAt = performance.now() + delay + duration;
    });
  }

  function update(id, data) {
    const entry = lobby?.players.get(id);
    if (!entry) return;
    entry.data = { ...entry.data, ...data };
    fillFront(entry);
    flip(entry);
    if (collected) markBest();
  }

  function strength({ team = 0, state, diff }) {
    const s = STRENGTH[state];
    if (!s || !lobby) return;
    markBest();
    const cards = [...lobby.players.values()].filter((e) => e.p.team === team).map((e) => e.card);
    if (!cards.length) return;
    const left = cards[0].offsetLeft, right = cards.at(-1).offsetLeft + cards.at(-1).offsetWidth;
    sticker.className = `sticker ${TEAM[team]}`;
    sticker.innerHTML = `${s.icon}${s.label}${diff ? ` <em>${diffText(diff)}</em>` : ""}`;
    sticker.hidden = false;
    sticker.style.left = `${(left + right) / 2}px`;
    sticker.style.translate = "-50% 0";
    animate(sticker, 
      [{ scale: 1.7, opacity: 0 }, { scale: .94, opacity: 1, offset: .65 }, { scale: 1, opacity: 1 }],
      { duration: 420, easing: EASE_OUT },
    );
    lobby.strength = { team, label: s.label, diff };
  }

  /* Every card travels into its own slot in the edge stack, shrinking into the mini-card's
     rank band; when it lands, the mini-card unfolds out of it. */
  async function collect() {
    if (!lobby || collected) return;
    collected = true;
    const entries = [...lobby.players.values()];

    // lay out the stacks first (invisible) so each card knows where its slot is
    stacks.forEach((stack, team) => {
      if (lobby.strength?.team === team) {
        const tag = document.createElement("p");
        tag.className = `tag ${TEAM[team]}`;
        tag.innerHTML = `${lobby.strength.label}${lobby.strength.diff ? `<em>${diffText(lobby.strength.diff)}</em>` : ""}`;
        tag.style.visibility = "hidden";
        stack.append(tag);
      }
      for (const e of entries.filter((x) => x.p.team === team)) {
        const mini = makeMini(e);
        mini.style.visibility = "hidden";
        stack.append(mini);
        fillMini(e);
      }
    });

    for (const el of [wrapper, sticker, ...deal.querySelectorAll(".vs")]) {
      if (!el.hidden) animate(el, [{ opacity: 1 }, { opacity: 0, transform: "translateY(-12px)" }], { duration: 300, fill: "forwards" });
    }

    const TRAVEL = motion(620), STAGGER = motion(70);
    const landings = entries.map((e, i) => {
      const card = e.card, mini = e.mini, stack = stacks[e.p.team];
      const cardX = deal.offsetLeft + card.offsetLeft + card.offsetWidth / 2;
      const cardY = deal.offsetTop + card.offsetTop + card.offsetHeight / 2;
      // the mini's rank band: 70px wide, inside the 6px border
      const slotX = stack.offsetLeft + mini.offsetLeft + 6 + 35;
      const slotY = stack.offsetTop + mini.offsetTop + mini.offsetHeight / 2;
      const scale = (mini.offsetHeight - 12) / card.offsetHeight;
      const delay = i * STAGGER;
      animate(card, 
        [
          { transform: "none", rotate: getComputedStyle(card).rotate },
          { transform: `translate(${slotX - cardX}px, ${slotY - cardY}px) scale(${scale})`, rotate: "0deg" },
        ],
        { duration: TRAVEL, delay, easing: EASE_TRAVEL, fill: "forwards" },
      );
      return wait(delay + TRAVEL).then(() => {
        card.style.visibility = "hidden";
        mini.style.visibility = "";
        animate(mini, 
          [{ clipPath: "inset(0 calc(100% - 82px) 0 0 round 8px)" }, { clipPath: "inset(-30px -30px -30px -30px round 8px)" }],
          { duration: 420, easing: EASE_OUT },
        );
        const tag = stack.querySelector(".tag");
        if (tag && tag.style.visibility === "hidden" && e.p.team === lobby.strength?.team) {
          tag.style.visibility = "";
          animate(tag, [{ scale: 1.6, opacity: 0 }, { scale: .95, opacity: 1, offset: .65 }, { scale: 1, opacity: 1 }], { duration: 380, easing: EASE_OUT });
        }
      });
    });

    await Promise.all(landings);
    deal.replaceChildren();
    wrapper.hidden = true;
    sticker.hidden = true;
  }

  function reset() {
    if (lobby) for (const e of lobby.players.values()) clearTimeout(e.timer);
    lobby = null;
    collected = false;
    deal.replaceChildren();
    stacks.forEach((s) => s.replaceChildren());
    stage.querySelectorAll(".feed").forEach((el) => el.remove());
    for (const el of [wrapper, sticker]) {
      el.getAnimations().forEach((a) => a.cancel());
      el.hidden = true;
    }
  }

  /* Rebuild from the hub's lobby state: {me, mode, playlist, phase, players:[{id,name,team,data}], strength}.
     A collected lobby comes back already in the edge stacks; an intro (or a replay from the tablet) plays. */
  async function restore(state) {
    if (!state || state.phase === "hidden" || !state.players?.length) return reset();
    instant = state.phase === "collected";
    if (instant) stage.style.setProperty("--flip-ms", "1ms");
    start(state);
    for (const p of state.players) if (p.data && Object.keys(p.data).length) update(p.id, p.data);
    if (state.strength) strength(state.strength);
    if (instant) await collect();
    instant = false;
    stage.style.removeProperty("--flip-ms");
  }

  /* Statfeed: a sticker slapped beside the player's mini-card. The hub decides whose events arrive
     (everyone, the team, or the streamer, from the dashboard) and fills in the ones the game only
     reports for the local player from the scoreboard. Only events with a Spanish name show;
     anything unmapped stays off screen rather than in English. */
  const FEED = {
    Goal: "¡GOL!", AerialGoal: "GOL AÉREO", BicycleGoal: "¡CHILENA!", BackwardsGoal: "GOL DE ESPALDAS",
    LongGoal: "GOL LEJANO", TurtleGoal: "GOL TORTUGA", PoolShot: "CARAMBOLA", OvertimeGoal: "GOL DE ORO",
    HatTrick: "¡TRIPLETE!", Assist: "ASISTENCIA", Save: "PARADA", EpicSave: "¡PARADÓN!",
    Savior: "SALVADOR", Shot: "TIRO", Demolish: "DEMOLICIÓN", Demolition: "DEMOLICIÓN", Extermination: "EXTERMINIO",
    MVP: "MVP",
  };
  const feedTimers = new WeakMap();
  function statfeed(f, keep = false) {
    if (!collected || !lobby) return;
    const label = FEED[f.name];
    if (!label) return;
    const entry = (f.id && lobby.players.get(f.id)) || [...lobby.players.values()].find((e) => e.p.name === f.player);
    if (!entry?.mini?.isConnected) return;
    const mini = entry.mini, stack = stacks[entry.p.team], left = entry.p.team === 0;
    let tag = feedTimers.get(mini)?.tag;
    if (tag) { clearTimeout(feedTimers.get(mini).timer); tag.getAnimations().forEach((a) => a.cancel()); }
    else {
      tag = document.createElement("p");
      tag.className = `feed ${TEAM[entry.p.team]}`;
      stage.append(tag);
    }
    tag.textContent = label;
    tag.classList.toggle("big", label.startsWith("¡"));
    const y = stack.offsetTop + mini.offsetTop + mini.offsetHeight / 2;
    tag.style.top = `${y}px`;
    tag.style.left = left ? `${stack.offsetLeft + stack.offsetWidth + 14}px` : "";
    tag.style.right = left ? "" : `${STAGE_W - stack.offsetLeft + 14}px`;
    tag.style.setProperty("--tilt", left ? "-4deg" : "4deg");
    animate(tag, [{ scale: 1.7, opacity: 0 }, { scale: 0.94, opacity: 1, offset: 0.65 }, { scale: 1, opacity: 1 }], { duration: 420, easing: EASE_OUT });
    const timer = keep ? 0 : setTimeout(() => {
      animate(tag, [{ opacity: 1 }, { opacity: 0, translate: `0 -12px` }], { duration: 300, easing: EASE_OUT, fill: "forwards" })
        .finished.then(() => { tag.remove(); feedTimers.delete(mini); }, () => {});
    }, 3200);
    feedTimers.set(mini, { tag, timer });
  }

  window.Lobby = { start, update, strength, collect, reset, restore, wait, statfeed };
})();
