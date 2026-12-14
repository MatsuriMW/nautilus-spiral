const GIF_HEADER = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61]; // GIF89a
const NETSCAPE_EXT = [
  0x21, 0xff, 0x0b,
  0x4e, 0x45, 0x54, 0x53, 0x43, 0x41, 0x50, 0x45, 0x32, 0x2e, 0x30, // NETSCAPE2.0
  0x03, 0x01,
];

function buildPalette(frames, pixelCount) {
  const hist = new Uint32Array(32768);
  const sumR = new Float64Array(32768);
  const sumG = new Float64Array(32768);
  const sumB = new Float64Array(32768);
  const totalPixels = frames.length * pixelCount;
  const stride = Math.max(1, Math.floor(totalPixels / 262144));

  for (let f = 0; f < frames.length; f++) {
    const rgba = frames[f].rgba;
    for (let p = f % stride; p < pixelCount; p += stride) {
      const off = p * 4;
      const r = rgba[off];
      const g = rgba[off + 1];
      const b = rgba[off + 2];
      const bin = ((r & 0xf8) << 7) | ((g & 0xf8) << 2) | (b >> 3);
      hist[bin]++;
      sumR[bin] += r;
      sumG[bin] += g;
      sumB[bin] += b;
    }
  }

  const bins = [];
  for (let bin = 0; bin < 32768; bin++) {
    const cnt = hist[bin];
    if (!cnt) continue;
    bins.push({
      bin,
      cnt,
      r: Math.round(sumR[bin] / cnt),
      g: Math.round(sumG[bin] / cnt),
      b: Math.round(sumB[bin] / cnt),
    });
  }

  const palette = new Uint8Array(256 * 3);
  if (bins.length <= 256) {
    for (let i = 0; i < bins.length; i++) {
      palette[i * 3] = bins[i].r;
      palette[i * 3 + 1] = bins[i].g;
      palette[i * 3 + 2] = bins[i].b;
    }
    return palette;
  }

  const makeBox = (items) => {
    let rMin = 255, rMax = 0, gMin = 255, gMax = 0, bMin = 255, bMax = 0;
    let weight = 0;
    for (const it of items) {
      if (it.r < rMin) rMin = it.r;
      if (it.r > rMax) rMax = it.r;
      if (it.g < gMin) gMin = it.g;
      if (it.g > gMax) gMax = it.g;
      if (it.b < bMin) bMin = it.b;
      if (it.b > bMax) bMax = it.b;
      weight += it.cnt;
    }
    const dr = rMax - rMin;
    const dg = gMax - gMin;
    const db = bMax - bMin;
    const axis = dr >= dg && dr >= db ? "r" : (dg >= db ? "g" : "b");
    const span = Math.max(dr, dg, db);
    return { items, axis, span, score: items.length > 1 ? span * Math.sqrt(weight) : 0 };
  };

  const boxes = [makeBox(bins)];
  while (boxes.length < 256) {
    let bestIdx = -1;
    let bestScore = 0;
    for (let i = 0; i < boxes.length; i++) {
      if (boxes[i].items.length > 1 && boxes[i].score > bestScore) {
        bestScore = boxes[i].score;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    const box = boxes.splice(bestIdx, 1)[0];
    const axis = box.axis;
    box.items.sort((a, b) => a[axis] - b[axis]);
    let totalW = 0;
    for (const it of box.items) totalW += it.cnt;
    let acc = 0;
    let split = 1;
    for (let i = 0; i < box.items.length - 1; i++) {
      acc += box.items[i].cnt;
      if (acc >= totalW * 0.5) {
        split = i + 1;
        break;
      }
    }
    boxes.push(makeBox(box.items.slice(0, split)), makeBox(box.items.slice(split)));
  }

  for (let i = 0; i < boxes.length && i < 256; i++) {
    let sr = 0, sg = 0, sb = 0, sw = 0;
    for (const it of boxes[i].items) {
      sr += it.r * it.cnt;
      sg += it.g * it.cnt;
      sb += it.b * it.cnt;
      sw += it.cnt;
    }
    palette[i * 3] = Math.round(sr / sw);
    palette[i * 3 + 1] = Math.round(sg / sw);
    palette[i * 3 + 2] = Math.round(sb / sw);
  }
  return palette;
}

function nearestPaletteIndex(palette, r, g, b) {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < 256; i++) {
    const o = i * 3;
    const dr = r - palette[o];
    const dg = g - palette[o + 1];
    const db = b - palette[o + 2];
    const d = dr * dr + dg * dg + db * db;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
      if (d === 0) break;
    }
  }
  return bestIdx;
}

function indexFramePixels(rgba, pixelCount, palette, lutPlusOne) {
  const out = new Uint8Array(pixelCount);
  for (let i = 0; i < pixelCount; i++) {
    const off = i * 4;
    const r = rgba[off];
    const g = rgba[off + 1];
    const b = rgba[off + 2];
    const bin = ((r & 0xf8) << 7) | ((g & 0xf8) << 2) | (b >> 3);
    let idxPlus = lutPlusOne[bin];
    if (!idxPlus) {
      idxPlus = nearestPaletteIndex(palette, r, g, b) + 1;
      lutPlusOne[bin] = idxPlus;
    }
    out[i] = idxPlus - 1;
  }
  return out;
}

function lzwEncode(indices) {
  const clearCode = 256;
  const eoiCode = 257;
  const tableMask = 8191;
  const keys = new Int32Array(8192);
  const vals = new Int16Array(8192);
  keys.fill(-1);

  const bytes = [];
  let bitBuf = 0;
  let bitCnt = 0;
  const emit = (code, size) => {
    bitBuf |= code << bitCnt;
    bitCnt += size;
    while (bitCnt >= 8) {
      bytes.push(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCnt -= 8;
    }
  };

  let codeSize = 9;
  let nextCode = 258;
  emit(clearCode, codeSize);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const suffix = indices[i];
    const key = (prefix << 8) | suffix;
    let slot = Math.imul(key, 0x9e3779b1) >>> 19;
    let found = false;
    while (keys[slot] !== -1) {
      if (keys[slot] === key) {
        prefix = vals[slot];
        found = true;
        break;
      }
      slot = (slot + 1) & tableMask;
    }
    if (found) continue;

    emit(prefix, codeSize);
    if (nextCode < 4096) {
      keys[slot] = key;
      vals[slot] = nextCode++;
      if (nextCode === (1 << codeSize) && codeSize < 12) codeSize++;
    } else {
      emit(clearCode, codeSize);
      keys.fill(-1);
      codeSize = 9;
      nextCode = 258;
    }
    prefix = suffix;
  }

  emit(prefix, codeSize);
  emit(eoiCode, codeSize);
  if (bitCnt > 0) bytes.push(bitBuf & 0xff);
  return bytes;
}

function pushU16(out, v) {
  const n = Math.max(0, Math.min(0xffff, Math.round(Number(v) || 0)));
  out.push(n & 0xff, (n >> 8) & 0xff);
}

/**
 * Encode RGBA video frames into a standard GIF89a byte buffer (zero host/DOM dependencies).
 * @param {Array<{ rgba: Uint8Array | Uint8ClampedArray, delayCs?: number }>} frames
 * @param {number} width
 * @param {number} height
 * @param {{ loop?: number }} [opts]
 * @returns {Uint8Array}
 */
export function encodeGif(frames, width, height, { loop = 0 } = {}) {
  const w = Math.floor(Number(width) || 0);
  const h = Math.floor(Number(height) || 0);
  if (!Array.isArray(frames) || !frames.length || w <= 0 || h <= 0) return new Uint8Array(0);
  const pixelCount = w * h;
  for (const f of frames) {
    if (!f?.rgba || f.rgba.length < pixelCount * 4) return new Uint8Array(0);
  }

  const palette = buildPalette(frames, pixelCount);
  const lutPlusOne = new Uint16Array(32768);

  const chunks = [];
  const head = [...GIF_HEADER];
  pushU16(head, w);
  pushU16(head, h);
  head.push(0xf7, 0x00, 0x00); // 256-color global color table
  for (let i = 0; i < palette.length; i++) head.push(palette[i]);
  if (loop >= 0) {
    head.push(...NETSCAPE_EXT);
    pushU16(head, loop);
    head.push(0x00);
  }
  chunks.push(new Uint8Array(head));

  for (const frame of frames) {
    const delayCs = frame.delayCs ?? 6;
    const indices = indexFramePixels(frame.rgba, pixelCount, palette, lutPlusOne);
    const lzw = lzwEncode(indices);

    const fHead = [0x21, 0xf9, 0x04, 0x04];
    pushU16(fHead, delayCs);
    fHead.push(0x00, 0x00); // transparent index unused, terminator
    fHead.push(0x2c, 0x00, 0x00, 0x00, 0x00);
    pushU16(fHead, w);
    pushU16(fHead, h);
    fHead.push(0x00, 0x08); // no local color table, LZW minimum code size 8

    const subBlocks = [];
    for (let off = 0; off < lzw.length; off += 255) {
      const end = Math.min(lzw.length, off + 255);
      subBlocks.push(end - off);
      for (let k = off; k < end; k++) subBlocks.push(lzw[k]);
    }
    subBlocks.push(0x00); // block terminator

    const frameBytes = new Uint8Array(fHead.length + subBlocks.length);
    frameBytes.set(fHead, 0);
    frameBytes.set(subBlocks, fHead.length);
    chunks.push(frameBytes);
  }

  chunks.push(new Uint8Array([0x3b])); // GIF trailer

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const result = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    result.set(c, pos);
    pos += c.length;
  }
  return result;
}
