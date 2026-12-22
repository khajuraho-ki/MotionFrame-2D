import type {
  AnimationScene,
  EasingType,
  Keyframe,
  SceneLayer,
  StoryShot,
  VisualStyle,
} from '../types/animation';
import { getActiveSubtitleText } from './voiceEngine';
import { resolveStoryboardFrame } from './storyboard';

export interface EvaluatedLayerState {
  x: number; // % 0..100
  y: number; // % 0..100
  scaleX: number;
  scaleY: number;
  rotation: number; // degrees
  opacity: number;
  actionPhase: number; // radians
  actionType: string;
  normalizedTime: number; // 0..1
  velocityX?: number; // % per normalized unit
  groundOffsetY?: number; // % vertical lift above ground plane
  isSpeaking?: boolean;
  speechClock?: number;
}

function applyEasing(t: number, easing: EasingType): number {
  const c = Math.min(1, Math.max(0, t));
  switch (easing) {
    case 'linear':
      return c;
    case 'easeIn':
      return c * c * c;
    case 'easeOut':
      return 1 - Math.pow(1 - c, 3);
    case 'easeInOut':
      return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
    case 'spring': {
      const c4 = (2 * Math.PI) / 3;
      if (c === 0) return 0;
      if (c === 1) return 1;
      return Math.pow(2, -10 * c) * Math.sin((c * 10 - 0.75) * c4) + 1;
    }
    default:
      return c;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function evaluateKeyframes(keyframes: Keyframe[], normalizedTime: number): {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
} {
  if (!keyframes || keyframes.length === 0) {
    return { x: 50, y: 50, scale: 1, rotation: 0, opacity: 1 };
  }
  if (keyframes.length === 1 || normalizedTime <= keyframes[0].time) {
    const k = keyframes[0];
    return { x: k.x, y: k.y, scale: k.scale, rotation: k.rotation, opacity: k.opacity };
  }
  const last = keyframes[keyframes.length - 1];
  if (normalizedTime >= last.time) {
    return { x: last.x, y: last.y, scale: last.scale, rotation: last.rotation, opacity: last.opacity };
  }

  for (let i = 0; i < keyframes.length - 1; i++) {
    const k0 = keyframes[i];
    const k1 = keyframes[i + 1];
    if (normalizedTime >= k0.time && normalizedTime <= k1.time) {
      const span = Math.max(0.0001, k1.time - k0.time);
      const localT = (normalizedTime - k0.time) / span;
      const eased = applyEasing(localT, k1.easing || 'easeInOut');
      return {
        x: lerp(k0.x, k1.x, eased),
        y: lerp(k0.y, k1.y, eased),
        scale: lerp(k0.scale, k1.scale, eased),
        rotation: lerp(k0.rotation, k1.rotation, eased),
        opacity: lerp(k0.opacity, k1.opacity, eased),
      };
    }
  }

  return { x: last.x, y: last.y, scale: last.scale, rotation: last.rotation, opacity: last.opacity };
}

export function evaluateLayerState(
  layer: SceneLayer,
  normalizedTime: number,
  duration: number
): EvaluatedLayerState {
  const base = evaluateKeyframes(layer.keyframes, normalizedTime);
  const eps = 0.015;
  const ahead = evaluateKeyframes(layer.keyframes, Math.min(1, normalizedTime + eps));
  const behind = evaluateKeyframes(layer.keyframes, Math.max(0, normalizedTime - eps));
  const dtSpan = Math.max(0.005, Math.min(1, normalizedTime + eps) - Math.max(0, normalizedTime - eps));
  const velocityX = (ahead.x - behind.x) / dtSpan;

  const mb = layer.motionBehavior;
  const elapsed = normalizedTime * duration;
  const speed = mb.actionSpeed || 1;
  const amp = mb.actionAmplitude ?? 1;
  const phase = elapsed * speed * Math.PI * 2;

  let dx = 0;
  let dy = 0;
  let dRot = 0;
  let sx = base.scale;
  let sy = base.scale;

  switch (mb.idleAction) {
    case 'walk':
      dy = -Math.abs(Math.sin(phase * 1.4)) * 1.6 * amp;
      dRot = Math.sin(phase * 1.4) * 1.6 * amp;
      break;
    case 'run':
      dy = -Math.abs(Math.sin(phase * 2.2)) * 2.6 * amp;
      dRot = 3.5 + Math.sin(phase * 2.2) * 3.5 * amp;
      break;
    case 'jump': {
      const hop = Math.abs(Math.sin(phase * 1.1));
      dy = -hop * 11 * amp;
      if (mb.squashStretch) {
        const squash = hop < 0.16 ? 0.14 * amp : -0.08 * hop * amp;
        sx *= 1 + squash;
        sy *= 1 - squash;
      }
      break;
    }
    case 'bounce': {
      const b = Math.abs(Math.sin(phase * 1.4));
      dy = -b * 6.5 * amp;
      if (mb.squashStretch && b < 0.2) {
        sx *= 1 + 0.12 * amp;
        sy *= 1 - 0.12 * amp;
      }
      break;
    }
    case 'fly':
    case 'float':
      dy = Math.sin(phase * 0.85) * 3.2 * amp;
      dRot = Math.sin(phase * 0.65) * 3.2 * amp;
      break;
    case 'spin':
      dRot = elapsed * 180 * speed;
      break;
    case 'pulse': {
      const p = 1 + Math.sin(phase * 1.4) * 0.1 * amp;
      sx *= p;
      sy *= p;
      break;
    }
    case 'sway':
      dRot = Math.sin(phase * 0.7) * 5.5 * amp;
      break;
    case 'drive':
      dy = Math.sin(phase * 4.5) * 0.35 * amp;
      break;
    case 'swim':
      dy = Math.sin(phase * 1.2) * 2.4 * amp;
      dRot = Math.sin(phase * 1.2) * 4.5 * amp;
      break;
    case 'orbit':
      dx = Math.cos(phase * 0.8) * 4.5 * amp;
      dy = Math.sin(phase * 0.8) * 3.0 * amp;
      break;
    case 'shake': {
      // Smooth organic sobbing / engine rumble instead of harsh high-frequency strobe jitter
      const isRocketOrVehicle = layer.kind === 'rocket' || layer.kind === 'car' || layer.kind === 'train';
      const freq = isRocketOrVehicle ? 5.2 : 2.6;
      dx = Math.sin(phase * freq) * (isRocketOrVehicle ? 0.8 : 0.45) * amp;
      dy = Math.abs(Math.sin(phase * (freq * 0.7))) * (isRocketOrVehicle ? 0.7 : 1.0) * amp;
      if (!isRocketOrVehicle) {
        dRot = Math.sin(phase * 1.8) * 2.2 * amp;
      }
      break;
    }
    case 'wave': {
      const breathe = Math.sin(phase * 1.1);
      dy = breathe * 0.5 * amp;
      dRot = Math.sin(phase * 0.9) * 1.8 * amp;
      break;
    }
    default: {
      // Subtle alive breathing for humans & animals even in static pose
      if (layer.kind === 'character_human' || layer.kind === 'animal') {
        const breathe = Math.sin(elapsed * 2.6);
        sy *= 1 + breathe * 0.015;
        sx *= 1 - breathe * 0.01;
      }
      break;
    }
  }

  return {
    x: base.x + dx,
    y: base.y + dy,
    scaleX: sx,
    scaleY: sy,
    rotation: base.rotation + dRot,
    opacity: base.opacity,
    actionPhase: phase,
    actionType: mb.idleAction,
    normalizedTime,
    velocityX,
    groundOffsetY: dy,
  };
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawEnvironment(
  ctx: CanvasRenderingContext2D,
  scene: AnimationScene,
  width: number,
  height: number,
  elapsed: number
) {
  const env = scene.environment;

  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0, env.skyTop || '#0F172A');
  skyGrad.addColorStop(1, env.skyBottom || '#38BDF8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-width * 0.2, -height * 0.2, width * 1.4, height * 1.4);

  // Stars in space/night or star atmosphere
  if (env.groundStyle === 'space' || env.atmosphere === 'stars') {
    const starCount = env.atmosphere === 'stars' ? 75 : 45;
    for (let i = 0; i < starCount; i++) {
      const sx = seededRand(i * 3 + 1) * width;
      const sy = seededRand(i * 3 + 2) * height * 0.85;
      const sr = 0.8 + seededRand(i * 3 + 3) * 2.2;
      const twinkle = 0.45 + 0.55 * Math.sin(elapsed * 2.4 + i * 1.7);
      ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun or Moon
  if (env.celestialType !== 'none') {
    const cx = (env.celestialX / 100) * width;
    const cy = (env.celestialY / 100) * height;
    const radius = Math.min(width, height) * 0.068;

    const glowGrad = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 2.4);
    glowGrad.addColorStop(0, env.celestialColor || '#FDE047');
    glowGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = env.celestialColor || '#FDE047';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    if (env.celestialType === 'moon') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.beginPath();
      ctx.arc(cx - radius * 0.25, cy - radius * 0.15, radius * 0.22, 0, Math.PI * 2);
      ctx.arc(cx + radius * 0.3, cy + radius * 0.25, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ground layer
  const groundY = height * 0.74;
  switch (env.groundStyle) {
    case 'hills': {
      ctx.fillStyle = env.groundAccent || '#22C55E';
      ctx.beginPath();
      ctx.moveTo(0, groundY + height * 0.02);
      ctx.quadraticCurveTo(width * 0.25, groundY - height * 0.12, width * 0.55, groundY);
      ctx.quadraticCurveTo(width * 0.8, groundY + height * 0.08, width, groundY - height * 0.06);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = env.groundColor || '#15803D';
      ctx.beginPath();
      ctx.moveTo(0, groundY + height * 0.05);
      ctx.quadraticCurveTo(width * 0.3, groundY - height * 0.02, width * 0.6, groundY + height * 0.06);
      ctx.quadraticCurveTo(width * 0.85, groundY + height * 0.1, width, groundY + height * 0.02);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'grass': {
      ctx.fillStyle = env.groundColor || '#16A34A';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = env.groundAccent || '#22C55E';
      ctx.fillRect(0, groundY, width, height * 0.03);
      for (let i = 0; i < 18; i++) {
        const gx = ((i + 0.5) / 18) * width;
        const sway = Math.sin(elapsed * 2.2 + i) * 3;
        ctx.strokeStyle = env.groundAccent || '#4ADE80';
        ctx.lineWidth = 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(gx, groundY + 6);
        ctx.quadraticCurveTo(gx + sway, groundY - 8, gx + sway * 1.4, groundY - 14);
        ctx.stroke();
      }
      break;
    }
    case 'city': {
      // Distant skyline silhouette
      ctx.fillStyle = env.groundAccent || '#1E293B';
      for (let i = 0; i < 12; i++) {
        const bw = width / 11;
        const bh = height * (0.14 + seededRand(i * 11 + 5) * 0.22);
        ctx.fillRect(i * bw * 0.92, groundY - bh, bw * 0.85, bh);
      }
      // Road
      ctx.fillStyle = env.groundColor || '#334155';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = '#F8FAFC';
      const dashY = groundY + (height - groundY) * 0.45;
      const offset = (elapsed * 90) % 80;
      for (let x = -80 + offset; x < width + 80; x += 80) {
        ctx.fillRect(x, dashY, 42, 5);
      }
      break;
    }
    case 'ocean': {
      ctx.fillStyle = env.groundAccent || '#0284C7';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      for (let x = 0; x <= width; x += 24) {
        const wy = groundY + Math.sin(x * 0.025 + elapsed * 3) * 8;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = env.groundColor || '#0369A1';
      ctx.beginPath();
      ctx.moveTo(0, groundY + 18);
      for (let x = 0; x <= width; x += 24) {
        const wy = groundY + 18 + Math.cos(x * 0.03 - elapsed * 2.5) * 9;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'desert': {
      ctx.fillStyle = env.groundAccent || '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.quadraticCurveTo(width * 0.35, groundY - height * 0.09, width * 0.7, groundY + height * 0.02);
      ctx.quadraticCurveTo(width * 0.9, groundY + height * 0.06, width, groundY - height * 0.03);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = env.groundColor || '#D97706';
      ctx.fillRect(0, groundY + height * 0.05, width, height);
      break;
    }
    case 'floor': {
      const isClinicalFloor =
        env.groundColor === '#E2E8F0' || env.groundColor === '#CBD5E1';

      if (isClinicalFloor) {
        // Subtle hygienic lower wall wainscot panel
        ctx.fillStyle = 'rgba(219, 234, 254, 0.55)';
        ctx.fillRect(0, groundY * 0.62, width, groundY * 0.38);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(0, groundY * 0.62, width, 2);

        // Clean medical cross emblem on upper-right wall
        const emblemR = Math.min(width, height) * 0.045;
        const emblemX = width * 0.88;
        const emblemY = height * 0.16;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.12)';
        ctx.beginPath();
        ctx.arc(emblemX, emblemY, emblemR * 1.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0EA5E9';
        drawRoundedRect(ctx, emblemX - emblemR * 0.22, emblemY - emblemR * 0.72, emblemR * 0.44, emblemR * 1.44, 3);
        ctx.fill();
        drawRoundedRect(ctx, emblemX - emblemR * 0.72, emblemY - emblemR * 0.22, emblemR * 1.44, emblemR * 0.44, 3);
        ctx.fill();
      }

      // Subtle indoor framed window on back wall
      const winW = Math.min(width, height) * 0.24;
      const winH = winW * 0.72;
      const winX = width * 0.12;
      const winY = height * 0.16;
      ctx.fillStyle = isClinicalFloor ? '#E0F2FE' : '#BAE6FD';
      ctx.strokeStyle = isClinicalFloor ? 'rgba(148, 163, 184, 0.45)' : 'rgba(15, 23, 42, 0.28)';
      ctx.lineWidth = 3;
      drawRoundedRect(ctx, winX, winY, winW, winH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(winX + winW / 2, winY);
      ctx.lineTo(winX + winW / 2, winY + winH);
      ctx.moveTo(winX, winY + winH / 2);
      ctx.lineTo(winX + winW, winY + winH / 2);
      ctx.stroke();

      // Baseboard & floor
      ctx.fillStyle = env.groundColor || '#1E293B';
      ctx.fillRect(0, groundY, width, height - groundY);
      ctx.fillStyle = isClinicalFloor ? 'rgba(148, 163, 184, 0.25)' : 'rgba(15, 23, 42, 0.12)';
      ctx.fillRect(0, groundY - 8, width, 8);
      ctx.strokeStyle = env.groundAccent || 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(width, groundY);
      ctx.stroke();
      for (let i = -4; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(width / 2 + i * (width * 0.09), groundY);
        ctx.lineTo(width / 2 + i * (width * 0.22), height);
        ctx.stroke();
      }
      break;
    }
    case 'clouds': {
      ctx.fillStyle = env.groundColor || '#E0F2FE';
      for (let i = 0; i < 9; i++) {
        const cx = ((i / 8) * width + elapsed * 18) % (width + 140) - 70;
        ctx.beginPath();
        ctx.arc(cx, height * 0.86, width * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    default:
      break;
  }
}

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  scene: AnimationScene,
  width: number,
  height: number,
  elapsed: number
) {
  const { atmosphere, atmosphereIntensity } = scene.environment;
  if (!atmosphere || atmosphere === 'none' || atmosphere === 'stars') return;

  const count = Math.round(28 + atmosphereIntensity * 45);
  ctx.save();

  for (let i = 0; i < count; i++) {
    const rx = seededRand(i * 7 + 1);
    const ry = seededRand(i * 7 + 2);
    const rSpeed = 0.6 + seededRand(i * 7 + 3) * 0.9;

    if (atmosphere === 'rain') {
      const x = ((rx * width - elapsed * 110 * rSpeed) % width + width) % width;
      const y = ((ry * height + elapsed * 540 * rSpeed) % height + height) % height;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 18);
      ctx.stroke();
    } else if (atmosphere === 'snow') {
      const x = (rx * width + Math.sin(elapsed * 1.6 + i) * 24 + width) % width;
      const y = ((ry * height + elapsed * 85 * rSpeed) % height + height) % height;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(x, y, 2.2 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    } else if (atmosphere === 'sakura') {
      const x = ((rx * width + elapsed * 75 * rSpeed + Math.sin(elapsed * 2 + i) * 18) % width + width) % width;
      const y = ((ry * height + elapsed * 95 * rSpeed) % height + height) % height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(elapsed * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#FDA4AF' : '#FECDD3';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (atmosphere === 'sparkles' || atmosphere === 'fireflies') {
      const x = (rx * width + Math.sin(elapsed * 0.9 + i) * 20 + width) % width;
      const y = (ry * height + Math.cos(elapsed * 1.1 + i) * 16 + height) % height;
      const alpha = 0.25 + 0.75 * Math.abs(Math.sin(elapsed * 2.5 + i * 1.3));
      ctx.fillStyle =
        atmosphere === 'fireflies'
          ? `rgba(253, 224, 71, ${alpha.toFixed(2)})`
          : `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, atmosphere === 'fireflies' ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (atmosphere === 'bubbles') {
      const x = (rx * width + Math.sin(elapsed * 1.5 + i) * 12 + width) % width;
      const y = height - (((ry * height + elapsed * 70 * rSpeed) % height + height) % height);
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 4 + (i % 6), 0, Math.PI * 2);
      ctx.stroke();
    } else if (atmosphere === 'speedlines') {
      const y = ry * height;
      const lineLen = 60 + rx * 140;
      const x = width - (((rx * width + elapsed * 900 * rSpeed) % (width + 200)) - 100);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + lineLen, y);
      ctx.stroke();
    } else if (atmosphere === 'leaves') {
      const x = ((rx * width + elapsed * 65 * rSpeed + Math.sin(elapsed * 2 + i) * 20) % width + width) % width;
      const y = ((ry * height + elapsed * 105 * rSpeed) % height + height) % height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(elapsed * 2.2 + i);
      ctx.fillStyle = i % 3 === 0 ? '#F97316' : i % 3 === 1 ? '#EAB308' : '#DC2626';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (atmosphere === 'confetti') {
      const palette = ['#FF5A36', '#FACC15', '#38BDF8', '#22C55E', '#EC4899', '#A855F7'];
      const x = (rx * width + Math.sin(elapsed * 2.5 + i) * 24 + width) % width;
      const y = ((ry * height + elapsed * 130 * rSpeed) % height + height) % height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(elapsed * 4 + i);
      ctx.fillStyle = palette[i % palette.length];
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawTrailEffect(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  normalizedTime: number,
  duration: number,
  width: number,
  height: number
) {
  const effect = layer.motionBehavior.trailEffect;
  if (!effect || effect === 'none') return;

  const steps = 10;
  const baseRadius = (layer.size / 100) * Math.min(width, height) * 0.16;

  ctx.save();
  for (let i = 1; i <= steps; i++) {
    const sampleT = Math.max(0, normalizedTime - i * 0.018);
    if (sampleT === normalizedTime) continue;
    const prev = evaluateLayerState(layer, sampleT, duration);
    const px = (prev.x / 100) * width;
    const py = (prev.y / 100) * height;
    const fade = 1 - i / (steps + 1);

    if (effect === 'fire') {
      ctx.fillStyle = i < 4 ? `rgba(253, 224, 71, ${fade * 0.85})` : `rgba(249, 115, 22, ${fade * 0.75})`;
      ctx.beginPath();
      ctx.arc(px, py + baseRadius * 0.4, baseRadius * (0.8 - i * 0.05), 0, Math.PI * 2);
      ctx.fill();
    } else if (effect === 'smoke' || effect === 'dust') {
      ctx.fillStyle =
        effect === 'dust'
          ? `rgba(217, 119, 6, ${fade * 0.35})`
          : `rgba(226, 232, 240, ${fade * 0.45})`;
      ctx.beginPath();
      ctx.arc(px + Math.sin(i * 2) * 4, py + baseRadius * 0.8, baseRadius * (0.45 + i * 0.04), 0, Math.PI * 2);
      ctx.fill();
    } else if (effect === 'sparkles') {
      ctx.fillStyle = `rgba(250, 204, 21, ${fade * 0.9})`;
      const s = baseRadius * 0.45 * fade;
      ctx.beginPath();
      ctx.arc(px + Math.cos(i * 3) * baseRadius, py + Math.sin(i * 2) * baseRadius, s, 0, Math.PI * 2);
      ctx.fill();
    } else if (effect === 'bubbles') {
      ctx.strokeStyle = `rgba(186, 230, 253, ${fade * 0.8})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px, py - i * 2, baseRadius * 0.35, 0, Math.PI * 2);
      ctx.stroke();
    } else if (effect === 'speedlines') {
      ctx.strokeStyle = `rgba(255, 255, 255, ${fade * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px - baseRadius * 1.4, py + (i - 5) * 4);
      ctx.lineTo(px + baseRadius * 0.4, py + (i - 5) * 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  expression: string | undefined,
  phase: number,
  isSpeaking?: boolean,
  speechClock?: number
) {
  const expr = expression || 'happy';
  const blink = Math.sin(phase * 0.45) > 0.965;
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.3, r * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const eyeY = y - r * 0.12;
  const eyeDX = r * 0.35;

  // Warm cheek blush for lively emotional states
  if (['happy', 'excited', 'laughing', 'crying'].includes(expr)) {
    ctx.fillStyle = expr === 'crying' ? 'rgba(244, 63, 94, 0.32)' : 'rgba(244, 63, 94, 0.18)';
    ctx.beginPath();
    ctx.ellipse(x - eyeDX * 1.25, eyeY + r * 0.28, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
    ctx.ellipse(x + eyeDX * 1.25, eyeY + r * 0.28, r * 0.15, r * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle nose bridge/tip so face reads as a real human portrait, not an emoji
  ctx.strokeStyle = 'rgba(146, 64, 14, 0.55)';
  ctx.lineWidth = Math.max(1.2, r * 0.065);
  ctx.beginPath();
  ctx.moveTo(x + r * 0.02, eyeY + r * 0.05);
  ctx.quadraticCurveTo(x + r * 0.11, eyeY + r * 0.2, x + r * 0.01, eyeY + r * 0.24);
  ctx.stroke();

  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.4, r * 0.09);

  if (expr === 'crying') {
    // Furrowed worried eyebrows
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.16, eyeY - r * 0.2);
    ctx.lineTo(x - eyeDX + r * 0.14, eyeY - r * 0.32);
    ctx.moveTo(x + eyeDX + r * 0.16, eyeY - r * 0.2);
    ctx.lineTo(x + eyeDX - r * 0.14, eyeY - r * 0.32);
    ctx.stroke();

    // Squeezed crying eyes (><)
    ctx.lineWidth = Math.max(1.6, r * 0.105);
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.14, eyeY - r * 0.08);
    ctx.lineTo(x - eyeDX + r * 0.06, eyeY);
    ctx.lineTo(x - eyeDX - r * 0.14, eyeY + r * 0.08);
    ctx.moveTo(x + eyeDX + r * 0.14, eyeY - r * 0.08);
    ctx.lineTo(x + eyeDX - r * 0.06, eyeY);
    ctx.lineTo(x + eyeDX + r * 0.14, eyeY + r * 0.08);
    ctx.stroke();

    // Streaming tear waterfalls + droplets
    const streamW = Math.max(2.2, r * 0.15);
    ctx.fillStyle = '#38BDF8';
    for (const side of [-1, 1]) {
      const ex = x + side * eyeDX;
      ctx.beginPath();
      ctx.moveTo(ex - streamW * 0.45, eyeY + r * 0.08);
      ctx.quadraticCurveTo(ex + side * r * 0.18, eyeY + r * 0.48, ex + side * r * 0.1, eyeY + r * 0.84);
      ctx.lineTo(ex - streamW * 0.3, eyeY + r * 0.84);
      ctx.closePath();
      ctx.fill();

      for (let d = 0; d < 2; d++) {
        const dropProg = ((phase * 0.6 + d * 0.5) % 1);
        const dropX = ex + side * (r * 0.1 + dropProg * r * 0.12);
        const dropY = eyeY + r * (0.32 + dropProg * 0.82);
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.arc(dropX, dropY, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Wide crying/wailing mouth with tongue
    const mouthY = y + r * 0.33;
    const tremble = Math.sin(phase * 4) * r * 0.03;
    ctx.fillStyle = '#991B1B';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.4, r * 0.085);
    ctx.beginPath();
    ctx.ellipse(x, mouthY + tremble, r * 0.21, r * 0.15, 0, Math.PI, 0);
    ctx.quadraticCurveTo(x, mouthY + r * 0.1, x - r * 0.21, mouthY + tremble);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.ellipse(x, mouthY + r * 0.02 + tremble, r * 0.1, r * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (expr === 'laughing') {
    // Raised happy brows
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY - r * 0.22, r * 0.16, Math.PI * 1.15, -0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY - r * 0.22, r * 0.16, Math.PI * 1.15, -0.15);
    ctx.stroke();

    // Joyful ^ ^ eyes
    ctx.lineWidth = Math.max(1.7, r * 0.11);
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY + r * 0.05, r * 0.14, Math.PI * 1.1, -0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY + r * 0.05, r * 0.14, Math.PI * 1.1, -0.1);
    ctx.stroke();

    // Open laughing mouth with teeth & tongue
    const mouthY = y + r * 0.24;
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.arc(x, mouthY, r * 0.27, 0.04, Math.PI - 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - r * 0.19, mouthY + r * 0.01, r * 0.38, r * 0.075);
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.ellipse(x, mouthY + r * 0.18, r * 0.12, r * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (expr === 'sleepy') {
    ctx.lineWidth = Math.max(1.5, r * 0.095);
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY, r * 0.13, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY, r * 0.13, 0.15, Math.PI - 0.15);
    ctx.stroke();

    const mouthY = y + r * 0.32;
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(x, mouthY, r * 0.1, r * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const zOffset = (phase * 0.35) % 1;
    ctx.font = `700 ${Math.max(10, Math.round(r * 0.42))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('Z', x + r * 0.65, y - r * (0.78 + zOffset * 0.45));
    return;
  }

  // Detailed Eyebrows for every open-eye emotion
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.5, r * 0.085);
  if (expr === 'angry') {
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.17, eyeY - r * 0.34);
    ctx.lineTo(x - eyeDX + r * 0.15, eyeY - r * 0.18);
    ctx.moveTo(x + eyeDX + r * 0.17, eyeY - r * 0.34);
    ctx.lineTo(x + eyeDX - r * 0.15, eyeY - r * 0.18);
    ctx.stroke();
  } else if (expr === 'sad') {
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.16, eyeY - r * 0.2);
    ctx.lineTo(x - eyeDX + r * 0.14, eyeY - r * 0.31);
    ctx.moveTo(x + eyeDX + r * 0.16, eyeY - r * 0.2);
    ctx.lineTo(x + eyeDX - r * 0.14, eyeY - r * 0.31);
    ctx.stroke();
  } else if (expr === 'surprised' || expr === 'scared') {
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY - r * 0.24, r * 0.17, Math.PI * 1.15, -0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY - r * 0.24, r * 0.17, Math.PI * 1.15, -0.15);
    ctx.stroke();
  } else if (expr === 'focused') {
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.15, eyeY - r * 0.26);
    ctx.lineTo(x - eyeDX + r * 0.15, eyeY - r * 0.23);
    ctx.moveTo(x + eyeDX - r * 0.15, eyeY - r * 0.25);
    ctx.lineTo(x + eyeDX + r * 0.15, eyeY - r * 0.3);
    ctx.stroke();
  } else {
    // Natural expressive arch for happy / excited / cool
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY - r * 0.19, r * 0.16, Math.PI * 1.2, -0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY - r * 0.19, r * 0.16, Math.PI * 1.2, -0.2);
    ctx.stroke();
  }

  // Expressive Eyes (White Sclera + Iris + Pupil + Specular Catchlight)
  if (expr === 'scared' || expr === 'surprised') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.2, r * 0.075);
    for (const sx of [x - eyeDX, x + eyeDX]) {
      ctx.beginPath();
      ctx.ellipse(sx, eyeY, r * 0.17, r * 0.19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(sx + r * 0.02, eyeY, r * 0.065, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx, eyeY - r * 0.03, r * 0.028, 0, Math.PI * 2);
      ctx.fill();
    }
    if (expr === 'scared') {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(x + r * 0.62, eyeY - r * 0.24, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (blink) {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.14, eyeY);
    ctx.quadraticCurveTo(x - eyeDX, eyeY + r * 0.05, x - eyeDX + r * 0.14, eyeY);
    ctx.moveTo(x + eyeDX - r * 0.14, eyeY);
    ctx.quadraticCurveTo(x + eyeDX, eyeY + r * 0.05, x + eyeDX + r * 0.14, eyeY);
    ctx.stroke();
  } else {
    const eyeH = expr === 'cool' ? r * 0.1 : r * 0.145;
    for (const sx of [x - eyeDX, x + eyeDX]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(1.1, r * 0.065);
      ctx.beginPath();
      ctx.ellipse(sx, eyeY, r * 0.15, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Iris / Pupil (slightly offset forward in direction character faces)
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(sx + r * 0.025, eyeY, r * 0.082, 0, Math.PI * 2);
      ctx.fill();

      // Glossy catchlight
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sx - r * 0.01, eyeY - r * 0.035, r * 0.034, 0, Math.PI * 2);
      ctx.fill();
    }

    if (expr === 'sad') {
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(x + eyeDX + r * 0.12, eyeY + r * 0.17, r * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expressive Mouth + Emotion-Aware Lip Sync
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.4, r * 0.085);
  const mouthY = y + r * 0.31;

  if (isSpeaking) {
    const jawOpen = 0.25 + Math.abs(Math.sin((speechClock ?? phase) * 14)) * 0.75;
    const mouthW = r * (0.16 + 0.09 * jawOpen);
    const mouthH = r * (0.055 + 0.13 * jawOpen);
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(x, mouthY + r * 0.02, mouthW, mouthH, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (jawOpen > 0.45) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(x - mouthW * 0.65, mouthY - mouthH * 0.55, mouthW * 1.3, mouthH * 0.35);
    }
    return;
  }

  if (expr === 'surprised' || expr === 'scared') {
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.ellipse(x, mouthY + r * 0.04, r * 0.12, r * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'angry') {
    // Clenched grimace / tense shouting mouth
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, x - r * 0.2, mouthY - r * 0.05, r * 0.4, r * 0.15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r * 0.18, mouthY + r * 0.025);
    ctx.lineTo(x + r * 0.18, mouthY + r * 0.025);
    ctx.stroke();
  } else if (expr === 'sad') {
    ctx.beginPath();
    ctx.arc(x, mouthY + r * 0.16, r * 0.2, Math.PI + 0.35, -0.35);
    ctx.stroke();
  } else if (expr === 'focused' || expr === 'cool') {
    ctx.beginPath();
    ctx.moveTo(x - r * 0.15, mouthY + r * 0.02);
    ctx.quadraticCurveTo(x + r * 0.03, mouthY + r * 0.07, x + r * 0.2, mouthY - r * 0.05);
    ctx.stroke();
  } else if (expr === 'excited') {
    ctx.fillStyle = '#991B1B';
    ctx.beginPath();
    ctx.arc(x, mouthY - r * 0.04, r * 0.25, 0.08, Math.PI - 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(x - r * 0.17, mouthY - r * 0.03, r * 0.34, r * 0.07);
    ctx.fillStyle = '#FB7185';
    ctx.beginPath();
    ctx.ellipse(x, mouthY + r * 0.13, r * 0.1, r * 0.05, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Warm D-smile with upper teeth so happy reads expressively instead of a flat line
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x, mouthY - r * 0.03, r * 0.22, 0.08, Math.PI - 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawHeldItem(
  ctx: CanvasRenderingContext2D,
  handX: number,
  handY: number,
  radius: number,
  item: string,
  label: string | undefined,
  phase: number,
  lineW: number
) {
  const outline = '#0F172A';
  ctx.save();
  ctx.translate(handX, handY);
  ctx.lineWidth = Math.max(1.5, lineW * 0.85);
  ctx.strokeStyle = outline;

  switch (item) {
    case 'blood_tube':
    case 'test_tube': {
      // Clear glass test tube filled with bright red blood sample
      const w = radius * 0.2;
      const h = radius * 0.62;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
      drawRoundedRect(ctx, -w / 2, -h * 0.82, w, h, w * 0.45);
      ctx.fill();
      ctx.stroke();

      // Crimson blood inside bottom 60%
      ctx.fillStyle = '#DC2626';
      drawRoundedRect(ctx, -w * 0.38, -h * 0.44, w * 0.76, h * 0.54, w * 0.35);
      ctx.fill();

      // Blood surface highlight
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-w * 0.36, -h * 0.44, w * 0.72, h * 0.08);

      // Rubber cap/stopper
      ctx.fillStyle = '#EF4444';
      drawRoundedRect(ctx, -w * 0.62, -h * 0.96, w * 1.24, h * 0.16, 2);
      ctx.fill();
      ctx.stroke();

      // Glass reflection line
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = Math.max(1, radius * 0.03);
      ctx.beginPath();
      ctx.moveTo(-w * 0.22, -h * 0.72);
      ctx.lineTo(-w * 0.22, -h * 0.28);
      ctx.stroke();
      break;
    }
    case 'syringe': {
      ctx.rotate(-0.45);
      ctx.fillStyle = '#E0F2FE';
      drawRoundedRect(ctx, -radius * 0.08, -radius * 0.48, radius * 0.16, radius * 0.46, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#22C55E';
      ctx.fillRect(-radius * 0.05, -radius * 0.34, radius * 0.1, radius * 0.26);
      ctx.strokeStyle = '#94A3B8';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.48);
      ctx.lineTo(0, -radius * 0.68);
      ctx.stroke();
      break;
    }
    case 'bottle': {
      ctx.fillStyle = '#38BDF8';
      drawRoundedRect(ctx, -radius * 0.14, -radius * 0.45, radius * 0.28, radius * 0.42, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      drawRoundedRect(ctx, -radius * 0.07, -radius * 0.56, radius * 0.14, radius * 0.12, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'paper':
    case 'report': {
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, -radius * 0.2, -radius * 0.44, radius * 0.4, radius * 0.5, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 1.5;
      for (const ly of [-radius * 0.3, -radius * 0.18, -radius * 0.06]) {
        ctx.beginPath();
        ctx.moveTo(-radius * 0.12, ly);
        ctx.lineTo(radius * 0.12, ly);
        ctx.stroke();
      }
      break;
    }
    case 'book': {
      ctx.fillStyle = '#3B82F6';
      drawRoundedRect(ctx, -radius * 0.22, -radius * 0.36, radius * 0.44, radius * 0.42, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-radius * 0.16, -radius * 0.3, radius * 0.32, radius * 0.3);
      break;
    }
    case 'phone': {
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, -radius * 0.11, -radius * 0.36, radius * 0.22, radius * 0.38, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(-radius * 0.08, -radius * 0.31, radius * 0.16, radius * 0.26);
      break;
    }
    case 'laptop': {
      ctx.fillStyle = '#64748B';
      drawRoundedRect(ctx, -radius * 0.24, -radius * 0.32, radius * 0.48, radius * 0.32, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(-radius * 0.19, -radius * 0.28, radius * 0.38, radius * 0.24);
      break;
    }
    case 'briefcase':
    case 'bag': {
      ctx.fillStyle = '#78350F';
      drawRoundedRect(ctx, -radius * 0.26, -radius * 0.04, radius * 0.52, radius * 0.38, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#451A03';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.04, radius * 0.12, Math.PI, 0);
      ctx.stroke();
      break;
    }
    case 'medical_kit': {
      // Crisp white diagnostic home-collection kit with teal clasp strip and red medical cross
      ctx.strokeStyle = '#0F766E';
      ctx.lineWidth = Math.max(2, radius * 0.055);
      ctx.beginPath();
      ctx.arc(0, -radius * 0.06, radius * 0.13, Math.PI, 0);
      ctx.stroke();

      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.4, radius * 0.04);
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, -radius * 0.3, -radius * 0.04, radius * 0.6, radius * 0.44, 5);
      ctx.fill();
      ctx.stroke();

      // Teal top trim band
      ctx.fillStyle = '#0D9488';
      drawRoundedRect(ctx, -radius * 0.29, -radius * 0.03, radius * 0.58, radius * 0.1, 3);
      ctx.fill();

      // Latches
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-radius * 0.18, radius * 0.05, radius * 0.08, radius * 0.05);
      ctx.fillRect(radius * 0.1, radius * 0.05, radius * 0.08, radius * 0.05);

      // Red medical cross emblem
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(-radius * 0.045, radius * 0.12, radius * 0.09, radius * 0.22);
      ctx.fillRect(-radius * 0.11, radius * 0.185, radius * 0.22, radius * 0.09);
      break;
    }
    case 'money': {
      ctx.fillStyle = '#22C55E';
      drawRoundedRect(ctx, -radius * 0.24, -radius * 0.22, radius * 0.48, radius * 0.26, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#DCFCE7';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.09, radius * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sword': {
      ctx.rotate(-0.4);
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.06, -radius * 0.1);
      ctx.lineTo(0, -radius * 0.95);
      ctx.lineTo(radius * 0.06, -radius * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-radius * 0.18, -radius * 0.12, radius * 0.36, radius * 0.08);
      ctx.strokeRect(-radius * 0.18, -radius * 0.12, radius * 0.36, radius * 0.08);
      break;
    }
    case 'shield': {
      ctx.fillStyle = '#3B82F6';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.26, -radius * 0.32);
      ctx.lineTo(radius * 0.26, -radius * 0.32);
      ctx.lineTo(radius * 0.22, radius * 0.08);
      ctx.lineTo(0, radius * 0.32);
      ctx.lineTo(-radius * 0.22, radius * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.06, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wand': {
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(2.5, radius * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.08);
      ctx.lineTo(radius * 0.22, -radius * 0.56);
      ctx.stroke();
      const glow = 1 + Math.sin(phase * 5) * 0.15;
      ctx.fillStyle = '#FACC15';
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.5, lineW * 0.7);
      ctx.beginPath();
      ctx.arc(radius * 0.22, -radius * 0.58, radius * 0.14 * glow, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'torch': {
      ctx.fillStyle = '#78350F';
      drawRoundedRect(ctx, -radius * 0.06, -radius * 0.35, radius * 0.12, radius * 0.45, 2);
      ctx.fill();
      ctx.stroke();
      const fl = 0.85 + Math.sin(phase * 8) * 0.2;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.14, -radius * 0.35);
      ctx.quadraticCurveTo(0, -radius * 0.82 * fl, radius * 0.14, -radius * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.45, radius * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'flower': {
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = Math.max(2, radius * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.06);
      ctx.lineTo(0, -radius * 0.42);
      ctx.stroke();
      ctx.fillStyle = '#F43F5E';
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.arc(0, -radius * 0.48, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cup': {
      ctx.fillStyle = '#F8FAFC';
      drawRoundedRect(ctx, -radius * 0.14, -radius * 0.28, radius * 0.28, radius * 0.32, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-radius * 0.11, -radius * 0.25, radius * 0.22, radius * 0.08);
      break;
    }
    case 'ice_cream': {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.14, -radius * 0.26);
      ctx.lineTo(radius * 0.14, -radius * 0.26);
      ctx.lineTo(0, radius * 0.06);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.32, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'food': {
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.46);
      ctx.lineTo(radius * 0.22, -radius * 0.04);
      ctx.lineTo(-radius * 0.22, -radius * 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.2, radius * 0.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mic': {
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, -radius * 0.05, -radius * 0.32, radius * 0.1, radius * 0.36, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.38, radius * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'camera': {
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, -radius * 0.22, -radius * 0.26, radius * 0.44, radius * 0.3, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.11, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'flag': {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = Math.max(2, radius * 0.06);
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.1);
      ctx.lineTo(0, -radius * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#FF5A36';
      ctx.strokeStyle = outline;
      ctx.fillRect(0, -radius * 0.72, radius * 0.48, radius * 0.32);
      ctx.strokeRect(0, -radius * 0.72, radius * 0.48, radius * 0.32);
      break;
    }
    case 'gift': {
      ctx.fillStyle = '#EC4899';
      drawRoundedRect(ctx, -radius * 0.2, -radius * 0.32, radius * 0.4, radius * 0.36, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-radius * 0.04, -radius * 0.32, radius * 0.08, radius * 0.36);
      ctx.fillRect(-radius * 0.2, -radius * 0.17, radius * 0.4, radius * 0.07);
      break;
    }
    case 'key': {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = Math.max(2.5, radius * 0.08);
      ctx.beginPath();
      ctx.arc(0, -radius * 0.38, radius * 0.12, 0, Math.PI * 2);
      ctx.moveTo(0, -radius * 0.26);
      ctx.lineTo(0, radius * 0.05);
      ctx.lineTo(radius * 0.1, radius * 0.05);
      ctx.stroke();
      break;
    }
    case 'guitar': {
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.04, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-radius * 0.04, -radius * 0.56, radius * 0.08, radius * 0.44);
      break;
    }
    case 'hammer': {
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-radius * 0.04, -radius * 0.42, radius * 0.08, radius * 0.48);
      ctx.fillStyle = '#64748B';
      drawRoundedRect(ctx, -radius * 0.18, -radius * 0.52, radius * 0.36, radius * 0.16, 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bat': {
      ctx.rotate(-0.35);
      ctx.fillStyle = '#F59E0B';
      drawRoundedRect(ctx, -radius * 0.07, -radius * 0.62, radius * 0.14, radius * 0.54, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'balloon': {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.05);
      ctx.lineTo(0, -radius * 0.55);
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.72, radius * 0.22, radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    default: {
      // Dynamic labeled prop pill/orb for any custom handheld object
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.28, radius * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (label) {
        ctx.font = `700 ${Math.max(8, Math.round(radius * 0.16))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 2;
        ctx.textAlign = 'center';
        ctx.strokeText(label.slice(0, 10).toUpperCase(), 0, -radius * 0.58);
        ctx.fillText(label.slice(0, 10).toUpperCase(), 0, -radius * 0.58);
      }
      break;
    }
  }
  ctx.restore();
}

function drawLayerGraphic(
  ctx: CanvasRenderingContext2D,
  layer: SceneLayer,
  radius: number,
  state: EvaluatedLayerState
) {
  const p = layer.props;
  const outline = '#0F172A';
  const lineW = Math.max(1.8, radius * 0.05);
  ctx.lineWidth = lineW;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const isWalking = state.actionType === 'walk';
  const isRunning = state.actionType === 'run';
  const isJumping = state.actionType === 'jump';
  const isBouncing = state.actionType === 'bounce';
  const isWaving = state.actionType === 'wave';
  const isMovingLimbs = isWalking || isRunning || isJumping;
  const gaitFreq = isRunning ? 2.2 : isWalking ? 1.45 : isJumping ? 1.2 : 1.1;
  const strideAngle = isMovingLimbs
    ? Math.sin(state.actionPhase * gaitFreq) * (isRunning ? 0.78 : isJumping ? 0.52 : 0.56)
    : isBouncing
      ? Math.sin(state.actionPhase * 1.4) * 0.14
      : 0;
  const legLiftA = isMovingLimbs ? Math.max(0, Math.sin(state.actionPhase * gaitFreq)) : 0;
  const legLiftB = isMovingLimbs ? Math.max(0, -Math.sin(state.actionPhase * gaitFreq)) : 0;
  const torsoBob = isMovingLimbs
    ? -Math.abs(Math.sin(state.actionPhase * gaitFreq)) * radius * (isRunning ? 0.09 : 0.05)
    : isBouncing
      ? Math.sin(state.actionPhase * 2.8) * radius * 0.04
      : Math.sin(state.actionPhase * 0.9) * radius * 0.018;

  switch (layer.kind) {
    case 'character_human': {
      const isGentleman = p.style === 'gentleman' || p.style === 'wealthy' || p.style === 'suit';
      const isGirlStyle = p.style === 'girl' || p.style === 'queen' || p.style === 'angel';
      const skin = p.skinColor || '#FDBA74';
      const outfit = p.primaryColor || (isGentleman ? '#1E293B' : '#3B82F6');
      const pants = p.secondaryColor || '#0F172A';
      const hair = p.hairColor || '#1E1B4B';
      const isSitting = p.pose === 'sitting';
      const isSleeping = p.pose === 'sleeping';
      const isCrying = p.expression === 'crying';

      if (isSleeping) {
        ctx.save();
        ctx.rotate(-Math.PI / 2);
      }

      const drawArticulatedLeg = (
        hipX: number,
        hipY: number,
        angleFromDown: number,
        lift: number,
        isBackLeg: boolean
      ) => {
        const thighLen = radius * 0.34;
        const shinLen = radius * 0.32;
        const forwardBend = angleFromDown > 0 ? angleFromDown * 0.35 : Math.abs(angleFromDown) * 0.72 + lift * 0.45;
        const kneeX = hipX + Math.sin(angleFromDown) * thighLen;
        const kneeY = hipY + Math.cos(angleFromDown) * thighLen - lift * radius * 0.06;
        const shinAngle = angleFromDown - forwardBend;
        const ankleX = kneeX + Math.sin(shinAngle) * shinLen;
        const ankleY = kneeY + Math.cos(shinAngle) * shinLen - lift * radius * 0.05;

        ctx.strokeStyle = isBackLeg ? '#020617' : pants;
        ctx.lineWidth = radius * 0.18;
        ctx.beginPath();
        ctx.moveTo(hipX, hipY);
        ctx.lineTo(kneeX, kneeY);
        ctx.lineTo(ankleX, ankleY);
        ctx.stroke();

        // Cartoon shoe
        ctx.fillStyle = isGentleman ? '#1E293B' : '#0F172A';
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, lineW * 0.7);
        ctx.beginPath();
        ctx.ellipse(ankleX + radius * 0.06, ankleY + radius * 0.03, radius * 0.125, radius * 0.065, shinAngle * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };

      const drawArticulatedArm = (
        shX: number,
        shY: number,
        upperAngleFromDown: number,
        elbowBend: number,
        color: string
      ) => {
        const upperLen = radius * 0.26;
        const lowerLen = radius * 0.24;
        const elX = shX + Math.sin(upperAngleFromDown) * upperLen;
        const elY = shY + Math.cos(upperAngleFromDown) * upperLen;
        const foreAngle = upperAngleFromDown + elbowBend;
        const hX = elX + Math.sin(foreAngle) * lowerLen;
        const hY = elY + Math.cos(foreAngle) * lowerLen;

        ctx.strokeStyle = color;
        ctx.lineWidth = radius * 0.15;
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.lineTo(elX, elY);
        ctx.lineTo(hX, hY);
        ctx.stroke();

        // Hand
        ctx.fillStyle = skin;
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, lineW * 0.65);
        ctx.beginPath();
        ctx.arc(hX, hY, radius * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };

      // Optional cape (fluttering dynamically with movement)
      if (p.accessory === 'cape') {
        const capeFlutter = Math.sin(state.actionPhase * (isRunning ? 3.2 : 1.8)) * radius * (isMovingLimbs ? 0.16 : 0.08);
        const capeSpread = isMovingLimbs ? radius * 0.18 : 0;
        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.26, -radius * 0.34 + torsoBob);
        ctx.quadraticCurveTo(
          -radius * 0.85 - capeSpread,
          radius * 0.06 + capeFlutter,
          -radius * 0.72 - capeSpread,
          radius * 0.62 + capeFlutter * 0.5
        );
        ctx.lineTo(-radius * 0.12, radius * 0.44 + torsoBob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Legs (full-length 2-jointed walking/running/jumping/bouncing vs sitting)
      if (isSitting) {
        ctx.strokeStyle = pants;
        ctx.lineWidth = radius * 0.19;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.04, radius * 0.22);
        ctx.lineTo(radius * 0.42, radius * 0.22);
        ctx.lineTo(radius * 0.42, radius * 0.78);
        ctx.stroke();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.ellipse(radius * 0.48, radius * 0.8, radius * 0.12, radius * 0.065, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawArticulatedLeg(-radius * 0.11, radius * 0.2 + torsoBob * 0.4, -strideAngle, legLiftB, true);
        drawArticulatedLeg(radius * 0.11, radius * 0.2 + torsoBob * 0.4, strideAngle, legLiftA, false);
      }

      // Back arm anchored at wider human shoulders
      const shY = -radius * 0.28 + torsoBob;
      const backArmAngle = isSitting
        ? 0.45
        : isJumping
          ? 2.35
          : isCrying && !p.heldItem
            ? 1.15
            : isBouncing
              ? -0.35 + Math.sin(state.actionPhase * 2.2) * 0.35
              : -strideAngle * 0.9;
      const backElbow = isSitting ? 0.5 : isCrying && !p.heldItem ? 1.55 : isMovingLimbs ? 0.45 : 0.22;
      drawArticulatedArm(-radius * 0.3, shY, backArmAngle, backElbow, outfit);

      // Full sculpted human torso with shoulders, waist belt, collar & outfit details
      const sobPitch = isCrying ? Math.sin(state.actionPhase * 2.4) * 0.04 : 0;
      ctx.save();
      ctx.translate(0, torsoBob);
      ctx.rotate(sobPitch);

      ctx.fillStyle = outfit;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.34, -radius * 0.32);
      ctx.quadraticCurveTo(0, -radius * 0.39, radius * 0.34, -radius * 0.32);
      ctx.lineTo(radius * 0.28, radius * 0.22);
      ctx.quadraticCurveTo(0, radius * 0.26, -radius * 0.28, radius * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Waist / belt band connecting shirt to pants cleanly
      ctx.fillStyle = pants;
      ctx.fillRect(-radius * 0.27, radius * 0.14, radius * 0.54, radius * 0.11);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-radius * 0.06, radius * 0.145, radius * 0.12, radius * 0.08);

      // Outfit collar / shirt details
      if (isGentleman) {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.13, -radius * 0.35);
        ctx.lineTo(radius * 0.13, -radius * 0.35);
        ctx.lineTo(0, -radius * 0.04);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.04, -radius * 0.32);
        ctx.lineTo(radius * 0.04, -radius * 0.32);
        ctx.lineTo(radius * 0.048, -radius * 0.02);
        ctx.lineTo(0, radius * 0.05);
        ctx.lineTo(-radius * 0.048, -radius * 0.02);
        ctx.closePath();
        ctx.fill();
      } else if (p.style === 'doctor') {
        // White lab coat lapels + medical pocket & stethoscope
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.11, -radius * 0.35);
        ctx.lineTo(radius * 0.11, -radius * 0.35);
        ctx.lineTo(0, -radius * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = Math.max(1.2, lineW * 0.55);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.08);
        ctx.lineTo(0, radius * 0.14);
        ctx.stroke();
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = Math.max(2, radius * 0.05);
        ctx.beginPath();
        ctx.arc(0, -radius * 0.28, radius * 0.18, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(0, -radius * 0.06, radius * 0.055, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Crisp V/crew collar + chest pocket
        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.beginPath();
        ctx.arc(0, -radius * 0.34, radius * 0.12, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1, lineW * 0.5);
        ctx.beginPath();
        ctx.moveTo(radius * 0.08, -radius * 0.15);
        ctx.lineTo(radius * 0.2, -radius * 0.15);
        ctx.lineTo(radius * 0.2, -radius * 0.03);
        ctx.lineTo(radius * 0.08, -radius * 0.03);
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();

      // Front arm (reaching/collecting, holding umbrella/item, waving, or swinging cleanly)
      const holdingUmbrella = p.accessory === 'umbrella';
      const hasHeldItem = Boolean(p.heldItem);
      const reachOffset =
        hasHeldItem && (isWaving || state.actionType === 'pulse')
          ? Math.sin(state.actionPhase * 1.6) * radius * 0.08
          : 0;
      const handX = radius * 0.54 + reachOffset;
      const handY = -radius * 0.24 + torsoBob;
      if (holdingUmbrella || hasHeldItem) {
        const shX = radius * 0.3;
        const elX = (shX + handX) * 0.5 + radius * 0.04;
        const elY = (shY + handY) * 0.5 + radius * 0.14;
        ctx.strokeStyle = outfit;
        ctx.lineWidth = radius * 0.15;
        ctx.beginPath();
        ctx.moveTo(shX, shY);
        ctx.lineTo(elX, elY);
        ctx.lineTo(handX, handY);
        ctx.stroke();

        ctx.fillStyle = skin;
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, lineW * 0.65);
        ctx.beginPath();
        ctx.arc(handX, handY, radius * 0.075, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (isSitting) {
        drawArticulatedArm(radius * 0.3, shY + radius * 0.02, 0.4, 0.85, outfit);
      } else if (isWaving) {
        const waveUpper = 1.9 + Math.sin(state.actionPhase * 2.4) * 0.25;
        const waveFore = 0.6 + Math.sin(state.actionPhase * 4.8) * 0.42;
        drawArticulatedArm(radius * 0.3, shY, waveUpper, waveFore, outfit);
      } else if (isJumping) {
        drawArticulatedArm(radius * 0.3, shY, 2.45, 0.25, outfit);
      } else if (isCrying) {
        const wipe = Math.sin(state.actionPhase * 2.8) * 0.2;
        drawArticulatedArm(radius * 0.3, shY, 1.0 + wipe, 1.45, outfit);
      } else {
        const frontArmAngle = isBouncing
          ? 0.45 - Math.sin(state.actionPhase * 2.2) * 0.35
          : strideAngle * 0.9;
        drawArticulatedArm(radius * 0.3, shY, frontArmAngle, isMovingLimbs ? 0.45 : 0.22, outfit);
      }

      // Neck connecting torso & head (keeps head from floating like a detached emoji)
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW * 0.75;
      drawRoundedRect(ctx, -radius * 0.085, -radius * 0.48 + torsoBob, radius * 0.17, radius * 0.16, 3);
      ctx.fill();
      ctx.stroke();

      // Head (human oval proportions with ears + hair + expressive face)
      const headY = -radius * 0.68;
      const headRx = radius * 0.245;
      const headRy = radius * 0.275;
      const headBobY = torsoBob * 1.1 + (isCrying ? Math.sin(state.actionPhase * 2.4) * radius * 0.03 : 0);
      ctx.save();
      ctx.translate(0, headBobY);

      // Side ears
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW * 0.75;
      ctx.beginPath();
      ctx.ellipse(-headRx * 0.96, headY + radius * 0.02, radius * 0.055, radius * 0.08, 0, 0, Math.PI * 2);
      ctx.ellipse(headRx * 0.96, headY + radius * 0.02, radius * 0.055, radius * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Optional long hair behind head for girls
      if (isGirlStyle && p.style !== 'angel') {
        ctx.fillStyle = hair;
        drawRoundedRect(ctx, -headRx * 1.1, headY - headRy * 0.4, headRx * 2.2, headRy * 1.75, 10);
        ctx.fill();
      }

      // Face oval
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.ellipse(0, headY, headRx, headRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair / Helmet / Hat / Crown
      if (p.style === 'astronaut') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = lineW * 1.4;
        ctx.beginPath();
        ctx.arc(0, headY, headRy * 1.24, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.style === 'old_man' || p.style === 'santa' ? '#F8FAFC' : hair;
        ctx.beginPath();
        ctx.ellipse(0, headY - headRy * 0.46, headRx * 1.03, headRy * 0.62, 0, Math.PI, Math.PI * 2);
        ctx.lineTo(headRx * 1.02, headY - headRy * 0.12);
        ctx.quadraticCurveTo(0, headY - headRy * 0.72, -headRx * 1.02, headY - headRy * 0.12);
        ctx.closePath();
        ctx.fill();

        if (isGentleman) {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lineW * 0.8;
          drawRoundedRect(ctx, -radius * 0.34, headY - headRy * 1.05, radius * 0.68, radius * 0.09, 3);
          ctx.fill();
          ctx.stroke();
          drawRoundedRect(ctx, -radius * 0.21, headY - headRy * 1.9, radius * 0.42, radius * 0.27, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.accentColor || '#FACC15';
          ctx.fillRect(-radius * 0.21, headY - headRy * 1.25, radius * 0.42, radius * 0.05);
        } else if (p.style === 'king' || p.style === 'queen') {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.22, headY - headRy * 0.85);
          ctx.lineTo(-radius * 0.25, headY - headRy * 1.65);
          ctx.lineTo(-radius * 0.09, headY - headRy * 1.2);
          ctx.lineTo(0, headY - headRy * 1.8);
          ctx.lineTo(radius * 0.09, headY - headRy * 1.2);
          ctx.lineTo(radius * 0.25, headY - headRy * 1.65);
          ctx.lineTo(radius * 0.22, headY - headRy * 0.85);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'wizard') {
          ctx.fillStyle = '#4C1D95';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.36, headY - headRy * 0.8);
          ctx.lineTo(0, headY - headRy * 2.25);
          ctx.lineTo(radius * 0.36, headY - headRy * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'police') {
          ctx.fillStyle = '#1E3A8A';
          ctx.strokeStyle = outline;
          drawRoundedRect(ctx, -radius * 0.26, headY - headRy * 1.35, radius * 0.52, radius * 0.18, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(0, headY - headRy * 1.05, radius * 0.055, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.style === 'chef') {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = outline;
          drawRoundedRect(ctx, -radius * 0.24, headY - headRy * 1.65, radius * 0.48, radius * 0.25, 7);
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'farmer') {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = outline;
          drawRoundedRect(ctx, -radius * 0.42, headY - headRy * 1.02, radius * 0.84, radius * 0.09, 4);
          ctx.fill();
          ctx.stroke();
          drawRoundedRect(ctx, -radius * 0.2, headY - headRy * 1.55, radius * 0.4, radius * 0.18, 4);
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'pirate') {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.38, headY - headRy * 0.8);
          ctx.quadraticCurveTo(0, headY - headRy * 1.95, radius * 0.38, headY - headRy * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'santa') {
          ctx.fillStyle = '#EF4444';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.28, headY - headRy * 0.82);
          ctx.lineTo(0, headY - headRy * 1.95);
          ctx.lineTo(radius * 0.28, headY - headRy * 0.82);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, headY - headRy * 1.95, radius * 0.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'angel') {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = Math.max(2.5, radius * 0.07);
          ctx.beginPath();
          ctx.ellipse(0, headY - headRy * 1.45, radius * 0.22, radius * 0.07, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (p.headAccessory === 'turban') {
        ctx.fillStyle = p.accentColor || '#F97316';
        ctx.strokeStyle = outline;
        drawRoundedRect(ctx, -radius * 0.28, headY - headRy * 1.28, radius * 0.56, radius * 0.22, 7);
        ctx.fill();
        ctx.stroke();
      } else if (p.headAccessory === 'cap') {
        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.arc(0, headY - headRy * 0.45, headRx * 1.05, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(0, headY - headRy * 0.55, radius * 0.36, radius * 0.07);
      }

      drawFace(
        ctx,
        radius * 0.02,
        headY + radius * 0.02,
        radius * 0.265,
        p.expression,
        state.actionPhase,
        state.isSpeaking,
        state.speechClock
      );

      if (p.headAccessory === 'glasses') {
        ctx.strokeStyle = '#0F172A';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.lineWidth = Math.max(1.4, radius * 0.045);
        drawRoundedRect(ctx, -radius * 0.19, headY - radius * 0.08, radius * 0.16, radius * 0.11, 2);
        ctx.fill();
        ctx.stroke();
        drawRoundedRect(ctx, radius * 0.03, headY - radius * 0.08, radius * 0.16, radius * 0.11, 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-radius * 0.03, headY - radius * 0.03);
        ctx.lineTo(radius * 0.03, headY - radius * 0.03);
        ctx.stroke();
      }

      if (p.headAccessory === 'mask') {
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = outline;
        drawRoundedRect(ctx, -radius * 0.15, headY + radius * 0.05, radius * 0.32, radius * 0.17, 4);
        ctx.fill();
        ctx.stroke();
      }

      // Close headBobY transform cleanly BEFORE hand props / umbrella
      ctx.restore();

      // Handheld item in front hand (e.g. blood test tube, syringe, phone, report, sword, etc.)
      if (p.heldItem) {
        drawHeldItem(ctx, handX, handY, radius, p.heldItem, p.heldItemLabel, state.actionPhase, lineW);
      }

      // Umbrella accessory above character
      if (holdingUmbrella) {
        const uHandX = handX;
        const uHandY = handY;
        const topY = -radius * 1.56;
        const canopyW = radius * 1.05;

        // Pole
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = Math.max(2, radius * 0.06);
        ctx.beginPath();
        ctx.moveTo(uHandX, uHandY + radius * 0.1);
        ctx.lineTo(uHandX, topY - radius * 0.08);
        ctx.stroke();

        // Curved J-handle
        ctx.strokeStyle = '#92400E';
        ctx.lineWidth = Math.max(2.5, radius * 0.08);
        ctx.beginPath();
        ctx.arc(uHandX - radius * 0.08, uHandY + radius * 0.12, radius * 0.08, 0, Math.PI);
        ctx.stroke();

        // Canopy dome
        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.arc(uHandX, topY + radius * 0.42, canopyW, Math.PI, 0);
        ctx.quadraticCurveTo(uHandX + canopyW * 0.65, topY + radius * 0.32, uHandX + canopyW * 0.33, topY + radius * 0.42);
        ctx.quadraticCurveTo(uHandX, topY + radius * 0.32, uHandX - canopyW * 0.33, topY + radius * 0.42);
        ctx.quadraticCurveTo(uHandX - canopyW * 0.65, topY + radius * 0.32, uHandX - canopyW, topY + radius * 0.42);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Cartoon arcing tear waterfall directly into nearby bucket/container
      if (p.accessory === 'tears_arc') {
        ctx.save();
        const eyeOriginY = headY + headBobY;
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = Math.max(3.5, radius * 0.12);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(radius * 0.16, eyeOriginY);
        ctx.quadraticCurveTo(radius * 1.15, eyeOriginY - radius * 0.25, radius * 1.62, radius * 0.26);
        ctx.stroke();

        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = Math.max(1.5, radius * 0.05);
        ctx.beginPath();
        ctx.moveTo(radius * 0.18, eyeOriginY - radius * 0.03);
        ctx.quadraticCurveTo(radius * 1.12, eyeOriginY - radius * 0.28, radius * 1.58, radius * 0.2);
        ctx.stroke();

        // Animated tear drops flying along the arc into bucket
        ctx.fillStyle = '#0EA5E9';
        for (let i = 0; i < 4; i++) {
          const dt = (state.actionPhase * 0.35 + i * 0.25) % 1;
          const ax = (1 - dt) * (1 - dt) * (radius * 0.16) + 2 * (1 - dt) * dt * (radius * 1.15) + dt * dt * (radius * 1.62);
          const ay = (1 - dt) * (1 - dt) * eyeOriginY + 2 * (1 - dt) * dt * (eyeOriginY - radius * 0.25) + dt * dt * (radius * 0.26);
          ctx.beginPath();
          ctx.arc(ax, ay, radius * 0.075, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (isSleeping) {
        ctx.restore();
      }
      break;
    }

    case 'animal': {
      const col = p.primaryColor || '#FB923C';
      const sec = p.secondaryColor || '#FFEDD5';
      const species = (p.species || 'cat').toLowerCase();

      if (species === 'bird' || species === 'butterfly' || species === 'dragon') {
        const flap = Math.sin(state.actionPhase * 2.8) * radius * 0.44;
        const farFlap = Math.sin(state.actionPhase * 2.8 + 0.35) * radius * 0.38;

        // Far wing (behind body)
        ctx.fillStyle = sec;
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(radius * 0.06, -radius * 0.08);
        ctx.quadraticCurveTo(radius * 0.22, -radius * 0.62 + farFlap, -radius * 0.28, -radius * 0.28 + farFlap);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Tail feathers
        ctx.fillStyle = p.accentColor || col;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.44, 0);
        ctx.lineTo(-radius * 0.78, -radius * 0.16);
        ctx.lineTo(-radius * 0.74, radius * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Body
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.52, radius * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Near wing
        ctx.fillStyle = p.accentColor || sec;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.05, 0);
        ctx.quadraticCurveTo(-radius * 0.52, -radius * 0.68 + flap, -radius * 0.78, -radius * 0.1 + flap);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Beak / Snout
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(radius * 0.48, -radius * 0.08);
        ctx.lineTo(radius * 0.78, 0);
        ctx.lineTo(radius * 0.48, radius * 0.1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        drawFace(ctx, radius * 0.22, -radius * 0.05, radius * 0.25, p.expression, state.actionPhase);
      } else if (species === 'peacock') {
        // Animated shimmering fanned peacock plume
        const fanSpread = 0.85 + Math.sin(state.actionPhase * 1.6) * 0.15;
        const featherCount = 9;
        for (let f = 0; f < featherCount; f++) {
          const frac = f / (featherCount - 1) - 0.5;
          const ang = -Math.PI * 0.68 + frac * Math.PI * 0.95 * fanSpread;
          const fLen = radius * (0.95 + (1 - Math.abs(frac)) * 0.22);
          const fx = -radius * 0.18 + Math.cos(ang) * fLen;
          const fy = radius * 0.12 + Math.sin(ang) * fLen;

          ctx.strokeStyle = '#15803D';
          ctx.lineWidth = Math.max(2, radius * 0.06);
          ctx.beginPath();
          ctx.moveTo(-radius * 0.18, radius * 0.12);
          ctx.lineTo(fx, fy);
          ctx.stroke();

          ctx.fillStyle = '#10B981';
          ctx.strokeStyle = outline;
          ctx.lineWidth = Math.max(1, lineW * 0.55);
          ctx.beginPath();
          ctx.arc(fx, fy, radius * 0.13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(fx, fy, radius * 0.065, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#1E3A8A';
          ctx.beginPath();
          ctx.arc(fx, fy, radius * 0.032, 0, Math.PI * 2);
          ctx.fill();
        }

        // Strutting bird legs
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = Math.max(2.5, radius * 0.07);
        ctx.beginPath();
        ctx.moveTo(-radius * 0.06, radius * 0.36);
        ctx.lineTo(-radius * 0.06 + Math.sin(strideAngle) * radius * 0.2, radius * 0.78);
        ctx.moveTo(radius * 0.12, radius * 0.36);
        ctx.lineTo(radius * 0.12 - Math.sin(strideAngle) * radius * 0.2, radius * 0.78);
        ctx.stroke();

        // Peacock body & graceful neck
        ctx.fillStyle = col || '#0284C7';
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.ellipse(-radius * 0.02, radius * 0.2, radius * 0.34, radius * 0.24, -0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const neckSway = Math.sin(state.actionPhase * 1.4) * radius * 0.05;
        ctx.strokeStyle = col || '#0284C7';
        ctx.lineWidth = radius * 0.2;
        ctx.beginPath();
        ctx.moveTo(radius * 0.18, radius * 0.1);
        ctx.quadraticCurveTo(radius * 0.32, -radius * 0.2, radius * 0.24 + neckSway, -radius * 0.45);
        ctx.stroke();

        // Crest crown feathers
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = Math.max(1.5, radius * 0.04);
        for (const cx of [-0.08, 0, 0.08]) {
          ctx.beginPath();
          ctx.moveTo(radius * 0.24 + neckSway, -radius * 0.58);
          ctx.lineTo(radius * (0.24 + cx) + neckSway, -radius * 0.78);
          ctx.stroke();
        }

        // Head & beak
        ctx.fillStyle = col || '#0284C7';
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.arc(radius * 0.24 + neckSway, -radius * 0.48, radius * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(radius * 0.4 + neckSway, -radius * 0.5);
        ctx.lineTo(radius * 0.62 + neckSway, -radius * 0.45);
        ctx.lineTo(radius * 0.4 + neckSway, -radius * 0.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        drawFace(ctx, radius * 0.27 + neckSway, -radius * 0.48, radius * 0.17, p.expression, state.actionPhase);
      } else if (species === 'fish') {
        const tailWag = Math.sin(state.actionPhase * 2.2) * radius * 0.2;
        ctx.fillStyle = p.accentColor || sec;
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.42, 0);
        ctx.lineTo(-radius * 0.85, -radius * 0.34 + tailWag);
        ctx.lineTo(-radius * 0.85, radius * 0.34 + tailWag);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.55, radius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        drawFace(ctx, radius * 0.25, -radius * 0.04, radius * 0.24, p.expression, state.actionPhase);
      } else if (species === 'elephant') {
        ctx.fillStyle = col;
        ctx.strokeStyle = outline;
        // Trunk
        const trunkSwing = Math.sin(state.actionPhase * 1.5) * radius * 0.14;
        ctx.lineWidth = radius * 0.18;
        ctx.strokeStyle = col;
        ctx.beginPath();
        ctx.moveTo(radius * 0.42, -radius * 0.22);
        ctx.quadraticCurveTo(radius * 0.82, -radius * 0.05, radius * 0.68, radius * 0.26 + trunkSwing);
        ctx.stroke();

        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        // Body
        ctx.beginPath();
        ctx.ellipse(-radius * 0.05, radius * 0.15, radius * 0.52, radius * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Big ear
        ctx.fillStyle = sec;
        ctx.beginPath();
        ctx.ellipse(radius * 0.14, -radius * 0.22, radius * 0.24, radius * 0.34, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Head
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(radius * 0.26, -radius * 0.28, radius * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Animated elephant legs
        ctx.strokeStyle = col;
        ctx.lineWidth = radius * 0.18;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.28, radius * 0.4);
        ctx.lineTo(-radius * 0.28 + Math.sin(strideAngle) * radius * 0.22, radius * 0.78);
        ctx.moveTo(radius * 0.2, radius * 0.4);
        ctx.lineTo(radius * 0.2 - Math.sin(strideAngle) * radius * 0.22, radius * 0.78);
        ctx.stroke();
        drawFace(ctx, radius * 0.3, -radius * 0.3, radius * 0.24, p.expression, state.actionPhase);
      } else if (species === 'snake') {
        ctx.strokeStyle = col;
        ctx.lineWidth = radius * 0.26;
        ctx.beginPath();
        for (let i = -3; i <= 3; i++) {
          const sx = i * radius * 0.24;
          const sy = Math.sin(i * 1.2 + state.actionPhase * 2) * radius * 0.22;
          if (i === -3) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.arc(radius * 0.72, 0, radius * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawFace(ctx, radius * 0.74, 0, radius * 0.2, p.expression, state.actionPhase);
      } else {
        // Cat, Dog, Rabbit, Lion, Monkey, Horse, Cow, Frog, Panda, Bear, Unicorn
        const tailWag = Math.sin(state.actionPhase * 2.4) * radius * 0.22;
        ctx.strokeStyle = col;
        ctx.lineWidth = radius * 0.16;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.35, radius * 0.25);
        ctx.quadraticCurveTo(-radius * 0.78, radius * 0.05 + tailWag, -radius * 0.65, -radius * 0.32 + tailWag);
        ctx.stroke();

        // Far pair of legs (slightly behind/shaded)
        const pawStride = isMovingLimbs ? Math.sin(state.actionPhase * gaitFreq) * radius * 0.26 : Math.sin(state.actionPhase * 1.2) * radius * 0.05;
        ctx.strokeStyle = outline;
        ctx.lineWidth = radius * 0.16;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.28, radius * 0.34);
        ctx.lineTo(-radius * 0.28 - pawStride, radius * 0.74);
        ctx.moveTo(radius * 0.16, radius * 0.34);
        ctx.lineTo(radius * 0.16 + pawStride, radius * 0.74);
        ctx.stroke();

        // Near pair of legs
        ctx.strokeStyle = col;
        ctx.lineWidth = radius * 0.17;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.16, radius * 0.34);
        ctx.lineTo(-radius * 0.16 + pawStride, radius * 0.77 - legLiftA * radius * 0.08);
        ctx.moveTo(radius * 0.26, radius * 0.34);
        ctx.lineTo(radius * 0.26 - pawStride, radius * 0.77 - legLiftB * radius * 0.08);
        ctx.stroke();

        // Body
        ctx.fillStyle = col;
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.18, radius * 0.44, radius * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Head bounce
        ctx.save();
        ctx.translate(0, torsoBob * 0.8);

        // Lion mane
        if (species === 'lion') {
          ctx.fillStyle = p.accentColor || '#B45309';
          ctx.beginPath();
          ctx.arc(0, -radius * 0.35, radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Ears (round for bear/panda/monkey, tall for rabbit, pointed for cat/dog/lion)
        if (species === 'bear' || species === 'panda' || species === 'monkey') {
          ctx.fillStyle = species === 'panda' ? '#0F172A' : col;
          ctx.beginPath();
          ctx.arc(-radius * 0.26, -radius * 0.62, radius * 0.14, 0, Math.PI * 2);
          ctx.arc(radius * 0.26, -radius * 0.62, radius * 0.14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const earH = species === 'rabbit' ? radius * 0.68 : radius * 0.36;
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.28, -radius * 0.55);
          ctx.lineTo(-radius * 0.38, -radius * 0.55 - earH);
          ctx.lineTo(-radius * 0.06, -radius * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(radius * 0.28, -radius * 0.55);
          ctx.lineTo(radius * 0.38, -radius * 0.55 - earH);
          ctx.lineTo(radius * 0.06, -radius * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        if (species === 'unicorn') {
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.moveTo(-radius * 0.08, -radius * 0.65);
          ctx.lineTo(0, -radius * 1.15);
          ctx.lineTo(radius * 0.08, -radius * 0.65);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }

        // Head
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(0, -radius * 0.35, radius * 0.36, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Belly patch
        ctx.fillStyle = sec;
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.2, radius * 0.22, radius * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();

        drawFace(ctx, radius * 0.04, -radius * 0.35, radius * 0.32, p.expression, state.actionPhase);
        ctx.restore();
      }
      break;
    }

    case 'ghost': {
      ctx.fillStyle = p.primaryColor || '#F8FAFC';
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.arc(0, -radius * 0.2, radius * 0.52, Math.PI, 0);
      ctx.lineTo(radius * 0.52, radius * 0.58);
      ctx.quadraticCurveTo(radius * 0.26, radius * 0.4, 0, radius * 0.58);
      ctx.quadraticCurveTo(-radius * 0.26, radius * 0.4, -radius * 0.52, radius * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      drawFace(ctx, 0, -radius * 0.15, radius * 0.42, p.expression || 'surprised', state.actionPhase);
      break;
    }

    case 'robot': {
      const col = p.primaryColor || '#64748B';
      const acc = p.accentColor || '#38BDF8';
      ctx.strokeStyle = outline;
      // Antenna
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.72);
      ctx.lineTo(0, -radius * 0.96);
      ctx.stroke();
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.arc(0, -radius * 0.98, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Body
      ctx.fillStyle = col;
      drawRoundedRect(ctx, -radius * 0.42, -radius * 0.12, radius * 0.84, radius * 0.76, radius * 0.16);
      ctx.fill();
      ctx.stroke();

      // Head
      drawRoundedRect(ctx, -radius * 0.38, -radius * 0.74, radius * 0.76, radius * 0.54, radius * 0.16);
      ctx.fill();
      ctx.stroke();

      // Visor
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, -radius * 0.28, -radius * 0.6, radius * 0.56, radius * 0.26, radius * 0.08);
      ctx.fill();
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.arc(-radius * 0.12, -radius * 0.47, radius * 0.07, 0, Math.PI * 2);
      ctx.arc(radius * 0.12, -radius * 0.47, radius * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'rocket': {
      const col = p.primaryColor || '#F8FAFC';
      const acc = p.accentColor || '#EF4444';
      ctx.strokeStyle = outline;

      // Flame
      if (p.hasFlame !== false) {
        const flicker = 0.85 + Math.sin(state.actionPhase * 6) * 0.25;
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.22, radius * 0.58);
        ctx.lineTo(0, radius * (1.18 * flicker));
        ctx.lineTo(radius * 0.22, radius * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.12, radius * 0.58);
        ctx.lineTo(0, radius * (0.92 * flicker));
        ctx.lineTo(radius * 0.12, radius * 0.58);
        ctx.closePath();
        ctx.fill();
      }

      // Fins
      ctx.fillStyle = acc;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.28, radius * 0.2);
      ctx.lineTo(-radius * 0.58, radius * 0.62);
      ctx.lineTo(-radius * 0.24, radius * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(radius * 0.28, radius * 0.2);
      ctx.lineTo(radius * 0.58, radius * 0.62);
      ctx.lineTo(radius * 0.24, radius * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Hull
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.9);
      ctx.quadraticCurveTo(radius * 0.45, -radius * 0.25, radius * 0.28, radius * 0.58);
      ctx.lineTo(-radius * 0.28, radius * 0.58);
      ctx.quadraticCurveTo(-radius * 0.45, -radius * 0.25, 0, -radius * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Window
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.15, radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'car': {
      const col = p.primaryColor || '#EF4444';
      const wheelCol = p.secondaryColor || '#1E293B';
      const isAmbulance = p.style === 'ambulance';
      const isPolice = p.style === 'police';
      ctx.strokeStyle = outline;

      if (isAmbulance) {
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, -radius * 0.9, -radius * 0.45, radius * 1.8, radius * 0.85, radius * 0.14);
        ctx.fill();
        ctx.stroke();
        // Red cross
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-radius * 0.35, -radius * 0.22, radius * 0.16, radius * 0.44);
        ctx.fillRect(-radius * 0.49, -radius * 0.08, radius * 0.44, radius * 0.16);
        // Siren light
        ctx.fillStyle = Math.sin(state.actionPhase * 8) > 0 ? '#EF4444' : '#3B82F6';
        ctx.beginPath();
        ctx.arc(0, -radius * 0.52, radius * 0.12, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
      } else {
        // Cabin
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.52, -radius * 0.05);
        ctx.lineTo(-radius * 0.34, -radius * 0.45);
        ctx.lineTo(radius * 0.28, -radius * 0.45);
        ctx.lineTo(radius * 0.5, -radius * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Body
        drawRoundedRect(ctx, -radius * 0.85, -radius * 0.08, radius * 1.7, radius * 0.46, radius * 0.14);
        ctx.fill();
        ctx.stroke();

        // Windows
        ctx.fillStyle = '#BAE6FD';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.42, -radius * 0.08);
        ctx.lineTo(-radius * 0.28, -radius * 0.36);
        ctx.lineTo(radius * 0.22, -radius * 0.36);
        ctx.lineTo(radius * 0.38, -radius * 0.08);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (isPolice || p.style === 'firetruck') {
          ctx.fillStyle = Math.sin(state.actionPhase * 8) > 0 ? '#EF4444' : '#3B82F6';
          ctx.beginPath();
          ctx.arc(-radius * 0.05, -radius * 0.52, radius * 0.11, Math.PI, 0);
          ctx.fill();
          ctx.stroke();
        }
      }

      // Wheels with animated rotating spokes
      const wheelSpin =
        state.x * 0.45 + (state.actionType === 'drive' ? state.actionPhase * 2.2 : 0);
      for (const wx of [-radius * 0.48, radius * 0.48]) {
        ctx.save();
        ctx.translate(wx, radius * 0.38);
        ctx.rotate(wheelSpin);
        ctx.fillStyle = wheelCol;
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = Math.max(1.5, radius * 0.04);
        ctx.beginPath();
        ctx.moveTo(-radius * 0.18, 0);
        ctx.lineTo(radius * 0.18, 0);
        ctx.moveTo(0, -radius * 0.18);
        ctx.lineTo(0, radius * 0.18);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'bus': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#FACC15';
      drawRoundedRect(ctx, -radius * 1.0, -radius * 0.5, radius * 2.0, radius * 0.92, radius * 0.16);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      for (let i = 0; i < 4; i++) {
        drawRoundedRect(ctx, -radius * 0.8 + i * radius * 0.42, -radius * 0.34, radius * 0.32, radius * 0.28, 3);
        ctx.fill();
        ctx.stroke();
      }
      const busSpin = state.x * 0.45 + (state.actionType === 'drive' ? state.actionPhase * 2.2 : 0);
      for (const wx of [-radius * 0.58, radius * 0.58]) {
        ctx.save();
        ctx.translate(wx, radius * 0.44);
        ctx.rotate(busSpin);
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = Math.max(1.5, radius * 0.04);
        ctx.beginPath();
        ctx.moveTo(-radius * 0.14, 0);
        ctx.lineTo(radius * 0.14, 0);
        ctx.moveTo(0, -radius * 0.14);
        ctx.lineTo(0, radius * 0.14);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'train': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#3B82F6';
      drawRoundedRect(ctx, -radius * 1.05, -radius * 0.44, radius * 2.1, radius * 0.85, radius * 0.16);
      ctx.fill();
      ctx.stroke();
      // Smokestack
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, radius * 0.55, -radius * 0.78, radius * 0.24, radius * 0.36, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      for (let i = 0; i < 3; i++) {
        drawRoundedRect(ctx, -radius * 0.82 + i * radius * 0.46, -radius * 0.26, radius * 0.32, radius * 0.28, 3);
        ctx.fill();
        ctx.stroke();
      }
      const trainSpin = state.x * 0.45 + (state.actionType === 'drive' ? state.actionPhase * 2.4 : 0);
      for (const wx of [-radius * 0.65, 0, radius * 0.65]) {
        ctx.save();
        ctx.translate(wx, radius * 0.42);
        ctx.rotate(trainSpin);
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = Math.max(1.5, radius * 0.04);
        ctx.beginPath();
        ctx.moveTo(-radius * 0.13, 0);
        ctx.lineTo(radius * 0.13, 0);
        ctx.stroke();
        ctx.restore();
      }
      break;
    }

    case 'bicycle': {
      ctx.strokeStyle = outline;
      const bikeSpin = state.x * 0.5 + (state.actionType === 'drive' ? state.actionPhase * 2.4 : 0);
      for (const wx of [-radius * 0.55, radius * 0.55]) {
        ctx.save();
        ctx.translate(wx, radius * 0.25);
        ctx.rotate(bikeSpin);
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(3, radius * 0.08);
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = Math.max(1.5, radius * 0.03);
        ctx.strokeStyle = '#94A3B8';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.3, 0);
        ctx.lineTo(radius * 0.3, 0);
        ctx.moveTo(0, -radius * 0.3);
        ctx.lineTo(0, radius * 0.3);
        ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = p.primaryColor || '#EF4444';
      ctx.lineWidth = Math.max(3, radius * 0.09);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.55, radius * 0.25);
      ctx.lineTo(-radius * 0.1, -radius * 0.25);
      ctx.lineTo(radius * 0.4, -radius * 0.25);
      ctx.lineTo(0, radius * 0.25);
      ctx.closePath();
      ctx.moveTo(radius * 0.4, -radius * 0.42);
      ctx.lineTo(radius * 0.55, radius * 0.25);
      ctx.stroke();
      break;
    }

    case 'helicopter': {
      ctx.strokeStyle = outline;
      // Spinning top rotor
      const rotorW = radius * (0.3 + Math.abs(Math.sin(state.actionPhase * 9)) * 0.85);
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(3, radius * 0.08);
      ctx.beginPath();
      ctx.moveTo(-rotorW, -radius * 0.58);
      ctx.lineTo(rotorW, -radius * 0.58);
      ctx.moveTo(0, -radius * 0.58);
      ctx.lineTo(0, -radius * 0.32);
      ctx.stroke();

      // Tail boom
      ctx.fillStyle = p.primaryColor || '#22C55E';
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW;
      drawRoundedRect(ctx, -radius * 0.95, -radius * 0.1, radius * 0.65, radius * 0.16, 4);
      ctx.fill();
      ctx.stroke();

      // Cabin
      ctx.beginPath();
      ctx.ellipse(radius * 0.1, 0, radius * 0.56, radius * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(radius * 0.28, -radius * 0.06, radius * 0.24, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'airplane': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.82, radius * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Wing & Tail
      ctx.fillStyle = p.accentColor || '#3B82F6';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.15, 0);
      ctx.lineTo(-radius * 0.45, radius * 0.46);
      ctx.lineTo(radius * 0.08, radius * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(-radius * 0.65, -radius * 0.1);
      ctx.lineTo(-radius * 0.85, -radius * 0.48);
      ctx.lineTo(-radius * 0.48, -radius * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'boat': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.secondaryColor || '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.82);
      ctx.lineTo(radius * 0.52, radius * 0.05);
      ctx.lineTo(0, radius * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.primaryColor || '#B45309';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.82, radius * 0.12);
      ctx.lineTo(radius * 0.82, radius * 0.12);
      ctx.lineTo(radius * 0.56, radius * 0.48);
      ctx.lineTo(-radius * 0.56, radius * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ufo': {
      ctx.strokeStyle = outline;
      if (p.hasBeam) {
        ctx.fillStyle = p.accentColor ? `${p.accentColor}44` : 'rgba(56, 189, 248, 0.28)';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.35, radius * 0.18);
        ctx.lineTo(-radius * 0.72, radius * 1.15);
        ctx.lineTo(radius * 0.72, radius * 1.15);
        ctx.lineTo(radius * 0.35, radius * 0.18);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.12, radius * 0.4, Math.PI, 0);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.primaryColor || '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(0, radius * 0.04, radius * 0.84, radius * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'cloud': {
      ctx.fillStyle = p.primaryColor || '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-radius * 0.42, radius * 0.08, radius * 0.36, 0, Math.PI * 2);
      ctx.arc(0, -radius * 0.1, radius * 0.48, 0, Math.PI * 2);
      ctx.arc(radius * 0.44, radius * 0.08, radius * 0.36, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'tree': {
      const trunk = p.secondaryColor || '#78350F';
      const leaves = p.primaryColor || (p.style === 'sakura' ? '#F9A8D4' : '#16A34A');
      ctx.strokeStyle = outline;
      ctx.fillStyle = trunk;
      drawRoundedRect(ctx, -radius * 0.14, 0, radius * 0.28, radius * 0.85, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = leaves;
      if (p.style === 'pine') {
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          ctx.moveTo(0, -radius * (0.92 - k * 0.3));
          ctx.lineTo(radius * (0.58 + k * 0.12), -radius * (0.12 - k * 0.3));
          ctx.lineTo(-radius * (0.58 + k * 0.12), -radius * (0.12 - k * 0.3));
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      } else if (p.style === 'palm') {
        for (const ang of [-0.65, -0.25, 0.25, 0.65]) {
          ctx.beginPath();
          ctx.ellipse(
            Math.sin(ang) * radius * 0.45,
            -radius * 0.12 - Math.cos(ang) * radius * 0.2,
            radius * 0.45,
            radius * 0.14,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
          ctx.stroke();
        }
      } else {
        ctx.beginPath();
        ctx.arc(-radius * 0.28, -radius * 0.25, radius * 0.38, 0, Math.PI * 2);
        ctx.arc(radius * 0.28, -radius * 0.25, radius * 0.38, 0, Math.PI * 2);
        ctx.arc(0, -radius * 0.55, radius * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'mountain': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#475569';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.85);
      ctx.lineTo(radius * 0.95, radius * 0.75);
      ctx.lineTo(-radius * 0.95, radius * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (p.snowCap !== false) {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.85);
        ctx.lineTo(radius * 0.34, -radius * 0.28);
        ctx.lineTo(radius * 0.12, -radius * 0.38);
        ctx.lineTo(0, -radius * 0.24);
        ctx.lineTo(-radius * 0.15, -radius * 0.38);
        ctx.lineTo(-radius * 0.34, -radius * 0.28);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'building': {
      const bType = p.buildingType || 'tower';
      ctx.strokeStyle = outline;

      if (bType === 'hospital') {
        ctx.fillStyle = '#F8FAFC';
        drawRoundedRect(ctx, -radius * 0.78, -radius * 0.82, radius * 1.56, radius * 1.68, 6);
        ctx.fill();
        ctx.stroke();

        // Red hospital header strip & cross
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-radius * 0.78, -radius * 0.82, radius * 1.56, radius * 0.22);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-radius * 0.07, -radius * 0.5, radius * 0.14, radius * 0.44);
        ctx.fillRect(-radius * 0.22, -radius * 0.35, radius * 0.44, radius * 0.14);
        ctx.fillStyle = '#EF4444';
        ctx.fillRect(-radius * 0.06, -radius * 0.49, radius * 0.12, radius * 0.42);
        ctx.fillRect(-radius * 0.21, -radius * 0.34, radius * 0.42, radius * 0.12);

        // Windows
        ctx.fillStyle = '#BAE6FD';
        for (const wx of [-radius * 0.56, radius * 0.3]) {
          drawRoundedRect(ctx, wx, -radius * 0.42, radius * 0.26, radius * 0.26, 3);
          ctx.fill();
          ctx.stroke();
          drawRoundedRect(ctx, wx, -radius * 0.04, radius * 0.26, radius * 0.26, 3);
          ctx.fill();
          ctx.stroke();
        }

        // Entrance glass door
        ctx.fillStyle = '#38BDF8';
        drawRoundedRect(ctx, -radius * 0.24, radius * 0.26, radius * 0.48, radius * 0.6, 4);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, radius * 0.26);
        ctx.lineTo(0, radius * 0.86);
        ctx.stroke();
      } else if (bType === 'house' || bType === 'home') {
        ctx.fillStyle = p.primaryColor || '#FEF3C7';
        drawRoundedRect(ctx, -radius * 0.68, -radius * 0.28, radius * 1.36, radius * 1.12, 4);
        ctx.fill();
        ctx.stroke();

        // Roof
        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.84, -radius * 0.26);
        ctx.lineTo(0, -radius * 0.96);
        ctx.lineTo(radius * 0.84, -radius * 0.26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Door & Window
        ctx.fillStyle = '#78350F';
        drawRoundedRect(ctx, -radius * 0.2, radius * 0.22, radius * 0.4, radius * 0.62, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#BAE6FD';
        drawRoundedRect(ctx, radius * 0.28, -radius * 0.04, radius * 0.26, radius * 0.26, 3);
        ctx.fill();
        ctx.stroke();
      } else if (bType === 'temple') {
        ctx.fillStyle = p.primaryColor || '#FED7AA';
        drawRoundedRect(ctx, -radius * 0.65, -radius * 0.15, radius * 1.3, radius * 1.0, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.56, -radius * 0.15);
        ctx.quadraticCurveTo(-radius * 0.25, -radius * 0.92, 0, -radius * 1.08);
        ctx.quadraticCurveTo(radius * 0.25, -radius * 0.92, radius * 0.56, -radius * 0.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#451A03';
        drawRoundedRect(ctx, -radius * 0.22, radius * 0.22, radius * 0.44, radius * 0.62, 8);
        ctx.fill();
        ctx.stroke();
      } else if (bType === 'castle') {
        ctx.fillStyle = p.primaryColor || '#94A3B8';
        drawRoundedRect(ctx, -radius * 0.72, -radius * 0.35, radius * 1.44, radius * 1.2, 4);
        ctx.fill();
        ctx.stroke();
        for (const tx of [-radius * 0.72, radius * 0.42]) {
          ctx.fillStyle = '#64748B';
          drawRoundedRect(ctx, tx, -radius * 0.75, radius * 0.3, radius * 0.45, 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.moveTo(tx - radius * 0.05, -radius * 0.75);
          ctx.lineTo(tx + radius * 0.15, -radius * 1.1);
          ctx.lineTo(tx + radius * 0.35, -radius * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.fillStyle = '#451A03';
        drawRoundedRect(ctx, -radius * 0.24, radius * 0.2, radius * 0.48, radius * 0.65, 12);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = p.primaryColor || '#334155';
        drawRoundedRect(ctx, -radius * 0.65, -radius * 0.88, radius * 1.3, radius * 1.74, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = p.accentColor || '#FDE047';
        const rows = 3;
        const cols = 3;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            drawRoundedRect(
              ctx,
              -radius * 0.44 + c * radius * 0.34,
              -radius * 0.66 + r * radius * 0.32,
              radius * 0.2,
              radius * 0.2,
              2
            );
            ctx.fill();
          }
        }

        // Entrance door
        ctx.fillStyle = '#38BDF8';
        drawRoundedRect(ctx, -radius * 0.22, radius * 0.28, radius * 0.44, radius * 0.58, 4);
        ctx.fill();
        ctx.stroke();
      }

      // Signboard above entrance if signText provided
      if (p.signText) {
        const label = p.signText.toUpperCase();
        ctx.font = `700 ${Math.max(10, Math.round(radius * 0.22))}px "Plus Jakarta Sans", sans-serif`;
        const bw = Math.max(radius * 0.9, ctx.measureText(label).width + radius * 0.35);
        const bh = radius * 0.32;
        ctx.fillStyle = bType === 'hospital' ? '#EF4444' : '#0F172A';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, -bw / 2, -radius * 1.05, bw, bh, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, -radius * 1.05 + bh / 2);
      }
      break;
    }

    case 'planet': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#A855F7';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (p.hasRing !== false) {
        ctx.strokeStyle = p.accentColor || '#FDE047';
        ctx.lineWidth = Math.max(3, radius * 0.12);
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.95, radius * 0.26, -0.32, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }

    case 'flower': {
      ctx.strokeStyle = '#16A34A';
      ctx.lineWidth = Math.max(2.5, radius * 0.1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, radius * 0.85);
      ctx.stroke();

      const petals = 6;
      ctx.fillStyle = p.primaryColor || '#F43F5E';
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW * 0.7;
      for (let i = 0; i < petals; i++) {
        const ang = (i / petals) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * radius * 0.28, Math.sin(ang) * radius * 0.28, radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = p.accentColor || '#FACC15';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'ball': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#F97316';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = p.secondaryColor || '#FFFFFF';
      ctx.lineWidth = Math.max(2, radius * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.52, -0.6, 0.6);
      ctx.stroke();
      break;
    }

    case 'rainbow': {
      const colors = ['#EF4444', '#F97316', '#FACC15', '#22C55E', '#3B82F6', '#A855F7'];
      colors.forEach((c, idx) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = Math.max(3, radius * 0.12);
        ctx.beginPath();
        ctx.arc(0, radius * 0.25, radius * (0.95 - idx * 0.1), Math.PI, 0);
        ctx.stroke();
      });
      break;
    }

    case 'campfire': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = '#78350F';
      drawRoundedRect(ctx, -radius * 0.55, radius * 0.25, radius * 1.1, radius * 0.22, 4);
      ctx.fill();
      ctx.stroke();
      const flicker = 0.88 + Math.sin(state.actionPhase * 7) * 0.18;
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.36, radius * 0.28);
      ctx.quadraticCurveTo(0, -radius * 0.95 * flicker, radius * 0.36, radius * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.2, radius * 0.28);
      ctx.quadraticCurveTo(0, -radius * 0.55 * flicker, radius * 0.2, radius * 0.28);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'kite': {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.55);
      ctx.quadraticCurveTo(-radius * 0.25, radius * 0.9, radius * 0.1, radius * 1.3);
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.65);
      ctx.lineTo(radius * 0.5, 0);
      ctx.lineTo(0, radius * 0.65);
      ctx.lineTo(-radius * 0.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'balloon': {
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.5);
      ctx.quadraticCurveTo(radius * 0.1, radius * 0.85, -radius * 0.05, radius * 1.25);
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#EF4444';
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.44, radius * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'heart': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#F43F5E';
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.55);
      ctx.bezierCurveTo(-radius * 0.9, 0, -radius * 0.65, -radius * 0.75, 0, -radius * 0.25);
      ctx.bezierCurveTo(radius * 0.65, -radius * 0.75, radius * 0.9, 0, 0, radius * 0.55);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'star_burst': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#FACC15';
      const pts = 8;
      ctx.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const r = i % 2 === 0 ? radius * 0.82 : radius * 0.36;
        const a = (i / (pts * 2)) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'speech_bubble': {
      const label = p.text || 'Hello!';
      ctx.font = `700 ${Math.max(12, Math.round(radius * 0.38))}px "Plus Jakarta Sans", sans-serif`;
      const tw = Math.max(radius * 1.4, ctx.measureText(label).width + radius * 0.7);
      const th = radius * 0.88;
      ctx.fillStyle = p.primaryColor || '#FFFFFF';
      ctx.strokeStyle = outline;
      drawRoundedRect(ctx, -tw / 2, -th / 2, tw, th, radius * 0.25);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.secondaryColor || '#0F172A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);
      break;
    }

    case 'title_text': {
      const label = p.text || layer.name;
      ctx.font = `700 ${Math.max(16, Math.round(radius * 0.62))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(3, radius * 0.1);
      ctx.strokeStyle = '#0F172A';
      ctx.strokeText(label, 0, 0);
      ctx.fillStyle = p.primaryColor || '#FFFFFF';
      ctx.fillText(label, 0, 0);
      break;
    }

    case 'chair': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#92400E';
      // Backrest on left (so flipX: true places backrest on right when character sits facing left)
      drawRoundedRect(ctx, -radius * 0.42, -radius * 0.56, radius * 0.16, radius * 0.96, 4);
      ctx.fill();
      ctx.stroke();
      // Seat cushion
      ctx.fillStyle = p.accentColor || '#38BDF8';
      drawRoundedRect(ctx, -radius * 0.36, radius * 0.32, radius * 0.82, radius * 0.16, 4);
      ctx.fill();
      ctx.stroke();
      // Legs
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = Math.max(3, radius * 0.1);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.32, radius * 0.48);
      ctx.lineTo(-radius * 0.32, radius * 0.86);
      ctx.moveTo(radius * 0.38, radius * 0.48);
      ctx.lineTo(radius * 0.38, radius * 0.86);
      ctx.stroke();
      break;
    }

    case 'table': {
      if (p.style === 'lab_clean') {
        // Sleek wide modern clinical laboratory workbench spanning foreground equipment
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW * 0.85;
        // Grounded floor shadow directly beneath cabinet
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        drawRoundedRect(ctx, -radius * 1.84, radius * 0.5, radius * 3.68, radius * 0.09, 4);
        ctx.fill();
        // Cabinet body
        ctx.fillStyle = '#E2E8F0';
        drawRoundedRect(ctx, -radius * 1.8, -radius * 0.02, radius * 3.6, radius * 0.56, 6);
        ctx.fill();
        ctx.stroke();
        // Vertical cabinet dividers & brushed steel handles
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = Math.max(1.5, lineW * 0.45);
        for (const divX of [-radius * 0.9, 0, radius * 0.9]) {
          ctx.beginPath();
          ctx.moveTo(divX, 0);
          ctx.lineTo(divX, radius * 0.52);
          ctx.stroke();
        }
        ctx.fillStyle = '#64748B';
        for (const hx of [-radius * 1.35, -radius * 0.45, radius * 0.45, radius * 1.35]) {
          drawRoundedRect(ctx, hx - radius * 0.12, radius * 0.12, radius * 0.24, radius * 0.04, 2);
          ctx.fill();
        }
        // Crisp white lab countertop + cyan medical trim
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW * 0.85;
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, -radius * 1.9, -radius * 0.14, radius * 3.8, radius * 0.14, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#0EA5E9';
        ctx.fillRect(-radius * 1.86, -radius * 0.04, radius * 3.72, radius * 0.035);
        break;
      }

      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#B45309';
      drawRoundedRect(ctx, -radius * 0.85, -radius * 0.05, radius * 1.7, radius * 0.18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(3, radius * 0.12);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.65, radius * 0.13);
      ctx.lineTo(-radius * 0.65, radius * 0.82);
      ctx.moveTo(radius * 0.65, radius * 0.13);
      ctx.lineTo(radius * 0.65, radius * 0.82);
      ctx.stroke();
      if (p.style === 'lab') {
        ctx.fillStyle = '#EF4444';
        ctx.lineWidth = lineW * 0.7;
        drawRoundedRect(ctx, -radius * 0.3, -radius * 0.36, radius * 0.14, radius * 0.3, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38BDF8';
        drawRoundedRect(ctx, 0, -radius * 0.42, radius * 0.16, radius * 0.36, 3);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'bed': {
      ctx.strokeStyle = outline;
      // Headboard & frame
      ctx.fillStyle = p.secondaryColor || '#64748B';
      drawRoundedRect(ctx, -radius * 0.95, -radius * 0.32, radius * 0.16, radius * 0.92, 3);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, radius * 0.78, radius * 0.02, radius * 0.16, radius * 0.58, 3);
      ctx.fill();
      ctx.stroke();
      // Mattress
      ctx.fillStyle = '#F8FAFC';
      drawRoundedRect(ctx, -radius * 0.82, radius * 0.05, radius * 1.62, radius * 0.32, 4);
      ctx.fill();
      ctx.stroke();
      // Blanket
      ctx.fillStyle = p.primaryColor || '#38BDF8';
      drawRoundedRect(ctx, -radius * 0.25, radius * 0.05, radius * 1.05, radius * 0.32, 4);
      ctx.fill();
      ctx.stroke();
      // Pillow
      ctx.fillStyle = '#E2E8F0';
      drawRoundedRect(ctx, -radius * 0.76, -radius * 0.08, radius * 0.38, radius * 0.15, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'sofa': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#EF4444';
      drawRoundedRect(ctx, -radius * 0.88, -radius * 0.25, radius * 1.76, radius * 0.68, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.accentColor || '#DC2626';
      drawRoundedRect(ctx, -radius * 0.95, radius * 0.02, radius * 0.24, radius * 0.46, 5);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, radius * 0.71, radius * 0.02, radius * 0.24, radius * 0.46, 5);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bench': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#B45309';
      drawRoundedRect(ctx, -radius * 0.9, -radius * 0.2, radius * 1.8, radius * 0.24, 3);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -radius * 0.95, radius * 0.12, radius * 1.9, radius * 0.2, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-radius * 0.72, radius * 0.32, radius * 0.14, radius * 0.4);
      ctx.fillRect(radius * 0.58, radius * 0.32, radius * 0.14, radius * 0.4);
      break;
    }

    case 'tv_screen': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, -radius * 0.85, -radius * 0.55, radius * 1.7, radius * 1.0, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = p.style === 'board' ? '#14532D' : '#38BDF8';
      drawRoundedRect(ctx, -radius * 0.74, -radius * 0.44, radius * 1.48, radius * 0.78, 3);
      ctx.fill();
      if (p.text) {
        ctx.font = `700 ${Math.max(10, Math.round(radius * 0.22))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.text.slice(0, 14), 0, -radius * 0.05);
      }
      break;
    }

    case 'lamp': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = '#334155';
      ctx.fillRect(-radius * 0.06, -radius * 0.35, radius * 0.12, radius * 1.15);
      ctx.fillStyle = p.primaryColor || '#FDE047';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.36, -radius * 0.25);
      ctx.lineTo(-radius * 0.2, -radius * 0.75);
      ctx.lineTo(radius * 0.2, -radius * 0.75);
      ctx.lineTo(radius * 0.36, -radius * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bucket': {
      const col = p.primaryColor || '#3B82F6';
      const liquidCol = p.liquidColor || '#38BDF8';
      const fill = p.animatedFill
        ? Math.min(0.95, 0.12 + state.normalizedTime * 0.83)
        : (p.fillLevel ?? 0.72);

      // Wire handle arching above bucket
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = Math.max(2, radius * 0.07);
      ctx.beginPath();
      ctx.arc(0, -radius * 0.35, radius * 0.6, Math.PI, 0);
      ctx.stroke();

      // Trapezoid bucket interior shadow
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.62, -radius * 0.38);
      ctx.lineTo(radius * 0.62, -radius * 0.38);
      ctx.lineTo(radius * 0.44, radius * 0.66);
      ctx.lineTo(-radius * 0.44, radius * 0.66);
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      ctx.stroke();

      // Liquid level rising inside clipped front cut-away window/rim so filling is unmistakably visible!
      const topY = -radius * 0.38;
      const botY = radius * 0.62;
      const liquidTop = botY - (botY - topY) * fill;
      const wave = Math.sin(state.actionPhase * 4) * radius * 0.03;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-radius * 0.56, -radius * 0.32);
      ctx.lineTo(radius * 0.56, -radius * 0.32);
      ctx.lineTo(radius * 0.4, radius * 0.6);
      ctx.lineTo(-radius * 0.4, radius * 0.6);
      ctx.closePath();
      ctx.clip();

      ctx.fillStyle = liquidCol;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.65, liquidTop + wave);
      ctx.quadraticCurveTo(0, liquidTop - wave * 2, radius * 0.65, liquidTop + wave);
      ctx.lineTo(radius * 0.65, botY + 10);
      ctx.lineTo(-radius * 0.65, botY + 10);
      ctx.closePath();
      ctx.fill();

      // Water surface highlight
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.ellipse(0, liquidTop, radius * 0.48, radius * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Top bucket rim
      ctx.fillStyle = p.accentColor || '#1D4ED8';
      ctx.strokeStyle = outline;
      drawRoundedRect(ctx, -radius * 0.68, -radius * 0.44, radius * 1.36, radius * 0.14, 4);
      ctx.fill();
      ctx.stroke();

      // Overflow splash droplets when nearly full
      if (fill > 0.78) {
        ctx.fillStyle = liquidCol;
        const splashY = Math.abs(Math.sin(state.actionPhase * 5)) * radius * 0.16;
        ctx.beginPath();
        ctx.arc(-radius * 0.52, -radius * 0.5 - splashY, radius * 0.07, 0, Math.PI * 2);
        ctx.arc(radius * 0.48, -radius * 0.52 - splashY * 0.8, radius * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'container': {
      const style = p.style || 'pot';
      const col = p.primaryColor || '#D97706';
      const liquidCol = p.liquidColor || '#38BDF8';
      const fill = p.animatedFill
        ? Math.min(0.95, 0.15 + state.normalizedTime * 0.8)
        : (p.fillLevel ?? 0.65);

      ctx.strokeStyle = outline;
      if (style === 'glass' || style === 'cup') {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.6)';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.42, -radius * 0.52);
        ctx.lineTo(radius * 0.42, -radius * 0.52);
        ctx.lineTo(radius * 0.3, radius * 0.58);
        ctx.lineTo(-radius * 0.3, radius * 0.58);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const liqH = radius * 1.0 * fill;
        ctx.fillStyle = liquidCol;
        drawRoundedRect(ctx, -radius * 0.28, radius * 0.54 - liqH, radius * 0.56, liqH, 4);
        ctx.fill();
      } else if (style === 'tub' || style === 'tank') {
        ctx.fillStyle = col;
        drawRoundedRect(ctx, -radius * 0.85, -radius * 0.28, radius * 1.7, radius * 0.86, 12);
        ctx.fill();
        ctx.stroke();
        const liqTop = radius * 0.52 - radius * 0.72 * fill;
        ctx.fillStyle = liquidCol;
        drawRoundedRect(ctx, -radius * 0.76, liqTop, radius * 1.52, radius * 0.54 - liqTop, 8);
        ctx.fill();
      } else if (style === 'box' || style === 'basket') {
        ctx.fillStyle = col;
        drawRoundedRect(ctx, -radius * 0.62, -radius * 0.35, radius * 1.24, radius * 0.88, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.accentColor || '#FACC15';
        ctx.fillRect(-radius * 0.08, -radius * 0.35, radius * 0.16, radius * 0.88);
      } else {
        // Clay pot / matka / bowl
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.12, radius * 0.62, radius * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = p.accentColor || '#92400E';
        drawRoundedRect(ctx, -radius * 0.38, -radius * 0.44, radius * 0.76, radius * 0.18, 4);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'clock': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#3B82F6';
      ctx.lineWidth = Math.max(3, radius * 0.1);
      ctx.stroke();

      // Hands
      const secAngle = state.actionPhase * 1.2;
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = Math.max(2, radius * 0.07);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(secAngle * 0.25) * radius * 0.34, Math.sin(secAngle * 0.25) * radius * 0.34);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(secAngle) * radius * 0.48, Math.sin(secAngle) * radius * 0.48);
      ctx.stroke();
      break;
    }

    case 'fan': {
      ctx.strokeStyle = outline;
      ctx.save();
      ctx.rotate(state.actionPhase * 3.5);
      ctx.fillStyle = p.primaryColor || '#38BDF8';
      for (let i = 0; i < 3; i++) {
        ctx.rotate((Math.PI * 2) / 3);
        drawRoundedRect(ctx, -radius * 0.1, -radius * 0.72, radius * 0.2, radius * 0.6, 6);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'food_item': {
      const style = p.style || 'cake';
      ctx.strokeStyle = outline;
      if (style === 'cake') {
        ctx.fillStyle = '#FDE68A';
        drawRoundedRect(ctx, -radius * 0.6, -radius * 0.15, radius * 1.2, radius * 0.65, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#F472B6';
        drawRoundedRect(ctx, -radius * 0.62, -radius * 0.22, radius * 1.24, radius * 0.22, 5);
        ctx.fill();
        ctx.stroke();
        // Candle + flame
        ctx.fillStyle = '#38BDF8';
        ctx.fillRect(-radius * 0.05, -radius * 0.56, radius * 0.1, radius * 0.34);
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.arc(0, -radius * 0.66, radius * 0.1, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === 'tea') {
        ctx.fillStyle = '#F8FAFC';
        drawRoundedRect(ctx, -radius * 0.42, -radius * 0.22, radius * 0.84, radius * 0.66, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400E';
        ctx.fillRect(-radius * 0.34, -radius * 0.16, radius * 0.68, radius * 0.16);
      } else {
        // Plate + pizza/food
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.22, radius * 0.72, radius * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FACC15';
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.35);
        ctx.lineTo(radius * 0.45, radius * 0.22);
        ctx.lineTo(-radius * 0.45, radius * 0.22);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'music_note': {
      ctx.fillStyle = p.primaryColor || '#EC4899';
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.ellipse(-radius * 0.18, radius * 0.28, radius * 0.2, radius * 0.14, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = Math.max(3, radius * 0.11);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.02, radius * 0.24);
      ctx.lineTo(-radius * 0.02, -radius * 0.48);
      ctx.lineTo(radius * 0.36, -radius * 0.34);
      ctx.stroke();
      break;
    }

    case 'weather_bolt': {
      ctx.fillStyle = p.primaryColor || '#FACC15';
      ctx.strokeStyle = outline;
      ctx.beginPath();
      ctx.moveTo(radius * 0.12, -radius * 0.75);
      ctx.lineTo(-radius * 0.32, radius * 0.02);
      ctx.lineTo(0, radius * 0.02);
      ctx.lineTo(-radius * 0.18, radius * 0.75);
      ctx.lineTo(radius * 0.34, -radius * 0.08);
      ctx.lineTo(0, -radius * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'trophy': {
      ctx.strokeStyle = outline;
      // Handles
      ctx.lineWidth = Math.max(2.5, radius * 0.09);
      ctx.beginPath();
      ctx.arc(-radius * 0.36, -radius * 0.2, radius * 0.22, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(radius * 0.36, -radius * 0.2, radius * 0.22, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();

      ctx.lineWidth = lineW;
      // Base
      ctx.fillStyle = p.accentColor || '#B45309';
      drawRoundedRect(ctx, -radius * 0.34, radius * 0.44, radius * 0.68, radius * 0.24, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-radius * 0.1, radius * 0.18, radius * 0.2, radius * 0.28);

      // Cup bowl
      ctx.fillStyle = p.primaryColor || '#FACC15';
      ctx.beginPath();
      ctx.moveTo(-radius * 0.42, -radius * 0.48);
      ctx.lineTo(radius * 0.42, -radius * 0.48);
      ctx.quadraticCurveTo(radius * 0.32, radius * 0.22, 0, radius * 0.22);
      ctx.quadraticCurveTo(-radius * 0.32, radius * 0.22, -radius * 0.42, -radius * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'treasure_chest': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#92400E';
      drawRoundedRect(ctx, -radius * 0.65, -radius * 0.15, radius * 1.3, radius * 0.72, 6);
      ctx.fill();
      ctx.stroke();
      // Open gold lid
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(0, -radius * 0.16, radius * 0.64, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Gold coins glow & bands
      ctx.fillStyle = p.accentColor || '#FACC15';
      for (const gx of [-radius * 0.3, 0, radius * 0.3]) {
        ctx.beginPath();
        ctx.arc(gx, -radius * 0.14, radius * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      drawRoundedRect(ctx, -radius * 0.12, -radius * 0.08, radius * 0.24, radius * 0.3, 3);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'portal': {
      const outer = p.primaryColor || '#A855F7';
      const inner = p.accentColor || '#38BDF8';
      const pulse = 0.94 + Math.sin(state.actionPhase * 4) * 0.08;
      ctx.save();
      ctx.fillStyle = `${outer}44`;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.56 * pulse, radius * 0.88 * pulse, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = outer;
      ctx.lineWidth = Math.max(3, radius * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.48 * pulse, radius * 0.78 * pulse, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = inner;
      ctx.lineWidth = Math.max(2, radius * 0.08);
      ctx.rotate(state.actionPhase * 1.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * 0.28, radius * 0.52, 0, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'explosion': {
      const pts = 10;
      ctx.fillStyle = p.primaryColor || '#F97316';
      ctx.strokeStyle = outline;
      ctx.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const rad = i % 2 === 0 ? radius * 0.92 : radius * 0.44;
        const a = (i / (pts * 2)) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.accentColor || '#FDE047';
      ctx.beginPath();
      for (let i = 0; i < pts * 2; i++) {
        const rad = i % 2 === 0 ? radius * 0.52 : radius * 0.24;
        const a = (i / (pts * 2)) * Math.PI * 2 + 0.18;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'traffic_light': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = '#334155';
      ctx.fillRect(-radius * 0.08, 0, radius * 0.16, radius * 0.95);
      ctx.fillStyle = p.primaryColor || '#1E293B';
      drawRoundedRect(ctx, -radius * 0.28, -radius * 0.78, radius * 0.56, radius * 0.95, 6);
      ctx.fill();
      ctx.stroke();

      const activeIdx = Math.floor((state.normalizedTime * 3) % 3);
      const bulbs = [
        { y: -radius * 0.56, col: '#EF4444', idx: 0 },
        { y: -radius * 0.3, col: '#FACC15', idx: 1 },
        { y: -radius * 0.04, col: '#22C55E', idx: 2 },
      ];
      for (const b of bulbs) {
        ctx.fillStyle = activeIdx === b.idx ? b.col : '#0F172A';
        ctx.beginPath();
        ctx.arc(0, b.y, radius * 0.11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'tent': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#F97316';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.68);
      ctx.lineTo(radius * 0.85, radius * 0.58);
      ctx.lineTo(-radius * 0.85, radius * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.accentColor || '#FDE047';
      ctx.beginPath();
      ctx.moveTo(0, -radius * 0.05);
      ctx.lineTo(radius * 0.28, radius * 0.58);
      ctx.lineTo(-radius * 0.28, radius * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'bridge': {
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#92400E';
      ctx.beginPath();
      ctx.moveTo(-radius * 1.15, radius * 0.22);
      ctx.quadraticCurveTo(0, -radius * 0.45, radius * 1.15, radius * 0.22);
      ctx.lineTo(radius * 1.15, radius * 0.45);
      ctx.quadraticCurveTo(0, -radius * 0.18, -radius * 1.15, radius * 0.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'microscope': {
      const bodyCol = p.primaryColor || '#F8FAFC';
      const accentCol = p.accentColor || '#0EA5E9';
      const focusBob = Math.sin(state.actionPhase * 1.6) * radius * 0.025;
      const beamAlpha = 0.25 + 0.18 * Math.sin(state.actionPhase * 2.5);

      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW * 0.85;

      // Base foot
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -radius * 0.56, radius * 0.48, radius * 1.12, radius * 0.22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentCol;
      drawRoundedRect(ctx, -radius * 0.46, radius * 0.44, radius * 0.92, radius * 0.06, 3);
      ctx.fill();

      // Illuminator light beam under stage
      const beamGrad = ctx.createLinearGradient(-radius * 0.1, radius * 0.44, -radius * 0.1, radius * 0.14);
      beamGrad.addColorStop(0, `rgba(56, 189, 248, ${(beamAlpha + 0.2).toFixed(2)})`);
      beamGrad.addColorStop(1, `rgba(56, 189, 248, ${(beamAlpha * 0.4).toFixed(2)})`);
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.22, radius * 0.44);
      ctx.lineTo(radius * 0.02, radius * 0.44);
      ctx.lineTo(-radius * 0.04, radius * 0.16);
      ctx.lineTo(-radius * 0.16, radius * 0.16);
      ctx.closePath();
      ctx.fill();

      // Specimen stage & glowing glass slide
      ctx.fillStyle = '#1E293B';
      drawRoundedRect(ctx, -radius * 0.44, radius * 0.1, radius * 0.72, radius * 0.09, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#BAE6FD';
      drawRoundedRect(ctx, -radius * 0.34, radius * 0.05, radius * 0.48, radius * 0.05, 2);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-radius * 0.1, radius * 0.075, radius * 0.04, 0, Math.PI * 2);
      ctx.fill();

      // Curved C-arm
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(radius * 0.2, radius * 0.48);
      ctx.quadraticCurveTo(radius * 0.56, radius * 0.15, radius * 0.34, -radius * 0.42);
      ctx.lineTo(radius * 0.12, -radius * 0.42);
      ctx.quadraticCurveTo(radius * 0.34, radius * 0.06, radius * 0.02, radius * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Coarse focus dial on arm
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(radius * 0.34, radius * 0.06, radius * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentCol;
      ctx.beginPath();
      ctx.arc(radius * 0.34, radius * 0.06, radius * 0.045, 0, Math.PI * 2);
      ctx.fill();

      // Optical head + eyepiece + objective lenses (slight focus travel)
      ctx.save();
      ctx.translate(0, focusBob);
      ctx.fillStyle = bodyCol;
      drawRoundedRect(ctx, -radius * 0.26, -radius * 0.56, radius * 0.48, radius * 0.26, 6);
      ctx.fill();
      ctx.stroke();

      // Angled eyepiece
      ctx.save();
      ctx.translate(-radius * 0.14, -radius * 0.56);
      ctx.rotate(-0.36);
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -radius * 0.09, -radius * 0.32, radius * 0.18, radius * 0.34, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, -radius * 0.11, -radius * 0.36, radius * 0.22, radius * 0.08, 3);
      ctx.fill();
      ctx.restore();

      // Objective nosepiece & lenses
      ctx.fillStyle = '#64748B';
      drawRoundedRect(ctx, -radius * 0.22, -radius * 0.3, radius * 0.26, radius * 0.11, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      drawRoundedRect(ctx, -radius * 0.15, -radius * 0.2, radius * 0.11, radius * 0.2, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = accentCol;
      drawRoundedRect(ctx, -radius * 0.01, -radius * 0.21, radius * 0.09, radius * 0.15, 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'test_tube_rack': {
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW * 0.8;

      const tubeColors = ['#EF4444', '#F59E0B', '#0EA5E9', '#10B981'];
      const fillHeights = [0.64, 0.52, 0.72, 0.58];
      const tubeXs = [-radius * 0.51, -radius * 0.17, radius * 0.17, radius * 0.51];

      // Rack base & pillars
      ctx.fillStyle = '#475569';
      drawRoundedRect(ctx, -radius * 0.82, radius * 0.52, radius * 1.64, radius * 0.16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748B';
      drawRoundedRect(ctx, -radius * 0.76, -radius * 0.08, radius * 0.1, radius * 0.62, 3);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, radius * 0.66, -radius * 0.08, radius * 0.1, radius * 0.62, 3);
      ctx.fill();
      ctx.stroke();

      // 4 glass test tubes with liquid & rising micro-bubbles
      tubeXs.forEach((tx, idx) => {
        const w = radius * 0.2;
        const topY = -radius * 0.58;
        const botY = radius * 0.48;
        const liqH = (botY - topY) * fillHeights[idx];
        const liqTop = botY - liqH;
        const wave = Math.sin(state.actionPhase * 2.8 + idx * 1.3) * radius * 0.02;

        // Glass tube body
        ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
        drawRoundedRect(ctx, tx - w / 2, topY, w, botY - topY, w * 0.48);
        ctx.fill();
        ctx.stroke();

        // Colored sample liquid inside
        ctx.save();
        drawRoundedRect(ctx, tx - w / 2 + 1.5, topY + 2, w - 3, botY - topY - 4, w * 0.42);
        ctx.clip();
        ctx.fillStyle = tubeColors[idx];
        ctx.beginPath();
        ctx.moveTo(tx - w, liqTop + wave);
        ctx.quadraticCurveTo(tx, liqTop - wave, tx + w, liqTop + wave);
        ctx.lineTo(tx + w, botY + 6);
        ctx.lineTo(tx - w, botY + 6);
        ctx.closePath();
        ctx.fill();

        // Rising animated micro-bubble
        const bProg = ((state.normalizedTime * 1.6 + idx * 0.27) % 1);
        const by = botY - 4 - bProg * (liqH - 6);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.beginPath();
        ctx.arc(tx + Math.sin(bProg * 8 + idx) * w * 0.16, by, Math.max(1.8, w * 0.12), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Glass top rim & vertical specular highlight
        ctx.fillStyle = '#FFFFFF';
        drawRoundedRect(ctx, tx - w * 0.62, topY - radius * 0.04, w * 1.24, radius * 0.07, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.fillRect(tx - w * 0.26, topY + radius * 0.08, w * 0.15, (botY - topY) * 0.72);
      });

      // Top rack rail across tubes
      ctx.fillStyle = '#0EA5E9';
      drawRoundedRect(ctx, -radius * 0.82, -radius * 0.12, radius * 1.64, radius * 0.11, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }

    case 'digital_report': {
      const mW = radius * 1.72;
      const mH = radius * 1.16;
      const left = -mW / 2;
      const top = -mH / 2 - radius * 0.08;

      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW * 0.85;

      // Monitor stand & base
      ctx.fillStyle = '#475569';
      ctx.fillRect(-radius * 0.1, top + mH - 2, radius * 0.2, radius * 0.26);
      ctx.strokeRect(-radius * 0.1, top + mH - 2, radius * 0.2, radius * 0.26);
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, -radius * 0.42, top + mH + radius * 0.2, radius * 0.84, radius * 0.1, 4);
      ctx.fill();
      ctx.stroke();

      // Sleek dark bezel
      ctx.fillStyle = p.primaryColor || '#0F172A';
      drawRoundedRect(ctx, left, top, mW, mH, 10);
      ctx.fill();
      ctx.stroke();

      // Crisp screen display
      const pad = radius * 0.1;
      const sX = left + pad;
      const sY = top + pad;
      const sW = mW - pad * 2;
      const sH = mH - pad * 2;
      ctx.fillStyle = '#F8FAFC';
      drawRoundedRect(ctx, sX, sY, sW, sH, 6);
      ctx.fill();

      // Clinical report header bar
      ctx.fillStyle = '#0EA5E9';
      drawRoundedRect(ctx, sX, sY, sW, sH * 0.2, 5);
      ctx.fill();
      ctx.font = `700 ${Math.max(8, Math.round(radius * 0.14))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('LAB REPORT', sX + sW * 0.07, sY + sH * 0.105);

      // Live pulsing green status dot
      const pulse = 0.65 + 0.35 * Math.sin(state.actionPhase * 3);
      ctx.fillStyle = `rgba(16, 185, 129, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sX + sW * 0.89, sY + sH * 0.105, Math.max(3, radius * 0.055), 0, Math.PI * 2);
      ctx.fill();

      // Left diagnostic card: dark ECG graph + animated scan sweep
      const ecgX = sX + sW * 0.06;
      const ecgY = sY + sH * 0.27;
      const ecgW = sW * 0.48;
      const ecgH = sH * 0.36;
      ctx.fillStyle = '#0F172A';
      drawRoundedRect(ctx, ecgX, ecgY, ecgW, ecgH, 4);
      ctx.fill();

      ctx.save();
      drawRoundedRect(ctx, ecgX, ecgY, ecgW, ecgH, 4);
      ctx.clip();
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = Math.max(1.8, radius * 0.032);
      ctx.beginPath();
      const scroll = (state.normalizedTime * 1.8) % 1;
      for (let i = 0; i <= 24; i++) {
        const px = ecgX + (i / 24) * ecgW;
        const phasePos = ((i / 24) + scroll) % 1;
        let spike = 0;
        if (phasePos > 0.38 && phasePos < 0.46) spike = -0.35;
        else if (phasePos >= 0.46 && phasePos < 0.52) spike = 0.25;
        else if (phasePos >= 0.52 && phasePos < 0.58) spike = -0.15;
        const py = ecgY + ecgH * 0.55 + spike * ecgH;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      // Moving vertical scanner beam
      const scanX = ecgX + ((state.normalizedTime * 1.4) % 1) * ecgW;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(scanX - 3, ecgY, 6, ecgH);
      ctx.restore();

      // Bottom left 3 biomarker bars
      const barColors = ['#0EA5E9', '#10B981', '#6366F1'];
      const barTargets = [0.78, 0.9, 0.65];
      barTargets.forEach((tVal, bIdx) => {
        const by = sY + sH * (0.69 + bIdx * 0.095);
        const bw = sW * 0.48;
        ctx.fillStyle = '#E2E8F0';
        drawRoundedRect(ctx, ecgX, by, bw, sH * 0.055, 2);
        ctx.fill();
        const animW = bw * tVal * Math.min(1, 0.4 + state.normalizedTime * 0.9);
        ctx.fillStyle = barColors[bIdx];
        drawRoundedRect(ctx, ecgX, by, animW, sH * 0.055, 2);
        ctx.fill();
      });

      // Right column: Clean result badge & test rows
      const rX = sX + sW * 0.59;
      const rW = sW * 0.35;
      ctx.fillStyle = '#ECFDF5';
      ctx.strokeStyle = '#10B981';
      ctx.lineWidth = 1.5;
      drawRoundedRect(ctx, rX, ecgY, rW, sH * 0.36, 5);
      ctx.fill();
      ctx.stroke();
      ctx.font = `800 ${Math.max(8, Math.round(radius * 0.14))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#047857';
      ctx.textAlign = 'center';
      ctx.fillText('NORMAL', rX + rW / 2, ecgY + sH * 0.14);
      ctx.font = `700 ${Math.max(9, Math.round(radius * 0.18))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#10B981';
      ctx.fillText('✓ 98%', rX + rW / 2, ecgY + sH * 0.27);

      // Summary lines under NORMAL card
      ctx.fillStyle = '#CBD5E1';
      for (let row = 0; row < 3; row++) {
        drawRoundedRect(ctx, rX, sY + sH * (0.69 + row * 0.095), rW * (row === 2 ? 0.72 : 1), sH * 0.055, 2);
        ctx.fill();
      }
      break;
    }

    case 'prop_badge': {
      const label = (p.text || p.signText || layer.name).toUpperCase();
      ctx.strokeStyle = outline;
      ctx.fillStyle = p.primaryColor || '#FF5A36';
      drawRoundedRect(ctx, -radius * 0.78, -radius * 0.38, radius * 1.56, radius * 0.76, radius * 0.26);
      ctx.fill();
      ctx.stroke();
      ctx.font = `700 ${Math.max(10, Math.round(radius * 0.24))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.slice(0, 14), 0, 0);
      break;
    }

    case 'custom_shape': {
      const shapes = p.customShapes || [];
      const s = radius / 50;
      for (const item of shapes) {
        ctx.save();
        if (typeof item.opacity === 'number') {
          ctx.globalAlpha *= Math.max(0, Math.min(1, item.opacity));
        }
        const cxPx = (item.cx ?? 0) * s;
        const cyPx = (item.cy ?? 0) * s;
        if (item.rotation) {
          ctx.translate(cxPx, cyPx);
          ctx.rotate((item.rotation * Math.PI) / 180);
          ctx.translate(-cxPx, -cyPx);
        }

        const hasFill = item.fill && item.fill !== 'none' && item.fill !== 'transparent';
        ctx.fillStyle = hasFill ? item.fill! : p.primaryColor || '#FF5A36';
        ctx.strokeStyle = item.stroke || outline;
        ctx.lineWidth = (item.strokeWidth ?? 2) * Math.max(0.75, s);
        ctx.lineCap = item.lineCap || 'round';
        ctx.lineJoin = 'round';

        if (item.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(cxPx, cyPx, (item.r ?? 25) * s, 0, Math.PI * 2);
          if (hasFill) ctx.fill();
          if (item.stroke) ctx.stroke();
        } else if (item.shape === 'rect') {
          const rw = (item.w ?? 40) * s;
          const rh = (item.h ?? 40) * s;
          const cr = (item.cornerRadius ?? 4) * s;
          drawRoundedRect(ctx, cxPx - rw / 2, cyPx - rh / 2, rw, rh, cr);
          if (hasFill) ctx.fill();
          if (item.stroke) ctx.stroke();
        } else if (item.shape === 'ellipse') {
          ctx.beginPath();
          ctx.ellipse(
            cxPx,
            cyPx,
            Math.max(1, (item.rx ?? 30) * s),
            Math.max(1, (item.ry ?? 20) * s),
            0,
            0,
            Math.PI * 2
          );
          if (hasFill) ctx.fill();
          if (item.stroke) ctx.stroke();
        } else if (item.shape === 'line') {
          ctx.beginPath();
          ctx.moveTo((item.x1 ?? 0) * s, (item.y1 ?? 0) * s);
          ctx.lineTo((item.x2 ?? 0) * s, (item.y2 ?? 0) * s);
          ctx.stroke();
        } else if (item.shape === 'arc') {
          ctx.beginPath();
          const startA = ((item.startAngle ?? 0) * Math.PI) / 180;
          const endA = ((item.endAngle ?? 180) * Math.PI) / 180;
          if (item.rx && item.ry) {
            ctx.ellipse(cxPx, cyPx, Math.max(1, item.rx * s), Math.max(1, item.ry * s), 0, startA, endA);
          } else {
            ctx.arc(cxPx, cyPx, Math.max(1, (item.r ?? 20) * s), startA, endA);
          }
          if (hasFill) ctx.fill();
          if (item.stroke || !hasFill) ctx.stroke();
        } else if ((item.shape === 'polygon' || item.shape === 'triangle') && item.points?.length) {
          ctx.beginPath();
          item.points.forEach((pt, idx) => {
            const px = (pt[0] ?? 0) * s;
            const py = (pt[1] ?? 0) * s;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          if (hasFill) ctx.fill();
          if (item.stroke) ctx.stroke();
        }
        ctx.restore();
      }
      break;
    }
  }
}

function renderSingleShot(
  ctx: CanvasRenderingContext2D,
  shot: StoryShot,
  normalizedTime: number,
  width: number,
  height: number,
  selectedLayerId: string | null | undefined,
  isSpeaking: boolean,
  speechClock: number
) {
  const t = Math.min(1, Math.max(0, normalizedTime));
  const duration = Math.max(1, shot.duration || 4);
  const elapsed = t * duration;

  const shotAsScene = {
    environment: shot.environment,
    camera: shot.camera,
    layers: shot.layers,
    duration,
  } as AnimationScene;

  ctx.save();

  const cam = shot.camera;
  const zoom = lerp(cam.zoomStart, cam.zoomEnd, applyEasing(t, 'easeInOut'));
  const panX = lerp(cam.panXStart, cam.panXEnd, applyEasing(t, 'easeInOut'));
  const panY = lerp(cam.panYStart, cam.panYEnd, applyEasing(t, 'easeInOut'));
  const shakeX = cam.shake > 0 ? Math.sin(elapsed * 45) * cam.shake * 8 : 0;
  const shakeY = cam.shake > 0 ? Math.cos(elapsed * 52) * cam.shake * 8 : 0;

  ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2 - (panX / 100) * width, -height / 2 - (panY / 100) * height);

  drawEnvironment(ctx, shotAsScene, width, height, elapsed);

  const sortedLayers = [...shot.layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const minDim = Math.min(width, height);
  let assignedSpeaker = false;

  for (const layer of sortedLayers) {
    const state = evaluateLayerState(layer, t, duration);
    if (state.opacity <= 0.01) continue;

    if (
      isSpeaking &&
      !assignedSpeaker &&
      (layer.kind === 'character_human' || layer.kind === 'animal')
    ) {
      state.isSpeaking = true;
      state.speechClock = speechClock;
      assignedSpeaker = true;
    }

    drawTrailEffect(ctx, layer, t, duration, width, height);

    const px = (state.x / 100) * width;
    const py = (state.y / 100) * height;
    const radius = (layer.size / 100) * minDim * 0.6;

    // Grounded elliptical shadow beneath characters, animals, vehicles & props
    const hasGroundShadow =
      ['character_human', 'animal', 'car', 'bus', 'train', 'bicycle', 'robot', 'bucket', 'container', 'chair', 'table', 'bed', 'sofa', 'bench'].includes(layer.kind) &&
      layer.props.style !== 'lab_clean' &&
      layer.props.pose !== 'sleeping' &&
      layer.props.species !== 'bird' &&
      layer.props.species !== 'butterfly' &&
      layer.props.species !== 'dragon' &&
      layer.props.species !== 'fish';

    if (hasGroundShadow) {
      const liftRatio = Math.min(1, Math.max(0, -(state.groundOffsetY ?? 0) / 14));
      const shadowScale = (1 - liftRatio * 0.45) * Math.max(0.4, state.scaleX);
      const baseY = ((state.y - (state.groundOffsetY ?? 0)) / 100) * height + radius * (layer.kind === 'car' || layer.kind === 'bus' || layer.kind === 'train' ? 0.62 : 0.88);
      ctx.save();
      ctx.globalAlpha = state.opacity * (0.28 - liftRatio * 0.14);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(px, baseY, radius * 0.56 * shadowScale, radius * 0.13 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = state.opacity;
    ctx.translate(px, py);
    ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.scale((layer.flipX ? -1 : 1) * state.scaleX, state.scaleY);

    drawLayerGraphic(ctx, layer, radius, state);

    if (selectedLayerId && selectedLayerId === layer.id) {
      ctx.save();
      ctx.scale(layer.flipX ? -1 : 1, 1);
      ctx.strokeStyle = '#FF5A36';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      const box = radius * 1.15;
      ctx.strokeRect(-box, -box, box * 2, box * 2);
      ctx.restore();
    }

    ctx.restore();
  }

  drawAtmosphere(ctx, shotAsScene, width, height, elapsed);
  ctx.restore();
}

function applyVisualStyleOverlay(
  ctx: CanvasRenderingContext2D,
  style: VisualStyle | undefined,
  width: number,
  height: number
) {
  if (!style || style === 'cartoon') return;

  ctx.save();
  if (style === 'anime') {
    const bloom = ctx.createRadialGradient(width * 0.5, height * 0.28, 10, width * 0.5, height * 0.5, width * 0.75);
    bloom.addColorStop(0, 'rgba(253, 186, 116, 0.14)');
    bloom.addColorStop(1, 'rgba(76, 29, 149, 0.18)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, width, height);
  } else if (style === 'neon') {
    const glow = ctx.createLinearGradient(0, 0, width, height);
    glow.addColorStop(0, 'rgba(236, 72, 153, 0.14)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  } else if (style === 'vintage') {
    ctx.fillStyle = 'rgba(180, 120, 45, 0.22)';
    ctx.fillRect(0, 0, width, height);
  } else if (style === 'storybook') {
    ctx.fillStyle = 'rgba(254, 243, 199, 0.12)';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = Math.max(8, Math.round(Math.min(width, height) * 0.02));
    ctx.strokeRect(0, 0, width, height);
  }

  // Vignette for cinematic, vintage, neon, anime
  if (style === 'cinematic' || style === 'vintage' || style === 'neon') {
    const vig = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.3,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, style === 'cinematic' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.3)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  // Widescreen letterbox bars for cinematic style
  if (style === 'cinematic') {
    const barH = Math.round(height * 0.085);
    ctx.fillStyle = '#05070B';
    ctx.fillRect(0, 0, width, barH);
    ctx.fillRect(0, height - barH, width, barH);
  }
  ctx.restore();
}

function renderTitleHookOverlay(
  ctx: CanvasRenderingContext2D,
  title: string,
  totalElapsedSec: number,
  width: number,
  height: number
) {
  if (!title.trim() || totalElapsedSec > 2.2) return;
  const alpha =
    totalElapsedSec < 0.35
      ? totalElapsedSec / 0.35
      : totalElapsedSec > 1.7
        ? Math.max(0, 1 - (totalElapsedSec - 1.7) / 0.5)
        : 1;
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const fontSize = Math.max(18, Math.round(Math.min(width, height) * 0.052));
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const displayTitle = title.trim().slice(0, 36);
  const textW = ctx.measureText(displayTitle).width;
  const boxW = Math.min(width * 0.88, textW + fontSize * 1.6);
  const boxH = fontSize * 1.9;
  const bx = (width - boxW) / 2;
  const by = height * 0.14;

  ctx.fillStyle = 'rgba(11, 13, 18, 0.72)';
  ctx.strokeStyle = 'rgba(255, 90, 54, 0.85)';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, bx, by, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(displayTitle, width / 2, by + boxH / 2);
  ctx.restore();
}

export function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  scene: AnimationScene,
  normalizedTime: number,
  width: number,
  height: number,
  selectedLayerId?: string | null
) {
  const frame = resolveStoryboardFrame(scene, normalizedTime);
  const activeVoice = frame.currShot.voiceover ?? scene.voiceover;
  const activeSubtitle = getActiveSubtitleText(activeVoice, frame.currElapsedSec);
  const isSpeaking = Boolean(
    activeVoice?.enabled && activeVoice.text.trim() && activeSubtitle !== null
  );

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  if (frame.prevShot && frame.transitionType !== 'cut' && frame.transitionProgress < 1) {
    const p = applyEasing(frame.transitionProgress, 'easeInOut');
    if (frame.transitionType === 'slide') {
      ctx.save();
      ctx.translate(-width * p, 0);
      renderSingleShot(ctx, frame.prevShot, frame.prevLocalT, width, height, null, false, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(width * (1 - p), 0);
      renderSingleShot(
        ctx,
        frame.currShot,
        frame.currLocalT,
        width,
        height,
        selectedLayerId,
        isSpeaking,
        frame.currElapsedSec
      );
      ctx.restore();
    } else if (frame.transitionType === 'wipe') {
      renderSingleShot(ctx, frame.prevShot, frame.prevLocalT, width, height, null, false, 0);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width * p, height);
      ctx.clip();
      renderSingleShot(
        ctx,
        frame.currShot,
        frame.currLocalT,
        width,
        height,
        selectedLayerId,
        isSpeaking,
        frame.currElapsedSec
      );
      ctx.restore();
    } else if (frame.transitionType === 'zoom') {
      renderSingleShot(ctx, frame.prevShot, frame.prevLocalT, width, height, null, false, 0);
      ctx.save();
      ctx.globalAlpha = p;
      const scale = 1.18 - 0.18 * p;
      ctx.translate(width / 2, height / 2);
      ctx.scale(scale, scale);
      ctx.translate(-width / 2, -height / 2);
      renderSingleShot(
        ctx,
        frame.currShot,
        frame.currLocalT,
        width,
        height,
        selectedLayerId,
        isSpeaking,
        frame.currElapsedSec
      );
      ctx.restore();
    } else {
      // Crossfade
      renderSingleShot(ctx, frame.prevShot, frame.prevLocalT, width, height, null, false, 0);
      ctx.save();
      ctx.globalAlpha = p;
      renderSingleShot(
        ctx,
        frame.currShot,
        frame.currLocalT,
        width,
        height,
        selectedLayerId,
        isSpeaking,
        frame.currElapsedSec
      );
      ctx.restore();
    }
  } else {
    renderSingleShot(
      ctx,
      frame.currShot,
      frame.currLocalT,
      width,
      height,
      selectedLayerId,
      isSpeaking,
      frame.currElapsedSec
    );
  }

  ctx.restore();

  // Visual style color grading & cinema framing
  applyVisualStyleOverlay(ctx, scene.visualStyle, width, height);

  // Optional title hook banner at opening seconds
  if (scene.showTitleHook) {
    renderTitleHookOverlay(ctx, scene.title, frame.totalElapsedSec, width, height);
  }

  // Screen-space emotional voiceover subtitles (crisp in studio & exported video)
  if (activeSubtitle) {
    ctx.save();
    const fontSize = Math.max(15, Math.round(Math.min(width, height) * 0.036));
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextW = width * 0.82;
    const words = activeSubtitle.split(' ');
    const lines: string[] = [];
    let currentLine = '';
    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(candidate).width > maxTextW && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = candidate;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = fontSize * 1.32;
    const padX = fontSize * 0.9;
    const padY = fontSize * 0.55;
    const longestLineW = Math.max(...lines.map((l) => ctx.measureText(l).width), 80);
    const boxW = Math.min(width * 0.9, longestLineW + padX * 2);
    const boxH = lines.length * lineHeight + padY * 2;
    const boxX = (width - boxW) / 2;
    const barOffset = scene.visualStyle === 'cinematic' ? height * 0.095 : Math.max(18, height * 0.045);
    const boxY = height - boxH - barOffset;

    ctx.fillStyle = 'rgba(11, 13, 18, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    lines.forEach((line, idx) => {
      const ly = boxY + padY + lineHeight * (idx + 0.5);
      ctx.fillText(line, width / 2, ly);
    });
    ctx.restore();
  }
}
