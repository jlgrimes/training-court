// All coordinates and image data stay in the browser.
type Point = { x: number; y: number };
export type CardArea = [Point, Point, Point, Point];
type Pixels = Pick<ImageData, 'data' | 'width' | 'height'>;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Estimate the mat color from the edges. Use separate connected regions so
// that an illustration, card text or reflections cannot split a card in two.
export function findCards({ width, height, data }: Pixels): CardArea[] {
  const border: number[][] = [[], [], []];
  for (let n = 0; n < 100; n++) {
    const x = Math.floor(n * width / 100);
    const y = Math.floor(n * height / 100);
    for (const i of [x, width * (height - 1) + x, y * width, (y + 1) * width - 1]) {
      border.forEach((channel, c) => channel.push(data[4 * i + c]));
    }
  }
  const [red, green, blue] = border.map(channel => channel.sort((a, b) => a - b)[200]);
  const mask = new Uint8Array(width * height);
  let foreground = 0;
  for (let i = 0; i < mask.length; i++) {
    const difference = Math.max(Math.abs(data[4 * i] - red),
      Math.abs(data[4 * i + 1] - green), Math.abs(data[4 * i + 2] - blue));
    if (difference > 38) {
      mask[i] = 1;
      foreground++;
    }
  }

  const queue = new Int32Array(mask.length);
  let count = 0;
  function visit(i: number) {
    if (!mask[i]) return;
    mask[i] = 0;
    queue[count++] = i;
  }

  const areas: CardArea[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    count = 0;
    visit(i);
    let tl = { x: i % width, y: Math.floor(i / width) };
    let tr = tl, bl = tl, br = tl;
    for (let j = 0; j < count; j++) {
      const p = queue[j];
      const x = p % width;
      const y = Math.floor(p / width);
      if (x + y < tl.x + tl.y) tl = { x, y };
      if (x + y > br.x + br.y) br = { x, y };
      if (x - y > tr.x - tr.y) tr = { x, y };
      if (x - y < bl.x - bl.y) bl = { x, y };
      if (x > 0) visit(p - 1);
      if (x + 1 < width) visit(p + 1);
      if (y > 0) visit(p - width);
      if (y + 1 < height) visit(p + width);
    }
    if (count < mask.length / 600) continue;
    const w = (distance(tl, tr) + distance(bl, br)) / 2;
    const h = (distance(tl, bl) + distance(tr, br)) / 2;
    const ratio = Math.min(w, h) / Math.max(w, h);
    if (Math.min(w, h) < 32 || ratio < .55 || ratio > .88 || count < w * h * .38) continue;
    areas.push(w < h ? [tl, tr, br, bl] : [bl, tl, tr, br]);
  }

  // A cropped scan pasted from the clipboard may have no visible mat.
  const aspect = Math.min(width, height) / Math.max(width, height);
  if (foreground > mask.length * .15 && aspect > .68 && aspect < .75 && areas.length <= 1 &&
    (!areas.length || distance(areas[0][0], areas[0][2]) < Math.hypot(width, height) * .55)) {
    const corners: CardArea = [{ x: 0, y: 0 }, { x: width - 1, y: 0 },
      { x: width - 1, y: height - 1 }, { x: 0, y: height - 1 }];
    return [width < height ? corners : [corners[3], corners[0], corners[1], corners[2]]];
  }
  return areas;
}

// Project a 10 by 7 grid into the artwork, skipping the title and rules.
// Averaging subpixels keeps the comparison stable on small, angled cards.
export function sampleArt({ data, width }: Pixels, [tl, tr, br, bl]: CardArea) {
  const pixels = new Float32Array(210);
  for (let y = 0; y < 35; y++) {
    const v = .12 + .34 * (y + .5) / 35;
    for (let x = 0; x < 50; x++) {
      const u = .11 + .78 * (x + .5) / 50;
      const px = (1 - v) * (tl.x * (1 - u) + tr.x * u) + v * (bl.x * (1 - u) + br.x * u);
      const py = (1 - v) * (tl.y * (1 - u) + tr.y * u) + v * (bl.y * (1 - u) + br.y * u);
      const source = 4 * (Math.round(py) * width + Math.round(px));
      const bin = (Math.floor(y / 5) * 10 + Math.floor(x / 5)) * 3;
      for (let c = 0; c < 3; c++) pixels[bin + c] += data[source + c] / 25;
    }
  }
  return pixels;
}

// Center each color channel to tolerate lighting changes, retaining some
// absolute color to distinguish similar illustrations and Basic Energy.
function signature(pixels: Float32Array) {
  const mean = [0, 0, 0];
  for (let i = 0; i < pixels.length; i++) mean[i % 3] += pixels[i] / 70;
  for (let i = 0; i < pixels.length; i++) pixels[i] -= .7 * mean[i % 3];
  return pixels;
}

export function decodeIndex(index: Record<string, string>) {
  return Object.entries(index).map(([id, encoded]) => ({
    id, art: signature(Float32Array.from(atob(encoded), char => char.charCodeAt(0))),
  }));
}

export function identifyCard(photo: Pixels, area: CardArea, index: ReturnType<typeof decodeIndex>) {
  const [a, b, c, d] = area;
  const orientations: CardArea[] = [area, [c, d, a, b]];
  let best = Infinity;
  let second = Infinity;
  let id: string | null = null;
  for (const corners of orientations) {
    const sample = signature(sampleArt(photo, corners));
    // The reverse orientation often points at a nearly solid rules box.
    // Skip flat patches that would give unrelated solid colors a low error.
    let variation = 0;
    for (let i = 3; i < sample.length; i++) variation += (sample[i] - sample[i - 3]) ** 2;
    if (variation < 210 * 8 ** 2) continue;
    for (const reference of index) {
      let error = 0;
      for (let i = 0; i < 210 && error < second; i++) {
        error += (sample[i] - reference.art[i]) ** 2;
      }
      if (error < best) {
        second = best;
        best = error;
        id = reference.id;
      } else if (error < second) {
        second = error;
      }
    }
  }
  const rms = Math.sqrt(best / 210);
  return { id: rms < 40 ? id : null, needsReview: rms >= 21 || best > second * .65 };
}
