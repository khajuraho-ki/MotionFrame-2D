import type {
  AnimationScene,
  EasingType,
  Keyframe,
  SceneLayer,
} from '../types/animation';
import { getActiveSubtitleText } from './voiceEngine';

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
      dy = -Math.abs(Math.sin(phase * 1.4)) * 1.8 * amp;
      dRot = Math.sin(phase * 1.4) * 3 * amp;
      break;
    case 'run':
      dy = -Math.abs(Math.sin(phase * 2.2)) * 3.0 * amp;
      dRot = Math.sin(phase * 2.2) * 6 * amp;
      break;
    case 'jump': {
      const hop = Math.abs(Math.sin(phase * 1.1));
      dy = -hop * 12 * amp;
      if (mb.squashStretch) {
        const squash = hop < 0.18 ? 0.16 * amp : -0.1 * hop * amp;
        sx *= 1 + squash;
        sy *= 1 - squash;
      }
      break;
    }
    case 'bounce': {
      const b = Math.abs(Math.sin(phase * 1.5));
      dy = -b * 8 * amp;
      if (mb.squashStretch && b < 0.2) {
        sx *= 1 + 0.15 * amp;
        sy *= 1 - 0.15 * amp;
      }
      break;
    }
    case 'fly':
    case 'float':
      dy = Math.sin(phase * 0.8) * 3.5 * amp;
      dRot = Math.sin(phase * 0.6) * 4 * amp;
      break;
    case 'spin':
      dRot = elapsed * 180 * speed;
      break;
    case 'pulse': {
      const p = 1 + Math.sin(phase * 1.5) * 0.12 * amp;
      sx *= p;
      sy *= p;
      break;
    }
    case 'sway':
      dRot = Math.sin(phase * 0.7) * 7 * amp;
      break;
    case 'drive':
      dy = Math.sin(phase * 5) * 0.45 * amp;
      break;
    case 'swim':
      dy = Math.sin(phase * 1.2) * 2.5 * amp;
      dRot = Math.sin(phase * 1.2) * 5 * amp;
      break;
    case 'orbit':
      dx = Math.cos(phase * 0.8) * 4.5 * amp;
      dy = Math.sin(phase * 0.8) * 3.0 * amp;
      break;
    case 'shake':
      dx = Math.sin(phase * 9) * 1.2 * amp;
      dy = Math.cos(phase * 11) * 1.0 * amp;
      break;
    case 'wave':
      dRot = Math.sin(phase * 1.2) * 3 * amp;
      break;
    default:
      break;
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

function drawPathologyLabBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number) {
  // Wall-mounted pathology sign
  const signX = width * 0.62;
  const signY = height * 0.105;
  const signW = width * 0.29;
  const signH = height * 0.105;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = Math.max(2, width * 0.003);
  drawRoundedRect(ctx, signX, signY, signW, signH, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0F766E';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${Math.max(11, width * 0.022)}px Arial, sans-serif`;
  ctx.fillText('PATHOLOGY LAB', signX + signW * 0.55, signY + signH * 0.52);

  // Medical cross icon on the sign
  ctx.fillStyle = '#DC2626';
  ctx.fillRect(signX + signW * 0.08, signY + signH * 0.27, signW * 0.08, signH * 0.46);
  ctx.fillRect(signX + signW * 0.025, signY + signH * 0.43, signW * 0.19, signH * 0.14);

  // Microscope on a laboratory counter, kept in the background/right side
  const mx = width * 0.79;
  const my = height * 0.58;
  const unit = Math.min(width, height) * 0.19;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#334155';
  ctx.fillStyle = '#64748B';
  ctx.lineWidth = Math.max(4, unit * 0.095);

  // Eyepiece and angled optical tube
  ctx.beginPath();
  ctx.moveTo(mx - unit * 0.22, my - unit * 0.92);
  ctx.lineTo(mx - unit * 0.03, my - unit * 0.78);
  ctx.lineTo(mx + unit * 0.18, my - unit * 0.40);
  ctx.stroke();
  ctx.strokeStyle = '#0F766E';
  ctx.lineWidth = Math.max(6, unit * 0.16);
  ctx.beginPath();
  ctx.moveTo(mx - unit * 0.28, my - unit * 0.98);
  ctx.lineTo(mx - unit * 0.12, my - unit * 0.88);
  ctx.stroke();

  // Objective lens
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(4, unit * 0.09);
  ctx.beginPath();
  ctx.moveTo(mx + unit * 0.12, my - unit * 0.48);
  ctx.lineTo(mx + unit * 0.28, my - unit * 0.28);
  ctx.stroke();

  // Stage and specimen slide
  ctx.fillStyle = '#94A3B8';
  drawRoundedRect(ctx, mx - unit * 0.03, my - unit * 0.18, unit * 0.60, unit * 0.12, 4);
  ctx.fill();
  ctx.fillStyle = '#BAE6FD';
  ctx.fillRect(mx + unit * 0.12, my - unit * 0.22, unit * 0.28, unit * 0.035);

  // Arm, focus knob and base
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = Math.max(7, unit * 0.14);
  ctx.beginPath();
  ctx.moveTo(mx + unit * 0.18, my - unit * 0.35);
  ctx.quadraticCurveTo(mx + unit * 0.62, my + unit * 0.02, mx + unit * 0.30, my + unit * 0.48);
  ctx.stroke();
  ctx.fillStyle = '#0F766E';
  ctx.beginPath();
  ctx.arc(mx + unit * 0.43, my - unit * 0.03, unit * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#334155';
  drawRoundedRect(ctx, mx - unit * 0.08, my + unit * 0.42, unit * 0.80, unit * 0.16, 8);
  ctx.fill();

  // Counter line beneath the microscope
  ctx.fillStyle = '#CBD5E1';
  drawRoundedRect(ctx, mx - unit * 0.35, my + unit * 0.62, unit * 1.28, unit * 0.10, 5);
  ctx.fill();
  ctx.restore();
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
      if (/(pathology|microscope|पैथोलॉजी|माइक्रोस्कोप|प्रयोगशाला|जांच केंद्र|जाँच केंद्र)/i.test(scene.prompt || '')) {
        drawPathologyLabBackdrop(ctx, width, height);
      }
      // Subtle indoor framed window on back wall
      const winW = Math.min(width, height) * 0.24;
      const winH = winW * 0.72;
      const winX = width * 0.12;
      const winY = height * 0.16;
      ctx.fillStyle = '#BAE6FD';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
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
      ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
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
  phase: number
) {
  const blink = Math.sin(phase * 0.45) > 0.96;
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = Math.max(1.5, r * 0.1);
  ctx.lineCap = 'round';

  const eyeY = y - r * 0.1;
  const eyeDX = r * 0.34;

  if (expression === 'crying') {
    // Rosy/flushed cheeks
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.arc(x - eyeDX * 1.15, eyeY + r * 0.25, r * 0.14, 0, Math.PI * 2);
    ctx.arc(x + eyeDX * 1.15, eyeY + r * 0.25, r * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // Squeezed crying eyes (><)
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.8, r * 0.11);
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.14, eyeY - r * 0.08);
    ctx.lineTo(x - eyeDX + r * 0.06, eyeY);
    ctx.lineTo(x - eyeDX - r * 0.14, eyeY + r * 0.08);
    ctx.moveTo(x + eyeDX + r * 0.14, eyeY - r * 0.08);
    ctx.lineTo(x + eyeDX - r * 0.06, eyeY);
    ctx.lineTo(x + eyeDX + r * 0.14, eyeY + r * 0.08);
    ctx.stroke();

    // Animated streaming tear waterfalls from both eyes
    const streamW = Math.max(2.5, r * 0.16);
    ctx.fillStyle = '#38BDF8';
    for (const side of [-1, 1]) {
      const ex = x + side * eyeDX;
      ctx.beginPath();
      ctx.moveTo(ex - streamW * 0.45, eyeY + r * 0.08);
      ctx.quadraticCurveTo(ex + side * r * 0.18, eyeY + r * 0.48, ex + side * r * 0.1, eyeY + r * 0.85);
      ctx.lineTo(ex - streamW * 0.3, eyeY + r * 0.85);
      ctx.closePath();
      ctx.fill();

      // Falling tear droplets
      for (let d = 0; d < 2; d++) {
        const dropProg = ((phase * 0.6 + d * 0.5) % 1);
        const dropX = ex + side * (r * 0.1 + dropProg * r * 0.12);
        const dropY = eyeY + r * (0.32 + dropProg * 0.85);
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath();
        ctx.arc(dropX, dropY, r * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Wide crying/wailing mouth
    const mouthY = y + r * 0.3;
    const tremble = Math.sin(phase * 4) * r * 0.03;
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.beginPath();
    ctx.ellipse(x, mouthY + tremble, r * 0.2, r * 0.16, 0, Math.PI, 0);
    ctx.quadraticCurveTo(x, mouthY + r * 0.08, x - r * 0.2, mouthY + tremble);
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (expression === 'laughing') {
    // Happy curved ^ ^ eyes
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.8, r * 0.11);
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY + r * 0.04, r * 0.14, Math.PI * 1.1, -0.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY + r * 0.04, r * 0.14, Math.PI * 1.1, -0.1);
    ctx.stroke();

    const mouthY = y + r * 0.2;
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(x, mouthY, r * 0.27, 0.05, Math.PI - 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return;
  }

  if (expression === 'sleepy') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.6, r * 0.1);
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY, r * 0.13, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + eyeDX, eyeY, r * 0.13, 0.15, Math.PI - 0.15);
    ctx.stroke();

    const mouthY = y + r * 0.28;
    ctx.beginPath();
    ctx.arc(x, mouthY, r * 0.1, 0, Math.PI * 2);
    ctx.stroke();

    // Floating Zzz
    const zOffset = (phase * 0.35) % 1;
    ctx.font = `700 ${Math.max(10, Math.round(r * 0.42))}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillStyle = '#38BDF8';
    ctx.fillText('Z', x + r * 0.55, y - r * (0.75 + zOffset * 0.45));
    return;
  }

  if (expression === 'scared') {
    // Wide scared eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY, r * 0.18, 0, Math.PI * 2);
    ctx.arc(x + eyeDX, eyeY, r * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY, r * 0.07, 0, Math.PI * 2);
    ctx.arc(x + eyeDX, eyeY, r * 0.07, 0, Math.PI * 2);
    ctx.fill();

    // Sweat drop
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(x + r * 0.55, eyeY - r * 0.22, r * 0.09, 0, Math.PI * 2);
    ctx.fill();
  } else if (blink) {
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.14, eyeY);
    ctx.lineTo(x - eyeDX + r * 0.14, eyeY);
    ctx.moveTo(x + eyeDX - r * 0.14, eyeY);
    ctx.lineTo(x + eyeDX + r * 0.14, eyeY);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(x - eyeDX, eyeY, r * 0.13, 0, Math.PI * 2);
    ctx.arc(x + eyeDX, eyeY, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x - eyeDX - r * 0.04, eyeY - r * 0.04, r * 0.045, 0, Math.PI * 2);
    ctx.arc(x + eyeDX - r * 0.04, eyeY - r * 0.04, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }

  if (expression === 'angry') {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = Math.max(1.8, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.15, eyeY - r * 0.28);
    ctx.lineTo(x - eyeDX + r * 0.14, eyeY - r * 0.14);
    ctx.moveTo(x + eyeDX + r * 0.15, eyeY - r * 0.28);
    ctx.lineTo(x + eyeDX - r * 0.14, eyeY - r * 0.14);
    ctx.stroke();
  } else if (expression === 'sad') {
    ctx.strokeStyle = '#0F172A';
    ctx.beginPath();
    ctx.moveTo(x - eyeDX - r * 0.14, eyeY - r * 0.16);
    ctx.lineTo(x - eyeDX + r * 0.12, eyeY - r * 0.26);
    ctx.moveTo(x + eyeDX + r * 0.14, eyeY - r * 0.16);
    ctx.lineTo(x + eyeDX - r * 0.12, eyeY - r * 0.26);
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.arc(x + eyeDX + r * 0.12, eyeY + r * 0.16, r * 0.08, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  ctx.strokeStyle = '#0F172A';
  const mouthY = y + r * 0.25;
  ctx.beginPath();
  if (expression === 'surprised' || expression === 'scared') {
    ctx.arc(x, mouthY + r * 0.05, r * 0.14, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expression === 'sad' || expression === 'angry') {
    ctx.arc(x, mouthY + r * 0.16, r * 0.2, Math.PI + 0.3, -0.3);
    ctx.stroke();
  } else if (expression === 'focused') {
    ctx.moveTo(x - r * 0.16, mouthY);
    ctx.lineTo(x + r * 0.18, mouthY - r * 0.04);
    ctx.stroke();
  } else if (expression === 'excited') {
    ctx.arc(x, mouthY - r * 0.04, r * 0.24, 0.1, Math.PI - 0.1);
    ctx.closePath();
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.arc(x, mouthY - r * 0.04, r * 0.22, 0.2, Math.PI - 0.2);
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
    case 'stick': {
      ctx.rotate(-0.34);
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = Math.max(3.5, radius * 0.12);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.12);
      ctx.lineTo(radius * 0.2, -radius * 1.18);
      ctx.stroke();
      ctx.strokeStyle = '#D6A56B';
      ctx.lineWidth = Math.max(1, radius * 0.025);
      ctx.beginPath();
      ctx.moveTo(radius * 0.04, -radius * 0.12);
      ctx.lineTo(radius * 0.22, -radius * 1.12);
      ctx.stroke();
      break;
    }
    case 'slingshot': {
      ctx.rotate(-0.22);
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = Math.max(3, radius * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, radius * 0.12);
      ctx.lineTo(0, -radius * 0.22);
      ctx.lineTo(-radius * 0.2, -radius * 0.62);
      ctx.moveTo(0, -radius * 0.22);
      ctx.lineTo(radius * 0.2, -radius * 0.62);
      ctx.stroke();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = Math.max(1.8, radius * 0.045);
      ctx.beginPath();
      ctx.moveTo(-radius * 0.2, -radius * 0.62);
      ctx.lineTo(-radius * 0.1, -radius * 0.42);
      ctx.lineTo(radius * 0.1, -radius * 0.42);
      ctx.lineTo(radius * 0.2, -radius * 0.62);
      ctx.stroke();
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

  const isMovingLimbs = ['walk', 'run', 'jump'].includes(state.actionType);
  const swing = isMovingLimbs
    ? Math.sin(state.actionPhase * (state.actionType === 'run' ? 2.2 : 1.4)) * 0.65
    : 0.12;
  const waveArm =
    state.actionType === 'wave' ? -2.2 + Math.sin(state.actionPhase * 2) * 0.55 : -swing;

  switch (layer.kind) {
    case 'character_human': {
      const isGentleman = p.style === 'gentleman' || p.style === 'wealthy' || p.style === 'suit';
      const skin = p.skinColor || '#FDBA74';
      const outfit = p.primaryColor || (isGentleman ? '#1E293B' : '#3B82F6');
      const pants = p.secondaryColor || '#0F172A';
      const hair = p.hairColor || '#1E1B4B';
      const isSitting = p.pose === 'sitting';
      const isSleeping = p.pose === 'sleeping';

      if (isSleeping) {
        ctx.save();
        ctx.rotate(-Math.PI / 2);
      }

      // Optional cape
      if (p.accessory === 'cape') {
        const capeSway = Math.sin(state.actionPhase * 1.5) * radius * 0.12;
        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.25, -radius * 0.15);
        ctx.quadraticCurveTo(-radius * 0.85, radius * 0.2 + capeSway, -radius * 0.72, radius * 0.72);
        ctx.lineTo(-radius * 0.1, radius * 0.52);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Legs (standing/walking vs sitting)
      ctx.strokeStyle = pants;
      ctx.lineWidth = radius * 0.22;
      ctx.beginPath();
      if (isSitting) {
        ctx.moveTo(-radius * 0.04, radius * 0.34);
        ctx.lineTo(radius * 0.44, radius * 0.34);
        ctx.lineTo(radius * 0.44, radius * 0.82);
      } else {
        ctx.moveTo(-radius * 0.16, radius * 0.35);
        ctx.lineTo(-radius * 0.16 + Math.sin(swing) * radius * 0.35, radius * 0.85);
        ctx.moveTo(radius * 0.16, radius * 0.35);
        ctx.lineTo(radius * 0.16 - Math.sin(swing) * radius * 0.35, radius * 0.85);
      }
      ctx.stroke();

      // Back arm
      ctx.strokeStyle = outfit;
      ctx.lineWidth = radius * 0.19;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.28, -radius * 0.05);
      ctx.lineTo(
        isSitting ? radius * 0.12 : -radius * 0.28 - Math.sin(swing) * radius * 0.36,
        radius * 0.3
      );
      ctx.stroke();

      // Torso
      ctx.fillStyle = outfit;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW;
      drawRoundedRect(ctx, -radius * 0.32, -radius * 0.15, radius * 0.64, radius * 0.56, radius * 0.18);
      ctx.fill();
      ctx.stroke();

      // Suit shirt + tie for gentleman/wealthy style
      if (isGentleman) {
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.12, -radius * 0.15);
        ctx.lineTo(radius * 0.12, -radius * 0.15);
        ctx.lineTo(0, radius * 0.16);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.beginPath();
        ctx.moveTo(-radius * 0.04, -radius * 0.12);
        ctx.lineTo(radius * 0.04, -radius * 0.12);
        ctx.lineTo(radius * 0.05, radius * 0.18);
        ctx.lineTo(0, radius * 0.24);
        ctx.lineTo(-radius * 0.05, radius * 0.18);
        ctx.closePath();
        ctx.fill();
      }

      // Front arm (reaching/collecting or holding umbrella/item)
      const holdingUmbrella = p.accessory === 'umbrella';
      const hasHeldItem = Boolean(p.heldItem);
      const reachOffset =
        hasHeldItem && (state.actionType === 'wave' || state.actionType === 'pulse')
          ? Math.sin(state.actionPhase * 1.5) * radius * 0.1
          : 0;
      const handX = radius * 0.5 + reachOffset;
      const handY = -radius * 0.14;
      ctx.strokeStyle = outfit;
      ctx.lineWidth = radius * 0.19;
      ctx.beginPath();
      ctx.moveTo(radius * 0.28, -radius * 0.05);
      if (holdingUmbrella || hasHeldItem) {
        ctx.lineTo(handX, handY);
      } else if (isSitting) {
        ctx.lineTo(radius * 0.45, radius * 0.18);
      } else {
        ctx.lineTo(
          radius * 0.28 + Math.cos(waveArm) * radius * 0.4,
          -radius * 0.05 + Math.sin(waveArm) * radius * 0.4 + radius * 0.28
        );
      }
      ctx.stroke();

      // Head
      ctx.fillStyle = skin;
      ctx.strokeStyle = outline;
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.arc(0, -radius * 0.5, radius * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair / Helmet / Hat / Crown
      if (p.style === 'astronaut') {
        ctx.strokeStyle = '#E2E8F0';
        ctx.lineWidth = lineW * 1.4;
        ctx.beginPath();
        ctx.arc(0, -radius * 0.5, radius * 0.44, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.style === 'old_man' || p.style === 'santa' ? '#F8FAFC' : hair;
        ctx.beginPath();
        ctx.arc(0, -radius * 0.57, radius * 0.36, Math.PI, Math.PI * 2);
        ctx.lineTo(radius * 0.36, -radius * 0.48);
        ctx.quadraticCurveTo(0, -radius * 0.72, -radius * 0.36, -radius * 0.48);
        ctx.closePath();
        ctx.fill();

        if (isGentleman) {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = outline;
          ctx.lineWidth = lineW * 0.8;
          drawRoundedRect(ctx, -radius * 0.46, -radius * 0.84, radius * 0.92, radius * 0.11, 3);
          ctx.fill();
          ctx.stroke();
          drawRoundedRect(ctx, -radius * 0.28, -radius * 1.18, radius * 0.56, radius * 0.36, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = p.accentColor || '#FACC15';
          ctx.fillRect(-radius * 0.28, -radius * 0.91, radius * 0.56, radius * 0.06);
        } else if (p.style === 'king' || p.style === 'queen') {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.28, -radius * 0.8);
          ctx.lineTo(-radius * 0.32, -radius * 1.12);
          ctx.lineTo(-radius * 0.12, -radius * 0.95);
          ctx.lineTo(0, -radius * 1.18);
          ctx.lineTo(radius * 0.12, -radius * 0.95);
          ctx.lineTo(radius * 0.32, -radius * 1.12);
          ctx.lineTo(radius * 0.28, -radius * 0.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'wizard') {
          ctx.fillStyle = '#4C1D95';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.48, -radius * 0.78);
          ctx.lineTo(0, -radius * 1.38);
          ctx.lineTo(radius * 0.48, -radius * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'police') {
          ctx.fillStyle = '#1E3A8A';
          ctx.strokeStyle = outline;
          drawRoundedRect(ctx, -radius * 0.34, -radius * 0.95, radius * 0.68, radius * 0.22, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FACC15';
          ctx.beginPath();
          ctx.arc(0, -radius * 0.84, radius * 0.07, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.style === 'chef') {
          ctx.fillStyle = '#FFFFFF';
          ctx.strokeStyle = outline;
          drawRoundedRect(ctx, -radius * 0.32, -radius * 1.08, radius * 0.64, radius * 0.32, 8);
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'farmer') {
          ctx.fillStyle = '#FACC15';
          ctx.strokeStyle = outline;
          drawRoundedRect(ctx, -radius * 0.56, -radius * 0.84, radius * 1.12, radius * 0.12, 4);
          ctx.fill();
          ctx.stroke();
          drawRoundedRect(ctx, -radius * 0.26, -radius * 1.06, radius * 0.52, radius * 0.24, 4);
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'pirate') {
          ctx.fillStyle = '#0F172A';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.5, -radius * 0.76);
          ctx.quadraticCurveTo(0, -radius * 1.25, radius * 0.5, -radius * 0.76);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'santa') {
          ctx.fillStyle = '#EF4444';
          ctx.strokeStyle = outline;
          ctx.beginPath();
          ctx.moveTo(-radius * 0.36, -radius * 0.78);
          ctx.lineTo(0, -radius * 1.25);
          ctx.lineTo(radius * 0.36, -radius * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, -radius * 1.25, radius * 0.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.style === 'angel') {
          ctx.strokeStyle = '#FACC15';
          ctx.lineWidth = Math.max(2.5, radius * 0.08);
          ctx.beginPath();
          ctx.ellipse(0, -radius * 1.04, radius * 0.28, radius * 0.09, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (p.headAccessory === 'turban') {
        ctx.fillStyle = p.accentColor || '#F97316';
        ctx.strokeStyle = outline;
        drawRoundedRect(ctx, -radius * 0.38, -radius * 0.96, radius * 0.76, radius * 0.3, 8);
        ctx.fill();
        ctx.stroke();
      } else if (p.headAccessory === 'cap') {
        ctx.fillStyle = p.accentColor || '#EF4444';
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.arc(0, -radius * 0.68, radius * 0.36, Math.PI, 0);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(0, -radius * 0.72, radius * 0.48, radius * 0.09);
      }

      if (p.style === 'doctor') {
        // Stethoscope around neck
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = Math.max(2, radius * 0.06);
        ctx.beginPath();
        ctx.arc(0, -radius * 0.08, radius * 0.22, 0.2, Math.PI - 0.2);
        ctx.stroke();
        ctx.fillStyle = '#94A3B8';
        ctx.beginPath();
        ctx.arc(0, radius * 0.16, radius * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }

      drawFace(ctx, radius * 0.04, -radius * 0.48, radius * 0.34, p.expression, state.actionPhase);

      if (p.headAccessory === 'glasses') {
        ctx.strokeStyle = '#0F172A';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.lineWidth = Math.max(1.5, radius * 0.05);
        drawRoundedRect(ctx, -radius * 0.24, -radius * 0.6, radius * 0.2, radius * 0.14, 2);
        ctx.fill();
        ctx.stroke();
        drawRoundedRect(ctx, radius * 0.04, -radius * 0.6, radius * 0.2, radius * 0.14, 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-radius * 0.04, -radius * 0.53);
        ctx.lineTo(radius * 0.04, -radius * 0.53);
        ctx.stroke();
      }

      if (p.headAccessory === 'mask') {
        ctx.fillStyle = '#38BDF8';
        ctx.strokeStyle = outline;
        drawRoundedRect(ctx, -radius * 0.2, -radius * 0.42, radius * 0.42, radius * 0.22, 4);
        ctx.fill();
        ctx.stroke();
      }

      // Handheld item in front hand (e.g. blood test tube, syringe, phone, report, sword, etc.)
      if (p.heldItem) {
        drawHeldItem(ctx, handX, handY, radius, p.heldItem, p.heldItemLabel, state.actionPhase, lineW);
      }

      // Umbrella accessory above character
      if (holdingUmbrella) {
        const uHandX = radius * 0.48;
        const uHandY = -radius * 0.18;
        const topY = -radius * 1.48;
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
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = Math.max(3.5, radius * 0.13);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(radius * 0.22, -radius * 0.48);
        ctx.quadraticCurveTo(radius * 1.25, -radius * 0.62, radius * 1.75, radius * 0.24);
        ctx.stroke();

        ctx.strokeStyle = '#BAE6FD';
        ctx.lineWidth = Math.max(1.5, radius * 0.05);
        ctx.beginPath();
        ctx.moveTo(radius * 0.24, -radius * 0.51);
        ctx.quadraticCurveTo(radius * 1.22, -radius * 0.65, radius * 1.7, radius * 0.18);
        ctx.stroke();

        // Animated tear drops flying along the arc into bucket
        ctx.fillStyle = '#0EA5E9';
        for (let i = 0; i < 4; i++) {
          const dt = (state.actionPhase * 0.35 + i * 0.25) % 1;
          const ax = (1 - dt) * (1 - dt) * (radius * 0.22) + 2 * (1 - dt) * dt * (radius * 1.25) + dt * dt * (radius * 1.75);
          const ay = (1 - dt) * (1 - dt) * (-radius * 0.48) + 2 * (1 - dt) * dt * (-radius * 0.62) + dt * dt * (radius * 0.24);
          ctx.beginPath();
          ctx.arc(ax, ay, radius * 0.08, 0, Math.PI * 2);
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
        const flap = Math.sin(state.actionPhase * 2.5) * radius * 0.42;
        // Wing
        ctx.fillStyle = p.accentColor || sec;
        ctx.strokeStyle = outline;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.1, 0);
        ctx.quadraticCurveTo(-radius * 0.55, -radius * 0.65 + flap, -radius * 0.78, -radius * 0.1 + flap);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Body
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.52, radius * 0.34, 0, 0, Math.PI * 2);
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
        // Legs
        ctx.fillRect(-radius * 0.36, radius * 0.42, radius * 0.18, radius * 0.36);
        ctx.fillRect(radius * 0.12, radius * 0.42, radius * 0.18, radius * 0.36);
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
        // Cat, Dog, Rabbit, Lion, Monkey, Horse, Cow, Frog, Duck
        const tailWag = Math.sin(state.actionPhase * 2.4) * radius * 0.22;
        ctx.strokeStyle = col;
        ctx.lineWidth = radius * 0.16;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.35, radius * 0.25);
        ctx.quadraticCurveTo(-radius * 0.78, radius * 0.05 + tailWag, -radius * 0.65, -radius * 0.32 + tailWag);
        ctx.stroke();

        // Paws/Legs
        ctx.strokeStyle = col;
        ctx.lineWidth = radius * 0.18;
        ctx.beginPath();
        ctx.moveTo(-radius * 0.22, radius * 0.35);
        ctx.lineTo(-radius * 0.22 + Math.sin(swing) * radius * 0.22, radius * 0.75);
        ctx.moveTo(radius * 0.22, radius * 0.35);
        ctx.lineTo(radius * 0.22 - Math.sin(swing) * radius * 0.22, radius * 0.75);
        ctx.stroke();

        // Body
        ctx.fillStyle = col;
        ctx.strokeStyle = outline;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.ellipse(0, radius * 0.18, radius * 0.42, radius * 0.36, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Lion mane
        if (species === 'lion') {
          ctx.fillStyle = p.accentColor || '#B45309';
          ctx.beginPath();
          ctx.arc(0, -radius * 0.35, radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Peacock colorful tail fan
        if (species === 'peacock') {
          ctx.fillStyle = '#0EA5E9';
          ctx.beginPath();
          ctx.arc(-radius * 0.25, -radius * 0.15, radius * 0.65, Math.PI * 0.8, Math.PI * 2.1);
          ctx.fill();
          ctx.stroke();
        }

        // Ears (round for bear/panda/monkey, tall for rabbit, horns for unicorn)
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

      // Wheels
      for (const wx of [-radius * 0.48, radius * 0.48]) {
        ctx.fillStyle = wheelCol;
        ctx.beginPath();
        ctx.arc(wx, radius * 0.38, radius * 0.24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath();
        ctx.arc(wx, radius * 0.38, radius * 0.1, 0, Math.PI * 2);
        ctx.fill();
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
      for (const wx of [-radius * 0.58, radius * 0.58]) {
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(wx, radius * 0.44, radius * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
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
      for (const wx of [-radius * 0.65, 0, radius * 0.65]) {
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(wx, radius * 0.42, radius * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      break;
    }

    case 'bicycle': {
      ctx.strokeStyle = outline;
      for (const wx of [-radius * 0.55, radius * 0.55]) {
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = Math.max(3, radius * 0.08);
        ctx.beginPath();
        ctx.arc(wx, radius * 0.25, radius * 0.34, 0, Math.PI * 2);
        ctx.stroke();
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
      if (style === 'mango') {
        ctx.save();
        ctx.rotate(-0.35);
        ctx.fillStyle = p.primaryColor || '#FACC15';
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.62);
        ctx.bezierCurveTo(radius * 0.56, -radius * 0.58, radius * 0.62, radius * 0.12, 0, radius * 0.48);
        ctx.bezierCurveTo(-radius * 0.56, radius * 0.12, -radius * 0.42, -radius * 0.54, 0, -radius * 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = p.accentColor || '#16A34A';
        ctx.lineWidth = Math.max(1.5, radius * 0.07);
        ctx.beginPath();
        ctx.moveTo(0, -radius * 0.54);
        ctx.quadraticCurveTo(radius * 0.08, -radius * 0.78, radius * 0.32, -radius * 0.72);
        ctx.stroke();
        ctx.restore();
      } else if (style === 'cake') {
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
        ctx.fillStyle = item.fill || p.primaryColor || '#FF5A36';
        ctx.strokeStyle = item.stroke || outline;
        ctx.lineWidth = item.strokeWidth ?? lineW;
        if (item.shape === 'circle') {
          ctx.beginPath();
          ctx.arc((item.cx ?? 0) * s, (item.cy ?? 0) * s, (item.r ?? 25) * s, 0, Math.PI * 2);
          ctx.fill();
          if (item.stroke) ctx.stroke();
        } else if (item.shape === 'rect') {
          const rw = (item.w ?? 40) * s;
          const rh = (item.h ?? 40) * s;
          drawRoundedRect(ctx, (item.cx ?? 0) * s - rw / 2, (item.cy ?? 0) * s - rh / 2, rw, rh, 4);
          ctx.fill();
          if (item.stroke) ctx.stroke();
        } else if (item.shape === 'ellipse') {
          ctx.beginPath();
          ctx.ellipse(
            (item.cx ?? 0) * s,
            (item.cy ?? 0) * s,
            (item.rx ?? 30) * s,
            (item.ry ?? 20) * s,
            0,
            0,
            Math.PI * 2
          );
          ctx.fill();
          if (item.stroke) ctx.stroke();
        } else if ((item.shape === 'polygon' || item.shape === 'triangle') && item.points?.length) {
          ctx.beginPath();
          item.points.forEach((pt, idx) => {
            const px = (pt[0] ?? 0) * s;
            const py = (pt[1] ?? 0) * s;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();
          ctx.fill();
          if (item.stroke) ctx.stroke();
        }
      }
      break;
    }
  }
}

export function renderSceneFrame(
  ctx: CanvasRenderingContext2D,
  scene: AnimationScene,
  normalizedTime: number,
  width: number,
  height: number,
  selectedLayerId?: string | null
) {
  const t = Math.min(1, Math.max(0, normalizedTime));
  const elapsed = t * scene.duration;

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Camera transform
  const cam = scene.camera;
  const zoom = lerp(cam.zoomStart, cam.zoomEnd, applyEasing(t, 'easeInOut'));
  const panX = lerp(cam.panXStart, cam.panXEnd, applyEasing(t, 'easeInOut'));
  const panY = lerp(cam.panYStart, cam.panYEnd, applyEasing(t, 'easeInOut'));
  const shakeX = cam.shake > 0 ? Math.sin(elapsed * 45) * cam.shake * 8 : 0;
  const shakeY = cam.shake > 0 ? Math.cos(elapsed * 52) * cam.shake * 8 : 0;

  ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2 - (panX / 100) * width, -height / 2 - (panY / 100) * height);

  // Background & Ground
  drawEnvironment(ctx, scene, width, height, elapsed);

  // Sort layers by zIndex
  const sortedLayers = [...scene.layers]
    .filter((l) => l.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const minDim = Math.min(width, height);

  for (const layer of sortedLayers) {
    const state = evaluateLayerState(layer, t, scene.duration);
    if (state.opacity <= 0.01) continue;

    // Motion trail behind the object
    drawTrailEffect(ctx, layer, t, scene.duration, width, height);

    const px = (state.x / 100) * width;
    const py = (state.y / 100) * height;
    const radius = (layer.size / 100) * minDim * 0.6;

    ctx.save();
    ctx.globalAlpha = state.opacity;
    ctx.translate(px, py);
    ctx.rotate((state.rotation * Math.PI) / 180);
    ctx.scale((layer.flipX ? -1 : 1) * state.scaleX, state.scaleY);

    drawLayerGraphic(ctx, layer, radius, state);

    // Selection reticle in studio mode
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

  // Foreground atmosphere particles
  drawAtmosphere(ctx, scene, width, height, elapsed);

  ctx.restore();

  // Screen-space emotional voiceover subtitles (crisp in studio & exported video)
  const subtitle = getActiveSubtitleText(scene.voiceover, elapsed);
  if (subtitle) {
    ctx.save();
    const fontSize = Math.max(15, Math.round(Math.min(width, height) * 0.036));
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxTextW = width * 0.82;
    const words = subtitle.split(' ');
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
    const boxY = height - boxH - Math.max(18, height * 0.045);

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
