import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type StyleProp, type ViewStyle } from 'react-native';

import { buildScene3D, sceneBounds, type Scene3D } from '@/figure/scene3d';
import type { FigureAnimation, FigureView as View3D } from '@/figure/types';

/**
 * Boneco 3D (teste). Porte do renderizador WebGL de `boneco-3d.html` para expo-gl:
 * chão com sombra suave, contorno branco (casca invertida) e corpo com
 * sombreamento em faixas. O corpo vem de `buildScene3D` (mesmo esqueleto e
 * movimentos do boneco 2D). Arrastar na horizontal gira a câmera.
 *
 * Um boneco por tela: cada um abre um contexto 3D, e o celular aguenta poucos.
 */
type Props = {
  anim: FigureAnimation;
  view: View3D;
  paused?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Chamado a cada ~1 s com o tempo médio de desenho por quadro (ms), para medir. */
  onStats?: (s: { fps: number; frameMs: number }) => void;
};

const YAW: Record<View3D, number> = { lateral: 90, frente: 18, costas: 198 };
const BG = [16 / 255, 16 / 255, 16 / 255];
const FLOOR = [26 / 255, 26 / 255, 28 / 255];
const LINE = [241 / 255, 241 / 255, 241 / 255];
const LIGHT = [0.5, 1.0, 0.55];
const OUTLINE = 0.012;
const PITCH = (12 * Math.PI) / 180;

export function Figure3D({ anim, view, paused = false, style, onStats }: Props) {
  // Estado lido pelo loop de desenho (refs: o loop não depende de renderizar o React).
  const live = useRef({ anim, paused, yaw: YAW[view], yawGoal: YAW[view], onStats });
  const bounds = useMemo(() => sceneBounds(anim), [anim]);
  const boundsRef = useRef(bounds);

  useEffect(() => {
    live.current.anim = anim;
    live.current.paused = paused;
    live.current.onStats = onStats;
    boundsRef.current = bounds;
  }, [anim, paused, onStats, bounds]);

  // Troca de vista: gira até o ângulo da vista pelo caminho mais curto.
  useEffect(() => {
    const L = live.current;
    let g = YAW[view];
    while (g - L.yaw > 180) g -= 360;
    while (g - L.yaw < -180) g += 360;
    L.yawGoal = g;
  }, [view]);

  // Arrastar na horizontal gira a câmera (na vertical, a tela rola normalmente).
  const dragX = useRef<number | null>(null);
  const touch = {
    // Pega o toque; se a tela começar a rolar na vertical, a rolagem toma o gesto (TerminationRequest).
    onStartShouldSetResponder: () => true,
    onResponderGrant: (e: GestureResponderEvent) => {
      dragX.current = e.nativeEvent.pageX;
    },
    onResponderMove: (e: GestureResponderEvent) => {
      const x = e.nativeEvent.pageX;
      const L = live.current;
      L.yaw -= (x - (dragX.current ?? x)) * 0.45;
      L.yawGoal = L.yaw;
      dragX.current = x;
    },
    onResponderRelease: () => {
      dragX.current = null;
    },
    onResponderTerminate: () => {
      dragX.current = null;
    },
    onResponderTerminationRequest: () => true,
  };

  const rafRef = useRef(0);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  function onContextCreate(gl: ExpoWebGLRenderingContext) {
    const R = initGL(gl);
    let last = 0;
    let phase = 0;
    let acc = 0;
    let frames = 0;
    let statsAt = 0;
    const cam = { t: [0, 0.85, 0], d: 3.5, init: false };
    const loop = (now: number) => {
      const L = live.current;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (!L.paused) phase = (phase + (dt * 1000) / L.anim.durationMs) % 1;
      const t0 = Date.now();
      const scene = buildScene3D(L.anim, phase);
      // Câmera: gira e reenquadra suavemente.
      const k = 1 - Math.exp(-dt * 4);
      L.yaw += (L.yawGoal - L.yaw) * k;
      const b = boundsRef.current;
      const target = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
      const W = gl.drawingBufferWidth;
      const H = gl.drawingBufferHeight;
      const asp = W / H;
      const f = 2 * Math.min(1, 1.35 / asp) * asp; // mesmo foco do protótipo (focal = min(w, 1,35·h))
      const halfH = (b.max[1] - b.min[1]) / 2;
      const halfW = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2;
      const dist = Math.max(halfH, halfW / asp) * f * 1.02 + Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]) * 0.2;
      if (!cam.init) {
        cam.t = target;
        cam.d = dist;
        cam.init = true;
      } else {
        for (let i = 0; i < 3; i++) cam.t[i] += (target[i] - cam.t[i]) * k;
        cam.d += (dist - cam.d) * k;
      }
      draw(gl, R, scene, L.yaw, cam.t, cam.d, f);
      gl.endFrameEXP();
      acc += Date.now() - t0;
      frames++;
      if (now - statsAt > 1000) {
        if (statsAt && L.onStats) L.onStats({ fps: (frames * 1000) / (now - statsAt), frameMs: acc / frames });
        statsAt = now;
        acc = 0;
        frames = 0;
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }

  return (
    <View style={[styles.stage, style]} {...touch}>
      <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} msaaSamples={4} />
    </View>
  );
}

// ---------------------------------------------------------------- WebGL

type GL = ExpoWebGLRenderingContext;
type Prog = { pr: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };
type Renderer = {
  floor: Prog;
  capP: Prog;
  boxP: Prog;
  vb: WebGLBuffer;
  ib: WebGLBuffer;
  bvb: WebGLBuffer;
  bib: WebGLBuffer;
  fb: WebGLBuffer;
  count: number;
  aP: number;
  aPos: number;
  aNor: number;
  aXZ: number;
};

const SHADOW_FN =
  'uniform vec4 uS[32];uniform int uN;' +
  'float soft(vec3 ro,vec3 rd,vec4 s,float k){vec3 oc=ro-s.xyz;float b=dot(oc,rd);float c=dot(oc,oc)-s.w*s.w;float h=b*b-c;' +
  'float d=sqrt(max(0.0,s.w*s.w-h))-s.w;float t=-b-sqrt(max(h,0.0));return (t<0.0)?1.0:smoothstep(0.0,1.0,2.5*k*d/t);}';
const VS_FLOOR =
  'attribute vec2 aXZ;uniform vec3 uT;uniform mat4 uVP;varying vec3 vW;' +
  'void main(){vW=vec3(aXZ.x+uT.x,0.0,aXZ.y+uT.z);gl_Position=uVP*vec4(vW,1.0);}';
const FS_FLOOR =
  'precision highp float;varying vec3 vW;uniform vec3 uLight,uBg,uFloor,uT;' +
  SHADOW_FN +
  'void main(){vec3 p=vec3(vW.x,0.0,vW.z);vec3 l=normalize(uLight);float sh=1.0;float occ=0.0;' +
  'for(int i=0;i<32;i++){if(i>=uN)break;vec4 s=uS[i];sh*=soft(p,l,s,1.6);vec3 r=s.xyz-p;float d=length(r);occ+=r.y*s.w*s.w/(d*d*d);}' +
  'vec3 col=uFloor*mix(0.55,1.0,sh)*mix(0.45,1.0,clamp(1.0-occ*0.9,0.0,1.0));' +
  'float fog=smoothstep(1.2,3.2,length(p.xz-uT.xz));gl_FragColor=vec4(mix(col,uBg,fog),1.0);}';
const VS_CAP =
  'attribute vec4 aP;uniform vec3 uA,uB;uniform vec2 uR;uniform float uO;uniform mat4 uVP;varying vec3 vN;' +
  'void main(){vec3 d=uB-uA;float l=length(d);vec3 ax=l>1e-4?d/l:vec3(0.0,1.0,0.0);' +
  'vec3 up=abs(ax.y)<0.95?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0);vec3 U=normalize(cross(ax,up));vec3 V=cross(ax,U);' +
  'float r=mix(uR.x,uR.y,aP.x)+uO;vec3 n=aP.y*ax+aP.z*U+aP.w*V;vec3 w=mix(uA,uB,aP.x)+r*n;vN=n;gl_Position=uVP*vec4(w,1.0);}';
const VS_BOX =
  'attribute vec3 aPos,aNor;uniform vec3 uC,uX,uY,uSz;uniform float uO;uniform mat4 uVP;varying vec3 vN;' +
  'void main(){vec3 Z=cross(uX,uY);vec3 s=uSz+2.0*uO;vec3 w=uC+aPos.x*s.x*uX+aPos.y*s.y*uY+aPos.z*s.z*Z;vN=aNor.x*uX+aNor.y*uY+aNor.z*Z;gl_Position=uVP*vec4(w,1.0);}';
const FS_TOON =
  'precision highp float;varying vec3 vN;uniform vec3 uCol,uLine,uLight;uniform float uO;' +
  'void main(){if(uO>0.0){gl_FragColor=vec4(uLine,1.0);return;}vec3 n=normalize(vN);float lit=dot(n,normalize(uLight));' +
  'float band=mix(0.74,0.9,smoothstep(-0.22,-0.16,lit));band=mix(band,1.0,smoothstep(0.42,0.48,lit));' +
  'gl_FragColor=vec4(uCol*band,1.0);}';

function program(gl: GL, vs: string, fs: string, uniforms: string[]): Prog {
  const pr = gl.createProgram()!;
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.warn('[Figure3D]', gl.getShaderInfoLog(sh));
    gl.attachShader(pr, sh);
  }
  gl.linkProgram(pr);
  const u: Prog['u'] = {};
  for (const name of uniforms) u[name] = gl.getUniformLocation(pr, name);
  return { pr, u };
}

function initGL(gl: GL): Renderer {
  const floor = program(gl, VS_FLOOR, FS_FLOOR, ['uT', 'uVP', 'uLight', 'uBg', 'uFloor', 'uS', 'uN']);
  const capP = program(gl, VS_CAP, FS_TOON, ['uA', 'uB', 'uR', 'uO', 'uVP', 'uCol', 'uLine', 'uLight']);
  const boxP = program(gl, VS_BOX, FS_TOON, ['uC', 'uX', 'uY', 'uSz', 'uO', 'uVP', 'uCol', 'uLine', 'uLight']);
  // Malha da cápsula: duas meias-esferas ligadas (t = 0 numa ponta, 1 na outra).
  const N = 20;
  const Mr = 6;
  const v: number[] = [];
  const idx: number[] = [];
  const rows: [number, number, number][] = [];
  for (let i = 0; i <= Mr; i++) {
    const ph = -Math.PI / 2 + ((Math.PI / 2) * i) / Mr;
    rows.push([0, Math.sin(ph), Math.cos(ph)]);
  }
  for (let i = 0; i <= Mr; i++) {
    const ph = ((Math.PI / 2) * i) / Mr;
    rows.push([1, Math.sin(ph), Math.cos(ph)]);
  }
  for (const [t, ax, rs] of rows)
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      v.push(t, ax, rs * Math.cos(a), rs * Math.sin(a));
    }
  for (let r = 0; r < rows.length - 1; r++)
    for (let k = 0; k < N; k++) {
      const a = r * (N + 1) + k;
      const b = a + N + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const vb = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  const ib = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  // Cubo unitário com normais.
  const bv: number[] = [];
  const bi: number[] = [];
  for (let ax = 0; ax < 3; ax++)
    for (const sg of [-1, 1]) {
      const nrm = [0, 0, 0];
      nrm[ax] = sg;
      const u = (ax + 1) % 3;
      const w2 = (ax + 2) % 3;
      const o = bv.length / 6;
      for (const [cu, cw] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const q = [0, 0, 0];
        q[ax] = sg * 0.5;
        q[u] = cu * 0.5;
        q[w2] = cw * 0.5;
        bv.push(q[0], q[1], q[2], nrm[0], nrm[1], nrm[2]);
      }
      if (sg > 0) bi.push(o, o + 1, o + 2, o, o + 2, o + 3);
      else bi.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
  const bvb = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, bvb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bv), gl.STATIC_DRAW);
  const bib = gl.createBuffer()!;
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(bi), gl.STATIC_DRAW);
  // Chão: só perto do boneco (a névoa some com ele), para gastar menos com a sombra.
  const fb = gl.createBuffer()!;
  gl.bindBuffer(gl.ARRAY_BUFFER, fb);
  const S = 3.4;
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-S, -S, S, -S, S, S, -S, -S, S, S, -S, S]), gl.STATIC_DRAW);
  return {
    floor,
    capP,
    boxP,
    vb,
    ib,
    bvb,
    bib,
    fb,
    count: idx.length,
    aP: gl.getAttribLocation(capP.pr, 'aP'),
    aPos: gl.getAttribLocation(boxP.pr, 'aPos'),
    aNor: gl.getAttribLocation(boxP.pr, 'aNor'),
    aXZ: gl.getAttribLocation(floor.pr, 'aXZ'),
  };
}

const rgbCache = new Map<string, number[]>();
function rgb(hex: string): number[] {
  let c = rgbCache.get(hex);
  if (!c) {
    const n = parseInt(hex.slice(1), 16);
    c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
    rgbCache.set(hex, c);
  }
  return c;
}

function draw(gl: GL, G: Renderer, scene: Scene3D, yawDeg: number, T: number[], D: number, f: number) {
  const W = gl.drawingBufferWidth;
  const H = gl.drawingBufferHeight;
  const yaw = (yawDeg * Math.PI) / 180;
  const eye = [T[0] + D * Math.cos(PITCH) * Math.cos(yaw), T[1] + D * Math.sin(PITCH), T[2] + D * Math.cos(PITCH) * Math.sin(yaw)];
  const nrm = (a: number[]) => {
    const l = Math.hypot(a[0], a[1], a[2]);
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = nrm([eye[0] - T[0], eye[1] - T[1], eye[2] - T[2]]);
  const x = nrm(cross([0, 1, 0], z));
  const y = cross(z, x);
  const view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const asp = W / H;
  const nr = 0.1;
  const fr = 40;
  const proj = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + nr) / (nr - fr), -1, 0, 0, (2 * fr * nr) / (nr - fr), 0];
  const vp = new Float32Array(16);
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++) {
      let s = 0;
      for (let m = 0; m < 4; m++) s += proj[m * 4 + row] * view[col * 4 + m];
      vp[col * 4 + row] = s;
    }
  const camDir = [Math.cos(yaw), 0, Math.sin(yaw)];

  const Sarr = new Float32Array(128);
  scene.shadows.forEach((s, i) => Sarr.set(s, i * 4));

  gl.viewport(0, 0, W, H);
  gl.clearColor(BG[0], BG[1], BG[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);

  const F = G.floor;
  gl.useProgram(F.pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, G.fb);
  gl.enableVertexAttribArray(G.aXZ);
  gl.vertexAttribPointer(G.aXZ, 2, gl.FLOAT, false, 0, 0);
  gl.uniformMatrix4fv(F.u.uVP, false, vp);
  gl.uniform3fv(F.u.uT, T);
  gl.uniform3fv(F.u.uLight, LIGHT);
  gl.uniform3fv(F.u.uBg, BG);
  gl.uniform3fv(F.u.uFloor, FLOOR);
  gl.uniform4fv(F.u.uS, Sarr);
  gl.uniform1i(F.u.uN, scene.shadows.length);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.disableVertexAttribArray(G.aXZ);

  const C = G.capP;
  const X = G.boxP;
  const boxes = scene.boxes.filter((b) => !b.hideFrom || dot(b.hideFrom, camDir) < 0.3);
  const drawCaps = (outline: boolean) => {
    gl.useProgram(C.pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.vb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.ib);
    gl.enableVertexAttribArray(G.aP);
    gl.vertexAttribPointer(G.aP, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(C.u.uVP, false, vp);
    gl.uniform3fv(C.u.uLight, LIGHT);
    gl.uniform3fv(C.u.uLine, LINE);
    gl.uniform1f(C.u.uO, outline ? OUTLINE : 0);
    if (outline) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.BACK);
    } else gl.disable(gl.CULL_FACE);
    for (const o of scene.caps) {
      gl.uniform3fv(C.u.uA, o.a);
      gl.uniform3fv(C.u.uB, o.b);
      gl.uniform2f(C.u.uR, o.ra, o.rb);
      gl.uniform3fv(C.u.uCol, rgb(o.color));
      gl.drawElements(gl.TRIANGLES, G.count, gl.UNSIGNED_SHORT, 0);
    }
    gl.disableVertexAttribArray(G.aP);
  };
  const drawBoxes = (outline: boolean) => {
    if (!boxes.length) return;
    gl.useProgram(X.pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, G.bvb);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, G.bib);
    gl.enableVertexAttribArray(G.aPos);
    gl.enableVertexAttribArray(G.aNor);
    gl.vertexAttribPointer(G.aPos, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(G.aNor, 3, gl.FLOAT, false, 24, 12);
    gl.uniformMatrix4fv(X.u.uVP, false, vp);
    gl.uniform3fv(X.u.uLight, LIGHT);
    gl.uniform3fv(X.u.uLine, LINE);
    gl.uniform1f(X.u.uO, outline ? OUTLINE : 0);
    if (outline) {
      gl.enable(gl.CULL_FACE);
      gl.cullFace(gl.FRONT);
    } else gl.disable(gl.CULL_FACE);
    for (const bx of boxes) {
      gl.uniform3fv(X.u.uC, bx.c);
      gl.uniform3fv(X.u.uX, bx.x);
      gl.uniform3fv(X.u.uY, bx.y);
      gl.uniform3fv(X.u.uSz, bx.s);
      gl.uniform3fv(X.u.uCol, rgb(bx.color));
      gl.drawElements(gl.TRIANGLES, 36, gl.UNSIGNED_SHORT, 0);
    }
    gl.disableVertexAttribArray(G.aNor);
    gl.disableVertexAttribArray(G.aPos);
  };
  drawCaps(true);
  drawBoxes(true);
  drawCaps(false);
  drawBoxes(false);
  gl.disable(gl.CULL_FACE);
}

const styles = StyleSheet.create({
  stage: {
    width: '100%',
    aspectRatio: 13 / 10,
    backgroundColor: '#101010',
    borderRadius: 13,
    overflow: 'hidden',
  },
});
