// Cuts the type: turns three open fonts into plain outlines, one per sort.
//
// Browser, PNG and PDF all draw from the file this writes, so a print looks the
// same everywhere and the server never has to load a font.
//
// Every sort sits on a body 1000 units high with y pointing down.
import { writeFileSync } from "node:fs";
import * as fontkit from "fontkit";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789&!?.,'-$";
const TOP = 25;
const BOTTOM = 975;

const FONTS = [
  ["gothic", "League Gothic", "league-gothic"],
  ["fat", "Ultra", "ultra"],
  ["tuscan", "Sancreek", "sancreek"],
];

const r = Math.round;

function cutFont(pkg) {
  const font = fontkit.openSync(`node_modules/@fontsource/${pkg}/files/${pkg}-latin-400-normal.woff2`);
  const glyphOf = (c) => font.glyphForCodePoint(c.codePointAt(0));
  const cap = glyphOf("H").bbox;
  const scale = (BOTTOM - TOP) / (cap.maxY - cap.minY);
  const glyphs = {};
  for (const c of CHARS) {
    const g = glyphOf(c);
    const box = g.bbox;
    // Wood type was cut to fill its body, so tails that would hang below it are drawn in.
    const hi = Math.max(box.maxY, cap.maxY);
    const lo = Math.min(box.minY, cap.minY);
    const sy = (BOTTOM - TOP) / (hi - lo);
    const x = (v) => r(v * scale);
    const y = (v) => r(TOP + (hi - v) * sy);
    let d = "";
    for (const { command, args } of g.path.commands) {
      const letter = { moveTo: "M", lineTo: "L", quadraticCurveTo: "Q", bezierCurveTo: "C", closePath: "Z" }[command];
      const pts = [];
      for (let i = 0; i < args.length; i += 2) pts.push(x(args[i]), y(args[i + 1]));
      d += letter + pts.join(" ");
    }
    glyphs[c] = { w: r(g.advanceWidth * scale), d };
  }
  return glyphs;
}

// ---- Ornaments, drawn here rather than borrowed ----
const poly = (pts) => "M" + pts.map(([x, y]) => `${r(x)} ${r(y)}`).join("L") + "Z";
const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
const K = 0.5523;
const disc = (cx, cy, q) =>
  `M${r(cx + q)} ${r(cy)}C${r(cx + q)} ${r(cy + q * K)} ${r(cx + q * K)} ${r(cy + q)} ${r(cx)} ${r(cy + q)}` +
  `C${r(cx - q * K)} ${r(cy + q)} ${r(cx - q)} ${r(cy + q * K)} ${r(cx - q)} ${r(cy)}` +
  `C${r(cx - q)} ${r(cy - q * K)} ${r(cx - q * K)} ${r(cy - q)} ${r(cx)} ${r(cy - q)}` +
  `C${r(cx + q * K)} ${r(cy - q)} ${r(cx + q)} ${r(cy - q * K)} ${r(cx + q)} ${r(cy)}Z`;
const star = (points, inner, outer = 480) =>
  poly(Array.from({ length: points * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const q = i % 2 ? inner : outer;
    return [500 + q * Math.cos(a), 500 + q * Math.sin(a)];
  }));

const rays = Array.from({ length: 9 }, (_, i) => {
  const a = Math.PI + ((i + 0.5) * Math.PI) / 9;
  const p = (q, da) => [1000 + q * Math.cos(a + da), 975 + q * Math.sin(a + da)];
  return poly([p(560, -0.09), p(940, -0.06), p(940, 0.06), p(560, 0.09)]);
}).join("");
const halfDisc = "M530 975C530 716 740 505 1000 505C1260 505 1470 716 1470 975Z";

const waveTop = [];
const waveBottom = [];
for (let x = 0; x <= 4000; x += 50) {
  const y = 500 + 170 * Math.sin((x / 1000) * Math.PI * 2);
  waveTop.push([x, y - 130]);
  waveBottom.unshift([x, y + 130]);
}

const ornaments = {
  a: { w: 1000, d: disc(500, 500, 475) },
  b: { w: 1000, d: star(5, 190) },
  c: { w: 1000, d: star(20, 330) },
  d: { w: 2000, d: halfDisc + rays },
  e: { w: 1000, d: "M700 60C420 60 190 255 190 500C190 745 420 940 700 940C560 850 470 690 470 500C470 310 560 150 700 60Z" },
  f: { w: 700, d: poly([[350, 25], [675, 500], [350, 975], [25, 500]]) },
  g: { w: 1700, d: poly([[25, 330], [1000, 330], [1000, 60], [1675, 500], [1000, 940], [1000, 670], [25, 670]]) },
  h: { w: 800, d: poly([[480, 25], [90, 570], [370, 570], [270, 975], [710, 400], [420, 400], [620, 25]]) },
  i: { w: 4000, d: rect(0, 340, 4000, 320) },
  j: { w: 4000, d: rect(0, 230, 4000, 330) + rect(0, 680, 4000, 90) },
  k: { w: 4000, d: poly([...waveTop, ...waveBottom]) },
  l: {
    w: 2000,
    d: [0, 1, 2, 3].flatMap((row) => Array.from({ length: 4 }, (_, i) => rect(i * 500 + (row % 2) * 250, row * 250, 250, 250))).join(""),
  },
};

const faces = Object.fromEntries(FONTS.map(([id, , pkg]) => [id, cutFont(pkg)]));
faces.ornament = ornaments;
const json = JSON.stringify(faces);
writeFileSync("lib/type-data.json", json);
for (const [id, glyphs] of Object.entries(faces)) {
  console.log(id, Object.keys(glyphs).length, "sorts,", JSON.stringify(glyphs).length, "bytes", "E", glyphs.E?.w, "W", glyphs.W?.w, "I", glyphs.I?.w);
}
