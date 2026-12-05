/* Atlas Lunae · The live opening and film render the same seekable frames. */
(() => {
  'use strict';

  const WIDTH = 400;
  const HEIGHT = 860;
  const DURATION = 23.2;
  const BALL_END = 4.60;
  const CUT_TIME = 16;
  const CLEAN_TIME = 17.07;
  const FILM_SCALE = 1.8;
  const FINAL_CX = 408;
  const FINAL_CY = 659;
  const PHASES = [[-258, 40, 18, -.75], [-262, -46, 22, -.35], [-228, -138, 25, 0],
    [-156, -216, 28, .35], [-64, -258, 32, .88]];
  const EDIT = [
    [BALL_END, .83], [5.78, 1.67], [6.68, 2.34], [7.28, 2.78],
    [7.70, 3.02], [8.96, 3.65], [10.75, 4.40], [11.50, 4.72],
    [12.55, 4.96], [13.35, 5.37], [14.72, 5.87], [16.08, 6.65],
    [17.05, 7.24], [18.40, 8.00]
  ];
  const PAPER_CUT = 3.41;
  const PAPER_IN = 3.02;
  const PAPER_OUT = 3.65;
  const IRIS_IN = 4.72;
  const NIGHT_CUT = 5.16;
  const IRIS_OUT = 5.54;
  const TURN = Math.PI * 2;
  const PAPER = '#eae4d4';
  const INK = '#14151d';
  const NIGHT = '#101119';
  const BLUE = '#2639bf';
  const NEON = '#5973ff';
  const CENTER_X = 227;
  const CENTER_Y = 366;
  const NEEDLE = [
    [68, 0], [58, -2], [44, -4], [33, -6], [18, -9], [5, -11],
    [-5, -11], [-15, -8], [-25, -5], [-38, -2], [-42, 0], [-38, 2],
    [-25, 5], [-15, 8], [-5, 11], [5, 11], [27, 7], [46, 4]
  ];
  const WING = [
    [31, 0], [22, -4], [16, -3], [7, -10], [-7, -32], [-32, -42],
    [-19, -27], [-13, -11], [-19, -3], [-43, 11], [-19, 8], [-35, 24],
    [-9, 13], [4, 9], [18, 26], [35, 32], [24, 15], [16, 4]
  ];
  const mix = (a, b, x) => a + (b - a) * x;
  const unit = x => Math.max(0, Math.min(1, x));
  const ease = (t, start, end) => {
    const x = unit((t - start) / (end - start));
    return x * x * (3 - 2 * x);
  };
  const sineEase = x => .5 - .5 * Math.cos(unit(x) * Math.PI);
  const titleScript = document.currentScript?.src;
  const titleUrl = titleScript ? new URL('atlas-title.woff', titleScript).href : 'atlas-title.woff';
  let titleReady = Promise.resolve();
  if (typeof FontFace === 'function' && document.fonts) {
    const titleFace = new FontFace('Atlas Title', `url("${titleUrl}")`);
    document.fonts.add(titleFace);
    titleReady = titleFace.load().catch(() => {});
  }
  const point = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

  // A continuous rate of motion across the edit markers preserves travel through each reveal.
  const editRates = EDIT.slice(1).map(([time, frame], i) =>
    (frame - EDIT[i][1]) / (time - EDIT[i][0]));
  const tangent = i => i === 0 ? editRates[0] : i === EDIT.length - 1 ? 0 :
    2 / (1 / editRates[i - 1] + 1 / editRates[i]);

  function shotTime(elapsed) {
    const next = EDIT.findIndex(([at], i) => i > 0 && elapsed <= at);
    const [start, from] = EDIT[next - 1];
    const [end, to] = EDIT[next];
    const span = end - start;
    const u = (elapsed - start) / span;
    return mix(from, to, u * u * (3 - 2 * u))
      + span * u * (1 - u) * ((1 - u) * tangent(next - 1) - u * tangent(next));
  }

  function lens(t) {
    const shape = ease(t, 1.28, 1.92);
    const travel = ease(t, 2.98, PAPER_CUT);
    return {
      x: mix(200, CENTER_X, travel),
      y: mix(410, CENTER_Y, travel),
      r: mix(mix(17, 28.5, shape), 106, travel) - 6 * ease(t, PAPER_CUT, PAPER_CUT + .46)
    };
  }

  function noise(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function arc(g, x, y, r, from = 0, to = TURN) {
    g.beginPath();
    g.arc(x, y, r, from, to);
  }

  function disc(g, x, y, r, color) {
    g.fillStyle = color;
    arc(g, x, y, r);
    g.fill();
  }

  function line(g, x, y, endX, endY) {
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(endX, endY);
    g.stroke();
  }

  function diamond(g, x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - r, y);
    g.lineTo(x, y - r * 1.75);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r * 1.75);
    g.fill();
  }

  function cross(g, x, y, r) {
    line(g, x - r, y, x + r, y);
    line(g, x, y - r, x, y + r);
  }

  function label(g, text, x, y, color, align = 'left') {
    g.font = '9px "Courier New", monospace';
    g.letterSpacing = '1.4px';
    g.textAlign = align;
    g.fillStyle = color;
    g.fillText(text, x, y);
    g.letterSpacing = '0px';
    g.textAlign = 'left';
  }

  function grain() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 256;
    const g = tile.getContext('2d');
    const pixels = g.createImageData(256, 256);
    const random = noise(9859);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const shade = random() < .49 ? 0 : 255;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade;
      pixels.data[i + 3] = Math.floor(random() ** 2 * 48);
    }
    g.putImageData(pixels, 0, 0);
    return tile;
  }

  function moonTexture() {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 512;
    const g = tile.getContext('2d');
    const random = noise(621);
    const colors = ['#8e9af2', '#eae4d4', '#111e8a'];
    for (let i = 0; i < 11400; i++) {
      const x = random() * 512;
      const y = random() * 512;
      const edge = unit(1 - (x * .61 + y * .94) / 410);
      const band = Math.sin(x * .067 + Math.cos(y * .031) * 2.5) * .16;
      if (random() > edge ** 1.55 + band + .1 || Math.hypot(x - 256, y - 256) > 255) continue;
      g.fillStyle = colors[i % 3];
      g.globalAlpha = .2 + random() * .66;
      const size = .7 + random() ** 2 * 3;
      g.fillRect(x, y, size, size * (.45 + random()));
    }
    return tile;
  }

  function moon(g, x, y, r, phase, night) {
    const base = night ? '#202c72' : '#c5c4cc';
    const light = night ? PAPER : BLUE;
    disc(g, x, y, r, base);
    g.fillStyle = light;
    // Trace the bright limb, then the projected terminator.
    g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, Math.PI / 2);
    g.ellipse(x, y, Math.max(.01, r * Math.abs(phase)), r, 0, Math.PI / 2, 3 * Math.PI / 2, phase < 0);
    g.fill();
    g.strokeStyle = night ? '#9faaf3' : '#35409d';
    g.lineWidth = .55;
    arc(g, x, y, r + 1.7);
    g.stroke();
  }

  function swallow(g, x, y, size, angle, flap, color) {
    g.save();
    g.translate(x, y);
    g.rotate(angle);
    g.scale(size, size);
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(18, -1);
    g.bezierCurveTo(12, -4, 9, -4, 5, -2);
    g.bezierCurveTo(-4, -10, -4, -18 * flap, -23, -22 * flap);
    g.bezierCurveTo(-14, -15 * flap, -10, -7 * flap, -10, -1);
    g.bezierCurveTo(-14, 2, -22, 3, -31, 8);
    g.lineTo(-15, 5);
    g.lineTo(-25, 14);
    g.bezierCurveTo(-15, 10, -9, 7, -5, 5);
    g.bezierCurveTo(1, 11, 8, 12, 15, 22 * flap);
    g.bezierCurveTo(13, 11, 10, 5, 5, 2);
    g.bezierCurveTo(9, 1, 12, 0, 18, -1);
    g.fill();
    g.restore();
  }

  class Atlas {
    constructor(g) {
      this.g = g;
      this.grain = g.createPattern(grain(), 'repeat');
      this.texture = moonTexture();
      this.finalePlates = null;
      const dust = noise(4321);
      this.floatingStars = Array.from({length: 75}, () => ({
        x: 12 + dust() * 696, y: dust() * 1200, r: .5 + dust() * .75,
        a: .17 + dust() * .46, speed: 7 + dust() * 17
      }));
      this.revealSurface = document.createElement('canvas');
      const random = noise(60842);
      this.stars = Array.from({ length: 240 }, () => ({
        x: 16 + random() * 368,
        y: 108 + random() * 636,
        r: .25 + random() ** 4 * 1.3,
        a: .12 + random() * .59
      }));
    }

    chart(night, t) {
      const g = this.g;
      const tone = night ? '#a8afce' : '#48434b';
      g.save();
      g.strokeStyle = tone;
      g.lineWidth = .7;
      g.globalAlpha = night ? .30 : .28;
      g.translate(221, 367);
      g.rotate(-.38);
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(0, 0, 96 + i * 37, 46 + i * 34, .12, .08 + i * .08, 5.88);
        g.stroke();
      }
      g.setLineDash([1, 5]);
      g.beginPath();
      g.ellipse(0, 0, 322, 249, 0, .02, 5.96);
      g.stroke();
      g.setLineDash([]);
      for (let i = 0; i < 8; i++) {
        const a = i * .47;
        const [x, y] = point(296, a);
        line(g, x * .25, y * .19, x, y * .82);
      }
      g.restore();

      g.save();
      g.strokeStyle = tone;
      g.lineWidth = .65;
      g.globalAlpha = night ? .22 : .31;
      g.strokeRect(24.5, 94.5, 351, 669);
      for (const [x, y] of [[25, 95], [375, 95], [25, 763], [375, 763], [58, 482], [346, 601]]) {
        cross(g, x, y, 5);
      }
      for (let i = 0; i < 15; i++) {
        const x = 25 + i * 25;
        line(g, x, 763, x, 763 - (i % 4 === 0 ? 7 : 3));
      }
      // Faint ruled geometry on the opposite side of the disc.
      g.beginPath();
      g.moveTo(25, 459);
      g.lineTo(157, 287);
      g.lineTo(90, 200);
      g.lineTo(25, 251);
      g.moveTo(59, 411);
      g.lineTo(125, 407);
      g.lineTo(55, 344);
      g.lineTo(111, 328);
      g.stroke();
      g.restore();

      if (night) {
        for (const { x, y, r, a } of this.stars) {
          g.globalAlpha = a * (.78 + .16 * Math.sin(t + x));
          disc(g, x, y, r, r > 1 ? '#b2baff' : PAPER);
        }
        g.globalAlpha = 1;
      }
    }

    masthead(night) {
      const g = this.g;
      const color = night ? '#d5d9f5' : '#26274a';
      g.strokeStyle = color;
      g.lineWidth = .7;
      arc(g, 42, 63, 6.4);
      g.stroke();
      disc(g, 44, 62, 3.6, night ? NEON : BLUE);
      label(g, 'ATLAS LUNAE', 56, 66, color);
    }

    paperOrbit(x, y, r, t, front) {
      const g = this.g;
      const tilt = -.34;
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      g.lineWidth = .85;
      g.strokeStyle = front ? '#eae4d4' : '#4a51a0';
      g.beginPath();
      g.ellipse(0, 0, r + 59, 49, 0, front ? 0 : Math.PI, front ? Math.PI : TURN);
      g.stroke();
      g.restore();

      for (let i = 0; i < 11; i++) {
        const a = t * 1.27 - i * .42 - 1.45;
        if ((Math.sin(a) > 0) !== front) continue;
        const dx = (r + 58) * Math.cos(a), dy = 49 * Math.sin(a);
        const px = x + dx * Math.cos(tilt) - dy * Math.sin(tilt);
        const py = y + dx * Math.sin(tilt) + dy * Math.cos(tilt);
        const heading = Math.atan2(49 * Math.cos(a), -(r + 58) * Math.sin(a)) + tilt;
        const size = (front ? .69 : .54) + (i % 4 === 0 ? .48 : 0);
        const changesInk = Math.hypot(px - x, py - y) < r + 10 || px > 294;
        swallow(g, px, py, size, heading, .5 + .48 * Math.sin(t * 8 - i * 1.7), changesInk ? PAPER : BLUE);
      }
    }

    phases(night, t) {
      const g = this.g;
      const nodes = night
        ? [[84, 400, 7, -.75], [82, 349, 9, -.35], [103, 301, 11, 0], [143, 260, 13, .35], [192, 240, 15, .88]]
        : [[62, 492, 6, -.76], [95, 524, 9, -.34], [137, 549, 15, 0], [189, 555, 10, .4], [236, 539, 7, .86]];
      g.save();
      g.globalAlpha = night ? ease(t, 5.87, 6.94) : 1;
      g.strokeStyle = night ? '#8999f4' : '#4e5596';
      g.lineWidth = .75;
      g.beginPath();
      const first = nodes[0], last = nodes[nodes.length - 1];
      g.moveTo(first[0], first[1]);
      if (night) g.quadraticCurveTo(65, 272, last[0], last[1]);
      else g.quadraticCurveTo(149, 581, last[0], last[1]);
      g.stroke();
      for (const [x, y, r, phase] of nodes) moon(g, x, y, r, phase, night);
      label(g, night ? '☾' : '01—05', night ? 59 : 45, night ? 431 : 475, night ? '#b6bff0' : '#4e5596');
      g.restore();
    }

    ribbon(x, y, t) {
      const g = this.g;
      const reveal = ease(t, 4.91, 5.74);
      const settle = ease(t, 5.87, 7.02);
      const blast = Math.sin(Math.PI * ease(t, NIGHT_CUT - .10, 6.06));
      const endAngle = mix(2.48, 2.93, settle);
      const twist = mix(-1.58, 0, reveal) - .22 * (1 - settle);
      const turns = 2.45 * TURN;
      const position = (u, edge) => {
        const radius = 25 + (159 + blast * 91) * u ** 1.87;
        const width = (7 + (29 + blast * 96) * u ** 2.15) * edge;
        return point(radius + width, endAngle + (u - 1) * turns + twist);
      };
      g.save();
      g.translate(x, y);
      g.lineWidth = .78;
      const plates = 58;
      for (let i = plates - 1; i >= 0; i--) {
        const a = i / plates, b = (i + .79) / plates;
        const progress = ease(reveal, a * .7, .27 + a * .73);
        if (progress <= 0) continue;
        const innerStart = position(a, -.56), outerStart = position(a, .61 + blast * .14);
        const innerEnd = position(b, -.56), outerEnd = position(b, .61 + blast * .14);
        const solid = (i > 44 && i % 6 < 3) || (i < 45 && i % 12 < 7);
        g.globalAlpha = progress * (solid ? 1 : .59);
        g.beginPath();
        g.moveTo(...innerStart);
        g.lineTo(...outerStart);
        g.lineTo(...outerEnd);
        g.lineTo(...innerEnd);
        g.closePath();
        g.fillStyle = solid ? (i % 7 === 0 ? '#9da7e3' : PAPER) : '#222634';
        g.fill();
        g.strokeStyle = solid ? '#d6d6d8' : '#6b749c';
        g.stroke();
        if (i > 41) {
          g.strokeStyle = solid ? '#625f68' : '#8e98bb';
          g.globalAlpha *= .42;
          for (const ratio of [.27, .46, .65]) {
            line(g, ...innerStart.map((v, d) => mix(v, outerStart[d], ratio)),
              ...innerEnd.map((v, d) => mix(v, outerEnd[d], ratio)));
          }
        }
      }

      for (const [edge, color, width] of [[-.71, '#e6dece', 1.05], [.81, NEON, 2.1], [1.13, '#7c87d9', .5]]) {
        g.globalAlpha = reveal * (edge === 1.13 ? .65 : .96);
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(...position(0, edge));
        for (let i = 1; i <= 200 * reveal; i++) g.lineTo(...position(i / 200, edge));
        g.stroke();
      }
      for (const u of [.51, .68, .84, .967]) {
        const [bx, by] = position(u, .81);
        g.globalAlpha = ease(reveal, u - .17, u);
        disc(g, bx, by, 3 + u * 2.3, PAPER);
        disc(g, bx, by, 2.3 + u * 1.8, BLUE);
      }
      g.restore();
    }

    compassFace(t) {
      const g = this.g;
      g.strokeStyle = '#7985cb';
      g.lineWidth = .72;
      for (const r of [48, 75, 112, 146]) {
        arc(g, 0, 0, r);
        g.stroke();
      }
      g.save();
      g.rotate(mix(-1.21, 0, ease(t, 6.22, 7.01)));
      g.beginPath();
      for (let i = 0; i < 96; i++) {
        const a = i * TURN / 96;
        g.moveTo(...point(136 - (i % 8 === 0 ? 7 : 0), a));
        g.lineTo(...point(140, a));
      }
      g.strokeStyle = '#c1c8ef';
      g.stroke();
      g.restore();
    }

    compass(x, y, t) {
      const g = this.g;
      const open = ease(t, 4.98, 5.61);
      const settle = ease(t, 6.22, 7.01);
      g.save();
      g.translate(x, y);
      g.globalAlpha = open;
      g.strokeStyle = '#7985cb';
      g.lineWidth = .72;
      line(g, 0, -189, 0, 208);
      line(g, -195, 0, 157, 0);
      this.compassFace(t);
      g.rotate(mix(-1.21, 0, settle));
      g.lineWidth = .8;
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2);
        const length = i % 2 === 0 ? 57 : 69;
        g.beginPath();
        g.moveTo(-7.5, 0);
        g.lineTo(0, -length);
        g.lineTo(7.5, 0);
        g.closePath();
        g.strokeStyle = PAPER;
        g.stroke();
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -length);
        g.lineTo(7.5, 0);
        g.fillStyle = i === 3 ? PAPER : BLUE;
        g.fill();
      }
      disc(g, 0, 0, 10, NEON);
      disc(g, 0, 0, 7, NIGHT);
      disc(g, 0, 0, 2.7, PAPER);
      g.restore();

      g.save();
      g.globalAlpha = settle;
      label(g, 'N', x, y - 151, '#d4d8ff', 'center');
      label(g, 'E', x + 155, y + 3, '#d4d8ff', 'center');
      label(g, 'S', x, y + 166, '#d4d8ff', 'center');
      label(g, 'W', x - 166, y + 3, '#d4d8ff', 'center');
      diamond(g, x, y + 208, 4, NEON);
      g.restore();
    }

    release(t, night) {
      const g = this.g;
      const pivot = ease(t, NIGHT_CUT, 5.6);
      if (!pivot || t > 7.58) return;
      const wings = ease(t, 5.73, 6.20);
      const flight = ease(t, 5.94, 7.39);
      const angle = mix(-Math.PI / 2, .28, ease(t, NIGHT_CUT, 5.83)) - wings * .9;
      const x = CENTER_X + flight * 301;
      const y = CENTER_Y - 222 * flight + 46 * Math.sin(flight * Math.PI);
      const size = mix(.38, 1, pivot) + .44 * Math.sin(flight * Math.PI);
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.scale(size, size);
      g.globalAlpha = pivot;
      g.beginPath();
      for (let i = 0; i < NEEDLE.length; i++) {
        const [nx, ny] = NEEDLE[i];
        const [wx, wy] = WING[i];
        const px = mix(nx, wx, wings);
        const py = mix(ny, wy, wings) + wings * wy * .12 * Math.sin(t * 13);
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillStyle = night ? PAPER : BLUE;
      g.fill();
      g.lineWidth = .7;
      g.strokeStyle = night ? NEON : '#f0eddc';
      line(g, -28, 0, mix(54, 21, wings), 0);
      g.restore();
    }

    wake(t, night) {
      const g = this.g;
      const reveal = ease(t, 5.72, 6.16);
      if (!reveal) return;
      const quiet = ease(t, 6.96, 7.84);
      const random = noise(863);
      g.save();
      g.lineWidth = .63;
      g.strokeStyle = night ? NEON : BLUE;
      for (let i = 0; i < 4; i++) {
        g.globalAlpha = reveal * (1 - quiet * .7) * (1 - i * .16);
        g.beginPath();
        g.moveTo(28 - 23 * i, 560 + i * 17);
        g.bezierCurveTo(106, 470 + i * 23, 207, 454, 220 + reveal * (200 + i * 17), 179 - i * 24);
        g.stroke();
      }

      for (let i = 0; i < 205; i++) {
        const u = random();
        const scatter = (random() - .5) * (27 + 93 * Math.sin(u * Math.PI));
        const x = mix(36, 411, u) + scatter * .34;
        const y = mix(586, 189, u) + 70 * Math.sin(u * Math.PI) + scatter;
        const fade = ease(reveal, u * .55, .38 + u * .57);
        g.globalAlpha = fade * (1 - quiet * .66) * (.19 + random() * .55);
        disc(g, x, y, .26 + random() ** 4 * 2.9, i % 4 ? BLUE : (night ? PAPER : INK));
      }

      for (let i = 0; i < 8; i++) {
        const u = (t - 6.09 - i * .091) / 1.13;
        if (u <= 0 || u >= 1) continue;
        const x = mix(-25, 430, u);
        const y = mix(562, 205, u) + Math.sin(u * Math.PI) * 61 - (i % 3) * 27;
        g.globalAlpha = ease(u, 0, .17) * (1 - ease(u, .82, 1));
        swallow(g, x, y, .82 - i * .058, -.64, .64 + .33 * Math.sin(t * 11 - i * 1.2), night ? PAPER : (i % 3 ? BLUE : INK));
      }
      g.restore();
    }

    distantBirds(t) {
      const g = this.g;
      const flight = ease(t, 6.71, 7.93);
      if (!flight) return;
      g.save();
      for (const [x, y, size, angle, offset] of [[81, 209, .48, -.44, -24], [115, 186, .34, -.34, -17], [278, 195, .50, -.1, 23], [325, 214, .36, .25, 35]]) {
        g.globalAlpha = flight * .87;
        swallow(g, x + (1 - flight) * offset, y + 37 * (1 - flight), size, angle, .66, PAPER);
      }
      g.restore();
    }

    paperField(bounds) {
      const g = this.g;
      const seam = 291;
      const edge = bounds.x + bounds.w;
      g.save();
      g.beginPath();
      g.moveTo(seam, 95);
      g.lineTo(edge, 95);
      g.lineTo(edge, 575);
      for (let x = edge; x > seam; x -= 3) g.lineTo(x, 571 + 3 * Math.sin(x * 1.13) + 5 * Math.cos(x * .073));
      g.lineTo(seam, 565);
      g.closePath();
      g.clip();
      g.fillStyle = INK;
      g.fillRect(seam, 95, bounds.w, 485);
      g.strokeStyle = '#a0a3b2';
      g.lineWidth = .62;
      for (let i = 0; i < 5; i++) {
        const x = 310 + i * 20;
        g.beginPath();
        g.moveTo(x - 9, 261);
        g.quadraticCurveTo(x - 16, 164, x + 5, 124 + i * 6);
        g.quadraticCurveTo(x + 23, 159, x + 13, 261);
        g.stroke();
        arc(g, 340, 358, 45 + i * 30, -2.46, 1.11);
        g.stroke();
      }
      g.restore();

      // Etched contours in the paper sit behind the moving optics.
      g.save();
      g.strokeStyle = '#454966';
      g.lineWidth = .51;
      g.globalAlpha = .37;
      for (let i = 0; i < 13; i++) {
        const x = 42 + i * 8;
        g.beginPath();
        g.moveTo(x - 36, 608 + i * 5);
        g.quadraticCurveTo(x + 12, 510 - i * 4, x + 63, 514 + i * 5);
        g.quadraticCurveTo(x + 108, 515 + i * 5, x + 76, 574 + i * 5);
        g.stroke();
      }
      g.restore();

      g.fillStyle = INK;
      const random = noise(41);
      for (let i = 0; i < 620; i++) {
        const x = 286 + random() * 122;
        const y = 538 + random() * 92;
        if (x > 294 && y > 562 && random() < unit((628 - y) / 75)) {
          g.fillRect(x, y, .4 + random() * 1.62, .4 + random() * 1.45);
        }
      }
      g.font = 'italic 54px Georgia, serif';
      g.fillText('Luna', 34, 168);
      label(g, 'PHASES OF THE MOON', 39, 193, '#343a65');
    }

    prism(t) {
      const g = this.g;
      const light = ease(t, 5.38, 5.76) * (1 - ease(t, 6.32, 6.94));
      if (!light) return;
      const shift = ease(t, 5.55, 6.3);
      const x = 93 - 29 * shift, y = 522 + 56 * shift;
      g.save();
      g.translate(x, y);
      g.rotate(-.39 + shift * .22);
      g.globalAlpha = light;
      const glass = g.createLinearGradient(-40, -11, 26, 33);
      glass.addColorStop(0, '#101a58');
      glass.addColorStop(.5, '#4664ee');
      glass.addColorStop(1, '#bed0fa');
      g.fillStyle = glass;
      g.strokeStyle = '#9cadff';
      g.lineWidth = 1.05;
      g.beginPath();
      g.moveTo(-50, 26);
      g.lineTo(4, -54);
      g.lineTo(36, 28);
      g.closePath();
      g.fill();
      g.stroke();
      g.strokeStyle = '#ced5fc';
      line(g, 4, -54, -7, 7);
      line(g, -50, 26, -7, 7);
      line(g, -7, 7, 36, 28);
      g.restore();

      g.save();
      const rays = ease(t, 5.5, 5.94);
      g.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        g.globalAlpha = light * (i === 2 ? .94 : .30);
        g.strokeStyle = i === 2 ? '#b4c4ff' : NEON;
        line(g, x - 89 * rays, y + 55 * rays, x + 3, y - 5);
        line(g, x + 3, y - 5, x + (230 + i * 17) * rays, y - (201 - i * 14) * rays);
      }
      g.restore();
    }

    openingBall(t, bounds) {
      const g = this.g;
      this.intro(0, bounds);
      const light = ease(t, .08, .58);
      g.fillStyle = 'rgba(12,13,20,' + light + ')';
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

      const floor = 464;
      const landings = [1.48, 2.86, 3.70];
      const apexes = [126, 48];
      let x = 200, elevation, pressure = 0;
      if (t < landings[0]) {
        const fall = unit((t - .36) / (landings[0] - .36));
        elevation = 185 * (1 - fall * fall);
      } else if (t < landings[2]) {
        const i = t < landings[1] ? 0 : 1;
        const flight = (t - landings[i]) / (landings[i + 1] - landings[i]);
        elevation = apexes[i] * 4 * flight * (1 - flight);
        pressure = (i ? .18 : .29) * (1 - ease(flight, 0, .14));
        x += Math.sin(flight * Math.PI) * (i ? -5 : 9);
      } else {
        const floating = ease(t, 3.82, BALL_END);
        elevation = 54 * floating;
        pressure = .11 * (1 - ease(t, 3.70, 3.84));
      }

      const visible = ease(t, .19, .51);
      const luna = ease(t, 3.76, BALL_END);
      const y = floor - elevation;
      const r = mix(15, 17, luna);
      g.save();
      g.globalAlpha = visible;
      const shadow = g.createRadialGradient(200, floor + 15, 1, 200, floor + 15, 54);
      shadow.addColorStop(0, '#546edb58');
      shadow.addColorStop(1, '#273b9f00');
      g.save();
      g.translate(0, (floor + 15) * .79);
      g.scale(1, .21);
      g.globalAlpha *= (1 - unit(elevation / 190)) * (1 - luna);
      disc(g, 200, floor + 15, 54, shadow);
      g.restore();

      for (let i = 0; i < landings.length; i++) {
        const ring = unit((t - landings[i]) / .71);
        if (!ring || ring === 1) continue;
        g.strokeStyle = '#677de3';
        g.globalAlpha = visible * (1 - ring) ** 1.8 * (.74 - i * .20);
        g.lineWidth = .9;
        g.beginPath();
        g.ellipse(200, floor + 16, 12 + ring * (104 - 18 * i), 3 + ring * 19, 0, 0, TURN);
        g.stroke();
      }
      g.globalAlpha = visible * (1 - luna);
      g.save();
      g.translate(x, y + pressure * r);
      g.scale(1 + pressure * 1.55, 1 - pressure);
      const halo = g.createRadialGradient(0, 0, 2, 0, 0, 48);
      halo.addColorStop(0, '#466aff6d');
      halo.addColorStop(1, '#384fd500');
      disc(g, 0, 0, 48, halo);
      const glaze = g.createRadialGradient(-5, -8, .5, 3, 6, 24);
      glaze.addColorStop(0, '#e0e8ff');
      glaze.addColorStop(.21, '#bccdff');
      glaze.addColorStop(.56, '#4a62dd');
      glaze.addColorStop(1, '#131d63');
      disc(g, 0, 0, r, glaze);
      g.strokeStyle = '#aec1ff';
      g.globalAlpha *= .56;
      g.lineWidth = .55;
      arc(g, 0, 0, r - .7, -2.53, .54);
      g.stroke();
      g.restore();

      if (luna > 0) {
        g.globalAlpha = luna;
        const glow = g.createRadialGradient(x, y, r * .34, x, y, r * 4.35);
        glow.addColorStop(0, '#3b55d14b');
        glow.addColorStop(.38, '#3547a021');
        glow.addColorStop(1, '#1d224400');
        disc(g, x, y, r * 4.35, glow);
        disc(g, x, y, r, '#d7dbe9');
        g.save();
        arc(g, x, y, r);
        g.clip();
        disc(g, x - r * .22, y, r * 1.06, '#101322');
        g.restore();
        g.strokeStyle = '#c9d2f4';
        g.lineWidth = .66;
        arc(g, x, y, r, -1.02, 1.15);
        g.stroke();
      }
      g.restore();
    }

    intro(t, bounds) {
      const g = this.g;
      const dawn = ease(t, 0, .55);
      g.fillStyle = dawn === 1 ? '#0c0d14' : 'rgb(' +
        [12, 13, 20].map(channel => Math.round(channel * dawn)).join(',') + ')';
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      const appear = ease(t, .46, .83);
      if (!appear) return;

      const resolve = ease(t, 1.28, 1.92);
      const bore = ease(t, 2.04, 2.71);
      const push = ease(t, 2.98, PAPER_CUT);
      const {x, y, r} = lens(t);
      const guide = ease(t, 2.45, 2.93);
      g.save();
      g.globalAlpha = appear;
      const halo = g.createRadialGradient(x, y, r * .34, x, y, r * 4.35);
      halo.addColorStop(0, '#3b55d14b');
      halo.addColorStop(.38, '#3547a021');
      halo.addColorStop(1, '#1d224400');
      disc(g, x, y, r * 4.35, halo);

      g.strokeStyle = '#526bd3';
      g.lineWidth = .68;
      if (guide > 0) {
        g.globalAlpha = guide * .61;
        line(g, x, y - r - 97 * guide, x, y - r - 7);
        line(g, x, y + r + 7, x, y + r + 97 * guide);
        g.setLineDash([1, 5]);
        line(g, x - r - 54 * guide, y, x - r - 6, y);
        line(g, x + r + 6, y, x + r + 54 * guide, y);
        g.setLineDash([]);
      }
      g.globalAlpha = appear;
      disc(g, x, y, r, '#d7dbe9');
      g.globalAlpha = appear * resolve;
      disc(g, x, y, r, '#334cc1');
      g.globalAlpha = appear;
      g.save();
      arc(g, x, y, r);
      g.clip();
      if (bore > 0) {
        disc(g, x, y, r * .72 * bore, '#10121e');
      } else {
        disc(g, x - r * mix(.22, 2.15, resolve), y, r * 1.06, '#101322');
      }
      g.restore();
      g.strokeStyle = resolve > .65 ? '#8297ff' : '#c9d2f4';
      g.lineWidth = resolve > .65 ? 1 : .66;
      arc(g, x, y, r, mix(-1.02, -Math.PI, resolve), mix(1.15, Math.PI, resolve));
      g.stroke();
      if (bore > 0) {
        g.globalAlpha = bore * appear;
        disc(g, x, y, 2.4 + 3.1 * push, '#f2ecdf');
        g.strokeStyle = '#7b8ce0';
        arc(g, x, y, r + 7 + 9 * push, -Math.PI * .87, Math.PI * .86);
        g.stroke();
      }
      g.restore();
    }

    paperShot(t, bounds) {
      const g = this.g;
      const {x, y, r} = lens(t);
      g.fillStyle = PAPER;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      this.chart(false, t);
      this.paperField(bounds);
      this.paperOrbit(x, y, r, t - PAPER_CUT + .94, false);
      disc(g, x - 4, y + 5, r + 2, '#64739d');
      disc(g, x, y, r, BLUE);
      g.drawImage(this.texture, x - r, y - r, r * 2, r * 2);
      g.strokeStyle = '#9faee2';
      g.lineWidth = .8;
      arc(g, x, y, r - .4, -.84, 2.62);
      g.stroke();

      const settle = ease(t, PAPER_IN, PAPER_OUT + .21);
      const open = ease(t, 4.29, 5.05);
      const pupil = mix(r * .72, 7, settle) + r * .57 * open;
      disc(g, x, y, pupil + mix(1, 9, settle) * (1 - open), PAPER);
      disc(g, x, y, pupil, NIGHT);
      if (settle < 1 || open > 0) disc(g, x, y, mix(5, 2.5, settle), '#91a4e7');
      this.paperOrbit(x, y, r, t - PAPER_CUT + .94, true);
      this.phases(false, t);
      this.nearBird(t, 3.65, 4.20, false);
    }

    nearBird(t, from, to, night) {
      if (t <= from || t >= to) return;
      const g = this.g;
      const flight = (t - from) / (to - from);
      g.save();
      g.filter = night ? 'blur(5px)' : 'blur(5.5px)';
      g.globalAlpha = (1 - Math.abs(2 * flight - 1) ** 3) * (night ? .58 : .65);
      swallow(g, mix(-70, 477, flight), mix(615, 225, flight),
        mix(3.8, 2.3, flight), -.55, .73, night ? '#b6c4ef' : '#17265d');
      g.restore();
    }

    shutter(t) {
      const g = this.g;
      const lift = ease(t, 4.98, 5.26);
      const travel = ease(t, 5.16, 5.58);
      if (!lift || travel === 1) return;
      // The blades pick up speed as the dark iris opens.
      g.save();
      g.translate(CENTER_X, CENTER_Y);
      g.globalAlpha = lift * (1 - travel) ** 1.35 * .87;
      for (const [angle, span, edge, color] of [
        [-2.36, .39, 213, PAPER], [-.47, .21, 229, NEON], [1.4, .43, 237, PAPER]
      ]) {
        const inner = 65 + 155 * travel;
        const outer = edge + 197 * travel;
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(...point(inner, angle));
        g.lineTo(...point(outer, angle - .18));
        g.lineTo(...point(outer + 11, angle + span));
        g.lineTo(...point(inner + 25, angle + span * .51));
        g.closePath();
        g.fill();
      }
      g.restore();
    }

    nightShot(t, bounds) {
      const g = this.g;
      g.fillStyle = NIGHT;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      const wash = ease(t, IRIS_IN, 5.34);
      g.save();
      g.globalAlpha = wash;
      this.chart(true, t);
      g.restore();
      if (t > 6.4) {
        g.save();
        g.globalAlpha = ease(t, 6.4, 7.2);
        this.masthead(true);
        g.restore();
      }

      const surge = .28 * ease(t, NIGHT_CUT + .01, NIGHT_CUT + .32)
        * (1 - ease(t, 5.77, 6.43));
      g.save();
      g.translate(CENTER_X, CENTER_Y);
      g.scale(1 + surge, 1 + surge);
      g.translate(-CENTER_X, -CENTER_Y);

      const shock = ease(t, 4.96, 5.70);
      if (shock > 0 && shock < 1) {
        g.globalAlpha = Math.sin(Math.PI * shock) * .78;
        g.strokeStyle = '#8298ff';
        g.lineWidth = 2.5 - shock * 1.6;
        arc(g, CENTER_X, CENTER_Y, 68 + shock * 190, -.17, 5.64);
        g.stroke();
        g.globalAlpha = 1;
      }
      this.ribbon(CENTER_X, CENTER_Y, t);
      this.compass(CENTER_X, CENTER_Y, t);
      this.shutter(t);
      this.prism(t);
      this.release(t, true);
      this.wake(t, true);
      this.phases(true, t);
      g.restore();

      this.nearBird(t, 5.37, 5.83, true);
      this.distantBirds(t);
    }

    makeFinalePlates() {
      const size = 660;
      const geometry = document.createElement('canvas');
      geometry.width = geometry.height = size;
      const g = geometry.getContext('2d');
      const original = this.g;
      this.g = g;
      try {
        g.translate(size / 2, size / 2);
        g.scale(FILM_SCALE, FILM_SCALE);
        this.compassFace(8);
        this.ribbon(0, 0, 8);
      } finally {
        this.g = original;
      }

      return [[142, 312], [20, 142]].map(([inner, outer]) => {
        const surface = document.createElement('canvas');
        surface.width = surface.height = size;
        const ink = surface.getContext('2d');
        ink.drawImage(geometry, 0, 0);
        const middle = size / 2;
        const mask = ink.createRadialGradient(middle, middle, 0, middle, middle, outer + 6);
        for (let step = 0; step <= 8; step++) {
          const u = step / 8;
          const opacity = u * u * (3 - 2 * u);
          mask.addColorStop((inner - 6 + 12 * u) / (outer + 6), `rgba(0,0,0,${opacity})`);
        }
        for (let step = 0; step <= 8; step++) {
          const u = step / 8;
          const opacity = 1 - u * u * (3 - 2 * u);
          mask.addColorStop((outer - 6 + 12 * u) / (outer + 6), `rgba(0,0,0,${opacity})`);
        }
        ink.globalCompositeOperation = 'destination-in';
        ink.fillStyle = mask;
        ink.fillRect(0, 0, size, size);
        return surface;
      });
    }

    finaleDisks(t) {
      this.finalePlates ??= this.makeFinalePlates();
      const g = this.g;
      const dt = Math.max(0, t - CLEAN_TIME);
      const ramp = sineEase(dt / 1.35);
      const accent = Math.sin(unit((t - 17.1) / 3.4) * Math.PI);
      // Canvas angles turn clockwise on screen.
      const angles = [(dt * 7.2 + 4 * accent) * ramp, -(dt * 12 + 6.5 * accent) * ramp];
      for (const [index, plate] of this.finalePlates.entries()) {
        g.save();
        g.rotate(angles[index] * TURN / 360);
        g.drawImage(plate, -plate.width / 2, -plate.height / 2);
        g.restore();
      }
    }

    finaleMoons(t) {
      const g = this.g;
      g.save();
      g.strokeStyle = '#8999f4';
      g.lineWidth = 1.1;
      g.globalAlpha = .58;
      g.beginPath();
      g.moveTo(-258, 40);
      g.bezierCurveTo(-291, -85, -214, -231, -64, -258);
      g.stroke();
      for (const [index, [x, y, r, phase]] of PHASES.entries()) {
        const reveal = sineEase((t - (16.65 + index * .34)) / .65);
        const breath = .86 + .14 * Math.sin(t * 1.8 + index);
        if (reveal > 0) {
          const halo = r * mix(1.02, 1.65, reveal);
          const pearlescence = g.createRadialGradient(x, y, r * .74, x, y, halo);
          pearlescence.addColorStop(0, 'rgba(215,226,255,.35)');
          pearlescence.addColorStop(.73, 'rgba(215,226,255,.19)');
          pearlescence.addColorStop(1, 'rgba(215,226,255,0)');
          g.globalAlpha = reveal * breath;
          disc(g, x, y, halo, pearlescence);
          g.strokeStyle = 'rgba(242,238,228,.80)';
          g.lineWidth = 1;
          arc(g, x, y, r * mix(1.04, 1.43, reveal));
          g.stroke();
        }
        g.globalAlpha = mix(.61, breath, reveal);
        moon(g, x, y, r, phase, true);
      }
      g.restore();
    }

    finaleStar(t) {
      const g = this.g;
      const vertices = [[0,-136], [15,-18], [108,0], [15,18], [0,135], [-15,18], [-108,0], [-15,-18]];
      const facets = [['#f3ecdf','#a5aed5'], ['#5970e4','#243791'],
        ['#4a65d6','#233174'], ['#4157b4','#7687dc']];
      g.save();
      g.strokeStyle = '#e6e6fa';
      g.lineWidth = .9;
      g.beginPath();
      g.moveTo(...vertices[0]);
      for (const vertex of vertices.slice(1)) g.lineTo(...vertex);
      g.closePath();
      g.fillStyle = '#4157b4';
      g.fill();
      g.stroke();
      for (let i = 0; i < facets.length; i++) {
        const tip = vertices[i * 2];
        for (const side of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(...tip);
          g.lineTo(...vertices[(i * 2 + side + 8) % 8]);
          g.closePath();
          g.fillStyle = facets[i][side < 0 ? 0 : 1];
          g.fill();
        }
      }
      disc(g, 0, 0, 25, '#18204a');
      g.strokeStyle = '#a3b2ed';
      g.lineWidth = 1.4;
      arc(g, 0, 0, 24.3);
      g.stroke();
      disc(g, 0, 0, 15.8, '#0e1536');
      g.strokeStyle = '#536fc7';
      g.lineWidth = 1;
      arc(g, 0, 0, 15.8);
      g.stroke();
      disc(g, 0, 0, 5.3, '#fbf6ed');

      const peak = sineEase((t - 18.50) / .18) * (1 - sineEase((t - 18.68) / .63));
      const light = sineEase((t - 18.50) / .38);
      const radius = 18 + peak * 46 + light * 2 * Math.sin((t - 18.50) * 2.6);
      if (light || peak) {
        const glow = g.createRadialGradient(0, 0, 0, 0, 0, radius);
        glow.addColorStop(0, 'rgba(253,249,232,.85)');
        glow.addColorStop(.31, 'rgba(208,224,255,.42)');
        glow.addColorStop(1, 'rgba(153,188,249,0)');
        g.globalAlpha = peak * .82 + light * .15;
        disc(g, 0, 0, radius, glow);
        g.fillStyle = '#fbf6ed';
        g.beginPath();
        g.moveTo(0, -radius);
        g.quadraticCurveTo(2, -2, radius * .78, 0);
        g.quadraticCurveTo(2, 2, 0, radius);
        g.quadraticCurveTo(-2, 2, -radius * .78, 0);
        g.quadraticCurveTo(-2, -2, 0, -radius);
        g.fill();
      }
      g.restore();
    }

    finaleOrbits(t) {
      const g = this.g;
      const reveal = sineEase((t - 16.2) / .87);
      g.save();
      g.globalAlpha = reveal * .40;
      g.strokeStyle = '#9aafe7';
      g.lineWidth = 1;
      arc(g, 0, 0, 324);
      g.stroke();
      g.lineCap = 'round';
      for (const start of [-2, 1.03]) {
        const angle = start + (t - 16) * 14 * TURN / 360;
        for (let i = 0; i < 18; i++) {
          g.globalAlpha = reveal * .74 * Math.sin((i + .5) * Math.PI / 18) ** 1.5;
          g.strokeStyle = '#e4edff';
          const segment = (55 * TURN / 360) / 18;
          arc(g, 0, 0, 324, angle + i * segment, angle + (i + 1) * segment);
          g.stroke();
        }
      }
      for (const [cue, weight] of [[18.50, 1], [20.25, .73]]) {
        const age = (t - cue) / 1.45;
        if (age < 0 || age >= 1) continue;
        g.globalAlpha = weight * sineEase(age / .095) * (1 - age) ** 1.7 * .65;
        g.lineWidth = mix(1.7, .9, age);
        g.strokeStyle = '#e1edff';
        arc(g, 0, 0, 18 + 352 * (1 - 2 ** (-7 * age)));
        g.stroke();
      }
      g.restore();
    }

    finaleBirds(t) {
      const g = this.g;
      const reveal = sineEase((t - 16.36) / 1.18);
      g.save();
      g.rotate(-.36);
      const flock = [.25, 1.52, 2.92, 3.97, 5.25].map((start, i) => {
        const angle = start + (t - 16) * .85;
        return {angle, i, depth: (1 + Math.sin(angle)) / 2};
      }).sort((a, b) => a.depth - b.depth);
      for (const {angle, i, depth} of flock) {
        const x = 345 * Math.cos(angle), y = 115 * Math.sin(angle);
        for (let j = 4; j > 0; j--) {
          const trail = angle - j * .021;
          g.globalAlpha = reveal * (5 - j) * .092 * mix(.60, 1, depth);
          disc(g, 345 * Math.cos(trail), 115 * Math.sin(trail), mix(.8, 2, depth), '#b8c8fb');
        }
        g.globalAlpha = reveal * mix(.57, .97, depth);
        swallow(g, x, y, mix(.58, 1.10, depth), Math.atan2(115 * Math.cos(angle), -345 * Math.sin(angle)),
          .70 + .19 * Math.sin(t * 8.4 + i * 1.7), '#f1ecdf');
      }
      g.restore();
    }

    finaleParticles(t) {
      const g = this.g;
      const reveal = sineEase((t - 16.25) / 1.14);
      g.save();
      for (const { x, y, r, a, speed } of this.floatingStars) {
        const lift = (y + 1200 - ((t - 16) * speed) % 1200) % 1200;
        const edge = sineEase(lift / 100) * sineEase((1200 - lift) / 100);
        g.globalAlpha = reveal * edge * a * (.64 + .36 * Math.sin(t * 1.45 + x));
        disc(g, x, 174 + lift, r, speed > 14 ? '#b2c3ee' : '#eae4da');
      }
      g.restore();
    }

    finaleTitle(t) {
      const g = this.g;
      const reveal = sineEase((t - 18.48) / .62);
      if (!reveal) return;
      const spacing = mix(96, 82, reveal);
      g.save();
      g.textAlign = 'center';
      g.font = '400 68px "Atlas Title", "Noto Serif CJK SC", "Songti SC", serif';
      const sweep = t >= 19 ? (t - 19) % 2.6 : 2.6;
      let fill = '#eae4da';
      if (sweep < .98) {
        const x = mix(121, 599, sweep / .98);
        fill = g.createLinearGradient(x - 59, 0, x + 59, 0);
        fill.addColorStop(0, '#eae4da');
        fill.addColorStop(.35, '#eee8e0');
        fill.addColorStop(.52, '#fbf7f2');
        fill.addColorStop(.70, '#f0edee');
        fill.addColorStop(1, '#eae4da');
      }
      g.globalAlpha = reveal;
      g.fillStyle = fill;
      Array.from('月月小手机').forEach((glyph, i) => g.fillText(glyph, 360 + (i - 2) * spacing, 1092 + 18 * (1 - reveal)));
      const subtitle = sineEase((t - 18.80) / .72);
      g.globalAlpha = subtitle;
      g.fillStyle = '#9aaee8';
      g.font = 'italic 42px Georgia, serif';
      g.fillText('Atlas Lunae', 360, 1196 + 10 * (1 - subtitle));
      g.restore();
    }

    finaleShot(t, bounds) {
      const g = this.g;
      g.fillStyle = NIGHT;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      this.chart(true, 7.25);
      this.masthead(true);
      g.fillStyle = this.grain;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);

      g.save();
      g.scale(1 / FILM_SCALE, 1 / FILM_SCALE);
      this.finaleParticles(t);
      g.translate(FINAL_CX, FINAL_CY);
      g.strokeStyle = '#7985cba6';
      g.lineWidth = 1.15;
      line(g, 0, -340, 0, 374);
      line(g, -351, 0, 283, 0);
      diamond(g, 0, 374, 6.2, NEON);
      const breath = 1 + .055 * sineEase((t - 16) / 2.5) - .043 * sineEase((t - 18.5) / 3)
        + .006 * sineEase((t - 18.5) / .65) * Math.sin((t - 18.5) * 1.4);
      g.scale(breath, breath);
      this.finaleDisks(t);
      this.finaleMoons(t);
      this.finaleOrbits(t);
      this.finaleBirds(t);
      this.finaleStar(t);
      g.restore();
      g.save();
      g.scale(1 / FILM_SCALE, 1 / FILM_SCALE);
      this.finaleTitle(t);
      g.restore();
    }

    revealLayer(bounds, paint, mask, opacity = 1) {
      const g = this.g;
      const layer = this.revealSurface;
      const {width, height} = g.canvas;
      if (layer.width !== width || layer.height !== height) {
        layer.width = width;
        layer.height = height;
      }
      const ink = layer.getContext('2d');
      ink.resetTransform();
      ink.clearRect(0, 0, width, height);
      ink.setTransform(g.getTransform());
      ink.globalAlpha = 1;
      this.g = ink;
      try {
        paint();
      } finally {
        this.g = g;
      }
      if (mask) {
        ink.save();
        ink.globalCompositeOperation = 'destination-in';
        ink.fillStyle = mask(ink);
        ink.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
        ink.restore();
      }
      g.save();
      g.resetTransform();
      g.globalAlpha = opacity;
      g.drawImage(layer, 0, 0);
      g.restore();
    }

    draw(time, width, height, dpr = 1) {
      const g = this.g;
      const elapsed = Math.max(0, time);
      const scale = Math.min(width / WIDTH, height / HEIGHT);
      const left = (width - WIDTH * scale) / 2;
      const top = (height - HEIGHT * scale) / 2;
      const bounds = { x: -left / scale, y: -top / scale, w: width / scale, h: height / scale };
      g.setTransform(scale * dpr, 0, 0, scale * dpr, left * dpr, top * dpr);
      g.globalAlpha = 1;

      if (elapsed < BALL_END) {
        this.openingBall(elapsed, bounds);
        return;
      }

      if (elapsed >= CLEAN_TIME) {
        this.finaleShot(elapsed, bounds);
        return;
      }

      const t = shotTime(elapsed);
      if (t < PAPER_IN) {
        this.intro(t, bounds);
      } else if (t < PAPER_OUT) {
        this.intro(t, bounds);
        const travel = ease(t, PAPER_IN, PAPER_OUT);
        const z = mix(bounds.x - bounds.h * .31 - 28, bounds.x + bounds.w + 28, travel);
        this.revealLayer(bounds, () => this.paperShot(t, bounds), ink => {
          const edge = ink.createLinearGradient(z - 15, bounds.y + bounds.h, z + 15, bounds.y + bounds.h + 9.3);
          edge.addColorStop(0, '#000');
          edge.addColorStop(1, '#0000');
          return edge;
        });
      } else if (t < IRIS_IN) {
        this.paperShot(t, bounds);
      } else if (t < IRIS_OUT) {
        this.paperShot(t, bounds);
        const travel = ease(t, IRIS_IN, IRIS_OUT);
        const reachX = Math.max(CENTER_X - bounds.x, bounds.x + bounds.w - CENTER_X);
        const reachY = Math.max(CENTER_Y - bounds.y, bounds.y + bounds.h - CENTER_Y);
        const radius = travel * (Math.hypot(reachX, reachY) + 23);
        this.revealLayer(bounds, () => this.nightShot(t, bounds), ink => {
          const edge = ink.createRadialGradient(CENTER_X, CENTER_Y, Math.max(0, radius - 13),
            CENTER_X, CENTER_Y, radius + 13);
          edge.addColorStop(0, 'rgba(0,0,0,' + ease(t, IRIS_IN, IRIS_IN + .16) + ')');
          edge.addColorStop(1, '#0000');
          return edge;
        });
        g.globalAlpha = Math.sin(Math.PI * travel) * .66;
        g.lineWidth = .85;
        g.strokeStyle = '#7188e9';
        arc(g, CENTER_X, CENTER_Y, radius + 2.5, -2.42, 3.01);
        g.stroke();
      } else {
        this.nightShot(t, bounds);
      }

      g.globalAlpha = ease(t, PAPER_IN, PAPER_OUT);
      g.fillStyle = this.grain;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      g.globalAlpha = 1;
      if (elapsed > CUT_TIME) {
        const blend = sineEase((elapsed - CUT_TIME) / (CLEAN_TIME - CUT_TIME));
        this.revealLayer(bounds, () => this.finaleShot(elapsed, bounds), null, blend);
      }
    }
  }

  globalThis.YueyueAtlas = { createScene: g => new Atlas(g), duration: DURATION, titleReady };
})();
