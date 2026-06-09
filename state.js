import { CONST_N1 } from "./constants.js";

// Single mutable state object shared across all modules.
// Import this and read/write state.property directly.
export const state = {
  gameStarted:  false,
  isPressed:    false,
  lastActiveTime: performance.now(),
  maxSpeed:     0,

  // Superformula parameters — updated from touch coordinates
  touchX: CONST_N1,
  touchY: 7,
  superformulaCenterX: window.innerWidth  / 2,
  superformulaCenterY: window.innerHeight / 2,

  // Gravity
  gx: 0,
  gy: 1,
  targetGx: 0,
  targetGy: 1,

  // Chaos / finger tracking
  fingerSpeed:  0,
  chaosFactor:  0,
  prevFingerX:  null,
  prevFingerY:  null,
};
