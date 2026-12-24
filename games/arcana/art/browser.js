// The part of write.ts that runs in a browser page: reading the scans' pixels,
// and making the finished images. Plain JavaScript, sent to the page as it is.

const load = async (/** @type {string} */ url) => {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
};

const draw = (width, height, paint) => {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingQuality = "high";
  paint(g);
  return canvas;
};

globalThis.scanning = {
  /** Where the black line printed around a picture is: the darkest row and column near each edge. */
  async frame(url) {
    const image = await load(url);
    const [w, h] = [image.naturalWidth, image.naturalHeight];
    const p = draw(w, h, (g) => g.drawImage(image, 0, 0)).getContext("2d").getImageData(0, 0, w, h).data;
    const light = (x, y) => p[(y * w + x) * 4] + p[(y * w + x) * 4 + 1] + p[(y * w + x) * 4 + 2];
    const column = (x) => {
      let sum = 0;
      for (let y = Math.trunc(h * 0.2); y < h * 0.8; y += 3) sum += light(x, y);
      return sum;
    };
    const row = (y) => {
      let sum = 0;
      for (let x = Math.trunc(w * 0.2); x < w * 0.8; x += 3) sum += light(x, y);
      return sum;
    };
    const darkest = (of, from, to) => {
      let [least, at] = [Infinity, 0];
      for (let i = Math.trunc(from); i < to; i++) if (of(i) < least) [least, at] = [of(i), i];
      return at;
    };
    return {
      w,
      h,
      x0: darkest(column, w * 0.015, w * 0.075),
      x1: darkest(column, w * 0.925, w * 0.985),
      y0: darkest(row, h * 0.012, h * 0.05),
      y1: darkest(row, h * 0.94, h * 0.99),
    };
  },

  /** The letters of a title, cut out of its card: one for each blob of ink. Null if they don't match the text. */
  async letters(url, frame, text) {
    const image = await load(url);
    const [w, h] = [frame.x1 - frame.x0 - 24, 74];
    const strip = draw(w, h, (g) => g.drawImage(image, frame.x0 + 12, frame.y1 - 85, w, h, 0, 0, w, h));
    const p = strip.getContext("2d").getImageData(0, 0, w, h).data;
    const ink = new Float32Array(w * h);
    for (let i = 0; i < ink.length; i++) {
      ink[i] = Math.max(0, Math.min(1, (118 - (p[i * 4] + p[i * 4 + 1] + p[i * 4 + 2]) / 3) / 45));
    }
    const blobOf = new Int32Array(w * h).fill(-1);
    const blobs = [];
    for (let start = 0; start < ink.length; start++) {
      if (ink[start] <= 0.4 || blobOf[start] !== -1) continue;
      const id = blobs.length;
      const blob = { id, x0: w, x1: 0, y0: h, y1: 0, size: 0 };
      const queue = [start];
      blobOf[start] = id;
      while (queue.length) {
        const i = queue.pop();
        const [x, y] = [i % w, Math.trunc(i / w)];
        blob.size++;
        blob.x0 = Math.min(blob.x0, x);
        blob.x1 = Math.max(blob.x1, x);
        blob.y0 = Math.min(blob.y0, y);
        blob.y1 = Math.max(blob.y1, y);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const [a, b] = [x + dx, y + dy];
            if (a < 0 || b < 0 || a >= w || b >= h || ink[b * w + a] <= 0.4 || blobOf[b * w + a] !== -1) continue;
            blobOf[b * w + a] = id;
            queue.push(b * w + a);
          }
        }
      }
      blobs.push(blob);
    }
    // Leaves out specks, the frame's own line, and what the strip cuts through.
    const found = blobs
      .filter((b) => b.size > 60 && b.y1 - b.y0 >= 10 && b.x1 - b.x0 <= w / 2 && b.y0 > 0 && b.y1 < h - 1)
      .sort((a, b) => a.x0 - b.x0);
    if (found.length !== text.length) return null;
    return found.map((b, k) => {
      const [width, height] = [b.x1 - b.x0 + 5, b.y1 - b.y0 + 5];
      const canvas = draw(width, height, (g) => {
        const out = g.createImageData(width, height);
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            const [a, c] = [x + b.x0 - 2, y + b.y0 - 2];
            if (a < 0 || c < 0 || a >= w || c >= h) continue;
            const of = blobOf[c * w + a];
            out.data.set([36, 29, 28, of === b.id || of === -1 ? 255 * ink[c * w + a] : 0], (y * width + x) * 4);
          }
        }
        g.putImageData(out, 0, 0);
      });
      return [text[k], { url: canvas.toDataURL(), width, height }];
    });
  },

  /** A plain bit of a scan, mirrored both ways so that it tiles. */
  async paper(url) {
    const image = await load(url);
    return draw(440, 440, (g) => {
      for (const [right, down] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        g.save();
        g.translate(right * 440, down * 440);
        g.scale(right ? -1 : 1, down ? -1 : 1);
        g.drawImage(image, 60, 70, 210, 210, 0, 0, 220, 220);
        g.restore();
      }
    }).toDataURL();
  },

  /** What each path covers, without its stroke: x, y, width, height. */
  outlines(paths) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    document.body.append(svg);
    const boxes = Object.entries(paths).map(([name, d]) => {
      const path = document.createElementNS(svg.namespaceURI, "path");
      path.setAttribute("d", d);
      svg.append(path);
      const { x, y, width, height } = path.getBBox();
      return [name, [x, y, width, height]];
    });
    svg.remove();
    return Object.fromEntries(boxes);
  },

  /** An image as WebP, at another size. */
  async webp(url, width, height, quality) {
    const image = await load(url);
    return draw(width, height, (g) => g.drawImage(image, 0, 0, width, height)).toDataURL("image/webp", quality);
  },
};
