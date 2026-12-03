// Troca o letreiro antigo pintado nas fotos por "MOLINARI'S", no mesmo lugar e perspectiva.
// Lê de referencias/base e grava em public/img. Uso: node scripts/marca.mjs  (requer Google Chrome)
import sharp from 'sharp';
import { chromium } from 'playwright-core';
import { copyFileSync, readdirSync } from 'node:fs';

/* ---------- letras: desenhadas uma vez, em fonte condensada do Windows ---------- */
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const png = await page.evaluate(async () => {
  await document.fonts.load('700 400px Bahnschrift');
  const c = document.createElement('canvas'); c.width = 3200; c.height = 700;
  const g = c.getContext('2d');
  const setup = () => { g.font = '700 400px Bahnschrift, "Arial Narrow", Arial'; g.fontStretch = 'condensed'; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; };
  setup();
  const m = g.measureText("MOLINARI'S"), cap = g.measureText('H').actualBoundingBoxAscent;
  c.width = Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight); c.height = Math.ceil(cap);
  setup();
  g.fillText("MOLINARI'S", m.actualBoundingBoxLeft, cap);
  return c.toDataURL('image/png').split(',')[1];
});
await browser.close();
const T = await sharp(Buffer.from(png, 'base64')).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
const sample = (u, v) => {
  if (u < 0 || u >= 1 || v < 0 || v >= 1) return 0;
  const x = Math.min(T.info.width - 1, (u * T.info.width) | 0), y = Math.min(T.info.height - 1, (v * T.info.height) | 0);
  return T.data[y * T.info.width + x] / 255;
};

/** preenchimento por difusão (push-pull) dos pixels marcados */
function fill(d, w, h, mask) {
  const lv = [{ w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) }];
  for (let i = 0; i < w * h; i++) if (!mask[i]) { lv[0].a[i] = 1; for (let k = 0; k < 3; k++) lv[0].c[i * 3 + k] = d[i * 3 + k]; }
  while (lv.at(-1).w > 1 || lv.at(-1).h > 1) {
    const p = lv.at(-1), nw = Math.ceil(p.w / 2), nh = Math.ceil(p.h / 2), n = { w: nw, h: nh, c: new Float32Array(nw * nh * 3), a: new Float32Array(nw * nh) };
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = y * p.w + x, j = (y >> 1) * nw + (x >> 1); n.a[j] += p.a[i]; for (let k = 0; k < 3; k++) n.c[j * 3 + k] += p.c[i * 3 + k] * p.a[i]; }
    for (let j = 0; j < nw * nh; j++) if (n.a[j] > 0) { for (let k = 0; k < 3; k++) n.c[j * 3 + k] /= n.a[j]; n.a[j] = Math.min(1, n.a[j]); }
    lv.push(n);
  }
  for (let l = lv.length - 2; l >= 0; l--) {
    const p = lv[l], q = lv[l + 1];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const i = y * p.w + x; if (p.a[i] >= 1) continue;
      const fx = Math.max(0, Math.min(q.w - 1, x / 2 - 0.25)), fy = Math.max(0, Math.min(q.h - 1, y / 2 - 0.25)), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(q.w - 1, x0 + 1), y1 = Math.min(q.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      for (let k = 0; k < 3; k++) {
        const v = (q.c[(y0 * q.w + x0) * 3 + k] * (1 - tx) + q.c[(y0 * q.w + x1) * 3 + k] * tx) * (1 - ty) + (q.c[(y1 * q.w + x0) * 3 + k] * (1 - tx) + q.c[(y1 * q.w + x1) * 3 + k] * tx) * ty;
        p.c[i * 3 + k] = p.c[i * 3 + k] * p.a[i] + v * (1 - p.a[i]);
      }
      p.a[i] = 1;
    }
  }
  for (let i = 0; i < w * h; i++) if (mask[i]) for (let k = 0; k < 3; k++) d[i * 3 + k] = lv[0].c[i * 3 + k];
}

const mix = (a, b, t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t);
/** ponto (u,v) dentro do quadrilátero [sup-esq, sup-dir, inf-dir, inf-esq] */
const at = (q, u, v) => [0, 1].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v);
function inv(q, x, y) {
  let u = 0.5, v = 0.5;
  for (let n = 0; n < 8; n++) {
    const [px, py] = at(q, u, v), ex = px - x, ey = py - y;
    const a = at(q, u + 1e-3, v), b = at(q, u, v + 1e-3);
    const j11 = (a[0] - px) / 1e-3, j21 = (a[1] - py) / 1e-3, j12 = (b[0] - px) / 1e-3, j22 = (b[1] - py) / 1e-3, det = j11 * j22 - j12 * j21;
    if (!det) break;
    u -= (ex * j22 - ey * j12) / det; v -= (ey * j11 - ex * j21) / det;
  }
  return [u, v];
}
const inside = (poly, x, y) => poly.reduce((c, [x1, y1], i) => { const [x2, y2] = poly[(i + 1) % poly.length]; return (y1 > y) !== (y2 > y) && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1) ? !c : c; }, false);

const STYLE = {
  letreiro: { color: () => [24, 12, 6], glow: [255, 178, 96], glowSize: 3.2, glowGain: 1.7, edge: [255, 232, 190] },
  toalha: { color: (u, v, x, y) => mix([232, 214, 200], [168, 142, 126], ((x * 7 + y * 13) % 5) / 7) },
  metal: { color: (u, v) => mix([238, 236, 232], [150, 144, 138], Math.abs(u - 0.4) * 1.1 + v * 0.15) },
  ouro: { color: (u, v) => mix([226, 175, 124], [160, 116, 80], v * 0.6 + u * 0.3) },
  clube: { color: (u, v) => mix([250, 249, 247], [176, 172, 168], Math.max(0, v - 0.55) * 2), shadow: true, keepGold: true, lettersOnly: 6 },
};

/**
 * quad: caixa das maiúsculas do nome antigo [sup-esq, sup-dir, inf-dir, inf-esq].
 * w/h: tamanho do novo nome em relação à caixa antiga; right: alinha pela direita.
 * top/bottom/side: folga (fração da altura/largura) da área apagada (top cobre o til).
 */
function paint(d, W, H, { quad, style, w = 1.12, h = 0.66, right = false, top = 0.36, bottom = 0.08, side = 0.05 }) {
  const s = STYLE[style];
  const area = [at(quad, -side, -top), at(quad, 1 + side, -top), at(quad, 1 + side, 1 + bottom), at(quad, -side, 1 + bottom)];
  const u1 = right ? 1 + side * 0.6 : 0.5 + w / 2, u0 = u1 - w, v0 = (1 - h) / 2 - 0.04;
  const q = [at(quad, u0, v0), at(quad, u1, v0), at(quad, u1, v0 + h), at(quad, u0, v0 + h)];
  const xs = [...area, ...q].map((p) => p[0]), ys = [...area, ...q].map((p) => p[1]), pad = 14;
  const bx = Math.max(0, Math.floor(Math.min(...xs)) - pad), by = Math.max(0, Math.floor(Math.min(...ys)) - pad);
  const bw = Math.min(W, Math.ceil(Math.max(...xs)) + pad) - bx, bh = Math.min(H, Math.ceil(Math.max(...ys)) + pad) - by;
  const box = Buffer.alloc(bw * bh * 3), mask = new Uint8Array(bw * bh), gold = [];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const i = y * bw + x, o = ((by + y) * W + bx + x) * 3;
    d.copy(box, i * 3, o, o + 3);
    if (inside(area, bx + x + 0.5, by + y + 0.5)) { mask[i] = 1; if (s.keepGold && d[o] > 150 && d[o] - d[o + 2] > 55) gold.push([i, d[o], d[o + 1], d[o + 2]]); }
  }
  if (s.lettersOnly) {
    const lit = new Uint8Array(bw * bh);
    for (let i = 0; i < bw * bh; i++) if (mask[i] && (box[i * 3] + box[i * 3 + 1] + box[i * 3 + 2]) / 3 > 62 && box[i * 3] - box[i * 3 + 2] <= 55) lit[i] = 1;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      let near = 0;
      for (let a = -s.lettersOnly; a <= s.lettersOnly && !near; a++) for (let b = -s.lettersOnly; b <= s.lettersOnly; b++) if (lit[(y + a) * bw + x + b] && x + b >= 0 && x + b < bw) { near = 1; break; }
      mask[y * bw + x] = near && inside(area, bx + x + 0.5, by + y + 0.5) ? 1 : 0;
    }
  }
  const before = Buffer.from(box), erased = Uint8Array.from(mask);
  // o dourado de "CLUB" não serve de amostra para o fundo
  if (s.keepGold) for (let i = 0; i < bw * bh; i++) if (box[i * 3] > 150 && box[i * 3] - box[i * 3 + 2] > 45) mask[i] = 1;
  fill(box, bw, bh, mask);
  for (let i = 0; i < bw * bh; i++) if (mask[i] && !erased[i]) before.copy(box, i * 3, i * 3, i * 3 + 3);

  const cover = new Float32Array(bw * bh), col = new Float32Array(bw * bh * 3);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    let c = 0; const acc = [0, 0, 0];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const [u, v] = inv(q, bx + x + (a + 0.5) / 4, by + y + (b + 0.5) / 4), t = sample(u, v);
      if (t) { c += t; const k = s.color(u, v, bx + x, by + y); for (let n = 0; n < 3; n++) acc[n] += k[n] * t; }
    }
    if (c) { const i = y * bw + x; cover[i] = c / 16; for (let n = 0; n < 3; n++) col[i * 3 + n] = acc[n] / c; }
  }
  const blur = (r, dx = 0, dy = 0) => {
    const o = new Float32Array(bw * bh), tmp = new Float32Array(bw * bh), n = Math.ceil(r * 2.5), k = [];
    for (let i = -n; i <= n; i++) k.push(Math.exp(-(i * i) / (2 * r * r)));
    const sum = k.reduce((a, b) => a + b);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let v = 0; for (let i = -n; i <= n; i++) { const xx = x - dx + i; if (xx >= 0 && xx < bw) v += cover[y * bw + xx] * k[i + n]; } tmp[y * bw + x] = v / sum; }
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { let v = 0; for (let i = -n; i <= n; i++) { const yy = y - dy + i; if (yy >= 0 && yy < bh) v += tmp[yy * bw + x] * k[i + n]; } o[y * bw + x] = v / sum; }
    return o;
  };
  const put = (i, c, a) => { for (let n = 0; n < 3; n++) box[i * 3 + n] = box[i * 3 + n] * (1 - a) + c[n] * a; };
  if (s.glow) { const g = blur(s.glowSize); for (let i = 0; i < bw * bh; i++) put(i, s.glow, Math.min(0.96, g[i] * s.glowGain)); const e = blur(0.7, 1, 1); for (let i = 0; i < bw * bh; i++) put(i, s.edge, Math.min(1, e[i])); }
  if (s.shadow) { const g = blur(5, 0, 7); for (let i = 0; i < bw * bh; i++) put(i, [0, 0, 0], g[i] * 0.75); }
  for (let i = 0; i < bw * bh; i++) if (cover[i]) put(i, [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]], cover[i]);
  for (const [i, r, g, b] of gold) put(i, [r, g, b], 1);
  for (let y = 0; y < bh; y++) box.copy(d, ((by + y) * W + bx) * 3, y * bw * 3, (y + 1) * bw * 3);
}

const Q = (tl, tr, br, bl) => [tl, tr, br, bl];
const sign = (quad, o = {}) => ({ quad, style: 'letreiro', w: 1.2, h: 0.62, right: true, top: 0.44, bottom: 0.09, side: 0.08, ...o });
const towel = (quad) => ({ quad, style: 'toalha', w: 1.1, h: 0.66, top: 0.46, bottom: 0.1, side: 0.08 });
const LIST = {
  'telas/area-cliente': [sign(Q([679, 128], [790, 94], [794, 150], [679, 185]), { w: 1.12, bottom: 0.14, side: 0.09 }), towel(Q([950, 816], [1019, 802], [1019, 829], [950, 844]))],
  'telas/confirmacao': [sign(Q([886, 208], [1010, 161], [1010, 241], [886, 272]))],
  'telas/dados': [sign(Q([895, 224], [1011, 183], [1011, 262], [895, 290])), towel(Q([938, 914], [1015, 892], [1015, 922], [938, 944]))],
  'telas/data': [sign(Q([847, 153], [963, 104], [963, 187], [850, 216])), { ...towel(Q([925, 985], [1019, 972], [1019, 1000], [925, 1018])), bottom: 0.16 }],
  'telas/revisao': [sign(Q([894, 176], [1007, 132], [1007, 209], [894, 241]), { bottom: 0.1 })],
  'telas/presente': [sign(Q([843, 185], [965, 137], [965, 205], [843, 246])), { quad: Q([541, 1008], [663, 1015], [663, 1048], [541, 1040]), style: 'ouro', w: 1.2, h: 0.7 }, { quad: Q([971, 529], [1019, 535], [1019, 554], [971, 546]), style: 'toalha', w: 1.04, h: 0.66, top: 0.95, bottom: 0.06 }],
  'telas/inicio': [towel(Q([919, 900], [1005, 884], [1005, 920], [919, 938]))],
  'telas/servicos': [{ ...towel(Q([71, 1120], [218, 1087], [218, 1126], [71, 1160])), top: 0.72, bottom: 0.035 }],
  'telas/banner-inicio': [{ quad: Q([838, 93], [922, 78], [918, 117], [838, 127]), style: 'toalha', w: 1.16, h: 0.66, top: 0.42, bottom: 0.06 }],
  'telas/pomada': [
    { quad: Q([314, 417], [488, 435], [485, 481], [311, 461]), style: 'ouro', w: 1.18, h: 0.72, top: 0.34 },
    { quad: Q([732, 729], [816, 714], [816, 739], [732, 754]), style: 'ouro', w: 1.12, h: 0.72, top: 0.4 },
    { quad: Q([43, 378], [180, 385], [180, 425], [43, 420]), style: 'ouro', w: 1.12, h: 0.7, top: 0.34 },
  ],
  'telas/club': [{ quad: Q([311, 351], [834, 351], [834, 546], [311, 549]), style: 'clube', w: 1.12, h: 0.78, top: 0.27, bottom: 0.015, side: 0.025 },
    sign(Q([912, 230], [1046, 174], [1046, 260], [912, 300])), towel(Q([1035, 951], [1128, 933], [1128, 970], [1035, 990]))],
  'admin-banner': [{ quad: Q([398, 92], [480, 77], [480, 117], [398, 130]), style: 'toalha', w: 1.18, h: 0.68, top: 0.42, bottom: 0.06 }],
  'bg-hero': [towel(Q([918, 883], [1003, 867], [1003, 913], [918, 927]))],
  'bg-salao': [sign(Q([895, 177], [1005, 127], [1005, 200], [895, 238]))],
  'prod-pomada': [{ quad: Q([87, 184], [204, 184], [204, 213], [87, 213]), style: 'metal', w: 1.2, h: 0.82, top: 0.5, bottom: 0.1 }, { quad: Q([76, 102], [196, 102], [196, 109], [76, 109]), style: 'ouro', w: 1.1, h: 0.95, top: 0.2, bottom: 0.1 }],
  'prod-shampoo': [{ quad: Q([102, 155], [190, 155], [190, 178], [102, 178]), style: 'metal', w: 1.12, h: 0.8, top: 0.5, bottom: 0.1 }],
  'prod-oleo': [{ quad: Q([116, 179], [188, 179], [188, 199], [116, 199]), style: 'metal', w: 1.14, h: 0.8, top: 0.5, bottom: 0.1 }],
  'club-card': [{ quad: Q([33, 76], [112, 84], [112, 106], [33, 97]), style: 'metal', w: 1.2, h: 0.78, top: 0.32, bottom: 0.1 }],
  'presente-card': [{ quad: Q([66, 125], [135, 140], [135, 159], [66, 144]), style: 'metal', w: 1.2, h: 0.78, top: 0.34, bottom: 0.1 }],
};

for (const f of readdirSync('referencias/base/telas')) copyFileSync(`referencias/base/telas/${f}`, `public/img/telas/${f}`);
for (const [name, items] of Object.entries(LIST)) {
  const { data, info } = await sharp(`referencias/base/${name}.jpg`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const it of items) paint(data, info.width, info.height, it);
  await sharp(data, { raw: info }).jpeg({ quality: 92, chromaSubsampling: '4:4:4' }).toFile(`public/img/${name}.jpg`);
  console.log('ok', name);
}
