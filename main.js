import { SoundManager }    from "./soundManager.js";
import { ParticleSystem }  from "./ParticleSystem.js";
import { state }           from "./state.js";
import { mapRange }        from "./utils.js";
import { createDebugOverlay, setDebugText } from "./debug.js";
import {
  MAX_TILT,
  CHAOS_MODE, CHAOS_SPEED_THRESHOLD,
  MINMAX_SUPERFORMULA_X, MINMAX_SUPERFORMULA_Y,
  DEBUG_MODE,
} from "./constants.js";

// ---- Core objects ----

const soundManager   = new SoundManager();
const canvas         = document.getElementById("canvas");
const particleSystem = new ParticleSystem(canvas, canvas.getContext("2d"), soundManager);

// ---- Gravity ----

function setGravityTarget(x, y) {
  const len = Math.hypot(x, y);
  if (len === 0) {
    state.targetGx = 0;
    state.targetGy = 1;
  } else {
    state.targetGx = x / len;
    state.targetGy = y / len;
  }
}

function updateGravityFromMouse(mouseX, mouseY) {
  setGravityTarget(
    mouseX - window.innerWidth  * 0.5,
    mouseY - window.innerHeight * 0.5,
  );
}

function updateGravityFromOrientation(beta, gamma) {
  setGravityTarget(
    Math.max(-1, Math.min(1, gamma / MAX_TILT)),
    Math.max(-1, Math.min(1, beta  / MAX_TILT)),
  );
}

function handleOrientation(event) {
  setDebugText(
    `deviceorientation\n` +
    `beta: ${event.beta.toFixed(1)}  gamma: ${event.gamma.toFixed(1)}\n` +
    `touchX: ${state.touchX.toFixed(1)}  touchY: ${state.touchY.toFixed(1)}\n` +
    `fingerSpeed: ${state.fingerSpeed.toFixed(2)}  chaos: ${state.chaosFactor.toFixed(2)}\n` +
    `maxSpeed: ${state.maxSpeed.toFixed(2)}`,
  );
}

// ---- Motion control ----

function supportsMotionPermission() {
  return (
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof DeviceOrientationEvent.requestPermission === "function"
  );
}

const isDesktop = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
let motionActive = false;

function startMotionControl() {
  if (motionActive || typeof window.DeviceOrientationEvent === "undefined") return false;

  setDebugText("motion control active\nwaiting for deviceorientation...");
  window.addEventListener("deviceorientation", (event) => {
    if (typeof event.beta !== "number" || typeof event.gamma !== "number") return;
    handleOrientation(event);
    updateGravityFromOrientation(event.beta, event.gamma);
  });
  motionActive = true;
  return true;
}

if (supportsMotionPermission()) {
  // iOS 13+: requestPermission() requires a click gesture
  const overlay = document.createElement("div");
  overlay.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;z-index:999;opacity:0;";
  document.body.appendChild(overlay);

  overlay.addEventListener("click", async () => {
    overlay.remove();
    state.gameStarted = true;
    try {
      const permission = await DeviceOrientationEvent.requestPermission();
      if (permission === "granted") startMotionControl();
    } catch (e) {
      setDebugText("permission error: " + e.message);
    }
    await soundManager.init();
  });
} else if (typeof window.DeviceOrientationEvent !== "undefined") {
  startMotionControl();
}

if (isDesktop && !motionActive) {
  window.addEventListener("mousemove", (event) => {
    updateGravityFromMouse(event.clientX, event.clientY);
    setDebugText("mouse fallback active");
  });
}

// ---- Touch coordinate helper ----

function updateTouchCoords(clientX, clientY) {
  const width  = window.visualViewport?.width  ?? window.innerWidth;
  const height = window.visualViewport?.height ?? window.innerHeight;

  state.touchX = mapRange(clientX, 0, width,  MINMAX_SUPERFORMULA_X[0], MINMAX_SUPERFORMULA_X[1]);
  state.touchY = mapRange(clientY, 0, height, MINMAX_SUPERFORMULA_Y[0], MINMAX_SUPERFORMULA_Y[1]);
  state.superformulaCenterX = clientX;
  state.superformulaCenterY = clientY;
}

// ---- Event listeners ----

window.addEventListener("resize", () => particleSystem.resize());

window.addEventListener("mousedown", () => { state.isPressed = true; });
window.addEventListener("mouseup",   () => { state.isPressed = false; });

window.addEventListener("touchstart", async (event) => {
  if (!state.gameStarted) {
    state.gameStarted    = true;
    state.lastActiveTime = performance.now();
  }

  state.isPressed = true;
  soundManager.startDrone();

  const touch = event.touches[0];
  updateTouchCoords(touch.clientX, touch.clientY);
  soundManager.setTouchParameters(state.superformulaCenterX, state.superformulaCenterY);

  if (CHAOS_MODE) {
    state.prevFingerX = touch.clientX;
    state.prevFingerY = touch.clientY;
  }
});

window.addEventListener("touchmove", (event) => {
  if (event.touches.length > 1) event.preventDefault();

  const touch = event.touches[0];

  if (CHAOS_MODE) {
    const dist = Math.hypot(
      touch.clientX - state.prevFingerX,
      touch.clientY - state.prevFingerY,
    );
    state.fingerSpeed += (dist - state.fingerSpeed) * 0.3;
    state.chaosFactor  = Math.min(1, state.fingerSpeed / CHAOS_SPEED_THRESHOLD);
    state.prevFingerX  = touch.clientX;
    state.prevFingerY  = touch.clientY;
  }

  updateTouchCoords(touch.clientX, touch.clientY);
  soundManager.setTouchParameters(state.superformulaCenterX, state.superformulaCenterY);
}, { passive: false });

window.addEventListener("touchend", () => {
  state.isPressed = false;
  soundManager.stopDrone();
  if (CHAOS_MODE) {
    state.fingerSpeed = 0;
    state.chaosFactor = 0;
  }
});

// ---- Debug overlay ----

if (DEBUG_MODE) {
  createDebugOverlay();
  setDebugText(
    supportsMotionPermission()
      ? "tap to enable motion control\nwaiting for permission..."
      : isDesktop
        ? "mouse fallback active\nmove cursor to change gravity"
        : "waiting for deviceorientation...\nopen on a phone and tilt it",
  );
}

// ---- Start ----

particleSystem.init();
