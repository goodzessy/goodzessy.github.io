import { SnowEngine } from './snow.js';
import { StageMotion } from './stage.js';

const LOGO_PATH = '/assets/vacnet-logo.png';

function bootstrap() {
  const brandLogo = document.getElementById('brand-logo');
  const brandLogoFallback = document.getElementById('brand-logo-fallback');
  const snowCanvas = document.getElementById('snow-canvas');
  const emblemCard = document.getElementById('emblem-card');
  const emblemGlow = document.getElementById('emblem-glow');
  const statusTitle = document.getElementById('status-title') || document.querySelector('.status-title');
  const dotElements = Array.from(document.querySelectorAll('#work-dots .dot'));

  if (brandLogo && brandLogoFallback) {
    brandLogo.addEventListener('error', () => {
      brandLogo.hidden = true;
      brandLogoFallback.hidden = false;
    });
  }

  if (snowCanvas) {
    const snow = new SnowEngine(snowCanvas, LOGO_PATH);
    snow.init();
  }

  const stageMotion = new StageMotion({
    emblemCard,
    emblemGlow,
    statusTitle,
    dotElements,
  });
  stageMotion.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
