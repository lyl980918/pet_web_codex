// Reproducible across visits, including when the GPU context is re-created.
function seededRandom() {
  let state = 62095;
  return () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}

function paperTexture() {
  const size = 512;
  const pulp =
    typeof document === 'undefined' ? new OffscreenCanvas(size, size) : document.createElement('canvas');
  pulp.width = pulp.height = size;
  const ctx = pulp.getContext('2d');
  const random = seededRandom();
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 128 + (random() + random() - 1) * 65;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  // Interlaced short fibres in the substrate. Draw neighbouring copies at seams.
  for (let i = 0; i < 14000; i++) {
    const x = random() * size,
      y = random() * size;
    const angle = random() * Math.PI * 2;
    const length = random() ** 2 * 27 + 2;
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length * 0.64;
    ctx.strokeStyle = random() > 0.53 ? '#fff' : '#141414';
    ctx.globalAlpha = 0.09 + random() * 0.5;
    ctx.lineWidth = 0.42 + random() * 0.88;
    const ox = x + dx > size ? -size : x + dx < 0 ? size : 0;
    const oy = y + dy > size ? -size : y + dy < 0 ? size : 0;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    if (ox || oy) {
      ctx.moveTo(x + ox, y + oy);
      ctx.lineTo(x + dx + ox, y + dy + oy);
    }
    ctx.stroke();
  }
  return pulp.transferToImageBitmap ? pulp.transferToImageBitmap() : pulp;
}

function board() {
  const random = seededRandom();
  const count = 2400;
  const quads = [
    [0, 1],
    [1, 2],
    [5, 4],
    [6, 5],
    [7, 3],
  ];
  const vertices = new Float32Array(5 * (count + 2) * 8 * 6);
  const indices = new Uint32Array(5 * (count * quads.length + 2) * 6);
  const strands = new Float32Array(5 * (count + 1) * 3 * 2 * 6);
  let offsetV = 0,
    offsetI = 0,
    offsetS = 0;
  for (let layer = -2; layer <= 2; layer++) {
    const half = layer % 2 ? 0.009 : 0.014;
    // Build a closed cut edge and both sides; each vertex carries its layer ID.
    for (let i = 0; i <= count; i++) {
      const x = (i / count - 0.5) * 13.78;
      const base = offsetV / 6;
      const raised = (random() - 0.5) * 0.009;
      const torn = random() * 0.009;
      const thickness = half * (0.86 + random() * 0.27);
      for (const side of [-1, 1]) {
        vertices.set(
          [
            x,
            side * thickness + raised,
            torn,
            layer,
            side,
            0,
            x,
            side * half,
            -0.025,
            layer,
            side,
            0,
            x,
            side * half,
            -12,
            layer,
            side,
            0,
            x,
            side * thickness + raised,
            torn,
            layer,
            0,
            0,
          ],
          offsetV
        );
        offsetV += 24;
      }
      if (i < count) {
        for (const [a, b] of quads) {
          indices.set([base + a, base + b, base + b + 8, base + a, base + b + 8, base + a + 8], offsetI);
          offsetI += 6;
        }
      }
      if (random() < 0.52) {
        const side = random() > 0.5 ? 1 : -1;
        const length = 0.009 + 0.079 * random() ** 4;
        const offset = (random() - 0.5) * length * 1.6;
        const drift = (random() - 0.5) * length;
        const brightness = 0.27 + 0.67 * random();
        let point = [x, raised + half * 0.62 * side, torn + 0.002, layer, 0, brightness];
        for (let step = 1; step <= 3; step++) {
          const u = step / 3;
          const end = [
            x + offset * u + drift * u * u,
            raised + side * (half * 0.62 + length * (u - 0.43 * u * u)),
            torn + 0.002 + u * length * 0.55,
            layer,
            0,
            brightness * (1 - 0.85 * u),
          ];
          strands.set(point, offsetS);
          strands.set(end, offsetS + 6);
          offsetS += 12;
          point = end;
        }
      }
    }
    // Side cut faces keep the paper solid even in the opening three-quarter view.
    for (const x of [-6.89, 6.89]) {
      const a = offsetV / 6;
      vertices.set(
        [
          x,
          -half,
          0,
          layer,
          2,
          0,
          x,
          -half,
          -12,
          layer,
          2,
          0,
          x,
          half,
          -12,
          layer,
          2,
          0,
          x,
          half,
          0,
          layer,
          2,
          0,
        ],
        offsetV
      );
      offsetV += 24;
      indices.set(x > 0 ? [a, a + 1, a + 2, a, a + 2, a + 3] : [a, a + 2, a + 1, a, a + 3, a + 2], offsetI);
      offsetI += 6;
    }
  }
  return { vertices, indices, strands: strands.subarray(0, offsetS) };
}

export function makePaper() {
  return { mesh: board(), pulp: paperTexture() };
}

// One short-lived worker per WebGL context. Transfer the buffers without copying.
if (typeof document === 'undefined') {
  const { mesh, pulp } = makePaper();
  self.postMessage({ mesh, pulp }, [mesh.vertices.buffer, mesh.indices.buffer, mesh.strands.buffer, pulp]);
}
