/* The goal meter, the now-playing card and the rank-change insert, shared by hud.html and
   training.html. Each page passes its own sizes and entrance; markup class names are the same. */
(() => {
  "use strict";
  const { $, params, wait, animate, fitText, familyOf, emblemSrc, EASE_OUT, EASE_TRAVEL } = Print;

  /* the single <img> inside a frame, made when there is something to show */
  const imgIn = (frame) => {
    let img = $("img", frame);
    if (!img) {
      img = new Image();
      img.alt = "";
      img.decoding = "async";
      frame.prepend(img);
    }
    return img;
  };

  const UNIT = { matches: "PARTIDAS", wins: "VICTORIAS", goals: "GOLES" };

  window.Pieces = (opts) => {
    const goalEl = $("#goal"), npEl = $("#np"), rankEl = $("#rank");
    const o = { labelFit: [14, 14], titleFit: [22, 14], artistFit: [18, 13], enter: "0 -110px", rankFrom: "translate(-380px, 40px) rotate(-8deg)", rankExit: "translate(-380px, 0) rotate(-6deg)", ...opts };
  /* ---------------------------------------------------------------- goal */
    let lastValue = null;
    function goal(g) {
      if (!g || !g.target) { goalEl.hidden = true; return; }
      const first = goalEl.hidden;
      goalEl.hidden = false;
      // a goal for one playlist says which: "PARTIDAS 2V2"
      const unit = [UNIT[g.metric] ?? "", g.mode ?? ""].filter(Boolean).join(" ");
      const label = (g.label || "").trim().toUpperCase();
      const days = g.done ? "¡CUMPLIDA!"
        : g.daysLeft == null ? ""
        : g.daysLeft < 0 ? "PLAZO CERRADO"
        : g.daysLeft === 0 ? "ÚLTIMO DÍA"
        : g.daysLeft === 1 ? "FALTA 1 DÍA" : `FALTAN ${g.daysLeft} DÍAS`;
      $(".goal-target", goalEl).textContent = `/${g.target}`;
      const value = $(".goal-value", goalEl);
      value.textContent = g.value;
      goalEl.style.setProperty("--p", Math.min(1, g.value / g.target));
      $(".meter", goalEl).setAttribute("aria-label", `${g.value} de ${g.target} ${unit.toLowerCase()}`);
      goalEl.classList.toggle("done", Boolean(g.done));
      const unitEl = $(".goal-unit", goalEl), labelEl = $(".goal-label", goalEl), daysEl = $(".goal-days", goalEl);
      if (unitEl) {
        // insert card: the unit rides the count line, the purpose rides the days line
        unitEl.textContent = unit;
        daysEl.textContent = g.done ? days : [days, label].filter(Boolean).join(" ") || "SIN FECHA";
      } else {
        // strip: unit and purpose on the label line; if a long purpose will not fit at 14px, the unit alone
        labelEl.textContent = [unit, label].filter(Boolean).join(" ");
        fitText(labelEl, ...o.labelFit, "--label-size");
        if (labelEl.scrollWidth > labelEl.clientWidth) labelEl.textContent = unit;
        daysEl.textContent = days || "SIN FECHA";
      }
      if (first) animate(goalEl, [{ translate: o.enter }, { translate: "0 0" }], { duration: 560, easing: EASE_OUT });
      else if (lastValue != null && g.value !== lastValue)
        animate(value, [{ scale: 1.7, opacity: 0 }, { scale: 0.94, opacity: 1, offset: 0.65 }, { scale: 1, opacity: 1 }], { duration: 420, easing: EASE_OUT });
      lastValue = g.value;
    }

    /* ---------------------------------------------------------------- now playing */
    let song = null, pausedTimer = 0;
    function nowplaying(n) {
      clearTimeout(pausedTimer);
      if (!n || !n.title) return hideNp();
      const key = `${n.title}\u0000${n.artist}`;
      const changed = key !== song;
      song = key;
      const show = () => {
        $(".np-title", npEl).textContent = n.title;
        $(".np-artist", npEl).textContent = n.playing === false ? "EN PAUSA" : n.artist || "";
        if (n.art) imgIn($(".np-art", npEl)).src = n.art;
        else $(".np-art img", npEl)?.remove();
        npEl.classList.toggle("paused", n.playing === false);
        fitText($(".np-title", npEl), ...o.titleFit, "--title-size");
        fitText($(".np-artist", npEl), ...o.artistFit, "--artist-size");
      };
      if (npEl.hidden) {
        npEl.hidden = false;
        show();
        animate(npEl, [{ translate: o.enter }, { translate: "0 0" }], { duration: 560, easing: EASE_OUT });
      } else if (changed) {
        // the sleeve turns over to the next song
        const art = $(".np-art", npEl), text = $(".np-text", npEl);
        animate(art, [{ transform: "perspective(600px) rotateY(0)" }, { transform: "perspective(600px) rotateY(90deg)" }], { duration: 280, easing: EASE_TRAVEL })
          .finished.then(() => {
            show();
            animate(art, [{ transform: "perspective(600px) rotateY(-90deg)" }, { transform: "perspective(600px) rotateY(0)" }], { duration: 280, easing: EASE_OUT });
            animate(text, [{ opacity: 0, translate: "8px 0" }, { opacity: 1, translate: "0 0" }], { duration: 280, easing: EASE_OUT });
          }, show);
      } else show();
      // paused for a while: the strip leaves until music plays again
      if (n.playing === false) pausedTimer = setTimeout(hideNp, 15000);
    }
    function hideNp() {
      if (npEl.hidden) return;
      song = null;
      animate(npEl, [{ translate: "0 0" }, { translate: o.enter }], { duration: 420, easing: EASE_TRAVEL, fill: "forwards" })
        .finished.then(() => { npEl.hidden = true; npEl.getAnimations().forEach((a) => a.cancel()); }, () => {});
    }

    /* ---------------------------------------------------------------- rank change */
    let rankRun = 0;
    async function rankchange(r) {
      if (!r?.from || !r?.to) return;
      const run = ++rankRun;
      rankEl.getAnimations({ subtree: true }).forEach((a) => a.cancel());
      rankEl.classList.toggle("down", !r.up);
      $(".rank-head", rankEl).textContent = r.up ? "¡SUBE DE RANGO!" : "BAJA DE RANGO";
      const from = $(".rank-from", rankEl), to = $(".rank-to", rankEl), turn = $(".rank-turn", rankEl);
      from.dataset.tier = familyOf(r.from.tier);
      to.dataset.tier = familyOf(r.to.tier);
      imgIn(from).src = emblemSrc(r.from.tier);
      imgIn(to).src = emblemSrc(r.to.tier);
      const setName = (x) => {
        $(".rank-name b", rankEl).textContent = x.rank;
        $(".rank-name small", rankEl).textContent = x.division ?? "";
      };
      setName(r.from);
      $(".rank-mode", rankEl).textContent = [r.playlist, !$(".rank-mmr", rankEl) && r.mmr != null ? `${r.mmr} MMR` : ""].filter(Boolean).join(" · ");
      const mmr = $(".rank-mmr", rankEl);
      if (mmr) mmr.textContent = r.mmr != null ? `${r.mmr} MMR` : "";
      turn.style.transform = "";
      rankEl.hidden = false;
      await animate(rankEl, [{ transform: o.rankFrom }, { transform: "none" }], { duration: 560, easing: EASE_OUT }).finished.catch(() => {});
      await wait(900);
      if (run !== rankRun) return;
      // the disc turns over: old rank on the front, new rank on the back
      const flip = animate(turn, [
        { transform: "rotateY(0) scale(1)" },
        { transform: "rotateY(90deg) scale(1.1)", offset: 0.45 },
        { transform: "rotateY(180deg) scale(1)" },
      ], { duration: 560, easing: EASE_OUT, fill: "forwards" });
      setTimeout(() => run === rankRun && setName(r.to), Print.REDUCED.matches ? 0 : 250);
      await flip.finished.catch(() => {});
      if (params.get("hold") === "rank") return;
      await wait(7000);
      if (run !== rankRun) return;
      await animate(rankEl, [{ transform: "none", opacity: 1 }, { transform: o.rankExit, opacity: 1 }], { duration: 420, easing: EASE_TRAVEL, fill: "forwards" }).finished.catch(() => {});
      if (run !== rankRun) return;
      rankEl.hidden = true;
      rankEl.getAnimations().forEach((a) => a.cancel());
    }

    return { goal, nowplaying, rankchange };
  };
})();
