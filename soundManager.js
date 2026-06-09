import * as Tone from "tone";
import { mapRange } from "./utils.js";
import { IDLE_SPEED_THRESHOLD } from "./constants.js";

// =============================================================================
// TWEAK THESE
// =============================================================================

const DRONE_VOLUME = -6; // dB
const DRONE_ATTACK = 0.5; // seconds — fade in
const DRONE_RELEASE = 0.8; // seconds — fade out

const PITCH_MIN = 0.2; // playback rate at bottom of screen (lower pitch)
const PITCH_MAX = 5; // playback rate at top of screen (higher pitch)

const FILTER_MIN = 300; // Hz — left side (dark/muffled)
const FILTER_MAX = 1200; // Hz — right side (bright/open)
const FILTER_Q = 1.5; // resonance at cutoff

const IMPACT_THRESHOLD = 3;
const IMPACT_COOLDOWN = 30; // ms
const IMPACT_FREQ_BASE = 220; // Hz
const IMPACT_FREQ_SCALE = 150;
const WALL_THRESHOLD = 2;

const SPEED_VOLUME_MAX = 20;

const audioFilePromise = fetch("/soundtest-2.mp3").then((r) => r.arrayBuffer());

// =============================================================================
export class SoundManager {
  constructor() {
    this.player = null;
    this.filter = null;
    this.envGain = null;
    this.impactSynth = null;
    this.droneActive = false;
    this.currentX = 0;
    this.currentY = 0;
    this.lastPlay = 0;
    this.delay = null;
    this._stopTimeout = null;
    this.speedControlActive = false;
    this.delayGate = null;
  }

  async init() {
    await Tone.start();

    // Build signal chain: player → filter → gain → speakers
    this.envGain = new Tone.Gain(0).toDestination();

    this.filter = new Tone.Filter({
      type: "lowpass",
      frequency: 1000,
      Q: FILTER_Q,
    }).connect(this.envGain);

    this.delay = new Tone.FeedbackDelay({
      delayTime: 0.5,
      feedback: 0.4,
      wet: 0.5,
    }).toDestination();

    this.delayGate = new Tone.Gain(0).connect(this.delay); // gate closed by default
    this.envGain.connect(this.delayGate);

    const arrayBuffer = await audioFilePromise;
    const decoded = await Tone.context.rawContext.decodeAudioData(arrayBuffer);
    const toneBuffer = new Tone.ToneAudioBuffer();
    toneBuffer.set(decoded);

    this.player = new Tone.Player(toneBuffer).connect(this.filter);
    this.player.loop = true;

    // PolySynth for collision clicks — handles multiple simultaneous notes
    this.impactSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 },
      volume: -24,
    }).toDestination();

    console.log("Tone.js ready, sample loaded");
  }

  // ---------------------------------------------------------------------------
  startDrone() {
    if (!this.player) return;
    if (this._stopTimeout) {
      clearTimeout(this._stopTimeout);
      this._stopTimeout = null;
    }
    this.speedControlActive = false;
    if (this.player.state !== "started") this.player.start();
    this.envGain.gain.rampTo(1, DRONE_ATTACK);
    this.delayGate.gain.rampTo(0, 0.1);
    this.droneActive = true;
  }

  stopDrone() {
    if (!this.droneActive) return;
    this.droneActive = false;
    this.speedControlActive = true;
    this.delayGate.gain.rampTo(1, 0.2); // open gate → echo kicks in

    this._stopTimeout = setTimeout(() => {
      this._stopTimeout = null;
      if (!this.droneActive) this.delayGate.gain.rampTo(0, 2); // close gate → echo fades
    }, 2500);
  }

  updateDrone() {
    if (!this.droneActive) return;

    const width = window.visualViewport?.width ?? window.innerWidth;
    const height = window.visualViewport?.height ?? window.innerHeight;

    // Y → playback rate (= pitch shift). Top = higher, bottom = lower.
    // 1.0 = original pitch, 2.0 = one octave up, 0.5 = one octave down
    const rate = mapRange(this.currentY, 0, height, PITCH_MAX, PITCH_MIN);
    this.player.playbackRate = rate;

    // X → filter cutoff. Left = dark, right = bright.
    const cutoff = mapRange(this.currentX, 0, width, FILTER_MIN, FILTER_MAX);
    this.filter.frequency.rampTo(cutoff, 0.1);
  }

  setParticleSpeed(speed) {
    if (!this.speedControlActive || !this.envGain) return;
    const vol =
      speed < IDLE_SPEED_THRESHOLD
        ? 0
        : Math.min(
            1,
            (speed - IDLE_SPEED_THRESHOLD) /
              (SPEED_VOLUME_MAX - IDLE_SPEED_THRESHOLD),
          );
    this.envGain.gain.rampTo(vol, 0.1);
  }

  // ---------------------------------------------------------------------------
  playImpact(impact, chaosFactor = 0) {
    if (this.droneActive && chaosFactor < 0.3) return; // silent unless moving fast
    if (!this.impactSynth) return;
    const now = performance.now();
    if (impact < IMPACT_THRESHOLD || now - this.lastPlay < IMPACT_COOLDOWN)
      return;
    this.lastPlay = now;

    const freq = IMPACT_FREQ_BASE + impact * IMPACT_FREQ_SCALE;
    const velocity = Math.min(1, Math.sqrt(impact) * 0.3);
    this.impactSynth.triggerAttackRelease(freq, "32n", Tone.now(), velocity);
  }

  playWall(impact, x, y, wall) {
    if (!this.impactSynth) return;
    const now = performance.now();
    if (impact < WALL_THRESHOLD || now - this.lastPlay < IMPACT_COOLDOWN)
      return;
    this.lastPlay = now;

    const pitchFactor = 1 - y / window.innerHeight;
    const freq =
      IMPACT_FREQ_BASE + pitchFactor * IMPACT_FREQ_SCALE + impact * 200;
    const velocity = Math.min(1, impact * 0.2);
    this.impactSynth.triggerAttackRelease(freq, "32n", Tone.now(), velocity);
  }

  // ---------------------------------------------------------------------------
  setTouchParameters(x, y) {
    this.currentX = x;
    this.currentY = y;
    this.updateDrone();
  }

  resetParameters() {}
}
