/**
 * Cena 3D do boneco (teste do visual 3D, baseado em `boneco-3d.html`).
 *
 * Usa o mesmo esqueleto e os mesmos movimentos do boneco 2D (`placedSkeleton` +
 * `poseAt`), então os 113 exercícios funcionam sem refazer nenhum. Aqui o corpo
 * vira primitivas 3D, no estilo manequim: cápsulas (membros), esferas
 * (articulações e cabeça) e caixas (cadeira, aparelhos). O desenho fica em
 * `components/figure/Figure3D.tsx`.
 *
 * Unidades: as do esqueleto (altura em pé ≈ 360) × `U`, para ficar em "metros"
 * como no protótipo. Eixos: x = frente, y = cima, z = lateral.
 */
import { placedSkeleton, type Side } from './build';
import { add, normalize, scale, sub, sum, type Vec3 } from './math';
import { BIKE, ELLIPTICAL, poseAt, TREADMILL_DECK } from './motion';
import type { FigureAnimation, FigureMuscle } from './types';

export const U = 1 / 205;

export type Capsule = { a: Vec3; b: Vec3; ra: number; rb: number; color: string };
export type Box = {
  c: Vec3;
  x: Vec3;
  y: Vec3;
  s: Vec3;
  color: string;
  /** Some quando a câmera olha deste lado (parede entre a câmera e o boneco). */
  hideFrom?: Vec3;
};
/** Esfera usada só para a sombra suave no chão: [x, y, z, raio]. */
export type ShadowSphere = [number, number, number, number];
export type Scene3D = { caps: Capsule[]; boxes: Box[]; shadows: ShadowSphere[] };

export const COLORS3D = {
  body: '#5B5B5E',
  green: '#22A06E',
  prop: '#47474A',
  metal: '#8E8E92',
  band: '#E8734A',
  rope: '#F0B440',
  mat: '#1F3A33',
};

const C = COLORS3D;
const X: Vec3 = [1, 0, 0];
const Y: Vec3 = [0, 1, 0];

/** Cena do instante `t` (0 a 1) do ciclo. */
export function buildScene3D(anim: FigureAnimation, t: number): Scene3D {
  const p = poseAt(anim.motion, t);
  const S = placedSkeleton(p);
  const hl = (m: FigureMuscle) => anim.highlight.includes(m);
  const caps: Capsule[] = [];
  const boxes: Box[] = [];
  const shadows: ShadowSphere[] = [];
  const w = (v: Vec3): Vec3 => [v[0] * U, v[1] * U, v[2] * U];

  /** Cápsula em unidades do esqueleto (raios também). `sh` = quantas esferas de sombra. */
  const cap = (A: Vec3, B: Vec3, ra: number, rb: number, color: string = C.body, sh = 0) => {
    caps.push({ a: w(A), b: w(B), ra: ra * U, rb: rb * U, color });
    for (let i = 0; i < sh; i++) {
      const k = (i + 0.5) / sh;
      const q = w(add(A, scale(sub(B, A), k)));
      shadows.push([q[0], q[1], q[2], (ra + (rb - ra) * k) * U]);
    }
  };
  const ball = (Cn: Vec3, r: number, color: string = C.body, sh = false) => {
    cap(Cn, Cn, r, r, color);
    if (sh) {
      const q = w(Cn);
      shadows.push([q[0], q[1], q[2], r * U]);
    }
  };
  /** Caixa alinhada aos eixos, por cantos (unidades do esqueleto). */
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string = C.prop) =>
    boxes.push({
      c: w([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]),
      x: X,
      y: Y,
      s: [Math.abs(x1 - x0) * U, Math.abs(y1 - y0) * U, Math.abs(z1 - z0) * U],
      color,
    });

  const { P, up, fwd, right, fwdL, rightL } = S;
  const green = (m: FigureMuscle) => (hl(m) ? C.green : null);

  // --- Tronco (como no protótipo: dois "cilindros" lado a lado, que se juntam no meio)
  const mid = add(P, scale(up, 52));
  const chestTop = add(P, scale(up, 98));
  const shoulderLine = add(P, scale(up, 100));
  cap(add(P, scale(rightL, -11)), add(P, scale(rightL, 11)), 15, 15);
  for (const s of [-1, 1]) {
    cap(add(P, scale(rightL, 6 * s)), add(mid, scale(right, 6 * s)), 13.5, 15);
    cap(add(mid, scale(right, 8 * s)), add(chestTop, scale(right, 10 * s)), 15.5, 17);
  }
  cap(add(shoulderLine, scale(right, -24)), add(shoulderLine, scale(right, 24)), 9, 9);
  shadows.push([...w(add(P, scale(up, 26))), 20 * U], [...w(add(P, scale(up, 76))), 24 * U]);

  // Músculos do tronco: faixas verdes na superfície (frente: peito e abdômen; costas: dorsais, trapézio, lombar)
  const surf = (side: number, h: number, depth: number, lower = false) =>
    sum(P, scale(lower ? rightL : right, side), scale(up, h), scale(lower ? fwdL : fwd, depth));
  if (hl('abdomen')) cap(surf(0, 26, 13, true), surf(0, 72, 15), 7.5, 8, C.green);
  if (hl('lombar')) cap(surf(0, 24, -12, true), surf(0, 50, -12, true), 7, 7, C.green);
  for (const s of [-1, 1]) {
    if (hl('peitoral')) cap(surf(10 * s, 92, 14), surf(11 * s, 80, 15), 8.5, 7.5, C.green);
    if (hl('dorsais')) cap(surf(14 * s, 92, -10), surf(10 * s, 58, -11), 7, 6, C.green);
    if (hl('trapezio')) cap(surf(4 * s, 112, -6), surf(16 * s, 102, -8), 6, 5.5, C.green);
  }

  // --- Pescoço e cabeça
  cap(add(P, scale(up, 106)), add(P, scale(up, 124)), 6, 5.5);
  ball(S.head, 20.5, C.body, true);

  // --- Membros
  for (const side of [1, -1] as Side[]) {
    const L = S.sides[side];
    // Glúteo: bola atrás do quadril
    ball(sum(P, scale(rightL, 10 * side), scale(fwdL, -9), scale(up, -2)), 12.5, green('gluteos') ?? C.body);
    ball(L.hip, 13);

    // Coxa, canela e pé
    cap(L.hip, L.knee, 9.6, 8.4, C.body, 3);
    const thighF = normalize(sub(L.knee, L.hip));
    const shinF = normalize(sub(L.ankle, L.knee));
    const legFwd = (dirAlong: Vec3) => normalize(sub(L.footDir, scale(dirAlong, dirAlongDot(L.footDir, dirAlong))));
    const tf = legFwd(thighF);
    const sf = legFwd(shinF);
    const along = (a: Vec3, b: Vec3, k: number) => add(a, scale(sub(b, a), k));
    if (hl('quadriceps'))
      cap(add(along(L.hip, L.knee, 0.2), scale(tf, 5)), add(along(L.hip, L.knee, 0.8), scale(tf, 4)), 6, 5.2, C.green);
    if (hl('posteriores_coxa'))
      cap(add(along(L.hip, L.knee, 0.22), scale(tf, -5)), add(along(L.hip, L.knee, 0.8), scale(tf, -4)), 6, 5, C.green);
    ball(L.knee, 10);
    cap(L.knee, L.ankle, 8, 6.2, C.body, 3);
    if (hl('panturrilhas'))
      cap(add(along(L.knee, L.ankle, 0.15), scale(sf, -4.5)), add(along(L.knee, L.ankle, 0.6), scale(sf, -3.5)), 6, 4.5, C.green);
    ball(L.ankle, 8);
    cap(
      sum(L.ankle, scale(L.footDir, -10), scale(L.footNormal, 2)),
      sum(L.ankle, scale(L.footDir, 30), scale(L.footNormal, 3)),
      6.4,
      5.6,
      C.body,
      1,
    );

    // Braço, antebraço e mão
    cap(L.shoulder, L.elbow, 7, 6, C.body, 2);
    const armF = normalize(sub(L.elbow, L.shoulder));
    const af = normalize(sub(fwd, scale(armF, dirAlongDot(fwd, armF))));
    if (hl('biceps'))
      cap(add(along(L.shoulder, L.elbow, 0.22), scale(af, 3.5)), add(along(L.shoulder, L.elbow, 0.78), scale(af, 3)), 4.8, 4, C.green);
    if (hl('triceps'))
      cap(add(along(L.shoulder, L.elbow, 0.22), scale(af, -3.5)), add(along(L.shoulder, L.elbow, 0.78), scale(af, -3)), 4.8, 4, C.green);
    ball(L.shoulder, 10.4, green('deltoides') ?? C.body, true);
    ball(L.elbow, 8);
    cap(L.elbow, L.wrist, 5.8, 5);
    ball(L.hand, 7.6, C.body, true);
  }

  // --- Equipamentos
  const disc = (c: Vec3, axisIn: Vec3, rad: number, thick: number, color: string = C.prop) => {
    const axis = normalize(axisIn);
    // Disco = cápsula curta e larga (raio grande, comprimento pequeno).
    cap(add(c, scale(axis, -thick / 2)), add(c, scale(axis, thick / 2)), rad, rad, color);
  };
  const dumbbell = (c: Vec3, axisIn: Vec3) => {
    const axis = normalize(axisIn);
    cap(add(c, scale(axis, -13)), add(c, scale(axis, 13)), 2.4, 2.4, C.metal);
    disc(add(c, scale(axis, -12)), axis, 9, 5);
    disc(add(c, scale(axis, 12)), axis, 9, 5);
  };
  const props = anim.props ?? {};
  if (props.dumbbell === 'two' || props.dumbbell === 'right') {
    const axis: Vec3 = props.dumbbellAxis === 'x' ? [1, 0, 0] : [0, 0, 1];
    for (const side of (props.dumbbell === 'two' ? [1, -1] : [1]) as Side[]) dumbbell(S.sides[side].hand, axis);
  }
  if (props.dumbbell === 'one') {
    const R = S.sides[1];
    const mid2 = scale(add(R.hand, S.sides[-1].hand), 0.5);
    if (props.dumbbellAxis === 'z') dumbbell(mid2, [0, 0, 1]);
    else dumbbell(add(mid2, scale(R.foreDir, 12)), R.foreDir);
  }
  const line = (a: Vec3, b: Vec3, r: number, color: string) => cap(a, b, r, r, color);
  if (props.rope && p.ropeAngle !== undefined) {
    const hL = S.sides[-1].hand;
    const hR = S.sides[1].hand;
    const cx = (hL[0] + hR[0]) / 2 - 8;
    const top = 376;
    const bot = -2;
    const A = p.ropeAngle;
    const ropePoint: Vec3 = [cx + 88 * Math.sin(A), (top + bot) / 2 + ((top - bot) / 2) * Math.cos(A), 0];
    const ctrl = sub(scale(ropePoint, 2), scale(add(hL, hR), 0.5));
    let prev = hL;
    for (let i = 1; i <= 12; i++) {
      const s = i / 12;
      const q = sum(scale(hL, (1 - s) * (1 - s)), scale(ctrl, 2 * s * (1 - s)), scale(hR, s * s));
      line(prev, q, 1.5, C.rope);
      prev = q;
    }
  }
  if (props.band) {
    const R = S.sides[1];
    const Lf = S.sides[-1];
    if (props.band === 'hands') line(R.hand, Lf.hand, 1.6, C.band);
    else if (props.band === 'feet') {
      for (const Lm of [R, Lf]) line(Lm.hand, sum(Lm.ankle, scale(Lm.footDir, 12), scale(Lm.footNormal, 8)), 1.6, C.band);
    } else {
      const fixed: Vec3 = [props.band.x, props.band.y, 0];
      for (const Lm of [R, Lf]) line(Lm.hand, fixed, 1.6, C.band);
      ball(fixed, 4, C.prop);
    }
  }
  if (props.miniband) {
    const k = props.miniband === 'knees' ? 'knee' : 'ankle';
    const lift = (side: Side) => {
      const Lm = S.sides[side];
      return k === 'knee' ? add(Lm.knee, scale(sub(Lm.hip, Lm.knee), 0.15)) : Lm.ankle;
    };
    line(lift(1), lift(-1), 3, C.band);
  }
  if (props.barbell) {
    const R = S.sides[1];
    const c = props.barbell === 'back' ? sum(P, scale(up, 106), scale(fwd, -16)) : scale(add(R.hand, S.sides[-1].hand), 0.5);
    const z: Vec3 = [0, 0, 1];
    cap(add(c, scale(z, -88)), add(c, scale(z, 88)), 2.2, 2.2, C.metal);
    for (const s of [-1, 1]) for (const off of [64, 72]) disc(add(c, scale(z, off * s)), z, 34, 6);
  }
  if (props.kettlebell) {
    const R = S.sides[1];
    const grip = props.kettlebell === 'both' ? scale(add(R.hand, S.sides[-1].hand), 0.5) : R.hand;
    const dirK: Vec3 = props.kettlebellHang === 'down' ? [0, -1, 0] : props.kettlebellHang === 'up' ? [0, 1, 0] : R.foreDir;
    cap(grip, add(grip, scale(dirK, 8)), 3, 3, C.metal);
    ball(add(grip, scale(dirK, 19)), 12.5, C.prop, true);
  }
  if (props.bar) {
    const { x, y } = props.bar;
    cap([x, y, -70], [x, y, 70], 2.6, 2.6, C.metal);
    if (props.bar.posts) for (const s of [-1, 1]) box(x - 3, x + 3, 0, y, 70 * s - 3, 70 * s + 3);
  }
  if (props.treadmill) {
    const d = TREADMILL_DECK;
    box(-150, 165, 0, d, -38, 38);
    for (const z of [-34, 34]) {
      line([142, d, z], [158, 236, z], 2.5, C.metal);
      line([158, 236, z], [100, 238, z], 2.5, C.metal);
    }
    box(150, 178, 230, 260, -30, 30);
  }
  if (props.bike) {
    const [hx, hy] = BIKE.hip;
    const [cx, cy] = BIKE.crank;
    line([-90, 5, 0], [150, 5, 0], 3.5, C.metal);
    line([cx, cy, 0], [hx + 6, hy - 22, 0], 3.5, C.metal);
    box(hx - 18, hx + 22, hy - 22, hy - 14, -10, 10);
    line([cx, cy, 0], [BIKE.handle[0] - 12, BIKE.handle[1] - 30, 0], 3.5, C.metal);
    line([BIKE.handle[0] - 12, BIKE.handle[1] - 30, 0], [BIKE.handle[0], BIKE.handle[1], 0], 3, C.metal);
    line([BIKE.handle[0], BIKE.handle[1], -26], [BIKE.handle[0], BIKE.handle[1], 26], 2.5, C.metal);
    disc([118, 62, 0], [0, 0, 1], 40, 8);
    for (const side of [1, -1] as Side[]) {
      const a = S.sides[side].ankle;
      line([cx, cy, 20 * side], [a[0], a[1], 20 * side], 2, C.metal);
    }
  }
  if (props.elliptical) {
    const [px, py] = ELLIPTICAL.pivot;
    line([-110, 5, 0], [140, 5, 0], 3.5, C.metal);
    line([140, 5, 0], [px, py + 60, 0], 4, C.metal);
    box(px - 4, px + 20, py + 60, py + 90, -22, 22);
    for (const side of [1, -1] as Side[]) {
      const Lm = S.sides[side];
      const z = 24 * side;
      line([px, py, z], Lm.hand, 2.5, C.metal);
      const f = sum(Lm.ankle, scale(Lm.footNormal, 9));
      line(add(f, [-26, 0, 0]), add(f, [24, 0, 0]), 3, C.metal);
      line(f, [px, py, z], 2, C.metal);
    }
  }
  if (props.chair) {
    const o = props.chair === true ? {} : props.chair;
    const ox = o.x ?? 0;
    const fx = (x: number) => (o.flip ? 4 - x : x) + ox;
    const cbox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
      const a = fx(x0);
      const b = fx(x1);
      box(Math.min(a, b), Math.max(a, b), y0, y1, z0, z1);
    };
    cbox(-42, 50, 75, 84, -30, 30);
    for (const x of [-38, 46]) for (const z of [-27, 27]) cbox(x - 2, x + 2, 0, 75, z - 2, z + 2);
    cbox(-44, -36, 84, 165, -30, 30);
  }
  if (props.wall !== undefined) {
    const x = props.wall;
    const x2 = x + (x > 0 ? 14 : -14);
    box(Math.min(x, x2), Math.max(x, x2), 0, 400, -70, 70);
    boxes[boxes.length - 1].hideFrom = [x > 0 ? 1 : -1, 0, 0];
  }
  if (props.mat) box(-215, 30, 0, 2, -38, 38, C.mat);

  return { caps, boxes, shadows: shadows.slice(0, 32) };
}

function dirAlongDot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

/** Caixa que envolve o ciclo inteiro (para enquadrar a câmera). Em "metros". */
export function sceneBounds(anim: FigureAnimation): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [1e9, 1e9, 1e9];
  const max: Vec3 = [-1e9, -1e9, -1e9];
  for (let i = 0; i < 16; i++) {
    const sc = buildScene3D(anim, i / 16);
    for (const c of sc.caps)
      for (const q of [c.a, c.b])
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], q[k] - c.ra);
          max[k] = Math.max(max[k], q[k] + c.ra);
        }
    // Caixas (cadeira, aparelhos), menos a parede, que é alta e não precisa caber inteira.
    for (const b of sc.boxes)
      if (!b.hideFrom)
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], b.c[k] - b.s[k] / 2);
          max[k] = Math.max(max[k], b.c[k] + b.s[k] / 2);
        }
  }
  min[1] = Math.min(min[1], 0);
  return { min, max };
}
