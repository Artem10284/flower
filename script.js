const canvas = document.getElementById("flower");
const ctx = canvas.getContext("2d");
const scene = document.getElementById("scene");

let W = 0, H = 0, DPR = 1;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  const rect = canvas.getBoundingClientRect();
  W = rect.width;
  H = rect.height;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const easeOutBack = t => {
  const c1 = 1.70158, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const phase = (t, [s, e]) => clamp((t - s) / (e - s), 0, 1);

/* ---------- таймлайн ---------- */
const T = {
  STEMS:  [0.2, 1.5],
  LEAVES: [1.0, 2.2],
  BUDS:   [1.9, 2.7],
  BLOOM:  [2.7, 5.2],
  WRAP:   [4.8, 5.8],
  RIBBON: [5.6, 6.4],
  SWAY:   [6.4, 7.2],
};

/* ---------- цветы ---------- */
/* top — центр цветка в долях экрана, R — радиус, hue — палитра */
const FLOWERS = [
  { baseX: 0.46, topX: 0.44, topY: 0.30, R: 0.16, hue: "cream",    tilt: -0.02, delay: 0.00 },
  { baseX: 0.50, topX: 0.54, topY: 0.34, R: 0.15, hue: "peach",    tilt:  0.03, delay: 0.10 },
  { baseX: 0.54, topX: 0.50, topY: 0.40, R: 0.15, hue: "pink",     tilt:  0.00, delay: 0.20 },
  { baseX: 0.42, topX: 0.38, topY: 0.44, R: 0.13, hue: "lavender", tilt: -0.06, delay: 0.30 },
  { baseX: 0.58, topX: 0.62, topY: 0.46, R: 0.13, hue: "rose",     tilt:  0.06, delay: 0.40 },
];

const BASE_Y = 0.82;   // откуда растут стебли (внутри обёртки)
const KNOT_Y = 0.80;   // бант

const PALETTES = {
  pink:    { c1: "#c92d5e", c2: "#ff9db5", edge: "#ffe0e8", core: "#ffe066" },
  peach:   { c1: "#c9642d", c2: "#ffb07a", edge: "#ffe8d0", core: "#fff3b0" },
  cream:   { c1: "#c9a12d", c2: "#ffe6a8", edge: "#fffbe6", core: "#ffb347" },
  lavender:{ c1: "#5a3dc9", c2: "#b39dff", edge: "#ece4ff", core: "#ffe066" },
  rose:    { c1: "#a82d5e", c2: "#ff85b3", edge: "#ffd6e6", core: "#ffe066" },
};

let startTime = 0, rafId = null, running = false;

/* ---------- главный цикл ---------- */
function frame(now) {
  if (!running) return;
  const t = (now - startTime) / 1000;

  ctx.clearRect(0, 0, W, H);
  drawBg();

  const stemP   = easeOutCubic(phase(t, T.STEMS));
  const leavesP = phase(t, T.LEAVES);
  const budsP   = easeOutCubic(phase(t, T.BUDS));
  const bloomP  = phase(t, T.BLOOM);
  const wrapP   = easeOutCubic(phase(t, T.WRAP));
  const ribbonP = easeOutBack(phase(t, T.RIBBON));
  const swayP   = phase(t, T.SWAY);

  const sway = swayP * Math.sin((t - T.SWAY[0]) * 1.1) * 0.012;

  ctx.save();
  ctx.translate(W * 0.5, H * 0.86);
  ctx.rotate(sway);
  ctx.translate(-W * 0.5, -H * 0.86);

  // 1. задняя часть обёртки (за стеблями)
  if (wrapP > 0) drawWrapBack(wrapP);

  // 2. стебли
  FLOWERS.forEach((F) => {
    const p = clamp(stemP - F.delay * 0.35, 0, 1);
    if (p > 0) drawStem(F, p);
  });

  // 3. листья
  if (leavesP > 0) {
    FLOWERS.forEach((F, i) => {
      const lp = clamp(leavesP - i * 0.07, 0, 1);
      if (lp > 0) drawLeaves(F, easeOutCubic(lp));
    });
  }

  // 4. цветы
  if (budsP > 0 || bloomP > 0) {
    // сначала дальние (те, что выше/левее), потом ближние
    const sorted = [...FLOWERS].sort((a, b) => a.topY - b.topY);
    sorted.forEach((F) => {
      const bp = clamp(budsP - F.delay * 0.5, 0, 1);
      const fp = clamp((bloomP - F.delay * 0.6) / (1 - F.delay * 0.6), 0, 1);

      if (fp <= 0) {
        if (bp > 0) drawBud(F, bp);
      } else {
        drawFlower(F, fp);
      }
    });
  }

  // 5. передняя часть обёртки
  if (wrapP > 0) drawWrapFront(wrapP);

  // 6. бант
  if (ribbonP > 0) drawRibbon(ribbonP);

  ctx.restore();

  rafId = requestAnimationFrame(frame);
}

/* ---------- фон ---------- */
function drawBg() {
  const g = ctx.createRadialGradient(W / 2, H * 0.36, 0, W / 2, H * 0.36, W * 0.78);
  g.addColorStop(0, "rgba(255, 228, 228, 0.42)");
  g.addColorStop(0.5, "rgba(255, 220, 215, 0.14)");
  g.addColorStop(1, "rgba(255, 220, 215, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // тень на столе
  const sg = ctx.createRadialGradient(W * 0.5, H * 0.90, 0, W * 0.5, H * 0.90, W * 0.30);
  sg.addColorStop(0, "rgba(140, 70, 80, 0.16)");
  sg.addColorStop(1, "rgba(140, 70, 80, 0)");
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.ellipse(W * 0.5, H * 0.90, W * 0.28, H * 0.03, 0, 0, Math.PI * 2);
  ctx.fill();
}

/* ---------- стебель ---------- */
function drawStem(F, p) {
  const bx = F.baseX * W, by = BASE_Y * H;
  const tx = F.topX * W,  ty = F.topY * H;
  const midX = (bx + tx) / 2 + F.tilt * W;
  const midY = (by + ty) / 2;

  const steps = 60;
  const maxStep = Math.floor(steps * p);

  const g = ctx.createLinearGradient(bx, by, tx, ty);
  g.addColorStop(0, "#3d5c30");
  g.addColorStop(0.5, "#557a42");
  g.addColorStop(1, "#7a9c5c");

  ctx.strokeStyle = g;
  ctx.lineWidth = Math.max(3, W * 0.012);
  ctx.lineCap = "round";

  ctx.beginPath();
  for (let i = 0; i <= maxStep; i++) {
    const t = i / steps;
    const p0 = (1 - t) * (1 - t);
    const p1 = 2 * (1 - t) * t;
    const p2 = t * t;
    const x = p0 * bx + p1 * midX + p2 * tx;
    const y = p0 * by + p1 * midY + p2 * ty;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
}

/* ---------- листья ---------- */
function drawLeaves(F, p) {
  const bx = F.baseX * W, by = BASE_Y * H;
  const tx = F.topX * W,  ty = F.topY * H;

  const defs = [
    { pos: 0.55, side: -1, size: 0.9, rot: 1.05 },
    { pos: 0.40, side:  1, size: 0.75, rot: 0.95 },
  ];

  defs.forEach((L, i) => {
    const lp = clamp(p - i * 0.15, 0, 1);
    if (lp <= 0) return;
    const e = easeOutCubic(lp);

    const x = bx + (tx - bx) * L.pos;
    const y = by + (ty - by) * L.pos;
    const size = Math.min(W, H) * 0.10 * L.size * e;

    drawLeaf(x, y, L.side, L.rot * e, size);
  });
}

function drawLeaf(x, y, side, rot, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(side * rot);

  const w = size * 0.34;
  const h = size;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w, -h * 0.25, -w * 0.9, -h * 0.75, 0, -h);
  ctx.bezierCurveTo( w * 0.9, -h * 0.75,  w, -h * 0.25, 0, 0);
  ctx.closePath();

  const g = ctx.createLinearGradient(-w, 0, w, 0);
  g.addColorStop(0, "#4d7a3d");
  g.addColorStop(0.5, "#6ba856");
  g.addColorStop(1, "#4d7a3d");
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = "rgba(40,70,30,0.45)";
  ctx.lineWidth = Math.max(1, size * 0.014);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -h * 0.92);
  ctx.stroke();

  ctx.strokeStyle = "rgba(40,70,30,0.28)";
  ctx.lineWidth = Math.max(0.6, size * 0.007);
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const vy = -h * t;
    const vw = w * (1 - Math.abs(t - 0.5) * 1.4) * 0.6;
    ctx.beginPath(); ctx.moveTo(0, vy); ctx.lineTo(-vw, vy - h * 0.07); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, vy); ctx.lineTo( vw, vy - h * 0.07); ctx.stroke();
  }
  ctx.restore();
}

/* ---------- бутон ---------- */
function drawBud(F, scale) {
  if (scale <= 0) return;
  const cx = F.topX * W, cy = F.topY * H;
  const S = easeOutCubic(scale);
  const w = Math.min(W, H) * 0.045 * S;
  const h = Math.min(W, H) * 0.10 * S;

  // зелёная чашечка
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);
  ctx.bezierCurveTo(cx - w * 0.6, cy - h * 0.85, cx - w, cy - h * 0.35, cx - w * 0.7, cy);
  ctx.bezierCurveTo(cx - w * 0.3, cy + h * 0.15, cx + w * 0.3, cy + h * 0.15, cx + w * 0.7, cy);
  ctx.bezierCurveTo(cx + w, cy - h * 0.35, cx + w * 0.6, cy - h * 0.85, cx, cy - h);
  ctx.closePath();

  const g = ctx.createLinearGradient(cx - w, cy, cx + w, cy);
  g.addColorStop(0, "#4d7a3d");
  g.addColorStop(0.5, "#6b9150");
  g.addColorStop(1, "#4d7a3d");
  ctx.fillStyle = g;
  ctx.fill();

  // розовый кончик
  const pal = PALETTES[F.hue];
  ctx.beginPath();
  ctx.ellipse(cx, cy - h * 0.9, w * 0.35, h * 0.14, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.c2;
  ctx.fill();
}

/* ---------- ЦВЕТОК: круговая раскладка лепестков ---------- */
function drawFlower(F, bloomP) {
  const cx = F.topX * W;
  const cy = F.topY * H;
  const R = Math.min(W, H) * F.R;
  const pal = PALETTES[F.hue];

  // 3 слоя: внешний, средний, внутренний
  const layers = [
    { count: 9, len: 1.00, wid: 0.62, delay: 0.00, rotOffset: 0.00 },
    { count: 7, len: 0.72, wid: 0.56, delay: 0.16, rotOffset: 0.45 },
    { count: 5, len: 0.46, wid: 0.50, delay: 0.32, rotOffset: 0.90 },
  ];

  // смещение центра цветка (снизу)
  const baseY = cy + R * 0.05;

  layers.forEach((L, li) => {
    // раскрытие слоя
    const layerP = clamp((bloomP - L.delay) / 0.5, 0, 1);
    if (layerP <= 0) return;
    const le = easeOutCubic(layerP);

    for (let i = 0; i < L.count; i++) {
      // угол по кругу
      const ang = (i / L.count) * Math.PI * 2 + L.rotOffset;

      // насколько «раскрыт» отдельный лепесток (чуть волной)
      const petalP = clamp((bloomP - L.delay - i * 0.02) / 0.5, 0, 1);
      const pe = easeOutCubic(petalP);
      if (pe <= 0) continue;

      const len = R * L.len * (0.35 + 0.65 * pe);
      const wid = R * L.wid * (0.4 + 0.6 * pe);

      drawPetal(cx, baseY, ang, len, wid, pal, pe, li);
    }
  });

  // сердцевина
  const coreP = clamp((bloomP - 0.45) / 0.4, 0, 1);
  if (coreP > 0) {
    const ce = easeOutCubic(coreP);
    const coreR = R * 0.18 * ce;

    const g = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, coreR);
    g.addColorStop(0, "#fff6c9");
    g.addColorStop(0.6, pal.core);
    g.addColorStop(1, "#d99a2b");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, baseY, coreR, 0, Math.PI * 2);
    ctx.fill();

    // блик
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.arc(cx - coreR * 0.3, baseY - coreR * 0.3, coreR * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* лепесток: основание в (x,y), направлен под углом ang (0 = вверх) */
function drawPetal(x, y, ang, len, width, pal, alpha, layerIndex) {
  ctx.save();
  ctx.translate(x, y);
  // 0 = лепесток смотрит вверх; поворачиваем на ang - PI/2, чтобы ang=0 было вверх
  ctx.rotate(ang - Math.PI / 2);
  ctx.globalAlpha = alpha;

  const w = width / 2;
  const h = len;

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-w * 1.1, -h * 0.15, -w * 0.95, -h * 0.70, -w * 0.42, -h * 0.96);
  ctx.bezierCurveTo(-w * 0.16, -h * 1.03,  w * 0.16, -h * 1.03,  w * 0.42, -h * 0.96);
  ctx.bezierCurveTo( w * 0.95, -h * 0.70,  w * 1.1,  -h * 0.15, 0, 0);
  ctx.closePath();

  const grad = ctx.createRadialGradient(0, 0, 0, 0, -h * 0.55, h * 0.85);
  grad.addColorStop(0, pal.c1);
  grad.addColorStop(0.5, pal.c2);
  grad.addColorStop(1, pal.edge);

  ctx.shadowColor = "rgba(90, 25, 45, 0.20)";
  ctx.shadowBlur = layerIndex === 0 ? 5 : 3;
  ctx.shadowOffsetY = 2;

  ctx.fillStyle = grad;
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.strokeStyle = "rgba(255,255,255,0.30)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}

/* ---------- обёртка (два скрещённых листа крафта) ---------- */
function wrapGeometry() {
  const cx = W * 0.5;
  const topY = H * 0.54;
  const knotY = KNOT_Y * H;
  const topW = W * 0.20;
  const knotW = W * 0.065;
  return { cx, topY, knotY, topW, knotW };
}

function drawWrapBack(p) {
  const e = easeOutCubic(p);
  if (e <= 0) return;
  const { cx, topY, knotY, topW, knotW } = wrapGeometry();
  const ty = topY + (1 - e) * H * 0.12;

  // задний лист (темнее, чуть шире)
  ctx.save();
  ctx.globalAlpha = e;

  // левая задняя половина
  ctx.beginPath();
  ctx.moveTo(cx - topW * 1.15, ty - H * 0.01);
  ctx.lineTo(cx - knotW * 0.2, ty + H * 0.04);
  ctx.lineTo(cx - knotW, knotY + H * 0.02);
  ctx.lineTo(cx - knotW * 2.0, knotY - H * 0.01);
  ctx.closePath();
  ctx.fillStyle = "#d6b382";
  ctx.fill();
  ctx.strokeStyle = "rgba(120,80,40,0.25)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // правая задняя половина
  ctx.beginPath();
  ctx.moveTo(cx + topW * 1.15, ty - H * 0.01);
  ctx.lineTo(cx + knotW * 0.2, ty + H * 0.04);
  ctx.lineTo(cx + knotW, knotY + H * 0.02);
  ctx.lineTo(cx + knotW * 2.0, knotY - H * 0.01);
  ctx.closePath();
  ctx.fillStyle = "#d6b382";
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawWrapFront(p) {
  const e = easeOutCubic(p);
  if (e <= 0) return;
  const { cx, topY, knotY, topW, knotW } = wrapGeometry();
  const ty = topY + (1 - e) * H * 0.12;

  ctx.save();
  ctx.globalAlpha = e;

  // передний левый лист (перекрывает стебли)
  const gL = ctx.createLinearGradient(cx - topW, ty, cx, knotY);
  gL.addColorStop(0, "#f3dcb8");
  gL.addColorStop(1, "#e2bf8f");
  ctx.fillStyle = gL;

  ctx.beginPath();
  ctx.moveTo(cx - topW, ty);
  ctx.lineTo(cx - knotW * 0.15, ty + H * 0.015);
  ctx.lineTo(cx - knotW * 0.4, knotY);
  ctx.lineTo(cx - knotW * 1.6, knotY + H * 0.005);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(120,80,40,0.28)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // передний правый лист
  const gR = ctx.createLinearGradient(cx + topW, ty, cx, knotY);
  gR.addColorStop(0, "#edd0a8");
  gR.addColorStop(1, "#d9b27c");
  ctx.fillStyle = gR;

  ctx.beginPath();
  ctx.moveTo(cx + topW, ty);
  ctx.lineTo(cx + knotW * 0.15, ty + H * 0.015);
  ctx.lineTo(cx + knotW * 0.4, knotY);
  ctx.lineTo(cx + knotW * 1.6, knotY + H * 0.005);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // линия сгиба по центру
  ctx.beginPath();
  ctx.moveTo(cx, ty + H * 0.02);
  ctx.lineTo(cx, knotY);
  ctx.strokeStyle = "rgba(120,80,40,0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/* ---------- бант ---------- */
function drawRibbon(p) {
  if (p <= 0) return;
  const e = p;
  const cx = W * 0.5;
  const y = KNOT_Y * H + H * 0.005;

  ctx.save();
  ctx.translate(cx, y);
  ctx.scale(e, e);
  ctx.rotate((1 - e) * -0.25);

  const pw = W * 0.062;
  const ph = H * 0.045;

  ctx.fillStyle = "#ff8fab";
  ctx.strokeStyle = "rgba(190,70,100,0.4)";
  ctx.lineWidth = 1.2;

  // левая петля
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.bezierCurveTo(-pw, -ph * 1.15, -pw * 1.35, ph * 0.35, -2, 2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // правая петля
  ctx.beginPath();
  ctx.moveTo(2, 0);
  ctx.bezierCurveTo(pw, -ph * 1.15, pw * 1.35, ph * 0.35, 2, 2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // хвостики
  ctx.strokeStyle = "#ff85b3";
  ctx.lineWidth = Math.max(3, W * 0.011);
  ctx.lineCap = "round";

  ctx.beginPath();
  ctx.moveTo(-3, 3);
  ctx.quadraticCurveTo(-pw * 0.55, ph * 1.0, -pw * 0.85, ph * 1.75);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(3, 3);
  ctx.quadraticCurveTo(pw * 0.55, ph * 1.0, pw * 0.85, ph * 1.75);
  ctx.stroke();

  // узел
  ctx.fillStyle = "#ff6b8f";
  ctx.beginPath();
  ctx.ellipse(0, 0, W * 0.014, H * 0.012, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/* ---------- запуск ---------- */
function play() {
  if (rafId) cancelAnimationFrame(rafId);
  running = false;

  resize();
  startTime = performance.now();
  running = true;
  rafId = requestAnimationFrame(frame);
}

play();

scene.addEventListener("click", play);

let rt;
window.addEventListener("resize", () => {
  clearTimeout(rt);
  rt = setTimeout(play, 200);
});