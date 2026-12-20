import type { CustomShapePrimitive as S } from '../../types/animation';

/**
 * Shape recipes use the renderer's custom_shape coordinate system:
 * a 100x100 box centred on (0,0); x right, y down; ground line at y = +45.
 */
const K = '#1E293B'; // outline colour

const c = (cx: number, cy: number, r: number, fill: string, stroke?: string): S =>
  ({ shape: 'circle', cx, cy, r, fill, ...(stroke ? { stroke, strokeWidth: 2 } : {}) });
const r = (cx: number, cy: number, w: number, h: number, fill: string, stroke?: string): S =>
  ({ shape: 'rect', cx, cy, w, h, fill, ...(stroke ? { stroke, strokeWidth: 2 } : {}) });
const e = (cx: number, cy: number, rx: number, ry: number, fill: string, stroke?: string): S =>
  ({ shape: 'ellipse', cx, cy, rx, ry, fill, ...(stroke ? { stroke, strokeWidth: 2 } : {}) });
const p = (points: number[][], fill: string, stroke?: string): S =>
  ({ shape: 'polygon', points, fill, ...(stroke ? { stroke, strokeWidth: 2 } : {}) });


const leaf = (ox: number, oy: number, deg: number, len: number, w: number, fill: string): S => {
  const a = (deg * Math.PI) / 180;
  const dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
  const mid = [ox + dx * len * 0.5, oy + dy * len * 0.5];
  return p([[ox, oy], [mid[0] + nx * w, mid[1] + ny * w], [ox + dx * len, oy + dy * len], [mid[0] - nx * w, mid[1] - ny * w]], fill, '#166534');
};

// ---------- Parametric four-legged animal builder (faces right) ----------
export interface QuadrupedOptions {
  body: string;
  belly?: string;
  neck?: number;        // neck height, 0 = none
  legH?: number;
  legW?: number;
  ears?: 'pointy' | 'round' | 'long' | 'none';
  horns?: 'antlers' | 'horns' | 'none';
  stripes?: string;
  spots?: string;
  hump?: boolean;
  snout?: string;
  tail?: string;
  fluffy?: boolean;
  bodyRx?: number;
  bodyRy?: number;
  horn?: boolean;       // single nose horn (rhino)
}

export function quadruped(o: QuadrupedOptions): S[] {
  const legH = o.legH ?? 22;
  const legW = o.legW ?? 7;
  const rx = o.bodyRx ?? 26;
  const ry = o.bodyRy ?? 14;
  const neck = o.neck ?? 0;
  const bodyCy = 45 - legH - ry + 5;
  const shapes: S[] = [];

  // far legs, body, near legs
  [-rx * 0.62, rx * 0.55].forEach((x) => shapes.push(r(x, 45 - legH / 2, legW, legH, o.belly ?? o.body, K)));
  if (o.tail) shapes.push(p([[-rx + 2, bodyCy - 4], [-rx - 11, bodyCy - 12], [-rx - 8, bodyCy + 2]], o.tail, K));
  shapes.push(e(0, bodyCy, rx, ry, o.body, K));
  if (o.hump) shapes.push(e(-4, bodyCy - ry - 3, 10, 9, o.body, K));
  if (o.fluffy) {
    [-16, -6, 6, 16].forEach((x, i) => shapes.push(c(x, bodyCy - 5 + (i % 2) * 3, 11, '#F8FAFC', '#CBD5E1')));
  }
  if (o.stripes) {
    [-18, -10, -2, 6, 14, 20].forEach((x) => shapes.push(r(x, bodyCy, 3.2, ry * 1.7, o.stripes!)));
  }
  if (o.spots) {
    [[-16, -4], [-4, 4], [8, -5], [16, 5], [-8, -8]].forEach(([x, y]) => shapes.push(c(x, bodyCy + y, 4.2, o.spots!)));
  }
  [-rx * 0.4, rx * 0.72].forEach((x) => shapes.push(r(x, 45 - legH / 2, legW, legH, o.body, K)));

  // neck + head
  const hx = rx - 2 + (neck > 0 ? 6 : 8);
  const neckTop = bodyCy - ry * 0.5 - neck;
  if (neck > 0) shapes.push(p([[rx - 14, bodyCy - 4], [rx + 2, bodyCy - 4], [hx + 3, neckTop + 4], [hx - 7, neckTop + 4]], o.body, K));
  const headCy = neck > 0 ? neckTop - 2 : bodyCy - ry * 0.3;
  const headR = neck > 0 ? 7.5 : 10;
  shapes.push(c(hx, headCy, headR, o.body, K));
  shapes.push(e(hx + headR * 0.7, headCy + 3, headR * 0.75, headR * 0.55, o.snout ?? o.belly ?? o.body, K));
  shapes.push(c(hx + 2, headCy - 2, 1.8, K));
  if (o.horn) shapes.push(p([[hx + headR * 1.2, headCy], [hx + headR * 1.8, headCy - 9], [hx + headR * 1.0, headCy - 2]], '#E2E8F0', K));

  // ears
  if (o.ears === 'pointy') shapes.push(p([[hx - 6, headCy - headR + 2], [hx - 2, headCy - headR - 8], [hx + 2, headCy - headR + 2]], o.body, K));
  if (o.ears === 'round') shapes.push(c(hx - 4, headCy - headR + 1, 4, o.body, K));
  if (o.ears === 'long') shapes.push(e(hx - 5, headCy - headR - 5, 3.2, 9, o.body, K));

  // horns / antlers
  if (o.horns === 'horns') shapes.push(p([[hx - 3, headCy - headR + 1], [hx - 6, headCy - headR - 10], [hx + 1, headCy - headR + 1]], '#E2E8F0', K));
  if (o.horns === 'antlers') {
    shapes.push(p([[hx - 2, headCy - headR + 1], [hx - 9, headCy - headR - 14], [hx - 6, headCy - headR - 14], [hx + 1, headCy - headR + 1]], '#92400E', K));
    shapes.push(p([[hx - 6, headCy - headR - 8], [hx - 14, headCy - headR - 10], [hx - 13, headCy - headR - 6]], '#92400E'));
  }
  return shapes;
}

// ---------- Recipe library ----------
export const SHAPE_RECIPES: Record<string, S[]> = {
  // --- animals built from the builder ---
  giraffe: quadruped({ body: '#FBBF24', belly: '#FDE68A', neck: 36, legH: 28, spots: '#B45309', ears: 'round', horns: 'horns', tail: '#B45309' }),
  zebra: quadruped({ body: '#F8FAFC', stripes: '#0F172A', ears: 'pointy', snout: '#CBD5E1', tail: '#0F172A' }),
  pig: quadruped({ body: '#F9A8D4', belly: '#FBCFE8', legH: 14, ears: 'pointy', snout: '#F472B6', tail: '#F472B6', bodyRy: 17 }),
  rhino: quadruped({ body: '#94A3B8', belly: '#CBD5E1', legH: 16, ears: 'round', horn: true, bodyRx: 28, bodyRy: 17 }),
  hippo: quadruped({ body: '#A78BFA', belly: '#C4B5FD', legH: 12, ears: 'round', bodyRx: 29, bodyRy: 18, snout: '#C4B5FD' }),
  crocodile: [
    e(0, 30, 38, 9, '#16A34A', K), p([[34, 24], [48, 28], [48, 34], [34, 36]], '#16A34A', K),
    p([[-36, 28], [-50, 36], [-36, 36]], '#16A34A', K),
    ...[-24, -12, 0, 12, 24].map((x) => p([[x - 4, 23], [x, 17], [x + 4, 23]], '#15803D')),
    r(-18, 41, 7, 8, '#16A34A', K), r(18, 41, 7, 8, '#16A34A', K), c(38, 26, 2, '#0F172A'),
    r(42, 35, 12, 2, '#F8FAFC'),
  ],

  // --- fantasy characters & landmarks ---
  eiffel_tower: [
    p([[-34, 46], [34, 46], [24, 26], [13, -4], [8, -24], [16, -40], [-16, -40], [-8, -24], [-13, -4], [-24, 26]], '#B77945', K),
    r(0, 38, 72, 7, '#92400E', K), r(0, 10, 42, 5, '#D6A06B', K), r(0, -14, 24, 5, '#D6A06B', K),
    r(0, -34, 12, 5, '#D6A06B', K), r(0, -48, 4, 20, '#92400E', K),
    ...[-18, -9, 0, 9, 18].map((x) => r(x, 20, 2, 26, '#FDE2C5')),
    ...[-12, -6, 0, 6, 12].map((x) => r(x, -2, 2, 22, '#FDE2C5')),
    p([[-5, -40], [5, -40], [0, -54]], '#B77945', K),
  ],
  superhero: [
    p([[-14, -8], [-34, 34], [-20, 42], [0, 18], [18, 42], [34, 34], [14, -8]], '#DC2626', K),
    c(0, -32, 11, '#FDBA74', K), r(0, -10, 22, 30, '#2563EB', K),
    p([[-11, -18], [0, -8], [11, -18], [8, 4], [-8, 4]], '#FACC15', '#92400E'),
    r(-7, 14, 6, 18, '#2563EB', K), r(7, 14, 6, 18, '#2563EB', K),
    r(-17, -10, 8, 22, '#FDBA74', K), r(17, -10, 8, 22, '#FDBA74', K),
    r(-7, -37, 5, 3, '#1E293B'), r(7, -37, 5, 3, '#1E293B'),
  ],
  dragon: [
    e(-2, 10, 28, 16, '#16A34A', K), c(27, 0, 11, '#22C55E', K),
    p([[34, 0], [48, 4], [37, 9]], '#16A34A', K),
    p([[-24, 4], [-45, -20], [-12, -12], [-2, 2]], '#86EFAC', K),
    p([[0, 0], [-8, -38], [20, -24], [30, -2]], '#22C55E', K),
    p([[-12, 18], [-20, 36], [-4, 24]], '#15803D', K), p([[8, 20], [12, 38], [20, 22]], '#15803D', K),
    p([[25, -9], [20, -22], [31, -12]], '#FACC15', K), c(30, -3, 2, '#0F172A'),
    p([[-28, 8], [-42, 18], [-22, 14]], '#15803D', K), p([[40, -3], [47, -8], [42, 0]], '#F97316', K),
  ],

  // --- food ---
  apple: [c(0, 4, 30, '#EF4444', K), r(0, -30, 4, 14, '#78350F'), e(10, -30, 10, 5, '#22C55E', K), e(-10, -6, 5, 9, '#FCA5A5')],
  banana: [p([[-34, -12], [-10, 22], [22, 30], [40, 14], [34, 10], [12, 16], [-14, 4], [-26, -18]], '#FACC15', '#A16207'), r(-30, -18, 6, 10, '#78350F')],
  orange: [c(0, 4, 30, '#FB923C', K), e(8, -26, 10, 5, '#22C55E', K), c(-10, -6, 4, '#FDBA74')],
  watermelon: [p([[-40, -6], [40, -6], [0, 38]], '#EF4444', '#166534'), p([[-40, -6], [40, -6], [36, 0], [-36, 0]], '#86EFAC', '#166534'), ...[[-14, 6], [0, 14], [14, 6], [0, 4]].map(([x, y]) => e(x, y, 2, 3, '#0F172A'))],
  pizza: [p([[-36, -22], [36, -22], [0, 40]], '#FCD34D', '#B45309'), r(0, -22, 74, 10, '#D97706', '#92400E'), c(-12, -6, 6, '#DC2626'), c(10, -8, 6, '#DC2626'), c(0, 12, 6, '#DC2626'), c(-2, -2, 3, '#16A34A')],
  burger: [e(0, -12, 34, 16, '#D97706', K), r(0, 4, 68, 7, '#16A34A', K), r(0, 12, 66, 9, '#7C2D12', K), r(0, 21, 68, 5, '#FACC15', K), e(0, 32, 34, 10, '#D97706', K)],
  icecream: [p([[-16, -6], [16, -6], [0, 42]], '#F59E0B', '#92400E'), c(0, -14, 19, '#F9A8D4', K), c(-10, -26, 11, '#FDE68A', K), c(8, -28, 10, '#A7F3D0', K)],
  cakeslice: [p([[-34, 24], [34, 24], [34, -4], [-34, 8]], '#FBCFE8', K), r(0, 28, 68, 8, '#92400E', K), c(24, -10, 6, '#DC2626', K)],

  // --- places & structures ---
  door: [r(0, 0, 50, 92, '#92400E', '#451A03'), r(0, -22, 32, 30, '#B45309'), r(0, 24, 32, 30, '#B45309'), c(16, 2, 3.5, '#FACC15')],
  window: [r(0, 0, 76, 76, '#BAE6FD', '#475569'), r(0, 0, 4, 76, '#475569'), r(0, 0, 76, 4, '#475569'), r(0, 40, 90, 8, '#94A3B8', '#475569')],
  fence: [...[-36, -18, 0, 18, 36].map((x) => p([[x - 6, 40], [x - 6, -20], [x, -30], [x + 6, -20], [x + 6, 40]], '#B45309', '#78350F')), r(0, -8, 90, 7, '#92400E', '#78350F'), r(0, 20, 90, 7, '#92400E', '#78350F')],
  well: [r(0, 24, 56, 38, '#94A3B8', K), e(0, 6, 28, 9, '#0F172A', K), r(-26, -14, 5, 50, '#78350F'), r(26, -14, 5, 50, '#78350F'), p([[-34, -38], [0, -54], [34, -38]], '#B91C1C', K), c(0, -18, 5, '#475569')],
  windmill: [p([[-14, 44], [14, 44], [8, -8], [-8, -8]], '#F8FAFC', K), p([[-10, -8], [10, -8], [0, -20]], '#B91C1C', K), c(0, -8, 5, '#475569'),
    p([[0, -8], [-8, -44], [-1, -44]], '#E2E8F0', K), p([[0, -8], [44, -2], [44, -9]], '#E2E8F0', K), p([[0, -8], [8, 28], [1, 28]], '#E2E8F0', K), p([[0, -8], [-42, -14], [-42, -7]], '#E2E8F0', K), r(0, 36, 8, 14, '#92400E')],
  tent: [p([[-44, 44], [0, -34], [44, 44]], '#F97316', K), p([[-12, 44], [0, 6], [12, 44]], '#7C2D12'), r(0, -38, 3, 12, '#475569')],
  lighthouse: [p([[-16, 44], [16, 44], [10, -20], [-10, -20]], '#F8FAFC', K), r(0, 8, 24, 8, '#DC2626'), r(0, 28, 30, 8, '#DC2626'), r(0, -26, 22, 12, '#FDE047', K), p([[-14, -32], [0, -46], [14, -32]], '#DC2626', K), p([[12, -26], [46, -36], [46, -16]], 'rgba(253,224,71,0.55)')],
  bridge: [p([[-48, 4], [-30, -12], [0, -18], [30, -12], [48, 4], [48, 14], [-48, 14]], '#B45309', K), ...[-34, -17, 0, 17, 34].map((x) => r(x, 26, 6, 34, '#78350F')), r(0, 36, 100, 6, '#3B82F6')],
  igloo: [p([[-42, 40], [-36, 0], [-18, -26], [0, -32], [18, -26], [36, 0], [42, 40]], '#F1F5F9', '#94A3B8'), e(0, 40, 14, 18, '#0F172A'), r(0, 8, 78, 2, '#CBD5E1'), r(0, -12, 56, 2, '#CBD5E1')],
  fountain: [e(0, 36, 40, 8, '#60A5FA', '#1D4ED8'), r(0, 14, 10, 40, '#94A3B8', K), e(0, -6, 22, 6, '#60A5FA', '#1D4ED8'), ...[-14, 0, 14].map((x) => p([[x, -6], [x - 3, -32], [x + 3, -32]], '#BAE6FD'))],
  tractor: [r(-8, 0, 56, 30, '#16A34A', K), r(-22, -22, 24, 22, '#BAE6FD', K), c(-24, 28, 20, '#1E293B', K), c(-24, 28, 8, '#94A3B8'), c(26, 34, 12, '#1E293B', K), c(26, 34, 5, '#94A3B8'), r(26, -4, 6, 20, '#475569')],
  cricketstumps: [...[-14, 0, 14].map((x) => r(x, 8, 5, 70, '#FDE68A', '#92400E')), r(-7, -26, 12, 3, '#B45309'), r(7, -26, 12, 3, '#B45309')],
  goalpost: [r(-40, 0, 5, 90, '#F8FAFC', '#94A3B8'), r(40, 0, 5, 90, '#F8FAFC', '#94A3B8'), r(0, -42, 85, 5, '#F8FAFC', '#94A3B8'), ...[-24, -8, 8, 24].map((x) => r(x, 0, 1.5, 84, '#CBD5E1')), r(0, -10, 80, 1.5, '#CBD5E1'), r(0, 14, 80, 1.5, '#CBD5E1')],

  // --- nature ---
  palmtree: [p([[-5, 44], [5, 44], [8, -14], [-2, -14]], '#92400E', K), r(0, 10, 12, 2, '#78350F'), r(0, 26, 12, 2, '#78350F'), leaf(2, -16, -165, 40, 7, '#16A34A'), leaf(2, -16, -15, 40, 7, '#16A34A'), leaf(2, -16, 150, 36, 7, '#15803D'), leaf(2, -16, 30, 36, 7, '#15803D'), leaf(2, -16, -125, 34, 7, '#22C55E'), leaf(2, -16, -55, 34, 7, '#22C55E'), c(-2, -12, 4, '#78350F'), c(6, -11, 4, '#78350F')],
  cactus: [r(0, 10, 22, 70, '#22C55E', '#166534'), r(-24, -2, 10, 30, '#22C55E', '#166534'), r(-17, 12, 20, 10, '#22C55E', '#166534'), r(24, -10, 10, 28, '#22C55E', '#166534'), r(17, 6, 20, 10, '#22C55E', '#166534'), c(0, -24, 3, '#F472B6')],
  pumpkin: [e(-12, 8, 20, 28, '#EA580C', '#9A3412'), e(12, 8, 20, 28, '#EA580C', '#9A3412'), e(0, 8, 20, 30, '#F97316', '#9A3412'), r(0, -26, 7, 12, '#166534'), p([[-12, 0], [-6, -8], [0, 0]], '#0F172A'), p([[0, 0], [6, -8], [12, 0]], '#0F172A'), p([[-14, 16], [0, 24], [14, 16], [0, 28]], '#0F172A')],
  snowman: [c(0, 24, 22, '#F8FAFC', '#94A3B8'), c(0, -8, 16, '#F8FAFC', '#94A3B8'), c(0, -32, 11, '#F8FAFC', '#94A3B8'), c(-4, -34, 1.8, K), c(4, -34, 1.8, K), p([[0, -31], [12, -29], [0, -28]], '#F97316'), r(0, -43, 20, 4, K), r(0, -49, 12, 10, K), c(0, -6, 2.4, K), c(0, 6, 2.4, K), c(0, 20, 2.6, K), c(0, 30, 2.6, K), r(-22, -8, 16, 2.5, '#78350F'), r(22, -8, 16, 2.5, '#78350F')],
  xmastree: [p([[0, -42], [-26, -8], [26, -8]], '#16A34A', K), p([[0, -22], [-34, 18], [34, 18]], '#15803D', K), p([[0, -2], [-42, 40], [42, 40]], '#166534', K), r(0, 44, 10, 8, '#78350F'), c(-8, 10, 3.5, '#EF4444'), c(12, 26, 3.5, '#FACC15'), c(-18, 30, 3.5, '#3B82F6'), c(6, -14, 3, '#EF4444'), p([[0, -52], [3, -44], [-3, -44]], '#FACC15')],
  bush: [c(-20, 22, 22, '#16A34A', '#166534'), c(18, 22, 24, '#22C55E', '#166534'), c(0, 10, 26, '#15803D', '#166534'), c(-12, 8, 3, '#EF4444'), c(14, 14, 3, '#EF4444')],
  rock: [p([[-38, 40], [-30, 8], [-8, -14], [20, -8], [38, 14], [42, 40]], '#94A3B8', K), p([[-8, -14], [20, -8], [4, 6]], '#CBD5E1')],

  // --- things people use ---
  shoe: [p([[-40, 20], [-40, -10], [-14, -14], [-6, 6], [34, 14], [44, 26], [44, 34], [-40, 34]], '#DC2626', K), r(2, 36, 88, 7, '#F8FAFC', K), r(-24, -2, 18, 3, '#F8FAFC')],
  crown: [p([[-38, 30], [-42, -22], [-20, 2], [0, -34], [20, 2], [42, -22], [38, 30]], '#FACC15', '#A16207'), r(0, 26, 76, 8, '#EAB308', '#A16207'), c(0, 4, 5, '#DC2626'), c(-22, 14, 3.5, '#3B82F6'), c(22, 14, 3.5, '#16A34A')],
  trophy: [p([[-24, -30], [24, -30], [18, 8], [-18, 8]], '#FACC15', '#A16207'), e(-26, -16, 9, 12, 'rgba(0,0,0,0)', '#A16207'), e(26, -16, 9, 12, 'rgba(0,0,0,0)', '#A16207'), r(0, 18, 8, 16, '#EAB308', '#A16207'), r(0, 34, 40, 10, '#78350F', K), c(0, -14, 5, '#FEF08A')],
  drum: [e(0, -14, 34, 10, '#F8FAFC', K), r(0, 8, 68, 44, '#DC2626', K), e(0, 30, 34, 10, '#B91C1C', K), p([[-26, -8], [-8, 28], [-2, 28], [-20, -8]], '#F8FAFC'), p([[26, -8], [8, 28], [2, 28], [20, -8]], '#F8FAFC'), r(-30, -34, 4, 26, '#B45309'), r(30, -34, 4, 26, '#B45309')],
  piano: [r(0, 0, 90, 48, '#0F172A', K), r(0, 16, 84, 18, '#F8FAFC', K), ...[-30, -14, 2, 18, 34].map((x) => r(x, 10, 7, 11, '#0F172A')), r(-38, 38, 6, 16, '#0F172A'), r(38, 38, 6, 16, '#0F172A')],
  diya: [p([[-34, 6], [34, 6], [22, 28], [-22, 28]], '#B45309', '#78350F'), e(0, -8, 8, 16, '#FB923C'), e(0, -4, 4, 9, '#FEF08A')],
  candle: [r(0, 14, 18, 56, '#FEF3C7', '#D6D3D1'), r(0, -14, 2.5, 8, K), e(0, -26, 7, 12, '#FB923C'), e(0, -23, 3.5, 7, '#FEF08A')],
  bell: [p([[-30, 22], [-22, -10], [0, -30], [22, -10], [30, 22]], '#FACC15', '#A16207'), r(0, 24, 68, 8, '#EAB308', '#A16207'), c(0, 34, 6, '#78350F')],
  lantern: [r(0, -34, 6, 14, '#475569'), r(0, -22, 40, 8, '#475569'), r(0, 4, 36, 46, '#FDE047', K), e(0, 4, 9, 17, '#F97316'), r(0, 32, 42, 8, '#475569')],
  telescope: [r(0, -6, 74, 16, '#475569', K), r(-30, -6, 16, 22, '#94A3B8', K), p([[-10, 2], [-30, 44], [-22, 44], [0, 6]], '#78350F'), p([[10, 2], [30, 44], [22, 44], [0, 6]], '#78350F'), c(34, -6, 6, '#BAE6FD')],
  trafficlight: [r(0, 4, 36, 82, '#1E293B', K), c(0, -22, 10, '#EF4444'), c(0, 4, 10, '#FACC15'), c(0, 30, 10, '#22C55E'), r(0, 46, 8, 8, '#475569')],
  streetlight: [r(0, 6, 7, 82, '#475569'), r(14, -32, 32, 6, '#475569'), p([[22, -30], [42, -30], [38, -20], [26, -20]], '#FDE047', K), p([[24, -18], [40, -18], [52, 40], [12, 40]], 'rgba(253,224,71,0.25)')],
  signboard: [r(0, 36, 8, 56, '#78350F'), r(0, -12, 80, 48, '#FDE68A', '#92400E'), r(0, -12, 62, 4, '#92400E'), r(0, -2, 50, 4, '#92400E')],
  pencil: [p([[-4, 40], [4, 40], [4, -26], [-4, -26]], '#FACC15', '#A16207'), p([[-4, -26], [4, -26], [0, -44]], '#FDE68A', '#A16207'), p([[-1.5, -38], [1.5, -38], [0, -44]], '#1E293B'), r(0, 40, 9, 8, '#F9A8D4', K)],
  schoolbag: [r(0, 8, 64, 70, '#2563EB', K), r(0, 24, 44, 26, '#1D4ED8', K), r(0, -30, 30, 10, '#1D4ED8', K), r(0, 2, 60, 5, '#FACC15'), c(0, 24, 4, '#FACC15')],
  lightbulb: [c(0, -10, 28, '#FEF08A', '#CA8A04'), r(0, 24, 22, 14, '#94A3B8', K), r(0, 36, 16, 6, '#475569', K), p([[-6, 14], [-4, 0], [0, 6], [4, 0], [6, 14]], '#F59E0B')],
  swing: [r(-36, 0, 5, 90, '#78350F'), r(36, 0, 5, 90, '#78350F'), r(0, -42, 84, 6, '#92400E'), r(-14, 4, 2, 80, '#94A3B8'), r(14, 4, 2, 80, '#94A3B8'), r(0, 38, 36, 6, '#B45309', K)],
  slide: [r(-30, 6, 6, 80, '#78350F'), p([[-28, -30], [-18, -34], [44, 38], [30, 40]], '#EF4444', K), r(-16, -34, 30, 5, '#B45309'), r(-26, 34, 3, 20, '#78350F')],
  umbrella_obj: [p([[-44, 0], [-30, -28], [0, -38], [30, -28], [44, 0], [26, -8], [8, 0], [-8, -8], [-26, 0]], '#EF4444', K), r(0, 18, 4, 56, '#475569'), p([[0, 42], [0, 48], [-9, 48], [-9, 42]], '#475569')],
  hotairballoon: [c(0, -16, 32, '#F97316', K), p([[-24, 6], [24, 6], [8, 26], [-8, 26]], '#F97316', K), r(0, 18, 8, 3, '#FACC15'), r(0, 36, 24, 14, '#B45309', K), r(-8, 28, 1.5, 12, K), r(8, 28, 1.5, 12, K), r(0, -16, 12, 56, '#FACC15')],
  sun_obj: [c(0, 0, 22, '#FDE047', '#F59E0B'), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return p([[Math.cos(a - 0.12) * 28, Math.sin(a - 0.12) * 28], [Math.cos(a) * 44, Math.sin(a) * 44], [Math.cos(a + 0.12) * 28, Math.sin(a + 0.12) * 28]], '#FACC15'); })],
  moon_obj: [c(0, 0, 36, '#FEF9C3', '#EAB308'), c(14, -6, 30, '#1E293B')],
  star_obj: [p([[0, -42], [11, -14], [42, -14], [17, 5], [26, 36], [0, 18], [-26, 36], [-17, 5], [-42, -14], [-11, -14]], '#FACC15', '#CA8A04')],
};
