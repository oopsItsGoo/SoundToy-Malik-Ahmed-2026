import { Particle } from "./Particle.js";
import { getSuperformulaPoints, getTextPoints } from "./superformula.js";
import { state } from "./state.js";
import {
  PARTICLE_COUNT,
  PARTICLE_SIZE,
  SPEED,
  GRAVITY_STRENGTH,
  GRAVITY_SMOOTHING,
  PULLSTRENGTH,
  TEXT_PULLSTRENGTH,
  DAMPING_PARTICLES_TO_TARGET,
  MAX_PARTICLE_OFFSET,
  MIN_LATENCY,
  MAX_LATENCY,
  CONST_A,
  CONST_N1,
  CONST_N3,
  IDLE_NOISE_STRENGTH,
  IDLE_TIMEOUT,
  IDLE_SPEED_THRESHOLD,
  CHAOS_MODE,
  CHAOS_STRENGTH,
  COLLISION_RESTITUTION,
  GRADIENT_RADIUS,
  GRADIENT_COLOR_START,
  GRADIENT_COLOR_END,
  DEBUG_MODE,
} from "./constants.js";

export class ParticleSystem {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {CanvasRenderingContext2D} context
   * @param {import("./soundManager.js").SoundManager} soundManager
   */
  constructor(canvas, context, soundManager) {
    this.canvas = canvas;
    this.context = context;
    this.soundManager = soundManager;
    this.width = 0;
    this.height = 0;
    this.particles = [];
    this.targets = [];

    this.animate = this.animate.bind(this);

    this.glowAlpha = 0;
    this.glowX = window.innerWidth / 2; // ← ADD
    this.glowY = window.innerHeight / 2; // ← ADD
  }

  randomBetween(min, max) {
    return Math.random() * (max - min) + min;
  }

  // ---------------------------------------------------------------------------
  // Setup
  // ---------------------------------------------------------------------------

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.context.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (const p of this.particles) {
      p.x = Math.min(Math.max(p.x, p.radius), this.width - p.radius);
      p.y = Math.min(Math.max(p.y, p.radius), this.height - p.radius);
    }
  }

  createParticles() {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const radius = PARTICLE_SIZE;
      const x = this.randomBetween(radius, this.width - radius);
      const y = this.randomBetween(radius, this.height - radius);
      const vx = this.randomBetween(-SPEED, SPEED);
      const vy = this.randomBetween(-SPEED, SPEED);
      const target = this.targets[i % this.targets.length];
      const targetX =
        target.x +
        this.randomBetween(-MAX_PARTICLE_OFFSET, MAX_PARTICLE_OFFSET);
      const targetY =
        target.y +
        this.randomBetween(-MAX_PARTICLE_OFFSET, MAX_PARTICLE_OFFSET);
      const offsetX = this.randomBetween(
        -MAX_PARTICLE_OFFSET,
        MAX_PARTICLE_OFFSET,
      );
      const offsetY = this.randomBetween(
        -MAX_PARTICLE_OFFSET,
        MAX_PARTICLE_OFFSET,
      );
      const latency = this.randomBetween(MIN_LATENCY, MAX_LATENCY);

      this.particles.push(
        new Particle(
          x,
          y,
          vx,
          vy,
          radius,
          targetX,
          targetY,
          offsetX,
          offsetY,
          latency,
        ),
      );
    }
  }

  updateTargets() {
    if (state.gameStarted) {
      this.targets = getSuperformulaPoints(
        CONST_A,
        Math.sin((state.touchY * Math.PI) / 2),
        state.touchX,
        CONST_N1,
        state.touchY,
        CONST_N3,
        state.superformulaCenterX,
        state.superformulaCenterY,
        PARTICLE_COUNT,
      );
    } else {
      this.targets = getTextPoints("Soundverse", PARTICLE_COUNT);
    }
  }

  // ---------------------------------------------------------------------------
  // Simulation
  // ---------------------------------------------------------------------------

  update() {
    if (state.gameStarted) {
      state.gx += (state.targetGx - state.gx) * GRAVITY_SMOOTHING;
      state.gy += (state.targetGy - state.gy) * GRAVITY_SMOOTHING;

      if (state.isPressed) {
        let i = 0;
        for (const p of this.particles) {
          const target = this.targets[i % this.targets.length];
          const posX =
            target.x +
            this.randomBetween(-MAX_PARTICLE_OFFSET, MAX_PARTICLE_OFFSET);
          const posY =
            target.y +
            this.randomBetween(-MAX_PARTICLE_OFFSET, MAX_PARTICLE_OFFSET);

          // Smooth target update based on per-particle latency
          const alpha = 1 - Math.exp(-1 / p.latency);
          p.targetX += (posX - p.targetX) * alpha;
          p.targetY += (posY - p.targetY) * alpha;

          p.vx =
            (p.vx + (p.targetX - p.x) * PULLSTRENGTH) *
            DAMPING_PARTICLES_TO_TARGET;
          p.vy =
            (p.vy + (p.targetY - p.y) * PULLSTRENGTH) *
            DAMPING_PARTICLES_TO_TARGET;
          i++;
        }
      }
    } else {
      // Text formation state — slow pull + gentle idle noise
      let i = 0;
      for (const p of this.particles) {
        const target = this.targets[i % this.targets.length];
        p.vx =
          (p.vx + (target.x - p.x) * TEXT_PULLSTRENGTH) *
          DAMPING_PARTICLES_TO_TARGET;
        p.vy =
          (p.vy + (target.y - p.y) * TEXT_PULLSTRENGTH) *
          DAMPING_PARTICLES_TO_TARGET;
        p.noiseVx += Math.random() * 2 - 1;
        p.noiseVy += Math.random() * 2 - 1;
        p.vx += p.noiseVx * IDLE_NOISE_STRENGTH;
        p.vy += p.noiseVy * IDLE_NOISE_STRENGTH;
        i++;
      }
    }
    //let gravityFactor = state.isPressed ? 10 : 1;
    // Apply gravity and move all particles
    for (const p of this.particles) {
      p.vx += state.gx * GRAVITY_STRENGTH;
      p.vy += state.gy * GRAVITY_STRENGTH;
      // p.vx += state.gx * GRAVITY_STRENGTH * gravityFactor;
      // p.vy += state.gy * GRAVITY_STRENGTH * gravityFactor;
      const wallHit = p.update(this.width, this.height);
      if (wallHit) {
        this.soundManager.playWall(
          wallHit.impact,
          wallHit.x,
          wallHit.y,
          wallHit.wall,
        );
      }
    }

    if (CHAOS_MODE) {
      state.fingerSpeed *= 0.9;
      if (state.isPressed) this.applyChaos(state.chaosFactor);
    }

    this.resolveCollisions();
  }

  applyChaos(chaosFactor) {
    for (const p of this.particles) {
      p.vx += (Math.random() * 2 - 1) * CHAOS_STRENGTH * chaosFactor;
      p.vy += (Math.random() * 2 - 1) * CHAOS_STRENGTH * chaosFactor;
    }
  }

  resolveCollisions() {
    const count = this.particles.length;

    for (let i = 0; i < count; i++) {
      const a = this.particles[i];

      for (let j = i + 1; j < count; j++) {
        const b = this.particles[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distanceSq = dx * dx + dy * dy;

        if (distanceSq >= minDist * minDist) continue;

        let dist = Math.sqrt(distanceSq);
        let nx, ny;

        if (dist === 0) {
          const angle = Math.random() * Math.PI * 2;
          nx = Math.cos(angle);
          ny = Math.sin(angle);
          dist = 0.0001;
        } else {
          nx = dx / dist;
          ny = dy / dist;
        }

        const sep = (minDist - dist) * 0.5 + 0.01;
        a.x -= nx * sep;
        a.y -= ny * sep;
        b.x += nx * sep;
        b.y += ny * sep;

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;

        if (velAlongNormal >= 0) continue;

        const impact = Math.max(0, -velAlongNormal);
        const impulse = (-(1 + COLLISION_RESTITUTION) * velAlongNormal) / 2;

        this.soundManager.playImpact(impact, state.chaosFactor);

        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  render() {
    this.context.clearRect(0, 0, this.width, this.height);

    const targetAlpha = state.isPressed ? 1 : 0;
    this.glowAlpha += (targetAlpha - this.glowAlpha) * 0.08;
    this.glowX += (state.superformulaCenterX - this.glowX) * 0.08;
    this.glowY += (state.superformulaCenterY - this.glowY) * 0.08;

    if (this.glowAlpha > 0.001) {
      const gradient = this.context.createRadialGradient(
        this.glowX,
        this.glowY,
        0,
        this.glowX,
        this.glowY,
        GRADIENT_RADIUS,
      );
      gradient.addColorStop(0.1, GRADIENT_COLOR_START);
      gradient.addColorStop(0.9, GRADIENT_COLOR_END);
      this.context.globalAlpha = this.glowAlpha;
      this.context.fillStyle = gradient;
      this.context.fillRect(0, 0, this.width, this.height);
      this.context.globalAlpha = 1;
    }

    this.context.fillStyle = "#e2e8f0";

    for (const p of this.particles) {
      p.draw(this.context);
    }

    if (DEBUG_MODE) {
      this.context.strokeStyle = "red";
      this.context.lineWidth = 5;
      this.context.beginPath();
      this.context.moveTo(this.width / 2, 0);
      this.context.lineTo(this.width / 2, this.height);
      this.context.moveTo(0, this.height / 2);
      this.context.lineTo(this.width, this.height / 2);
      this.context.stroke();
    }
  }

  // ---------------------------------------------------------------------------
  // Loop
  // ---------------------------------------------------------------------------

  animate() {
    this.update();
    this.render();

    if (state.isPressed) {
      this.updateTargets();
      state.lastActiveTime = performance.now();
    }

    // Idle detection — return to text after IDLE_TIMEOUT of inactivity
    if (state.gameStarted && !state.isPressed) {
      state.maxSpeed = 0;
      for (const p of this.particles) {
        const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
        if (speed > state.maxSpeed) state.maxSpeed = speed;
      }

      this.soundManager.setParticleSpeed(state.maxSpeed);

      if (state.maxSpeed > IDLE_SPEED_THRESHOLD) {
        state.lastActiveTime = performance.now();
      }

      if (performance.now() - state.lastActiveTime > IDLE_TIMEOUT) {
        state.gameStarted = false;
        this.soundManager.setParticleSpeed(0);
        this.updateTargets();
        state.lastActiveTime = performance.now();
        for (const p of this.particles) {
          p.vx = 0;
          p.vy = 0;
          p.noiseVx = 0;
          p.noiseVy = 0;
        }
      }
    }

    requestAnimationFrame(this.animate);
  }

  init() {
    this.resize();
    this.updateTargets();
    this.createParticles();
    this.animate();
  }
}
