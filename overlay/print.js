/* Shared helpers for the overlay pages: stage scaling, single-line fitting, motion that honours
   reduced-motion, rank families, and the hub's websocket. Exposed as window.Print. */
(() => {
  "use strict";

  const STAGE_W = 1920, STAGE_H = 1080;
  const $ = (sel, root = document) => root.querySelector(sel);
  const params = new URLSearchParams(location.search);

  const stage = $("#stage");
  const fit = () => stage?.style.setProperty("--s", Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H));
  addEventListener("resize", fit);
  fit();
  if (params.has("preview")) document.body.classList.add("preview");

  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)");
  const EASE_OUT = "cubic-bezier(.16, 1, .3, 1)";
  const EASE_TRAVEL = "cubic-bezier(.65, 0, .35, 1)";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const animate = (el, keyframes, opts) =>
    el.animate(keyframes, REDUCED.matches ? { ...opts, duration: 1, delay: 0 } : opts);

  /* Fit, never clip: shrink 1px at a time between max and min until the line fits */
  const fitText = (el, max, min, prop) => {
    el.style.setProperty(prop, `${max}px`);
    let size = max;
    while (el.scrollWidth > el.clientWidth && size > min) {
      size -= 1;
      el.style.setProperty(prop, `${size}px`);
    }
  };

  const FAMILIES = ["bronze", "silver", "gold", "platinum", "diamond", "champion", "gc"];
  const familyOf = (tier) => (tier == null ? "" : tier <= 0 ? "unranked" : tier >= 22 ? "ssl" : FAMILIES[Math.floor((tier - 1) / 3)]);
  const emblemSrc = (tier) => `ranks/${Math.max(0, Math.min(22, tier))}.webp`;

  /* hub websocket; handlers keyed by event type. Skipped under ?demo. */
  const connect = (on) => {
    if (params.has("demo")) return;
    const url = new URL("/ws", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const open = () => {
      const ws = new WebSocket(url);
      ws.onmessage = (e) => {
        try {
          const { t, d } = JSON.parse(e.data);
          on[t]?.(d);
        } catch (err) {
          console.warn("[hub]", err);
        }
      };
      ws.onclose = () => setTimeout(open, 2000);
    };
    open();
  };

  /* demo only: a synthetic album cover so ?demo shows the art window filled (not a real release) */
  const demoCover = "data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%20300%20300%22%3E%3Crect%20width%3D%22300%22%20height%3D%22300%22%20fill%3D%22%232b1f5c%22/%3E%3Crect%20y%3D%22170%22%20width%3D%22300%22%20height%3D%22130%22%20fill%3D%22%23e8552b%22/%3E%3Crect%20y%3D%22205%22%20width%3D%22300%22%20height%3D%2220%22%20fill%3D%22%23f2b33d%22/%3E%3Crect%20y%3D%22245%22%20width%3D%22300%22%20height%3D%2214%22%20fill%3D%22%23f2b33d%22/%3E%3Ccircle%20cx%3D%22150%22%20cy%3D%22170%22%20r%3D%2278%22%20fill%3D%22%23f2b33d%22/%3E%3Ccircle%20cx%3D%22150%22%20cy%3D%22170%22%20r%3D%2252%22%20fill%3D%22%23ff7a3d%22/%3E%3Cpath%20d%3D%22M0%20170h300%22%20stroke%3D%22%232b1f5c%22%20stroke-width%3D%2210%22/%3E%3Cpath%20d%3D%22M40%2060l30-22%2030%2022%2030-22%2030%2022%2030-22%2030%2022%2030-22%22%20fill%3D%22none%22%20stroke%3D%22%237fd1c7%22%20stroke-width%3D%228%22%20stroke-linejoin%3D%22round%22/%3E%3C/svg%3E";

  window.Print = { demoCover, $, params, stage, wait, animate, fitText, familyOf, emblemSrc, connect, EASE_OUT, EASE_TRAVEL, REDUCED };
})();
