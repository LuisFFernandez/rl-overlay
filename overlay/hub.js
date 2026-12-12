/* Live wiring: follows the hub's websocket and drives window.Lobby. Off when the URL carries ?demo. */
(() => {
  "use strict";
  if (new URLSearchParams(location.search).has("demo")) return;
  const url = new URL("/ws", location.href);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";

  const on = {
    snapshot: (d) => Lobby.restore(d.lobby),
    "lobby.start": (d) => Lobby.start(d),
    "lobby.update": (d) => Lobby.update(d.id, d.data),
    "lobby.strength": (d) => Lobby.strength(d),
    "lobby.collect": () => Lobby.collect(),
    "lobby.restore": (d) => Lobby.restore(d),
    "lobby.reset": () => Lobby.reset(),
    statfeed: (d) => Lobby.statfeed(d),
  };

  const connect = () => {
    const ws = new WebSocket(url);
    ws.onmessage = (e) => {
      try {
        const { t, d } = JSON.parse(e.data);
        on[t]?.(d);
      } catch (err) {
        console.warn("[hub]", err);
      }
    };
    ws.onclose = () => setTimeout(connect, 2000);
  };
  connect();
})();
