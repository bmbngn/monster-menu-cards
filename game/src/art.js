// MONSTER MENU — all art is procedural canvas drawing. No images, no
// emoji: the monster, the rival chef, every food and every card are
// shapes. Palette: saturated diner teal / coral / cream, near-black
// kept to outlines and text only.

import { FLAVORS } from "./data.js";

export const INK = "#263238";
export const CREAM = "#fff6e5";
export const TEAL = "#0e7c86";
export const CORAL = "#ff6b57";

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function circle(ctx, x, y, r, fill, stroke, lineWidth = 4) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

export function ellipse(ctx, x, y, rx, ry, fill, stroke, lineWidth = 4) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

export function text(ctx, str, x, y, size, color = INK, align = "center", weight = 800) {
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

export function wrapLines(ctx, str, maxWidth, size, weight = 700) {
  ctx.font = weight + " " + size + "px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  const words = String(str).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

export function wrapText(ctx, str, x, y, maxWidth, lineHeight, size, color = INK, weight = 700, maxLines = 0) {
  let lines = wrapLines(ctx, str, maxWidth, size, weight);
  if (maxLines > 0 && lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    // Ellipsize the last visible line so clipped text reads as clipped,
    // never as a sentence that runs off the panel edge.
    let last = lines[maxLines - 1];
    ctx.font = weight + " " + size + "px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
    while (last.length > 1 && ctx.measureText(last + "…").width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[maxLines - 1] = last + "…";
  }
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineHeight, size, color, "center", weight));
  return lines.length;
}

// Largest font size (<= size, >= minSize) at which str fits maxWidth.
export function fitSize(ctx, str, maxWidth, size, weight = 800, minSize = 9) {
  let s = size;
  ctx.font = weight + " " + s + "px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  while (s > minSize && ctx.measureText(str).width > maxWidth) {
    s -= 0.5;
    ctx.font = weight + " " + s + "px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
  }
  return s;
}

export function fitText(ctx, str, x, y, maxWidth, size, color = INK, align = "center", weight = 800, minSize = 9) {
  const s = fitSize(ctx, str, maxWidth, size, weight, minSize);
  text(ctx, str, x, y, s, color, align, weight);
  return s;
}

// The diner: teal wall, coral awning stripes, cream checker floor,
// windows, hanging lamps, a menu board. Bright and busy on purpose —
// the monster still owns the center.
export function drawDiner(ctx, W, H, t = 0, opts = {}) {
  const wall = ctx.createLinearGradient(0, 0, 0, H * 0.72);
  wall.addColorStop(0, "#17a2b0");
  wall.addColorStop(1, "#0e7c86");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, W, H * 0.72);

  // awning stripes across the top
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? "#ff6b57" : "#fff6e5";
    ctx.beginPath();
    const x = (W / 16) * i;
    ctx.moveTo(x, 0);
    ctx.lineTo(x + W / 16, 0);
    ctx.lineTo(x + W / 16 - 8, 54);
    ctx.arc(x + W / 32, 54, W / 32 - 4, 0, Math.PI);
    ctx.lineTo(x + 8, 54);
    ctx.closePath();
    ctx.fill();
  }

  // wall tiles
  ctx.strokeStyle = "rgba(255,246,229,0.16)";
  ctx.lineWidth = 2;
  for (let x = 0; x <= W; x += 80) {
    ctx.beginPath(); ctx.moveTo(x, 70); ctx.lineTo(x, H * 0.72); ctx.stroke();
  }
  for (let y = 110; y <= H * 0.72; y += 56) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }

  // windows with a sunny street
  for (const wx of [70, W - 250]) {
    rr(ctx, wx, 120, 180, 210, 18);
    ctx.fillStyle = "#bfefff"; ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = "#fff6e5"; ctx.stroke();
    circle(ctx, wx + 132, 168, 26, "#ffd166");
    ctx.fillStyle = "#7ed321";
    ctx.beginPath();
    ctx.ellipse(wx + 50, 330, 90, 34, 0, Math.PI, 0);
    ctx.ellipse(wx + 140, 330, 80, 44, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,246,229,0.9)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(wx + 90, 120); ctx.lineTo(wx + 90, 330);
    ctx.moveTo(wx, 225); ctx.lineTo(wx + 180, 225);
    ctx.stroke();
  }

  // menu board (the title and encounter screens opt out: there it
  // would sit behind their ribbons/panels and peek out as stray
  // fragments of text)
  if (opts.menuBoard !== false) {
    rr(ctx, W / 2 - 470, 96, 150, 190, 12);
    ctx.fillStyle = "#2f5d50"; ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = "#8a5a33"; ctx.stroke();
    text(ctx, "MENU", W / 2 - 395, 122, 26, "#ffd166");
    const menuLines = ["EXACTLY", "OR BURP!", "", "sweet 1-9", "salty 1-9", "sour  1-9", "spicy 1-9"];
    menuLines.forEach((l, i) => text(ctx, l, W / 2 - 395, 152 + i * 19, 15, "#fff6e5", "center", 700));
  }

  // hanging lamps
  for (const lx of [W * 0.3, W * 0.5, W * 0.7]) {
    ctx.strokeStyle = INK; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(lx, 54); ctx.lineTo(lx, 96); ctx.stroke();
    const glow = ctx.createRadialGradient(lx, 128, 4, lx, 128, 90);
    glow.addColorStop(0, "rgba(255,209,102,0.55)");
    glow.addColorStop(1, "rgba(255,209,102,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(lx, 128, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff6b57";
    ctx.beginPath();
    ctx.moveTo(lx - 34, 126); ctx.lineTo(lx + 34, 126); ctx.lineTo(lx + 14, 94); ctx.lineTo(lx - 14, 94);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    circle(ctx, lx, 132, 11, "#ffe9a8", INK, 3);
  }

  // checker floor
  const floorY = H * 0.72;
  ctx.fillStyle = "#fff1d6";
  ctx.fillRect(0, floorY, W, H - floorY);
  const tile = 64;
  for (let row = 0; row < 4; row++) {
    for (let col = -1; col < W / tile + 1; col++) {
      if ((row + col) % 2 === 0) {
        ctx.fillStyle = row % 2 ? "#ffb59d" : "#ff9d85";
        const skew = (row - 1.5) * 10;
        ctx.fillRect(col * tile + skew, floorY + row * ((H - floorY) / 4), tile, (H - floorY) / 4);
      }
    }
  }
  ctx.fillStyle = "#0e7c86";
  ctx.fillRect(0, floorY - 8, W, 8);
}

// The table the duel happens across.
export function drawTable(ctx, W, H, opts = {}) {
  const y = H * 0.735;
  ellipse(ctx, W / 2, y + 58, W * 0.46, 74, "rgba(38,50,56,0.18)");
  rr(ctx, W * 0.06, y, W * 0.88, 92, 46);
  const grad = ctx.createLinearGradient(0, y, 0, y + 92);
  grad.addColorStop(0, "#c47b4a");
  grad.addColorStop(1, "#9c5a2e");
  ctx.fillStyle = grad; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = "#6e3f1d"; ctx.stroke();
  rr(ctx, W * 0.06 + 14, y + 12, W * 0.88 - 28, 30, 15);
  ctx.fillStyle = "rgba(255,246,229,0.25)"; ctx.fill();
  // tablecloth runner (title screen opts out: the empty dashed box
  // reads as a broken panel next to the ascension controls)
  if (opts.runner !== false) {
    rr(ctx, W / 2 - 190, y + 6, 380, 80, 20);
    ctx.fillStyle = "#ff6b57"; ctx.fill();
    ctx.strokeStyle = "#fff6e5"; ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// The guest monster. opts: palette [body, belly, accent], mood,
// mouth 0..1, bellyFrac 0..1.15, crown, bow, spots, sweat, scale, squash.
export function drawMonster(ctx, x, y, s, opts = {}) {
  const [body, bellyColor, accent] = opts.palette || ["#8b5cf6", "#f3e8ff", "#ff5d8f"];
  const mood = opts.mood || "hungry";
  const mouth = opts.mouth ?? 0.7;
  const squash = opts.squash || 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s * (1 + squash * 0.06), s * (1 - squash * 0.05));

  // feet
  ellipse(ctx, -95, 196, 58, 26, body, INK, 5);
  ellipse(ctx, 95, 196, 58, 26, body, INK, 5);
  for (const fx of [-95, 95]) {
    for (const toe of [-26, 0, 26]) circle(ctx, fx + toe, 186, 13, accent, INK, 3);
  }

  // arms: raised when feasting, waving at the food otherwise
  const armLift = mood === "feast" ? -120 : mood === "burp" ? -30 : -55;
  for (const side of [-1, 1]) {
    ctx.strokeStyle = body;
    ctx.lineWidth = 44;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(side * 150, 40);
    ctx.quadraticCurveTo(side * 235, 10, side * 248, armLift);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 150, 62);
    ctx.quadraticCurveTo(side * 232, 34, side * 246, armLift + 18);
    ctx.stroke();
    circle(ctx, side * 250, armLift - 6, 34, body, INK, 5);
    for (let f = -1; f <= 1; f++) {
      circle(ctx, side * 250 + f * 20, armLift - 36, 11, accent, INK, 3);
    }
  }

  // body: one big saturated blob
  const bodyGrad = ctx.createRadialGradient(-60, -110, 40, 0, 0, 260);
  bodyGrad.addColorStop(0, lighten(body, 0.35));
  bodyGrad.addColorStop(1, body);
  ctx.beginPath();
  ctx.ellipse(0, 10, 185, 205, 0, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();

  // spots
  ctx.fillStyle = "rgba(255,255,255,0.28)";
  for (const [sx, sy, sr] of [[-128, -60, 26], [132, -96, 20], [-148, 60, 18], [150, 44, 24], [-70, -168, 16]]) {
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
  }
  if (opts.spots) {
    ctx.fillStyle = "rgba(255,75,51,0.5)";
    for (const [sx, sy] of [[-90, -130], [96, -140], [140, -20], [-150, -10]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 13, 0, Math.PI * 2); ctx.fill();
    }
  }

  // horns
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(side * 108, -168);
    ctx.quadraticCurveTo(side * 168, -238, side * 128, -252);
    ctx.quadraticCurveTo(side * 92, -220, side * 66, -186);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  }
  if (opts.crown) {
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(-58, -196); ctx.lineTo(-58, -248); ctx.lineTo(-28, -218);
    ctx.lineTo(0, -258); ctx.lineTo(28, -218); ctx.lineTo(58, -248); ctx.lineTo(58, -196);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    circle(ctx, 0, -216, 11, "#ff4b33", INK, 3);
    circle(ctx, -36, -210, 8, "#0ea5b7", INK, 3);
    circle(ctx, 36, -210, 8, "#ff5d8f", INK, 3);
  }
  if (opts.bow) {
    for (const side of [-1, 1]) {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(side * 34, -206, 36, 20, side * 0.5, 0, Math.PI * 2);
      ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    }
    circle(ctx, 0, -206, 14, "#ffd166", INK, 4);
  }

  // belly with the fill gauge arc
  ellipse(ctx, 0, 92, 118, 104, bellyColor, INK, 5);
  const frac = Math.max(0, Math.min(1.15, opts.bellyFrac ?? 0));
  if (frac > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 92, 112, 98, 0, 0, Math.PI * 2);
    ctx.clip();
    const fillH = 196 * Math.min(1, frac);
    ctx.fillStyle = frac > 1 ? "#ff4b33" : frac > 0.8 ? "#ffb020" : "#7ed321";
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-118, 92 + 98 - fillH, 236, fillH);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 7;
  ctx.setLineDash([3, 14]);
  ctx.beginPath();
  ctx.ellipse(0, 92, 92, 80, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // eyes: three, because two is for humans
  const eyeY = -128;
  const eyeSets = [[-78, eyeY + 16, 30], [0, eyeY - 22, 38], [78, eyeY + 16, 30]];
  for (const [ex, ey, er] of eyeSets) {
    if (mood === "sleepy" || mood === "feast") {
      ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath();
      if (mood === "feast") ctx.arc(ex, ey + 6, er * 0.62, Math.PI * 1.1, Math.PI * 1.9);
      else { ctx.moveTo(ex - er * 0.6, ey); ctx.quadraticCurveTo(ex, ey + 12, ex + er * 0.6, ey); }
      ctx.stroke();
    } else {
      circle(ctx, ex, ey, er, "#ffffff", INK, 5);
      const look = mood === "burp" ? 0 : 7;
      circle(ctx, ex, ey + look, er * 0.46, INK);
      circle(ctx, ex - er * 0.16, ey + look - er * 0.18, er * 0.16, "#ffffff");
    }
  }
  // cheeks
  ctx.fillStyle = "rgba(255,93,143,0.55)";
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(side * 128, -52, 30, 18, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (opts.sweat) {
    ctx.fillStyle = "#7dd3fc";
    for (const [sx, sy] of [[-168, -150], [172, -132], [-188, -92]]) {
      ctx.beginPath();
      ctx.moveTo(sx, sy - 20);
      ctx.quadraticCurveTo(sx + 14, sy + 8, sx, sy + 16);
      ctx.quadraticCurveTo(sx - 14, sy + 8, sx, sy - 20);
      ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    }
  }

  // mouth: big, open, ready. Teeth top and bottom, tongue inside.
  const mw = 96;
  const mh = 16 + mouth * 74;
  const my = -34;
  ctx.beginPath();
  ctx.ellipse(0, my, mw, mh, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#7f1d2d"; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, my, mw - 4, mh - 2, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "#ff7d9c";
  ctx.beginPath();
  ctx.ellipse(0, my + mh * 0.72, mw * 0.62, mh * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  for (let i = -3; i <= 3; i++) {
    const tx = i * 26;
    ctx.beginPath();
    ctx.moveTo(tx - 11, my - mh + 2);
    ctx.lineTo(tx + 11, my - mh + 2);
    ctx.lineTo(tx, my - mh + 30);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tx - 10, my + mh - 2);
    ctx.lineTo(tx + 10, my + mh - 2);
    ctx.lineTo(tx, my + mh - 24);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  ctx.restore();
}

export function lighten(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + Math.round(255 * amt));
  const g = Math.min(255, ((n >> 8) & 255) + Math.round(255 * amt));
  const b = Math.min(255, (n & 255) + Math.round(255 * amt));
  return "rgb(" + r + "," + g + "," + b + ")";
}

// The rival chef, lurking at his end of the table with his own hand.
export function drawChef(ctx, x, y, s, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  // body: white coat, coral neckerchief
  rr(ctx, -52, 18, 104, 96, 30);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = CORAL;
  ctx.beginPath();
  ctx.moveTo(-30, 22); ctx.lineTo(30, 22); ctx.lineTo(0, 66);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, 0, 84, 6, INK);
  circle(ctx, 0, 104, 6, INK);
  // head
  circle(ctx, 0, -28, 46, "#ffcf9e", INK, 5);
  // mustache
  ctx.fillStyle = "#5b3a1e";
  ctx.beginPath();
  ctx.ellipse(-20, -6, 24, 10, 0.35, 0, Math.PI * 2);
  ctx.ellipse(20, -6, 24, 10, -0.35, 0, Math.PI * 2);
  ctx.fill();
  // scheming eyes
  for (const side of [-1, 1]) {
    circle(ctx, side * 17, -34, 9, "#ffffff", INK, 3);
    circle(ctx, side * 17 + 3, -32, 4, INK);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(side * 28, -52);
    ctx.lineTo(side * 8, -44);
    ctx.stroke();
  }
  // tall hat
  rr(ctx, -34, -96, 68, 34, 8);
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  circle(ctx, -24, -104, 24, "#ffffff", INK, 5);
  circle(ctx, 0, -116, 28, "#ffffff", INK, 5);
  circle(ctx, 24, -104, 24, "#ffffff", INK, 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-30, -108, 60, 22);
  if (opts.frozen) {
    rr(ctx, -78, -148, 156, 272, 26);
    ctx.fillStyle = "rgba(125,211,252,0.45)"; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = "#38bdf8"; ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineWidth = 4;
    for (const [sx, sy] of [[-40, -90], [34, -30], [-18, 44], [44, 84]]) {
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy); ctx.lineTo(sx + 12, sy);
      ctx.moveTo(sx, sy - 12); ctx.lineTo(sx, sy + 12);
      ctx.moveTo(sx - 8, sy - 8); ctx.lineTo(sx + 8, sy + 8);
      ctx.moveTo(sx + 8, sy - 8); ctx.lineTo(sx - 8, sy + 8);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// Food art: one simple, readable shape per dish type, drawn centered at
// (x, y) inside a box of size s. Bold outlines so cards read at a glance.
// ---------------------------------------------------------------------
export function drawFood(ctx, art, x, y, s, flavorColor = "#ff5d8f") {
  ctx.save();
  ctx.translate(x, y);
  const u = s / 100; // unit
  ctx.scale(u, u);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  const plate = () => {
    ellipse(ctx, 0, 34, 46, 13, "#ffffff", INK, 4);
    ellipse(ctx, 0, 32, 34, 9, "#e8f4f8");
  };
  switch (art) {
    case "cake": {
      plate();
      rr(ctx, -38, -6, 76, 38, 6); ctx.fillStyle = "#fff1d6"; ctx.fill(); ctx.stroke();
      rr(ctx, -38, -6, 76, 16, 6); ctx.fillStyle = flavorColor; ctx.fill(); ctx.stroke();
      rr(ctx, -26, -34, 52, 30, 6); ctx.fillStyle = "#fff1d6"; ctx.fill(); ctx.stroke();
      rr(ctx, -26, -34, 52, 13, 6); ctx.fillStyle = flavorColor; ctx.fill(); ctx.stroke();
      for (const cx of [-16, 0, 16]) { circle(ctx, cx, -42, 8, "#ff4b33", INK, 3); }
      break;
    }
    case "donut": {
      circle(ctx, 0, 0, 42, "#e8a558", INK, 5);
      circle(ctx, 0, -4, 40, flavorColor);
      ctx.fillStyle = "#fff6e5";
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
      const sprinkles = ["#ffd166", "#7ed321", "#38bdf8", "#ffffff"];
      [[-24, -18], [18, -26], [28, 8], [-28, 14], [2, 30], [-6, -34]].forEach(([sx, sy], i) => {
        ctx.strokeStyle = sprinkles[i % 4]; ctx.lineWidth = 6; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(sx - 6, sy); ctx.lineTo(sx + 6, sy + 4); ctx.stroke();
      });
      break;
    }
    case "candy": {
      ctx.fillStyle = flavorColor;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 18, 0); ctx.lineTo(side * 48, -22); ctx.lineTo(side * 44, 0);
        ctx.lineTo(side * 48, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      circle(ctx, 0, 0, 27, flavorColor, INK, 5);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(0, 0, 16, 0.4, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 8, 2.8, 5.2); ctx.stroke();
      break;
    }
    case "icecream": {
      ctx.fillStyle = "#e8a558";
      ctx.beginPath();
      ctx.moveTo(-24, 2); ctx.lineTo(24, 2); ctx.lineTo(0, 50);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "rgba(110,63,29,0.6)"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, 12); ctx.lineTo(10, 34); ctx.moveTo(16, 12); ctx.lineTo(-10, 34);
      ctx.stroke();
      circle(ctx, -18, -12, 20, flavorColor, INK, 4);
      circle(ctx, 18, -12, 20, "#fff1d6", INK, 4);
      circle(ctx, 0, -30, 22, flavorColor, INK, 4);
      circle(ctx, 0, -54, 8, "#ff4b33", INK, 3);
      break;
    }
    case "burger": {
      plate();
      rr(ctx, -40, 8, 80, 20, 10); ctx.fillStyle = "#e8a558"; ctx.fill(); ctx.stroke();
      rr(ctx, -42, -4, 84, 16, 8); ctx.fillStyle = "#7a4a21"; ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(-42, -8); ctx.lineTo(42, -8); ctx.lineTo(30, 8); ctx.lineTo(8, -2);
      ctx.lineTo(-12, 8); ctx.lineTo(-30, -2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7ed321";
      ctx.beginPath(); ctx.ellipse(0, -14, 44, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, -20, 40, 24, 0, Math.PI, 0); ctx.closePath();
      ctx.fillStyle = "#f0b26b"; ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff6e5";
      for (const [sx, sy] of [[-18, -34], [4, -40], [20, -30]]) {
        ctx.beginPath(); ctx.ellipse(sx, sy, 5, 3, 0.4, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case "pizza": {
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(-40, -30); ctx.lineTo(40, -30); ctx.lineTo(0, 48);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      rr(ctx, -44, -44, 88, 18, 9); ctx.fillStyle = "#e8a558"; ctx.fill(); ctx.stroke();
      for (const [px, py] of [[-18, -12], [16, -14], [0, 12]]) {
        circle(ctx, px, py, 11, "#ff4b33", INK, 3);
        circle(ctx, px - 3, py - 3, 3, "#ffb59d");
      }
      break;
    }
    case "sushi": {
      plate();
      for (const [sx, sy] of [[-24, 6], [0, -8], [24, 6]]) {
        rr(ctx, sx - 17, sy - 16, 34, 36, 8);
        ctx.fillStyle = "#263238"; ctx.fill(); ctx.stroke();
        ellipse(ctx, sx, sy - 14, 17, 8, "#ffffff", INK, 3);
        circle(ctx, sx, sy - 14, 6, "#ff8c69");
        circle(ctx, sx - 7, sy - 14, 3.5, "#7ed321");
      }
      break;
    }
    case "noodle": case "soup": case "bowl": {
      ctx.fillStyle = flavorColor;
      ctx.beginPath(); ctx.ellipse(0, 6, 46, 34, 0, 0, Math.PI); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ellipse(ctx, 0, 6, 46, 13, "#fff1d6", INK, 4);
      ctx.strokeStyle = "#f0b26b"; ctx.lineWidth = 6; ctx.lineCap = "round";
      for (const off of [-24, -8, 8, 24]) {
        ctx.beginPath();
        ctx.moveTo(off, 2);
        ctx.quadraticCurveTo(off + 8, -16, off - 2, -30);
        ctx.stroke();
      }
      circle(ctx, -18, 0, 9, "#ff8c69", INK, 3);
      circle(ctx, 16, -2, 8, "#7ed321", INK, 3);
      ctx.strokeStyle = "#8a5a33"; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(14, -6); ctx.lineTo(46, -44);
      ctx.moveTo(24, -2); ctx.lineTo(52, -34);
      ctx.stroke();
      break;
    }
    case "pepper": {
      ctx.fillStyle = "#ff4b33";
      ctx.beginPath();
      ctx.moveTo(-8, -30);
      ctx.quadraticCurveTo(38, -26, 30, 8);
      ctx.quadraticCurveTo(22, 44, -14, 48);
      ctx.quadraticCurveTo(6, 20, -16, 2);
      ctx.quadraticCurveTo(-30, -18, -8, -30);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3f8f00";
      ctx.beginPath();
      ctx.ellipse(-6, -34, 18, 10, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#3f8f00"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-4, -40); ctx.quadraticCurveTo(6, -56, 20, -54); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath(); ctx.ellipse(8, -4, 7, 18, 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "lemon": {
      ctx.fillStyle = "#ffd93b";
      ctx.beginPath(); ctx.ellipse(0, 0, 44, 30, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      circle(ctx, -40, 16, 9, "#ffd93b", INK, 4);
      circle(ctx, 40, -16, 9, "#ffd93b", INK, 4);
      ctx.fillStyle = "#7ed321";
      ctx.beginPath(); ctx.ellipse(18, -34, 18, 9, -0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.beginPath(); ctx.ellipse(-14, -10, 16, 8, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "pickle": {
      ctx.fillStyle = "#65a30d";
      ctx.beginPath(); ctx.ellipse(0, 0, 20, 46, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#a3e635";
      for (const [px, py] of [[-6, -26], [8, -8], [-8, 12], [6, 30]]) circle(ctx, px, py, 5, "#a3e635");
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.beginPath(); ctx.ellipse(-8, -6, 5, 30, 0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "cheese": {
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.moveTo(-44, 26); ctx.lineTo(44, 26); ctx.lineTo(44, -28);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      for (const [hx, hy, hr] of [[18, 8, 10], [32, -14, 7], [-6, 16, 6]]) {
        circle(ctx, hx, hy, hr, "#f0a832", INK, 3);
      }
      break;
    }
    case "fries": {
      ctx.fillStyle = "#ffd93b";
      for (const [fx, fh, rot] of [[-26, 52, -0.18], [-10, 64, -0.05], [6, 58, 0.08], [22, 48, 0.2]]) {
        ctx.save(); ctx.translate(fx, 6); ctx.rotate(rot);
        rr(ctx, -8, -fh, 16, fh + 20, 4); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "#ff4b33";
      ctx.beginPath();
      ctx.moveTo(-38, -8); ctx.lineTo(38, -8); ctx.lineTo(28, 44); ctx.lineTo(-28, 44);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      circle(ctx, 0, 14, 12, "#fff6e5", INK, 3);
      break;
    }
    case "pretzel": {
      ctx.strokeStyle = "#c47b4a"; ctx.lineWidth = 17;
      ctx.beginPath(); ctx.arc(0, -6, 32, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-30, 22); ctx.quadraticCurveTo(0, -18, 30, 22);
      ctx.moveTo(30, 22); ctx.quadraticCurveTo(0, -18, -30, 22);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      for (const [sx, sy] of [[-26, -26], [10, -36], [30, -8], [-8, 16], [18, 26]]) {
        ctx.fillRect(sx - 4, sy - 3, 8, 6);
      }
      break;
    }
    case "egg": {
      ellipse(ctx, 0, 4, 42, 34, "#ffffff", INK, 5);
      circle(ctx, 2, 0, 19, "#ffb020", INK, 4);
      circle(ctx, -5, -7, 6, "#ffe9a8");
      break;
    }
    case "chicken": {
      plate();
      ctx.fillStyle = "#d98a3d";
      ctx.beginPath(); ctx.ellipse(-4, -12, 34, 30, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fff6e5"; ctx.lineWidth = 13; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(16, 12); ctx.lineTo(36, 34); ctx.stroke();
      circle(ctx, 40, 38, 10, "#fff6e5", INK, 4);
      circle(ctx, 28, 42, 9, "#fff6e5", INK, 4);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath(); ctx.ellipse(-16, -24, 14, 8, -0.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "steak": {
      plate();
      ctx.fillStyle = "#c0392b";
      ctx.beginPath(); ctx.ellipse(0, -2, 44, 30, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e88a7d";
      ctx.beginPath(); ctx.ellipse(-4, -4, 30, 19, -0.15, 0, Math.PI * 2); ctx.fill();
      ellipse(ctx, 8, -2, 12, 8, "#fff6e5", INK, 3);
      ctx.strokeStyle = "#7ed321"; ctx.lineWidth = 6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-34, -26); ctx.quadraticCurveTo(-20, -36, -6, -30); ctx.stroke();
      break;
    }
    case "taco": {
      ctx.fillStyle = "#f0b26b";
      ctx.beginPath(); ctx.ellipse(0, 16, 46, 36, 0, Math.PI, 0); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7ed321";
      for (const gx of [-32, -12, 8, 28]) {
        ctx.beginPath(); ctx.arc(gx, -18, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      for (const [tx, ty] of [[-20, -26], [14, -30]]) circle(ctx, tx, ty, 10, "#ff4b33", INK, 3);
      ctx.fillStyle = "#ffd166";
      for (const cx of [-28, -2, 24]) ctx.fillRect(cx, -22, 16, 7);
      break;
    }
    case "shrimp": {
      ctx.strokeStyle = "#ff8c69"; ctx.lineWidth = 22; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(2, 0, 30, -0.6, 3.6); ctx.stroke();
      ctx.strokeStyle = "#e86a4a"; ctx.lineWidth = 4;
      for (const a of [0.2, 1.0, 1.8, 2.6]) {
        ctx.beginPath();
        ctx.moveTo(2 + Math.cos(a) * 19, Math.sin(a) * 19);
        ctx.lineTo(2 + Math.cos(a) * 41, Math.sin(a) * 41);
        ctx.stroke();
      }
      ctx.fillStyle = "#ff8c69";
      ctx.beginPath();
      ctx.moveTo(26, -26); ctx.lineTo(50, -44); ctx.lineTo(46, -14);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      circle(ctx, -24, -22, 5, INK);
      break;
    }
    case "pie": {
      plate();
      ctx.fillStyle = "#e8a558";
      ctx.beginPath(); ctx.ellipse(0, 6, 44, 26, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = flavorColor;
      ctx.beginPath(); ctx.ellipse(0, 0, 36, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e8a558"; ctx.lineWidth = 9;
      for (const off of [-22, 0, 22]) {
        ctx.beginPath(); ctx.moveTo(off - 14, -14); ctx.lineTo(off + 14, 14); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(off + 14, -14); ctx.lineTo(off - 14, 14); ctx.stroke();
      }
      break;
    }
    case "cup": {
      rr(ctx, -26, -34, 52, 70, 8);
      ctx.fillStyle = flavorColor; ctx.fill(); ctx.stroke();
      ellipse(ctx, 0, -34, 26, 9, "#fff6e5", INK, 4);
      ctx.strokeStyle = "#ff4b33"; ctx.lineWidth = 8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(10, -36); ctx.lineTo(30, -58); ctx.stroke();
      circle(ctx, -8, 2, 7, "rgba(255,255,255,0.65)");
      circle(ctx, 10, 18, 5, "rgba(255,255,255,0.65)");
      break;
    }
    case "bread": {
      rr(ctx, -42, -26, 84, 58, 24);
      ctx.fillStyle = "#e8a558"; ctx.fill(); ctx.stroke();
      rr(ctx, -34, -18, 68, 42, 16);
      ctx.fillStyle = "#fff1d6"; ctx.fill();
      ctx.strokeStyle = "#c47b4a"; ctx.lineWidth = 4;
      for (const off of [-18, 0, 18]) {
        ctx.beginPath(); ctx.moveTo(off - 8, -22); ctx.lineTo(off + 8, -14); ctx.stroke();
      }
      break;
    }
    case "cookie": {
      circle(ctx, 0, 0, 42, "#d98a3d", INK, 5);
      for (const [cx, cy] of [[-18, -14], [14, -20], [20, 12], [-14, 18], [0, -2]]) {
        circle(ctx, cx, cy, 7, "#5b3a1e");
      }
      break;
    }
    case "popcorn": {
      ctx.fillStyle = "#ffffff";
      for (const [px, py, pr] of [[-24, -26, 17], [0, -36, 20], [24, -26, 17], [-12, -14, 15], [14, -14, 15]]) {
        circle(ctx, px, py, pr, "#fff6e5", INK, 4);
      }
      ctx.fillStyle = "#ff4b33";
      ctx.beginPath();
      ctx.moveTo(-34, -8); ctx.lineTo(34, -8); ctx.lineTo(24, 46); ctx.lineTo(-24, 46);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-12, -8, 10, 52);
      ctx.fillRect(8, -8, 10, 52);
      break;
    }
    case "corn": {
      ctx.fillStyle = "#ffd93b";
      ctx.beginPath(); ctx.ellipse(0, -6, 24, 44, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#f0a832";
      for (let row = 0; row < 6; row++) {
        for (let col = -1; col <= 1; col++) {
          circle(ctx, col * 13 + (row % 2) * 5, -38 + row * 13, 4.5, "#f0a832");
        }
      }
      ctx.fillStyle = "#65a30d";
      ctx.beginPath();
      ctx.moveTo(-16, 26); ctx.quadraticCurveTo(-48, 44, -40, 8);
      ctx.quadraticCurveTo(-26, 22, -10, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(16, 26); ctx.quadraticCurveTo(48, 44, 40, 8);
      ctx.quadraticCurveTo(26, 22, 10, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case "bacon": {
      for (const off of [-18, 14]) {
        ctx.fillStyle = "#c0392b";
        ctx.beginPath();
        ctx.moveTo(off - 13, -44);
        ctx.quadraticCurveTo(off + 16, -22, off - 13, 0);
        ctx.quadraticCurveTo(off + 16, 22, off - 13, 44);
        ctx.lineTo(off + 13, 44);
        ctx.quadraticCurveTo(off - 10, 22, off + 13, 0);
        ctx.quadraticCurveTo(off - 10, -22, off + 13, -44);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#f2b8a0"; ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(off, -40);
        ctx.quadraticCurveTo(off + 12, -20, off, 0);
        ctx.quadraticCurveTo(off + 12, 20, off, 40);
        ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
      }
      break;
    }
    case "dumpling": {
      plate();
      for (const [dx, dy] of [[-24, 8], [0, -6], [24, 8]]) {
        ctx.fillStyle = "#fff1d6";
        ctx.beginPath(); ctx.ellipse(dx, dy, 22, 17, 0, Math.PI, 0); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.strokeStyle = "#d9b380"; ctx.lineWidth = 4;
        for (const off of [-10, 0, 10]) {
          ctx.beginPath();
          ctx.moveTo(dx + off, dy - 14);
          ctx.quadraticCurveTo(dx + off + 3, dy - 6, dx + off, dy);
          ctx.stroke();
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 5;
      }
      break;
    }
    case "apple": {
      ctx.fillStyle = "#7ed321";
      ctx.beginPath();
      ctx.moveTo(0, -22);
      ctx.bezierCurveTo(-42, -44, -50, 22, -18, 40);
      ctx.quadraticCurveTo(0, 48, 18, 40);
      ctx.bezierCurveTo(50, 22, 42, -44, 0, -22);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#5b3a1e"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.quadraticCurveTo(4, -42, 14, -48); ctx.stroke();
      ctx.fillStyle = "#3f8f00";
      ctx.beginPath(); ctx.ellipse(28, -42, 17, 9, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      ctx.beginPath(); ctx.ellipse(-20, -6, 9, 20, 0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "berry": {
      ctx.fillStyle = flavorColor;
      ctx.beginPath();
      ctx.moveTo(0, 46);
      ctx.bezierCurveTo(-44, 8, -36, -30, 0, -26);
      ctx.bezierCurveTo(36, -30, 44, 8, 0, 46);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#3f8f00";
      for (const rot of [-0.7, 0, 0.7]) {
        ctx.save(); ctx.translate(0, -26); ctx.rotate(rot);
        ctx.beginPath(); ctx.ellipse(0, -12, 9, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = "#fff6e5";
      for (const [sx, sy] of [[-16, -6], [14, -10], [-6, 14], [16, 16], [0, 30]]) {
        ctx.beginPath(); ctx.ellipse(sx, sy, 3.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case "bean": {
      for (const [bx, by, rot] of [[-18, -12, 0.5], [16, -16, -0.4], [0, 16, 0.9], [26, 18, 0.2]]) {
        ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
        ctx.fillStyle = "#e8a558";
        ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.beginPath(); ctx.ellipse(-5, -4, 6, 3.5, -0.4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "leaf": {
      ctx.fillStyle = "#2f5d50";
      rr(ctx, -40, -26, 80, 56, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#65a30d";
      rr(ctx, -40, -26, 80, 18, 10); ctx.fill();
      ctx.strokeStyle = "rgba(255,246,229,0.7)"; ctx.lineWidth = 4;
      for (const off of [-24, 0, 24]) {
        ctx.beginPath(); ctx.moveTo(off, -4); ctx.lineTo(off, 24); ctx.stroke();
      }
      break;
    }
    default: {
      plate();
      circle(ctx, 0, -6, 30, flavorColor, INK, 5);
      circle(ctx, -10, -16, 9, "rgba(255,255,255,0.6)");
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------
// Small UI icons and widgets.
// ---------------------------------------------------------------------
export function drawHeart(ctx, x, y, s, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s / 40, s / 40);
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.bezierCurveTo(-26, -2, -20, -24, -8, -24);
  ctx.bezierCurveTo(-2, -24, 0, -18, 0, -14);
  ctx.bezierCurveTo(0, -18, 2, -24, 8, -24);
  ctx.bezierCurveTo(20, -24, 26, -2, 0, 16);
  ctx.fillStyle = filled ? "#ff4b6e" : "#d8cfc0";
  ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  if (filled) {
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.beginPath(); ctx.ellipse(-9, -14, 5, 8, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawCoin(ctx, x, y, s) {
  circle(ctx, x, y, s / 2, "#ffd166", INK, 4);
  circle(ctx, x, y, s / 2 - 6, null, "#f0a832", 3);
  text(ctx, "$", x, y + 1, s * 0.62, "#b96a00");
}

export function drawStar(ctx, x, y, s, filled = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.22 : s * 0.5;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * r, py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? "#ffd166" : "#d8cfc0";
  ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.restore();
}

export function drawEnergyOrb(ctx, x, y, s, filled = true) {
  circle(ctx, x, y, s / 2, filled ? "#38bdf8" : "#cfd8dc", INK, 4);
  ctx.fillStyle = filled ? "#ffffff" : "#90a4ae";
  ctx.beginPath();
  ctx.moveTo(x + s * 0.08, y - s * 0.34);
  ctx.lineTo(x - s * 0.2, y + s * 0.06);
  ctx.lineTo(x - s * 0.01, y + s * 0.06);
  ctx.lineTo(x - s * 0.08, y + s * 0.34);
  ctx.lineTo(x + s * 0.2, y - s * 0.06);
  ctx.lineTo(x + s * 0.01, y - s * 0.06);
  ctx.closePath(); ctx.fill();
}

export function panel(ctx, x, y, w, h, fill = CREAM, r = 20) {
  rr(ctx, x + 5, y + 7, w, h, r);
  ctx.fillStyle = "rgba(38,50,56,0.28)"; ctx.fill();
  rr(ctx, x, y, w, h, r);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
}

export function button(ctx, x, y, w, h, label, opts = {}) {
  const fill = opts.fill || CORAL;
  const disabled = opts.disabled;
  rr(ctx, x, y + 5, w, h, h / 2);
  ctx.fillStyle = "rgba(38,50,56,0.35)"; ctx.fill();
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = disabled ? "#b0bec5" : fill; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  if (opts.hover && !disabled) {
    rr(ctx, x + 4, y + 4, w - 8, h * 0.42, h * 0.21);
    ctx.fillStyle = "rgba(255,255,255,0.35)"; ctx.fill();
  }
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 24, opts.textColor || "#ffffff");
}

export function speechBubble(ctx, x, y, w, h, lines, opts = {}) {
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = opts.fill || "#ffffff"; ctx.fill();
  ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();
  const tailX = opts.tailX ?? x + w / 2;
  const tailY = opts.tailY ?? y + h + 26;
  ctx.fillStyle = opts.fill || "#ffffff";
  ctx.beginPath();
  ctx.moveTo(tailX - 14, y + h - 4);
  ctx.lineTo(tailX + 14, y + h - 4);
  ctx.lineTo(tailX, tailY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(tailX - 14, y + h - 3);
  ctx.lineTo(tailX, tailY);
  ctx.lineTo(tailX + 14, y + h - 3);
  ctx.stroke();
  const size = opts.size || 24;
  lines.forEach((line, i) => {
    text(ctx, line, x + w / 2, y + h / 2 + (i - (lines.length - 1) / 2) * (size + 6),
      size, opts.color || INK);
  });
}

export function ribbon(ctx, x, y, w, h, label, fill = CORAL, size = 34) {
  ctx.fillStyle = fill;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    const bx = side < 0 ? x - 34 : x + w + 34;
    ctx.moveTo(side < 0 ? x + 6 : x + w - 6, y + 8);
    ctx.lineTo(bx, y + 14);
    ctx.lineTo(bx - side * 16, y + h / 2);
    ctx.lineTo(bx, y + h - 14);
    ctx.lineTo(side < 0 ? x + 6 : x + w - 6, y + h - 8);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  }
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
  // shrink long labels to fit the ribbon instead of spilling past it
  fitText(ctx, label, x + w / 2, y + h / 2 + 2, w - 28, size, "#ffffff", "center", 800, 12);
}

// ---------------------------------------------------------------------
// A food card. opts: value (effective), cost, upgraded, highlight,
// dim, exact (playing it lands the belly exactly), selected, small,
// nameMaxWidth / nameX (fit the name to the width that stays visible
// when a neighbour overlaps the card, centered on that visible span
// instead of the card), nameWrap (wrap a long multi-word name onto
// two lines in a taller strip rather than shrinking it unreadable).
// ---------------------------------------------------------------------
export function drawCard(ctx, x, y, w, h, def, opts = {}) {
  const flavor = FLAVORS[def.flavor];
  ctx.save();
  ctx.translate(x, y);
  if (opts.rot) ctx.rotate(opts.rot);

  if (opts.highlight || opts.exact || opts.selected) {
    rr(ctx, -w / 2 - 7, -h / 2 - 7, w + 14, h + 14, 22);
    ctx.fillStyle = opts.exact ? "rgba(126,211,33,0.85)" : "rgba(255,209,102,0.9)";
    ctx.fill();
  }
  rr(ctx, -w / 2 + 4, -h / 2 + 7, w, h, 18);
  ctx.fillStyle = "rgba(38,50,56,0.3)"; ctx.fill();
  rr(ctx, -w / 2, -h / 2, w, h, 18);
  ctx.fillStyle = "#fffdf6"; ctx.fill();
  ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

  // flavor header band (badges only — the name used to live here and
  // was hidden behind the value badge and cost orbs) + pale lower body
  ctx.save();
  rr(ctx, -w / 2, -h / 2, w, h, 18);
  ctx.clip();
  ctx.fillStyle = flavor.color;
  ctx.fillRect(-w / 2, -h / 2, w, h * 0.2);
  ctx.fillStyle = flavor.pale;
  ctx.fillRect(-w / 2, h * 0.04, w, h * 0.46);
  ctx.restore();
  rr(ctx, -w / 2, -h / 2, w, h, 18);
  ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();

  // food art, lifted clear of the name strip below it
  drawFood(ctx, def.art, 0, -h * 0.12, Math.min(w * 0.6, h * 0.44), flavor.color);

  // name strip: full-width flavor-dark band under the art. The name is
  // auto-fit with wide side margins so neighbouring fanned cards
  // (which overlap the card edges) can never cover its first/last
  // letters, and the plate can never cover it either. Callers whose
  // cards overlap pass nameMaxWidth/nameX for the visible span; with
  // nameWrap a name that would shrink below a readable size splits
  // at the word boundary that balances the two lines best, in a
  // taller strip (single long words still shrink, floor 6.5px, so
  // the full name always fits the visible width).
  const nameMaxW = opts.nameMaxWidth ?? (w > 120 ? w - 42 : w - 22);
  const nameX = opts.nameX ?? 0;
  let nameLines = [def.name];
  if (opts.nameWrap && def.name.includes(" ") &&
      fitSize(ctx, def.name, nameMaxW, 13, 800, 6) < 10) {
    const words = def.name.split(" ");
    ctx.font = "800 10px 'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
    let best = null;
    for (let k = 1; k < words.length; k++) {
      const lines = [words.slice(0, k).join(" "), words.slice(k).join(" ")];
      const widest = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (!best || widest < best.widest) best = { lines, widest };
    }
    nameLines = best.lines;
  }
  const twoLine = nameLines.length > 1;
  const stripH = twoLine ? Math.max(31, h * 0.25) : Math.max(19, h * 0.125);
  const stripY = twoLine ? h * 0.18 : h * 0.115;
  ctx.save();
  rr(ctx, -w / 2, -h / 2, w, h, 18);
  ctx.clip();
  ctx.fillStyle = flavor.dark;
  ctx.fillRect(-w / 2, stripY - stripH / 2, w, stripH);
  ctx.restore();
  nameLines.forEach((line, i) => {
    fitText(ctx, line, nameX,
      stripY + 1 + (i - (nameLines.length - 1) / 2) * 14,
      nameMaxW, w > 120 ? 18 : 13, "#ffffff", "center", 800,
      opts.nameWrap ? 6.5 : 8.5);
  });

  // flavor label on the pale body, safely below plate and strip;
  // nudged left and smaller under a two-line strip so it clears
  // both the strip and the rarity gem in the bottom-right corner
  text(ctx, flavor.name.toUpperCase(), twoLine ? -8 : 0,
    stripY + stripH / 2 + (w > 120 ? 13 : twoLine ? 10 : 11),
    w > 120 ? 15 : twoLine ? 11 : 12, flavor.dark);

  // effect text: wrapped narrow (w - 48) so fanned neighbours never
  // eat its right edge, font shrunk until it fits in 3 lines above
  // the card's bottom edge
  if (!opts.small) {
    let effSize = 14.5;
    while (effSize > 11 &&
      wrapLines(ctx, def.text, w - 48, effSize, 700).length > 3) effSize -= 0.5;
    wrapText(ctx, def.text, 0, h * 0.305, w - 48, effSize + 2, effSize,
      "#455a64", 700, 3);
  }

  // value badge: the number that matters, huge; two digits (picky
  // modifier can push a 9 to 11) get a slightly smaller font
  const value = opts.value ?? def.value;
  const badgeR = Math.max(16, Math.min(25, w * 0.165));
  const badgeX = -w / 2 + badgeR + 2;
  const badgeY = -h / 2 + badgeR + 2;
  circle(ctx, badgeX, badgeY, badgeR, "#ffffff", INK, 4.5);
  text(ctx, String(value), badgeX, badgeY + 2,
    String(value).length > 1 ? badgeR * 1.12 : badgeR * 1.36, flavor.dark);
  if (opts.upgraded) {
    circle(ctx, badgeX + badgeR * 0.85, badgeY + badgeR * 0.85, 11, "#ffd166", INK, 3);
    text(ctx, "+", badgeX + badgeR * 0.85, badgeY + badgeR * 0.85 + 1, 16, INK);
  }
  // cost orbs
  const cost = opts.cost ?? def.cost;
  const orbSize = Math.max(14, Math.min(21, w * 0.14));
  for (let i = 0; i < 3; i++) {
    drawEnergyOrb(ctx, w / 2 - orbSize / 2 - 6 - i * (orbSize + 3),
      -h / 2 + orbSize / 2 + 8, orbSize, i < cost);
  }
  // rarity gem, bottom-right corner clear of the effect text
  const gemColors = { common: "#b0bec5", uncommon: "#38bdf8", rare: "#a855f7", legendary: "#ffd166" };
  ctx.save();
  ctx.translate(w / 2 - 17, h / 2 - 17);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = gemColors[def.rarity] || "#b0bec5";
  ctx.fillRect(-8, -8, 16, 16);
  ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.strokeRect(-8, -8, 16, 16);
  ctx.restore();

  if (opts.dim) {
    rr(ctx, -w / 2, -h / 2, w, h, 18);
    ctx.fillStyle = "rgba(38,50,56,0.45)"; ctx.fill();
  }
  ctx.restore();
}

// Card back for piles and the rival's hidden intent card.
export function drawCardBack(ctx, x, y, w, h, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  rr(ctx, -w / 2, -h / 2, w, h, 14);
  ctx.fillStyle = TEAL; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
  rr(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 10);
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 3; ctx.stroke();
  drawFood(ctx, "burger", 0, 0, w * 0.62, CORAL);
  ctx.restore();
}

// Relic medallion: a coin-like badge with a tiny glyph shape.
export function drawRelic(ctx, x, y, s, relic) {
  circle(ctx, x, y, s / 2, "#fff6e5", INK, 4);
  circle(ctx, x, y, s / 2 - 5, null, "#ffb020", 3);
  const foodArts = ["pepper", "candy", "pretzel", "lemon", "burger", "cake", "donut", "pie"];
  if (foodArts.includes(relic.art)) {
    drawFood(ctx, relic.art, x, y, s * 0.72, "#ff6b57");
  } else {
    text(ctx, relic.name.charAt(0), x, y + 1, s * 0.52, "#b96a00");
  }
}
