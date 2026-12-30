/**
 * Pure-JS Offline QR Code Generator (ISO/IEC 18004, Byte Mode, EC Level L, Versions 1–10)
 * Renders crisp scannable QR codes onto any HTML5 Canvas with zero external network dependencies.
 */
(function (global) {
  'use strict';

  // GF(256) tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
  const GF_EXP = new Uint8Array(512);
  const GF_LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) {
      GF_EXP[i] = GF_EXP[i - 255];
    }
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(ecCount) {
    let poly = [1];
    for (let i = 0; i < ecCount; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsEncode(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const out = new Uint8Array(data.length + ecCount);
    out.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = out[i];
      if (coef !== 0) {
        for (let j = 0; j < gen.length; j++) {
          out[i + j] ^= gfMul(gen[j], coef);
        }
      }
    }
    return out.slice(data.length);
  }

  // EC Level L specs for Versions 1–10:
  // [version, totalDataCodewords, ecPerBlock, [[blockCount, dataPerBlock], ...], alignmentCenters]
  const VERSION_SPECS = [
    null,
    [1, 19, 7, [[1, 19]], []],
    [2, 34, 10, [[1, 34]], [6, 18]],
    [3, 55, 15, [[1, 55]], [6, 22]],
    [4, 80, 20, [[1, 80]], [6, 26]],
    [5, 108, 26, [[1, 108]], [6, 30]],
    [6, 136, 18, [[2, 68]], [6, 34]],
    [7, 156, 20, [[2, 78]], [6, 22, 38]],
    [8, 194, 24, [[2, 97]], [6, 24, 42]],
    [9, 232, 30, [[2, 116]], [6, 26, 46]],
    [10, 274, 18, [[2, 68], [2, 69]], [6, 28, 50]]
  ];

  // Precomputed 15-bit format info for EC Level L (01) + masks 0..7 (already XORed with 0x5412)
  const FORMAT_BITS_L = [
    0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976
  ];

  // 18-bit version info for Versions 7..10
  const VERSION_BITS = {
    7: 0x07c94,
    8: 0x085bc,
    9: 0x09a99,
    10: 0x0a4d3
  };

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.from(new TextEncoder().encode(str));
    }
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return bytes;
  }

  function selectVersion(byteLen) {
    for (let v = 1; v <= 10; v++) {
      const cap = VERSION_SPECS[v][1];
      const headerBits = 4 + (v <= 9 ? 8 : 16);
      const maxBytes = Math.floor((cap * 8 - headerBits) / 8);
      if (byteLen <= maxBytes) return v;
    }
    return 10;
  }

  function buildCodewords(bytes, version) {
    const spec = VERSION_SPECS[version];
    const totalData = spec[1];
    const ecPerBlock = spec[2];
    const groups = spec[3];

    // Bit buffer
    const bits = [];
    function pushBits(val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    }

    // Mode indicator: Byte = 0100
    pushBits(0b0100, 4);
    const charCountBits = version <= 9 ? 8 : 16;
    const maxBytes = Math.floor((totalData * 8 - 4 - charCountBits) / 8);
    const trimmed = bytes.slice(0, maxBytes);
    pushBits(trimmed.length, charCountBits);
    for (let i = 0; i < trimmed.length; i++) {
      pushBits(trimmed[i], 8);
    }

    // Terminator (up to 4 zeros)
    const maxBits = totalData * 8;
    const termLen = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < termLen; i++) bits.push(0);

    // Pad to byte boundary
    while (bits.length % 8 !== 0) bits.push(0);

    // Pack to bytes & pad codewords
    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (data.length < totalData) {
      data.push(padBytes[padIdx % 2]);
      padIdx++;
    }

    // Split into blocks & compute EC
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const [count, blockLen] of groups) {
      for (let b = 0; b < count; b++) {
        const slice = data.slice(offset, offset + blockLen);
        offset += blockLen;
        dataBlocks.push(slice);
        ecBlocks.push(Array.from(rsEncode(slice, ecPerBlock)));
      }
    }

    // Interleave data codewords, then EC codewords
    const result = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) {
        if (i < blk.length) result.push(blk[i]);
      }
    }
    for (let i = 0; i < ecPerBlock; i++) {
      for (const ec of ecBlocks) {
        result.push(ec[i]);
      }
    }
    return result;
  }

  function createMatrix(version) {
    const size = version * 4 + 17;
    const modules = Array.from({ length: size }, () => new Int8Array(size)); // 0 empty, 1 light, 2 dark
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    function setFunc(r, c, dark) {
      if (r < 0 || c < 0 || r >= size || c >= size) return;
      modules[r][c] = dark ? 2 : 1;
      isFunc[r][c] = 1;
    }

    // Finder patterns + separators
    function placeFinder(tr, tc) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = tr + r;
          const cc = tc + c;
          if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const dark =
            inOuter &&
            (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
          setFunc(rr, cc, dark);
        }
      }
    }
    placeFinder(0, 0);
    placeFinder(0, size - 7);
    placeFinder(size - 7, 0);

    // Alignment patterns
    const centers = VERSION_SPECS[version][4];
    for (let i = 0; i < centers.length; i++) {
      for (let j = 0; j < centers.length; j++) {
        const cr = centers[i];
        const cc = centers[j];
        if (isFunc[cr][cc]) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setFunc(cr + dr, cc + dc, dark);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Dark module & reserve format info strips
    setFunc(size - 8, 8, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, false);
      setFunc(size - 1 - i, 8, false);
    }

    // Reserve & place version info for V >= 7
    if (version >= 7) {
      const vBits = VERSION_BITS[version];
      for (let i = 0; i < 18; i++) {
        const dark = ((vBits >> i) & 1) === 1;
        const r = Math.floor(i / 3);
        const c = size - 11 + (i % 3);
        setFunc(r, c, dark);
        setFunc(c, r, dark);
      }
    }

    return { size, modules, isFunc };
  }

  function placeDataBits(mat, codewords) {
    const { size, modules, isFunc } = mat;
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    let upward = true;

    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col--;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[row][c]) {
            let dark = false;
            if (bitIdx < totalBits) {
              const byte = codewords[bitIdx >> 3];
              dark = ((byte >> (7 - (bitIdx & 7))) & 1) === 1;
            }
            modules[row][c] = dark ? 2 : 1;
            bitIdx++;
          }
        }
      }
      upward = !upward;
    }
  }

  function maskFn(maskId, r, c) {
    switch (maskId) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function applyMaskAndFormat(mat, maskId) {
    const { size, modules, isFunc } = mat;
    const grid = Array.from({ length: size }, (_, r) => {
      const row = new Uint8Array(size);
      for (let c = 0; c < size; c++) {
        let dark = modules[r][c] === 2;
        if (!isFunc[r][c] && maskFn(maskId, r, c)) {
          dark = !dark;
        }
        row[c] = dark ? 1 : 0;
      }
      return row;
    });

    const fBits = FORMAT_BITS_L[maskId];
    // Write 15 format bits (bit 14 is MSB placed at (8,0) and (size-1,8))
    const coordsA = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    const coordsB = [
      [size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8],
      [size - 5, 8], [size - 6, 8], [size - 7, 8],
      [8, size - 8], [8, size - 7], [8, size - 6], [8, size - 5],
      [8, size - 4], [8, size - 3], [8, size - 2], [8, size - 1]
    ];

    for (let i = 0; i < 15; i++) {
      const bit = (fBits >> (14 - i)) & 1;
      grid[coordsA[i][0]][coordsA[i][1]] = bit;
      grid[coordsB[i][0]][coordsB[i][1]] = bit;
    }

    return grid;
  }

  function evaluatePenalty(grid) {
    const n = grid.length;
    let penalty = 0;
    // Rule 1: Runs of >=5 same color
    for (let r = 0; r < n; r++) {
      let run = 1;
      for (let c = 1; c < n; c++) {
        if (grid[r][c] === grid[r][c - 1]) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }
    for (let c = 0; c < n; c++) {
      let run = 1;
      for (let r = 1; r < n; r++) {
        if (grid[r][c] === grid[r - 1][c]) {
          run++;
          if (run === 5) penalty += 3;
          else if (run > 5) penalty += 1;
        } else {
          run = 1;
        }
      }
    }
    // Rule 2: 2x2 blocks
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }
    // Rule 4: Dark balance
    let dark = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) dark += grid[r][c];
    }
    const ratio = Math.abs((dark * 100) / (n * n) - 50);
    penalty += Math.floor(ratio / 5) * 10;
    return penalty;
  }

  function generateMatrix(text) {
    const bytes = utf8Bytes(String(text || ''));
    const version = selectVersion(bytes.length);
    const codewords = buildCodewords(bytes, version);
    const mat = createMatrix(version);
    placeDataBits(mat, codewords);

    let bestGrid = null;
    let bestScore = Infinity;
    for (let m = 0; m < 8; m++) {
      const candidate = applyMaskAndFormat(mat, m);
      const score = evaluatePenalty(candidate);
      if (score < bestScore) {
        bestScore = score;
        bestGrid = candidate;
      }
    }
    return bestGrid;
  }

  function renderToCanvas(canvas, text, options) {
    if (!canvas) return;
    const opts = Object.assign({ dark: '#182235', light: '#FFFFFF', quietZone: 2 }, options || {});
    const grid = generateMatrix(text);
    const n = grid.length;
    const total = n + opts.quietZone * 2;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = opts.light;
    ctx.fillRect(0, 0, w, h);

    const cell = Math.floor(Math.min(w, h) / total);
    const offsetX = Math.floor((w - cell * total) / 2);
    const offsetY = Math.floor((h - cell * total) / 2);

    ctx.fillStyle = opts.dark;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c]) {
          ctx.fillRect(
            offsetX + (c + opts.quietZone) * cell,
            offsetY + (r + opts.quietZone) * cell,
            cell,
            cell
          );
        }
      }
    }
  }

  global.FloorBattle = global.FloorBattle || {};
  global.FloorBattle.QRCode = {
    generateMatrix,
    renderToCanvas
  };
})(window);
