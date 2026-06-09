import { TWO_PI, SUPERFORMULASCALEFACTOR, PARTICLE_COUNT } from "./constants.js";

/**
 * Calculates the radius for a given angle using the superformula.
 * @param {number} angle
 * @param {number} a - horizontal scale
 * @param {number} b - vertical scale
 * @param {number} m - rotational symmetry (number of lobes)
 * @param {number} n1 - overall shape exponent
 * @param {number} n2 - cosine term exponent
 * @param {number} n3 - sine term exponent
 * @param {number} scaleFactor
 * @returns {number}
 */
export function superformula(
  angle,
  a = 1,
  b = 1,
  m = 1,
  n1 = 1,
  n2 = 1,
  n3 = 1,
  scaleFactor = SUPERFORMULASCALEFACTOR,
) {
  const t1 = Math.pow(Math.abs(Math.cos((m * angle) / 4) / a), n2);
  const t2 = Math.pow(Math.abs(Math.sin((m * angle) / 4) / b), n3);
  return Math.pow(t1 + t2, -1 / n1) * scaleFactor;
}

/**
 * Returns evenly-spaced points along a superformula curve.
 * @param {number} a
 * @param {number} b
 * @param {number} m
 * @param {number} n1
 * @param {number} n2
 * @param {number} n3
 * @param {number} centerX
 * @param {number} centerY
 * @param {number} count
 * @returns {{x: number, y: number}[]}
 */
export function getSuperformulaPoints(
  a, b, m, n1, n2, n3,
  centerX, centerY,
  count = PARTICLE_COUNT,
) {
  const points = [];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * TWO_PI;
    const r = superformula(angle, a, b, m, n1, n2, n3);
    points.push({
      x: r * Math.cos(angle) + centerX,
      y: r * Math.sin(angle) + centerY,
    });
  }
  return points;
}

/**
 * Samples random pixel positions from rendered text on an offscreen canvas.
 * Used to form particle target positions for the title screen.
 * @param {string} text
 * @param {number} count
 * @returns {{x: number, y: number}[]}
 */
export function getTextPoints(text, count) {
  const offscreen = document.createElement("canvas");
  offscreen.width  = window.innerWidth;
  offscreen.height = window.innerHeight * 0.95;

  const ctx = offscreen.getContext("2d");
  ctx.fillStyle    = "white";
  ctx.font         = "bold 120px sans-serif";
  ctx.textAlign    = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, offscreen.width / 2, offscreen.height / 2);

  const { data } = ctx.getImageData(0, 0, offscreen.width, offscreen.height);
  const points = [];

  for (let y = 0; y < offscreen.height; y++) {
    for (let x = 0; x < offscreen.width; x++) {
      if (data[(y * offscreen.width + x) * 4 + 3] > 128) {
        points.push({ x, y });
      }
    }
  }

  return Array.from({ length: count }, () =>
    points[Math.floor(Math.random() * points.length)]
  );
}
