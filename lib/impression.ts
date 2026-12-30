import type { Pull } from "./code";
import type { RGB } from "./inks";
import { Q, SHEET } from "./type";

/**
 * The ink model. Takes a flat mask of the type for each colour and returns the
 * printed sheet: patchy where the rollers ran dry, darker where ink squeezed to
 * the edge of a letter, dented where the type bit into the paper.
 *
 * It is plain arithmetic on pixels with no canvas or image library in it, so the
 * browser preview and the 300 dpi file from the server come from the same code.
 */
export interface Plate {
  /** One byte per pixel: 0 is bare paper, 255 is type. */
  mask: Uint8Array | Uint8ClampedArray;
  ink: RGB;
}

const TILE = 512;
const CELL = 8;
let tile: Float32Array | undefined;

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth noise that repeats without a seam. Made once, then looked up. */
function noiseTile(): Float32Array {
  if (tile) return tile;
  const n = TILE / CELL;
  const random = seeded(1450);
  const lattice = Float32Array.from({ length: n * n }, random);
  const out = new Float32Array(TILE * TILE);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < TILE; y++) {
    const y0 = (y / CELL) | 0;
    const y1 = (y0 + 1) % n;
    const fy = ease((y % CELL) / CELL);
    for (let x = 0; x < TILE; x++) {
      const x0 = (x / CELL) | 0;
      const x1 = (x0 + 1) % n;
      const fx = ease((x % CELL) / CELL);
      const top = lattice[y0 * n + x0] * (1 - fx) + lattice[y0 * n + x1] * fx;
      const bottom = lattice[y1 * n + x0] * (1 - fx) + lattice[y1 * n + x1] * fx;
      out[y * TILE + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return (tile = out);
}

function blur(source: Uint8Array | Uint8ClampedArray, width: number, height: number, radius: number): Uint8Array {
  const across = new Uint8Array(source.length);
  const out = new Uint8Array(source.length);
  const span = radius * 2 + 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += x >= 0 && x < width ? source[row + x] : 0;
    for (let x = 0; x < width; x++) {
      across[row + x] = sum / span;
      sum += (x + radius + 1 < width ? source[row + x + radius + 1] : 0) - (x - radius >= 0 ? source[row + x - radius] : 0);
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += y >= 0 && y < height ? across[y * width + x] : 0;
    for (let y = 0; y < height; y++) {
      out[y * width + x] = sum / span;
      sum += (y + radius + 1 < height ? across[(y + radius + 1) * width + x] : 0) - (y - radius >= 0 ? across[(y - radius) * width + x] : 0);
    }
  }
  return out;
}

export function pressSheet(plates: readonly Plate[], paper: RGB, pull: Pull, width: number, height: number): Uint8ClampedArray<ArrayBuffer> {
  const noise = noiseTile();
  const mask = TILE - 1;
  const pica = width / (SHEET.w / Q);
  const film = pull.film / 15;
  const bite = pull.bite / 7;
  const size = width * height;
  const colour = new Float32Array(size * 3);
  const pressed = new Uint8Array(size);

  // Paper first, with a little tooth.
  const tooth = 90 / pica;
  for (let y = 0, i = 0; y < height; y++) {
    const row = (((y * tooth) | 0) & mask) * TILE;
    for (let x = 0; x < width; x++, i++) {
      const fibre = 0.982 + 0.03 * noise[row + (((x * tooth) | 0) & mask)];
      colour[i * 3] = paper[0] * fibre;
      colour[i * 3 + 1] = paper[1] * fibre;
      colour[i * 3 + 2] = paper[2] * fibre;
    }
  }

  const radius = Math.max(1, Math.round(pica * 0.09));
  plates.forEach((plate, index) => {
    const random = seeded(pull.number * 97 + index * 13);
    // Every pass goes through by hand, so later colours land a hair out of register.
    const slack = index === 0 ? 0 : pica * 0.14;
    const slipX = Math.round((random() * 2 - 1) * slack);
    const slipY = Math.round((random() * 2 - 1) * slack);
    const [ox, oy, sx, sy, gx, gy] = Array.from({ length: 6 }, () => (random() * TILE) | 0);
    const soft = blur(plate.mask, width, height, radius);
    const [lr, lg, lb] = plate.ink.map((v) => 1 - v / 255);
    const blotch = 7 / pica;
    const salt = 74 / pica;
    const grainAlong = 4 / pica;
    const grainAcross = 66 / pica;
    const reach = 0.2 + film * 0.84 + bite * 0.16;
    const depth = 0.8 + film * 0.2;

    for (let y = 0; y < height; y++) {
      const fromY = y - slipY;
      if (fromY < 0 || fromY >= height) continue;
      // Two of the three layers are sampled at an angle, which hides the grid the noise is built on.
      const grainRow = (((y * grainAcross + gy) | 0) & mask) * TILE;
      for (let x = 0; x < width; x++) {
        const fromX = x - slipX;
        if (fromX < 0 || fromX >= width) continue;
        const from = fromY * width + fromX;
        const type = plate.mask[from];
        if (type === 0) continue;
        const i = y * width + x;
        const dryness =
          0.42 * noise[(((y * blotch * 0.8 + x * blotch * 0.6 + oy) | 0) & mask) * TILE + (((x * blotch * 0.8 - y * blotch * 0.6 + ox + TILE * 64) | 0) & mask)] +
          0.3 * noise[(((y * salt * 0.9 + x * salt * 0.44 + sy) | 0) & mask) * TILE + (((x * salt * 0.9 - y * salt * 0.44 + sx + TILE * 64) | 0) & mask)] +
          0.28 * noise[grainRow + (((x * grainAlong + gx) | 0) & mask)];
        let laid = (reach - dryness) * 5 + 0.35;
        laid = laid < 0.04 ? 0.04 : laid > 1 ? 1 : laid;
        // Ink squeezes out to the rim of each letter.
        const rim = (255 - soft[from]) / 255;
        const density = Math.min(1, (type / 255) * (laid * depth + rim * 0.5 * film));
        colour[i * 3] *= 1 - density * lr;
        colour[i * 3 + 1] *= 1 - density * lg;
        colour[i * 3 + 2] *= 1 - density * lb;
        if (type > pressed[i]) pressed[i] = type;
      }
    }
  });

  // Light from the top left catches the walls of the dent.
  const wall = blur(pressed, width, height, Math.max(1, Math.round(pica * 0.07)));
  const step = Math.max(1, Math.round(pica * 0.06));
  const out = new Uint8ClampedArray(size * 4);
  for (let y = 0, i = 0; y < height; y++) {
    const up = Math.max(0, y - step) * width;
    const down = Math.min(height - 1, y + step) * width;
    for (let x = 0; x < width; x++, i++) {
      const slope = (wall[down + Math.min(width - 1, x + step)] - wall[up + Math.max(0, x - step)]) / 255;
      const light = 1 - slope * 0.34 * bite;
      const lift = slope < 0 ? -slope * 26 * bite : 0;
      out[i * 4] = colour[i * 3] * light + lift;
      out[i * 4 + 1] = colour[i * 3 + 1] * light + lift;
      out[i * 4 + 2] = colour[i * 3 + 2] * light + lift;
      out[i * 4 + 3] = 255;
    }
  }
  return out;
}
