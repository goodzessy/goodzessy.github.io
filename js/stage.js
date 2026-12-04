/**
 * Centerpiece motion controller using requestAnimationFrame directly.
 * Deliberately independent of CSS prefers-reduced-motion media queries so
 * entrance, levitation, pointer tilt, and ellipsis pulse stay fluid everywhere.
 */

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export class StageMotion {
  constructor({ emblemCard, emblemGlow, statusTitle, dotElements }) {
    this.emblemCard = emblemCard;
    this.emblemGlow = emblemGlow;
    this.statusTitle = statusTitle;
    this.dotElements = dotElements;

    this.targetTiltX = 0;
    this.targetTiltY = 0;
    this.currentTiltX = 0;
    this.currentTiltY = 0;

    this.startTime = null;
    this.lastTime = null;
    this.rafId = null;

    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerLeave = this.handlePointerLeave.bind(this);
    this.tick = this.tick.bind(this);
  }

  init() {
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', this.handlePointerLeave, { passive: true });
    window.addEventListener('pointercancel', this.handlePointerLeave, { passive: true });

    this.startTime = performance.now();
    this.lastTime = this.startTime;
    this.rafId = requestAnimationFrame(this.tick);
  }

  handlePointerMove(event) {
    const vw = window.innerWidth || 1;
    const vh = window.innerHeight || 1;
    const normX = clamp((event.clientX / vw) * 2 - 1, -1, 1);
    const normY = clamp((event.clientY / vh) * 2 - 1, -1, 1);

    const maxTilt = vw < 640 ? 6 : 10;
    this.targetTiltY = normX * maxTilt;
    this.targetTiltX = -normY * maxTilt;
  }

  handlePointerLeave() {
    this.targetTiltX = 0;
    this.targetTiltY = 0;
  }

  tick(now) {
    const dt = clamp((now - this.lastTime) / 1000, 0.001, 0.05);
    this.lastTime = now;

    const elapsedSec = (now - this.startTime) / 1000;

    // Smooth entrance (0 -> 0.75s) without 1-frame opacity flash
    const emblemIntro = easeOutCubic(clamp(elapsedSec / 0.75, 0, 1));
    const titleIntro = easeOutCubic(clamp((elapsedSec - 0.08) / 0.7, 0, 1));

    // Smooth exponential smoothing for 3D pointer parallax
    const tiltLerp = 1 - Math.exp(-6.5 * dt);
    this.currentTiltX += (this.targetTiltX - this.currentTiltX) * tiltLerp;
    this.currentTiltY += (this.targetTiltY - this.currentTiltY) * tiltLerp;

    // Gentle continuous vertical levitation + micro-sway
    const floatY = Math.sin(elapsedSec * 1.45) * 6.5;
    const floatRotZ = Math.sin(elapsedSec * 0.9) * 1.1;
    const introY = (1 - emblemIntro) * 10;
    const introScale = 0.95 + emblemIntro * 0.05;

    if (this.emblemCard) {
      this.emblemCard.style.opacity = (0.85 + emblemIntro * 0.15).toFixed(4);
      this.emblemCard.style.transform = `translate3d(0, ${(floatY + introY).toFixed(2)}px, 0) rotateX(${this.currentTiltX.toFixed(2)}deg) rotateY(${this.currentTiltY.toFixed(2)}deg) rotateZ(${floatRotZ.toFixed(2)}deg) scale(${introScale.toFixed(4)})`;
    }

    if (this.emblemGlow) {
      const glowPulse = 0.72 + Math.sin(elapsedSec * 1.45) * 0.28;
      const glowScale = 0.96 + Math.sin(elapsedSec * 1.45) * 0.06;
      this.emblemGlow.style.opacity = glowPulse.toFixed(4);
      this.emblemGlow.style.transform = `translate3d(${(this.currentTiltY * 1.2).toFixed(2)}px, ${(floatY * 0.6 - this.currentTiltX * 1.2).toFixed(2)}px, 0) scale(${glowScale.toFixed(4)})`;
    }

    if (this.statusTitle) {
      const titleOffset = (1 - titleIntro) * 8;
      this.statusTitle.style.opacity = (0.85 + titleIntro * 0.15).toFixed(4);
      this.statusTitle.style.transform = `translate3d(0, ${titleOffset.toFixed(2)}px, 0)`;
    }

    // Sequential smooth wave on the trailing "..."
    if (this.dotElements && this.dotElements.length > 0) {
      const cycle = elapsedSec * 2.4;
      for (let i = 0; i < this.dotElements.length; i++) {
        const wave = Math.sin(cycle - i * 0.75);
        const dotOpacity = 0.32 + Math.max(0, wave) * 0.68;
        const dotLift = -Math.max(0, wave) * 2.2;
        this.dotElements[i].style.opacity = dotOpacity.toFixed(3);
        this.dotElements[i].style.transform = `translate3d(0, ${dotLift.toFixed(2)}px, 0)`;
      }
    }

    this.rafId = requestAnimationFrame(this.tick);
  }
}
