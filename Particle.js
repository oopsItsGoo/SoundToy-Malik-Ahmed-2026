import { BOUNCE_FACTOR } from "./constants.js";

export class Particle {
  constructor(x, y, vx, vy, radius, targetX, targetY, offsetX, offsetY, latency) {
    this.x       = x;
    this.y       = y;
    this.vx      = vx;
    this.vy      = vy;
    this.radius  = radius;
    this.targetX = targetX;
    this.targetY = targetY;
    this.offsetX = offsetX;
    this.offsetY = offsetY;
    this.latency = latency;
    this.noiseVx = 0;
    this.noiseVy = 0;
  }

  /**
   * Moves the particle and resolves bouncing against canvas bounds.
   * Returns wall hit info if a wall was hit, otherwise null.
   * Sound is handled by the caller (ParticleSystem) to keep this class decoupled.
   * @param {number} boundsWidth
   * @param {number} boundsHeight
   * @returns {{ impact: number, x: number, y: number, wall: string } | null}
   */
  update(boundsWidth, boundsHeight) {
    this.x += this.vx;
    this.y += this.vy;

    let hitX = false;
    let hitY = false;

    if (this.x - this.radius <= 0) {
      this.x = this.radius;
      this.vx *= -BOUNCE_FACTOR;
      hitX = true;
    } else if (this.x + this.radius >= boundsWidth) {
      this.x = boundsWidth - this.radius;
      this.vx *= -BOUNCE_FACTOR;
      hitX = true;
    }

    if (this.y - this.radius <= 0) {
      this.y = this.radius;
      this.vy *= -BOUNCE_FACTOR;
      hitY = true;
    } else if (this.y + this.radius >= boundsHeight) {
      this.y = boundsHeight - this.radius;
      this.vy *= -BOUNCE_FACTOR;
      hitY = true;
    }

    if (hitX || hitY) {
      const nx = hitX ? Math.sign(this.vx) : 0;
      const ny = hitY ? Math.sign(this.vy) : 0;
      const velocityAlongNormal = (-this.vx) * nx + (-this.vy) * ny;
      return {
        impact: Math.max(0, -velocityAlongNormal),
        x:      this.x,
        y:      this.y,
        wall:   hitX ? "x" : "y",
      };
    }

    return null;
  }

  /**
   * Draws the particle as a filled circle.
   * @param {CanvasRenderingContext2D} context
   */
  draw(context) {
    context.beginPath();
    context.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    context.fill();
  }
}
