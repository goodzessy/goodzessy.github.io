/**
 * High-DPI canvas snowfall engine using the cropped transparent vacnet logo.
 * Runs via requestAnimationFrame delta-time physics so animations remain
 * smooth even when OS reduced-motion settings are enabled.
 */

const LOGO_ASPECT = 517 / 494;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function createFallbackSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 122;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.scale(1.28, 1.27);
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(12, 22);
  ctx.quadraticCurveTo(30, 10, 50, 9);
  ctx.quadraticCurveTo(70, 10, 88, 22);
  ctx.lineTo(82, 54);
  ctx.quadraticCurveTo(76, 74, 50, 90);
  ctx.quadraticCurveTo(24, 74, 18, 54);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(31, 28);
  ctx.lineTo(50, 70);
  ctx.lineTo(69, 28);
  ctx.lineTo(57, 28);
  ctx.lineTo(50, 45);
  ctx.lineTo(43, 28);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(15, 44, 7, 0, Math.PI * 2);
  ctx.arc(80, 68, 7, 0, Math.PI * 2);
  ctx.fill();

  return canvas;
}

function buildMipmaps(source) {
  const sizes = [32, 64, 112];
  return sizes.map((width) => {
    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = Math.round(width / LOGO_ASPECT);
    const ctx = offscreen.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, offscreen.width, offscreen.height);
    }
    return offscreen;
  });
}

export class SnowEngine {
  constructor(canvas, logoUrl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.logoUrl = logoUrl;
    this.mipmaps = null;
    this.particles = [];
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = 1;
    this.rafId = null;
    this.lastTime = 0;

    this.pointer = {
      x: -9999,
      y: -9999,
      vx: 0,
      vy: 0,
      active: false,
      lastX: 0,
      lastY: 0,
    };

    this.handleResize = this.handleResize.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerLeave = this.handlePointerLeave.bind(this);
    this.tick = this.tick.bind(this);
  }

  async init() {
    if (!this.ctx) return;

    const source = await this.loadLogoImage(this.logoUrl);
    this.mipmaps = buildMipmaps(source);

    this.handleResize();
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', this.handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', this.handlePointerLeave, { passive: true });
    window.addEventListener('pointercancel', this.handlePointerLeave, { passive: true });

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  loadLogoImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(createFallbackSprite());
      img.src = url;
    });
  }

  getTargetCount() {
    const area = this.width * this.height;
    const isSmall = this.width < 640;
    const density = isSmall ? 18500 : 23000;
    return clamp(Math.round(area / density), 20, 76);
  }

  createParticle(spawnAtTop = false) {
    // Three depth bands for subtle spatial separation
    const roll = Math.random();
    let depth;
    if (roll < 0.45) {
      depth = randomBetween(0.25, 0.48); // far
    } else if (roll < 0.82) {
      depth = randomBetween(0.48, 0.76); // mid
    } else {
      depth = randomBetween(0.76, 1.0); // near
    }

    const baseSize = this.width < 520 ? 11 : 12;
    const maxSize = this.width < 520 ? 25 : 32;
    const size = baseSize + depth * (maxSize - baseSize);

    const speedY = 18 + depth * 46 + randomBetween(-4, 6);
    const swayAmp = 8 + depth * 22;
    const swayFreq = randomBetween(0.45, 1.05);
    const swayPhase = randomBetween(0, Math.PI * 2);
    const rotation = randomBetween(-0.35, 0.35);
    const rotationSpeed = randomBetween(-0.28, 0.28) * (0.5 + depth * 0.6);
    const alpha = 0.08 + depth * 0.28;

    return {
      x: randomBetween(-size, this.width + size),
      y: spawnAtTop ? randomBetween(-this.height * 0.18, -size * 1.5) : randomBetween(-size, this.height + size),
      vx: 0,
      vy: speedY,
      size,
      depth,
      swayAmp,
      swayFreq,
      swayPhase,
      rotation,
      rotationSpeed,
      alpha,
    };
  }

  handleResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const target = this.getTargetCount();
    while (this.particles.length < target) {
      this.particles.push(this.createParticle(false));
    }
    if (this.particles.length > target) {
      this.particles.length = target;
    }

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.x > this.width + p.size) p.x = randomBetween(0, this.width);
      if (p.y > this.height + p.size) p.y = randomBetween(0, this.height);
    }
  }

  handlePointerMove(event) {
    const x = event.clientX;
    const y = event.clientY;
    if (this.pointer.active) {
      this.pointer.vx = clamp(x - this.pointer.lastX, -40, 40);
      this.pointer.vy = clamp(y - this.pointer.lastY, -40, 40);
    }
    this.pointer.x = x;
    this.pointer.y = y;
    this.pointer.lastX = x;
    this.pointer.lastY = y;
    this.pointer.active = true;
  }

  handlePointerLeave() {
    this.pointer.active = false;
    this.pointer.vx = 0;
    this.pointer.vy = 0;
  }

  pickMipmap(size) {
    const scaled = size * this.dpr;
    if (scaled <= 26) return this.mipmaps[0];
    if (scaled <= 52) return this.mipmaps[1];
    return this.mipmaps[2];
  }

  tick(now) {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = clamp(rawDt, 0.001, 0.05);
    const timeSec = now * 0.001;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Decay pointer velocity smoothly
    const pointerDecay = Math.exp(-8 * dt);
    this.pointer.vx *= pointerDecay;
    this.pointer.vy *= pointerDecay;

    const interactRadius = this.width < 640 ? 95 : 135;
    const interactRadiusSq = interactRadius * interactRadius;
    const topFadeZone = Math.max(48, this.height * 0.08);
    const bottomFadeStart = this.height * 0.86;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      // Gentle horizontal wind + sinusoidal drift
      const swayVel = Math.cos(timeSec * p.swayFreq + p.swayPhase) * p.swayAmp;

      // Pointer repulsion / gentle breeze around cursor or finger
      if (this.pointer.active) {
        const dx = p.x - this.pointer.x;
        const dy = p.y - this.pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < interactRadiusSq && distSq > 1) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / interactRadius) * p.depth;
          p.vx += ((dx / dist) * 140 + this.pointer.vx * 3.5) * force * dt;
          p.vy += ((dy / dist) * 45 + this.pointer.vy * 1.4) * force * dt;
        }
      }

      // Restore vertical speed smoothly toward baseline fall rate
      const targetVy = 18 + p.depth * 46;
      p.vy += (targetVy - p.vy) * (1 - Math.exp(-3.5 * dt));
      p.vx *= Math.exp(-2.8 * dt);

      p.x += (swayVel + p.vx) * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;

      // Wrap horizontally
      const margin = p.size * 1.6;
      if (p.x < -margin) p.x = this.width + margin;
      if (p.x > this.width + margin) p.x = -margin;

      // Respawn at top when leaving bottom
      if (p.y > this.height + margin) {
        const fresh = this.createParticle(true);
        this.particles[i] = fresh;
        continue;
      }

      // Smooth fade at top & bottom viewport edges
      let edgeAlpha = 1;
      if (p.y < topFadeZone) {
        edgeAlpha = clamp((p.y + p.size) / (topFadeZone + p.size), 0, 1);
      } else if (p.y > bottomFadeStart) {
        edgeAlpha = clamp((this.height - p.y) / (this.height - bottomFadeStart), 0, 1);
      }

      const finalAlpha = p.alpha * edgeAlpha;
      if (finalAlpha <= 0.005) continue;

      const drawW = p.size;
      const drawH = p.size / LOGO_ASPECT;
      const sprite = this.pickMipmap(drawW);

      ctx.save();
      ctx.globalAlpha = finalAlpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();
    }

    this.rafId = requestAnimationFrame(this.tick);
  }
}
