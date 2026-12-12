/* Shared by the keys overlay and the tablet: the game actions that can be bound, and every key or mouse
   input the PC agent (agent/keys.ps1) reports. Codes are the agent's names; labels are keycap legends. */
(() => {
  "use strict";
  /* es: printed on the overlay for viewers; en: the tablet */
  const ACTIONS = [
    { id: "throttle", es: "ACELERAR", en: "Throttle" },
    { id: "reverse", es: "FRENAR", en: "Brake / reverse" },
    { id: "steerLeft", es: "IZQUIERDA", en: "Steer left" },
    { id: "steerRight", es: "DERECHA", en: "Steer right" },
    { id: "jump", es: "SALTO", en: "Jump" },
    { id: "boost", es: "TURBO", en: "Boost" },
    { id: "powerslide", es: "DERRAPE", en: "Powerslide" },
    { id: "airRoll", es: "GIRO AÉREO", en: "Air roll" },
    { id: "airRollLeft", es: "GIRO IZQ.", en: "Air roll left" },
    { id: "airRollRight", es: "GIRO DER.", en: "Air roll right" },
    { id: "ballCam", es: "CÁMARA BALÓN", en: "Ball cam" },
    { id: "rearView", es: "MIRAR ATRÁS", en: "Rear view" },
    { id: "useItem", es: "OBJETO", en: "Use item (Rumble)" },
    { id: "scoreboard", es: "MARCADOR", en: "Scoreboard" },
    { id: "resetShot", es: "REINICIAR", en: "Reset shot (training)" },
  ];

  const KEYS = {};
  const add = (code, label, en = label) => (KEYS[code] = { label, en });
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") add(c, c);
  for (const c of "1234567890") add(`D${c}`, c);
  add("Space", "ESPACIO", "Space");
  add("Tab", "TAB");
  add("CapsLock", "BLOQ", "Caps Lock");
  add("LShift", "SHIFT", "Left Shift");
  add("RShift", "SHIFT D.", "Right Shift");
  add("LCtrl", "CTRL", "Left Ctrl");
  add("RCtrl", "CTRL D.", "Right Ctrl");
  add("LAlt", "ALT", "Left Alt");
  add("Backspace", "BORRAR", "Backspace");
  add("Enter", "ENTER", "Enter");
  add("Up", "ARRIBA", "Arrow up");
  add("Down", "ABAJO", "Arrow down");
  add("Left", "IZQ.", "Arrow left");
  add("Right", "DER.", "Arrow right");
  add("MouseLeft", "CLIC IZQ.", "Left click");
  add("MouseRight", "CLIC DER.", "Right click");
  add("MouseMiddle", "CLIC RUEDA", "Wheel click");
  add("Mouse4", "LATERAL 1", "Mouse 4 (back)");
  add("Mouse5", "LATERAL 2", "Mouse 5 (forward)");
  add("WheelUp", "RUEDA ARRIBA", "Wheel up");
  add("WheelDown", "RUEDA ABAJO", "Wheel down");

  window.KEYMAP = { ACTIONS, KEYS, isMouse: (code) => /^(Mouse|Wheel)/.test(code) };
})();
