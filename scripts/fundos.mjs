// Gera um fundo para cada tela a partir da PRÓPRIA imagem original, apagando só o que o sistema redesenha por cima.
// Tudo fora dessas áreas fica com os pixels originais. Uso: node scripts/fundos.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = 'referencias/base/telas'; // depois rode: node scripts/marca.mjs
mkdirSync(OUT, { recursive: true });

/** preenchimento por difusão em pirâmide (push-pull) dos pixels marcados */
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
  const o = Buffer.from(d);
  for (let i = 0; i < w * h; i++) if (mask[i]) for (let k = 0; k < 3; k++) o[i * 3 + k] = lv[0].c[i * 3 + k];
  return o;
}

/**
 * boxes: [x0,y0,x1,y1]  cartões e botões (apagados por inteiro, com cantos arredondados)
 * text:  [x0,y0,x1,y1,limiar,margem]  apaga só os traços claros (letras e ícones), preservando a foto entre eles
 */
async function plate(ref, name, { boxes = [], text = [], crop, radius = 18 }) {
  const { data, info } = await sharp(`referencias/originais/ref${String(ref).padStart(2, '0')}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const m = new Uint8Array(w * h);
  for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y < Math.min(h, y1); y++) for (let x = x0; x < Math.min(w, x1); x++) {
    const dx = Math.max(x0 + radius - x, x - (x1 - 1 - radius), 0), dy = Math.max(y0 + radius - y, y - (y1 - 1 - radius), 0);
    if (dx * dx + dy * dy <= radius * radius * 1.3) m[y * w + x] = 1;
  }
  for (const [x0, y0, x1, y1, th = 100, d = 4] of text) {
    for (let y = y0; y < Math.min(h, y1); y++) for (let x = x0; x < Math.min(w, x1); x++) {
      const i = (y * w + x) * 3, lum = 0.3 * data[i] + 0.6 * data[i + 1] + 0.1 * data[i + 2];
      if (lum <= th) continue;
      for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) { const px = x + a, py = y + b; if (px >= 0 && py >= 0 && px < w && py < h) m[py * w + px] = 1; }
    }
  }
  const out = fill(data, w, h, m);
  // sombra suave sob os cartões: se o conteúdo for menor que o do exemplo, a área apagada parece penumbra, não borrão
  for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y < Math.min(h, y1); y++) for (let x = x0; x < Math.min(w, x1); x++) {
    if (!m[y * w + x]) continue;
    const f = 1 - 0.55 * Math.min(1, Math.min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y) / 22);
    for (let k = 0; k < 3; k++) out[(y * w + x) * 3 + k] *= f;
  }
  let img = sharp(out, { raw: { width: w, height: h, channels: 3 } });
  if (crop) img = img.extract({ left: crop[0], top: crop[1], width: crop[2] - crop[0], height: crop[3] - crop[1] });
  await img.jpeg({ quality: 90 }).toFile(`${OUT}/${name}.jpg`);
}

/* ---------- celular (1024 px de largura; o cabeçalho termina em y=107) ---------- */
await plate(23, 'data', { crop: [0, 107, 1024, 1368], boxes: [[172, 317, 854, 546], [171, 563, 854, 1178], [195, 1195, 829, 1299]], text: [[470, 150, 556, 172, 90], [285, 195, 740, 245, 100, 5], [195, 265, 830, 292, 105, 3]] });
await plate(24, 'dados', { crop: [0, 107, 1024, 1345], boxes: [[140, 406, 884, 1158], [193, 1085, 831, 1182]], text: [[470, 150, 556, 172, 90], [292, 205, 750, 278, 130, 6], [315, 292, 710, 358, 120, 4], [330, 1212, 695, 1258, 90, 3]] });
await plate(25, 'revisao', { crop: [0, 107, 1024, 1343], boxes: [[221, 379, 806, 993], [221, 1012, 806, 1105], [221, 1121, 806, 1211]], text: [[470, 178, 556, 200, 90], [322, 224, 690, 282, 130, 6], [330, 292, 695, 348, 105, 3], [315, 1244, 695, 1286, 90, 3]] });
await plate(21, 'confirmacao', { crop: [0, 107, 1024, 1374], boxes: [[221, 479, 804, 922], [231, 1067, 793, 1149], [231, 1163, 793, 1230]], text: [[444, 158, 580, 296, 110, 4], [335, 300, 700, 396, 105, 5], [320, 404, 710, 464, 120, 4], [255, 930, 775, 1052, 100, 4], [405, 1258, 620, 1342, 105, 3]] });
await plate(27, 'area-cliente', { crop: [0, 107, 1024, 1399], boxes: [[100, 298, 661, 440], [100, 436, 858, 637], [100, 657, 857, 943], [100, 964, 857, 1229], [98, 1248, 858, 1358]], text: [[92, 152, 360, 272, 90, 4]] });
await plate(15, 'servicos', { crop: [0, 107, 1024, 1330], boxes: [[56, 433, 968, 695], [56, 714, 968, 977], [206, 1012, 818, 1113]], text: [[405, 168, 620, 192, 90, 3], [145, 218, 880, 290, 120, 6], [225, 308, 805, 375, 115, 3], [470, 396, 556, 408, 90, 3]] });
await plate(13, 'escolha', { crop: [0, 107, 1024, 1360], boxes: [[56, 379, 969, 630], [56, 647, 969, 896], [56, 913, 969, 1180], [167, 1224, 857, 1320]], text: [[470, 200, 556, 216, 90], [238, 250, 790, 288, 95, 4], [268, 308, 752, 334, 80, 3]] });
await plate(16, 'inicio', { crop: [0, 107, 1024, 1238], boxes: [[227, 737, 797, 840]], text: [[362, 335, 665, 372, 70, 4], [255, 378, 772, 522, 125, 6], [362, 545, 660, 586, 80, 4], [165, 626, 862, 668, 105, 4]], radius: 12 });
await plate(28, 'club', { boxes: [[116, 716, 1030, 834]], text: [[425, 846, 720, 972, 105, 6], [270, 995, 885, 1092, 100, 5], [525, 1130, 625, 1148, 90, 3], [180, 1188, 965, 1225, 70, 3]], radius: 55 });
await plate(29, 'presente', { crop: [0, 107, 1024, 1536], boxes: [[112, 1316, 912, 1434]], text: [[455, 160, 570, 258, 115, 5], [222, 280, 815, 368, 75, 8], [338, 385, 690, 478, 80, 8], [368, 494, 660, 535, 115, 4], [470, 555, 555, 575, 95, 3], [290, 592, 735, 678, 115, 4]], radius: 14 });
await plate(6, 'pomada', { crop: [0, 107, 1024, 1536], boxes: [[106, 1314, 918, 1436]], text: [[220, 170, 805, 262, 120, 7], [243, 274, 785, 298, 95, 3], [462, 322, 562, 338, 80, 3], [262, 958, 762, 1015, 100, 6], [362, 1018, 662, 1050, 70, 4], [278, 1084, 750, 1176, 85, 4], [355, 1212, 668, 1284, 105, 5], [514, 1078, 532, 1184, 20, 2]], radius: 14 });

/* ---------- painel (1536x1024): faixa do topo de cada tela, com a textura original ---------- */
const topo = (ref, name, x0, y1, extra = {}) => plate(ref, `topo-${name}`, { crop: [x0, 0, 1536, y1], text: [[x0, 0, 1536, y1, 78, 3]], boxes: [[1460, 18, 1516, 74], ...(extra.boxes || [])], radius: 24 });
await topo(1, 'rec', 177, 112);
await topo(2, 'crm', 206, 107, { boxes: [[1352, 106, 1508, 107]] });
await topo(3, 'agenda', 206, 120, { boxes: [[1295, 75, 1508, 116]] });
await topo(30, 'cfg', 208, 108);
await topo(31, 'rank', 208, 115, { boxes: [[1260, 74, 1520, 140]] });
await topo(32, 'rel', 206, 100, { boxes: [[1108, 30, 1375, 76], [1390, 32, 1516, 74]] });
await topo(33, 'wa', 208, 98, { boxes: [[1348, 75, 1516, 98]] });
await topo(34, 'mkt', 206, 108);
await topo(35, 'club', 206, 106);
await topo(36, 'serv', 200, 112, { boxes: [[1348, 74, 1516, 112]] });
await topo(37, 'prod', 206, 110, { boxes: [[1358, 70, 1520, 108]] });
await topo(38, 'att', 205, 110, { boxes: [[1334, 74, 1512, 106]] });
await topo(39, 'fin', 206, 105);
await topo(40, 'ani', 206, 112);
await plate(4, 'banner-inicio', { crop: [199, 0, 1536, 170], text: [[199, 0, 700, 170, 90, 4], [1140, 0, 1536, 170, 90, 4]], boxes: [[1460, 18, 1516, 74], [1312, 86, 1512, 134]], radius: 24 });
/* rodapés com piso e cadeira */
await plate(31, 'rodape-rank', { crop: [208, 878, 1536, 1024], text: [[520, 895, 1000, 960, 90, 4]] });
await plate(34, 'rodape-mkt', { crop: [206, 890, 1536, 1024], text: [[520, 915, 1010, 975, 85, 4]], boxes: [[620, 905, 760, 940]] });
await plate(32, 'rodape-rel', { crop: [206, 914, 1536, 1024], text: [[480, 940, 980, 975, 85, 4]] });
console.log('fundos gerados em', OUT);
