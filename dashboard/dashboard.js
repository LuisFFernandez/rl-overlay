/* Tablet dashboard: live state over the hub websocket, actions and settings over the JSON API. */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");
  const cls = (n) => (n > 0 ? "up" : n < 0 ? "down" : "");

  /* optional hub token: open the dashboard once with ?token=..., it is remembered on this tablet */
  const urlToken = new URLSearchParams(location.search).get("token");
  if (urlToken) { localStorage.setItem("hubToken", urlToken); history.replaceState(null, "", location.pathname); }
  const token = localStorage.getItem("hubToken") ?? "";

  async function post(path, body, method = "POST") {
    const res = await fetch(path, {
      method, headers: { "content-type": "application/json", ...(token ? { "x-hub-token": token } : {}) },
      body: body == null ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
    return res.json();
  }
  const action = (name, extra = {}) => post("/api/action", { name, ...extra }).catch(showError);

  const state = { status: {}, scene: "menu", sceneManual: null, lobby: null, session: null, goal: null, settings: null, nowplaying: null, rankchange: null };

  /* ---------------------------------------------------------------- tiers */
  const FAM = ["B", "S", "G", "P", "D", "C", "GC"];
  const FAM_NAME = ["Bronze", "Silver", "Gold", "Platinum", "Diamond", "Champion", "Grand Champion"];
  const short = (t) => (t <= 0 ? "Unranked" : t >= 22 ? "SSL" : `${FAM[Math.floor((t - 1) / 3)]}${((t - 1) % 3) + 1}`);
  const long = (t) => (t <= 0 ? "Unranked" : t >= 22 ? "Supersonic Legend" : `${FAM_NAME[Math.floor((t - 1) / 3)]} ${["I", "II", "III"][(t - 1) % 3]}`);
  $("#tier-select").innerHTML = Array.from({ length: 22 }, (_, i) => i + 1).map((t) => `<option value="${t}">${long(t)} (${short(t)})</option>`).join("");
  const emblem = (tier, alt = "") => Number.isInteger(tier) ? `<img src="/overlay/ranks/${tier}.webp" alt="${esc(alt)}">` : `<span class="emblem-empty" aria-hidden="true">—</span>`;

  /* ---------------------------------------------------------------- render */
  function renderStatus() {
    const s = state.status ?? {};
    const items = [
      ["Rocket League", s.stats],
      ["Ranks API", s.ranks],
      ["OBS", s.obs],
      ["Music agent", s.nowPlaying],
      ["Keys agent", s.keys],
      ["Twitch chat", s.chat],
    ];
    $("#status").innerHTML = items.map(([label, v]) => {
      const c = v === true ? "ok" : v === false ? "bad" : "";
      const title = v === null ? "not configured" : v ? "connected" : "offline";
      return `<li class="${c}" title="${title}">${label}</li>`;
    }).join("");
  }

  function renderScene() {
    const manual = state.sceneManual;
    for (const b of $("#scene-buttons").children) {
      const s = b.dataset.scene;
      b.setAttribute("aria-pressed", String(manual ? s === manual : s === "auto"));
      b.classList.toggle("live", s === state.scene);
    }
    const names = { menu: "Menu", training: "Training", match: "Match" };
    $("#scene-mode").textContent = manual ? `Held on ${names[manual]} until the game changes` : `Auto · now ${names[state.scene] ?? state.scene}`;
  }

  function renderLobby() {
    const l = state.lobby;
    const box = $("#players");
    if (!l || !l.players?.length) {
      $("#lobby-mode").textContent = "";
      box.innerHTML = `<li class="empty"><b>Not in a match</b>The lobby fills in here when a match loads: ranks, titles and smurf flags, as viewers see them.</li>`;
      return;
    }
    $("#lobby-mode").textContent = `${l.mode} · ${l.playlist}${l.strength ? ` · ${({ underdog: "Underdog", favored: "Favored", even: "Even" })[l.strength.state]} ${signed(l.strength.diff)}` : ""}`;
    const best = Math.max(...l.players.map((p) => p.data?.mmr ?? -1));
    const rows = [];
    for (const team of [0, 1]) {
      rows.push(`<li class="team-label ${team ? "o" : "b"}">${team ? "Orange" : "Blue"}</li>`);
      for (const p of l.players.filter((x) => x.team === team)) {
        const d = p.data ?? {};
        const pending = !p.bot && d.mmr === undefined;
        rows.push(`<li class="player ${team ? "o" : "b"}">
          ${emblem(d.tier, d.rank)}
          <div class="who">
            <p class="name">${esc(p.name)}${p.id === l.me ? '<span class="you">YOU</span>' : ""}${d.smurf ? '<span class="flag">SMURF?</span>' : ""}${d.mmr != null && d.mmr === best ? CROWN : ""}</p>
            <p class="sub">${p.bot ? "Bot" : pending ? "Looking up…" : `${esc(d.rank ?? "")} ${esc(d.division ?? "")}${d.rankPlaylist ? ` (${esc(d.rankPlaylist.toLowerCase())})` : ""}${d.title ? ` · <span class="ptitle"${d.titleColor ? ` style="color:${esc(d.titleColor)}${d.titleGlow ? `;text-shadow:0 0 6px ${esc(d.titleGlow)}` : ""}"` : ""}>${esc(d.title)}</span>` : ""}`}</p>
          </div>
          <p class="num">${d.mmr ?? "—"}<small>${d.matches != null ? `${d.matches} games` : ""}</small></p>
        </li>`);
      }
    }
    box.innerHTML = rows.join("");
  }

  const CROWN = '<svg class="crown" viewBox="0 0 40 30" role="img" aria-label="Highest MMR"><path d="M3 26h34M5 22 3 7l9.5 7L20 3l7.5 11L37 7l-2 15Z" fill="currentColor" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/></svg>';
  const ARROW = '<svg class="arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const SWAP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const MODE = { 10: "1v1", 11: "2v2", 13: "3v3", 1: "1v1 casual", 2: "2v2 casual", 3: "3v3 casual" };

  function renderSession() {
    const s = state.session;
    if (!s) return;
    $("#totals").innerHTML = `
      <div><dt>Matches</dt><dd>${s.matches}</dd></div>
      <div><dt>Won · lost</dt><dd>${s.wins}·${s.losses}</dd></div>
      <div><dt>MMR</dt><dd class="${cls(s.delta)}">${signed(s.delta)}</dd></div>`;
    $("#lists").innerHTML = s.playlists.length
      ? s.playlists.map((p) => `<tr><th>${esc(MODE[p.playlistId] ?? p.playlist)}</th><td class="rk">${esc(p.rank)} ${esc(p.division)}</td><td>${p.mmr}</td><td class="${cls(p.delta ?? 0)}">${p.delta == null ? "—" : signed(p.delta)}</td></tr>`).join("")
      : `<tr><td class="rk">No ranks yet. They load from the ranks API at start and after each match.</td></tr>`;
    $("#matches").innerHTML = s.recent.length ? s.recent.map((m) => {
      const res = m.win == null ? "?" : m.win ? "W" : "L";
      const time = new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return `<li class="match">
        <span class="res ${m.win == null ? "" : m.win ? "w" : "l"}">${res}</span>
        <span class="meta">${time} · ${esc(MODE[m.playlistId] ?? "")}${m.goals ? ` · ${m.goals} goal${m.goals > 1 ? "s" : ""}` : ""}${m.confirmed ? "" : " · unconfirmed"}</span>
        <span class="delta ${cls(m.delta ?? 0)}">${m.delta == null ? "—" : signed(m.delta)}</span>
        <span class="ops">
          <button type="button" data-win="${m.id}" data-to="${m.win === true ? "false" : "true"}" aria-label="Mark as ${m.win === true ? "loss" : "win"}" title="Mark as ${m.win === true ? "loss" : "win"}">${SWAP}</button>
          <button type="button" data-del="${m.id}" aria-label="Delete match" title="Delete match">${TRASH}</button>
        </span>
      </li>`;
    }).join("") : `<li class="empty"><b>No matches this session</b>A match counts once the ranks API shows it, usually a minute after it ends.</li>`;
  }

  function renderGoal() {
    const g = state.goal;
    if (!g) return;
    const pct = Math.min(100, Math.round((g.value / Math.max(1, g.target)) * 100));
    $("#goal-meter").classList.toggle("done", g.done);
    $("#goal-meter i").style.width = `${pct}%`;
    $("#goal-meter").setAttribute("aria-valuenow", String(pct));
    const unit = { matches: "matches", wins: "wins", goals: "goals" }[g.metric];
    $("#goal-text").innerHTML = `${g.value}/${g.target}<span>${unit}${g.mode ? ` in ${g.mode.toLowerCase()}` : ""}${g.done ? " · reached" : ""}</span>`;
    $("#goal-left").textContent = g.daysLeft == null ? "No due date" : g.daysLeft < 0 ? "Past due" : g.daysLeft === 0 ? "Due today" : `${g.daysLeft} day${g.daysLeft === 1 ? "" : "s"} left`;
    fillForm($("#goal-form"), { goal: g }, "goal.");
  }

  function renderRankMoment() {
    const r = state.rankchange;
    $("#rank-moment").innerHTML = r
      ? `${emblem(r.from.tier, r.from.rank)}${ARROW}${emblem(r.to.tier, r.to.rank)}
         <p class="what"><b>${r.up ? "Rank up" : "Rank down"} · ${esc(r.to.rank)} ${esc(r.to.division)}</b>${esc(r.playlist)}</p>
         <button type="button" class="btn small" data-action="rank.replay">Replay</button>`
      : `<p class="muted">No rank change this session yet. When one happens it can be replayed from here.</p>`;
  }

  function renderNow() {
    const n = state.nowplaying;
    $("#now").innerHTML = n && n.title
      ? `${n.art ? `<img src="${esc(n.art)}" alt="">` : '<span class="art-empty"></span>'}<p class="track"><b>${esc(n.title)}</b><span>${esc(n.artist)}${n.playing ? "" : " · paused"}</span></p>`
      : `<p class="muted">${state.status?.nowPlaying ? "Nothing playing." : "The music agent on the PC is not running."}</p>`;
  }

  /* ---------------------------------------------------------------- settings forms */
  const getPath = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);
  function fillForm(form, source, prefix = "") {
    for (const el of form.elements) {
      if (!el.name || el === document.activeElement) continue;
      const v = getPath(source, prefix + el.name);
      if (v === undefined) continue;
      if (el.type === "checkbox") el.checked = Boolean(v);
      else el.value = v;
    }
  }
  function formPatch(el, prefix = "") {
    const value = el.type === "checkbox" ? el.checked : el.type === "number" || el.tagName === "SELECT" && /^\d+$/.test(el.value) ? Number(el.value) : el.value;
    const patch = {};
    const keys = (prefix + el.name).split(".");
    keys.reduce((o, k, i) => (o[k] = i === keys.length - 1 ? value : {}), patch);
    return patch;
  }
  let savedTimer = 0;
  async function save(patch) {
    $("#saved").textContent = "Saving…";
    try {
      state.settings = await post("/api/settings", patch);
      $("#saved").textContent = "Saved";
      clearTimeout(savedTimer);
      savedTimer = setTimeout(() => ($("#saved").textContent = ""), 1800);
    } catch (e) { showError(e); }
  }
  const onChange = (prefix) => (e) => {
    const el = e.target;
    if (!el.name || !el.checkValidity()) return;
    save(formPatch(el, prefix));
  };
  $("#settings-form").addEventListener("change", onChange(""));
  $("#goal-form").addEventListener("change", onChange("goal."));
  for (const f of [$("#settings-form"), $("#goal-form")]) f.addEventListener("submit", (e) => e.preventDefault());

  /* ---------------------------------------------------------------- keys overlay */
  const { ACTIONS, KEYS } = window.KEYMAP;
  const keyOptions = `<option value="">—</option>` + Object.entries(KEYS).map(([code, k]) => `<option value="${code}">${esc(k.en)}</option>`).join("");
  $("#bind-list").innerHTML = ACTIONS.map((a) => `<div class="bind"><span>${esc(a.en)}</span>
    <select data-bind="${a.id}" data-slot="0" aria-label="${esc(a.en)}, main">${keyOptions}</select>
    <select data-bind="${a.id}" data-slot="1" aria-label="${esc(a.en)}, alternate">${keyOptions}</select></div>`).join("");
  function renderKeys() {
    const k = state.settings?.keys;
    if (!k) return;
    $("#keys-expand").setAttribute("aria-pressed", String(Boolean(k.expanded)));
    $("#keys-show").setAttribute("aria-pressed", String(Boolean(k.show)));
    for (const sel of document.querySelectorAll("[data-bind]")) {
      if (sel === document.activeElement) continue;
      sel.value = k.binds?.[sel.dataset.bind]?.[Number(sel.dataset.slot)] ?? "";
    }
    const online = state.status?.keys;
    const el = $("#keys-agent");
    el.textContent = online ? "agent on" : "agent off";
    el.classList.toggle("ok", Boolean(online));
  }
  $("#bind-list").addEventListener("change", (e) => {
    const id = e.target.dataset.bind;
    if (!id) return;
    const [a, b] = [0, 1].map((i) => document.querySelector(`[data-bind="${id}"][data-slot="${i}"]`).value);
    save({ keys: { binds: { [id]: [a, b].filter(Boolean) } } });
  });
  $("#keys-expand").addEventListener("click", () => save({ keys: { expanded: !state.settings?.keys?.expanded } }).then(renderKeys));
  $("#keys-show").addEventListener("click", () => save({ keys: { show: !state.settings?.keys?.show } }).then(renderKeys));

  function showError(e) {
    $("#saved").textContent = `Not saved: ${e.message}`;
  }

  /* ---------------------------------------------------------------- actions */
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.scene) return t.dataset.scene === "auto" ? action("scene.auto") : action("scene.set", { scene: t.dataset.scene });
    if (t.dataset.action) return action(t.dataset.action);
    if (t.dataset.del) {
      if (t.dataset.armed) return post(`/api/matches/${t.dataset.del}`, null, "DELETE").catch(showError);
      t.dataset.armed = "1"; t.classList.add("armed"); t.title = "Tap again to delete";
      t.setAttribute("aria-label", "Tap again to delete");
      t.style.color = "var(--rule-text)";
      setTimeout(() => { delete t.dataset.armed; t.style.color = ""; }, 2500);
      return;
    }
    if (t.dataset.win) return post(`/api/matches/${t.dataset.win}/win`, { win: t.dataset.to === "true" }).catch(showError);
  });

  const reset = $("#session-reset");
  reset.addEventListener("click", () => {
    if (reset.dataset.armed) {
      delete reset.dataset.armed;
      reset.textContent = "Reset session";
      reset.classList.replace("danger", "ghost");
      return action("session.reset");
    }
    reset.dataset.armed = "1";
    reset.textContent = "Tap to confirm reset";
    reset.classList.replace("ghost", "danger");
    setTimeout(() => {
      if (!reset.dataset.armed) return;
      delete reset.dataset.armed;
      reset.textContent = "Reset session";
      reset.classList.replace("danger", "ghost");
    }, 3000);
  });

  $("#fullscreen").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
  });

  async function loadObsScenes() {
    try {
      const scenes = await (await fetch("/api/obs/scenes")).json();
      $("#obs-scenes").innerHTML = scenes.map((s) => `<option value="${esc(s)}">`).join("");
    } catch { /* OBS not connected */ }
  }

  /* ---------------------------------------------------------------- live */
  const renderAll = () => {
    renderStatus(); renderScene(); renderLobby(); renderSession(); renderGoal(); renderRankMoment(); renderNow();
    if (state.settings) fillForm($("#settings-form"), state.settings);
    renderKeys();
  };

  const on = {
    snapshot: (d) => { Object.assign(state, d); renderAll(); loadObsScenes(); },
    status: (d) => { state.status = d; renderStatus(); renderNow(); renderKeys(); },
    scene: (d) => { state.scene = d.scene; state.sceneManual = d.manual ? d.scene : null; renderScene(); },
    "lobby.start": (d) => { state.lobby = { ...d, phase: "intro", strength: null, players: d.players.map((p) => ({ ...p, data: {} })) }; renderLobby(); },
    "lobby.restore": (d) => { state.lobby = d; renderLobby(); },
    "lobby.update": (d) => { const p = state.lobby?.players.find((x) => x.id === d.id); if (p) { p.data = d.data; renderLobby(); } },
    "lobby.strength": (d) => { if (state.lobby) { state.lobby.strength = d; renderLobby(); } },
    "lobby.collect": () => {},
    "lobby.reset": () => { state.lobby = null; renderLobby(); },
    session: (d) => { state.session = d; renderSession(); },
    goal: (d) => { state.goal = d; renderGoal(); },
    settings: (d) => { state.settings = d; fillForm($("#settings-form"), d); renderKeys(); },
    rankchange: (d) => { state.rankchange = d; renderRankMoment(); },
    nowplaying: (d) => { state.nowplaying = d; renderNow(); },
  };

  const wsUrl = new URL("/ws", location.href);
  wsUrl.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  function connect() {
    const ws = new WebSocket(wsUrl);
    ws.onopen = () => { $("#offline").hidden = true; };
    ws.onmessage = (e) => { try { const { t, d } = JSON.parse(e.data); on[t]?.(d); } catch (err) { console.warn(err); } };
    ws.onclose = () => { $("#offline").hidden = false; setTimeout(connect, 2000); };
  }
  renderLobby();
  connect();
})();
