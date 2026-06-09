import { DEBUG_MODE } from "./constants.js";

let debugOverlay = null;

/**
 * Creates and appends the debug overlay to the DOM.
 * Does nothing if DEBUG_MODE is false.
 */
export function createDebugOverlay() {
  if (!DEBUG_MODE) return;

  debugOverlay = document.createElement("pre");
  Object.assign(debugOverlay.style, {
    position:       "fixed",
    left:           "12px",
    bottom:         "12px",
    zIndex:         "10",
    margin:         "0",
    padding:        "0.75rem 0.9rem",
    borderRadius:   "12px",
    background:     "rgba(15, 23, 42, 0.82)",
    color:          "#e2e8f0",
    font:           "12px/1.4 monospace",
    whiteSpace:     "pre-wrap",
    backdropFilter: "blur(8px)",
    pointerEvents:  "none",
  });
  document.body.appendChild(debugOverlay);
}

/**
 * Updates the debug overlay text. No-op if DEBUG_MODE is false.
 * @param {string} text
 */
export function setDebugText(text) {
  if (DEBUG_MODE && debugOverlay) {
    debugOverlay.textContent = text;
  }
}
