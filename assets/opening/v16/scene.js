/* Atlas Lunae · The live opening and film render the same seekable frames. */
(() => {
  'use strict';

  const WIDTH = 400;
  const HEIGHT = 860;
  const DURATION = 8.8;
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
  const point = (r, a) => [r * Math.cos(a), r * Math.sin(a)];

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
      g.globalAlpha = night ? ease(t, 4.48, 6.13) : 1;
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
      const reveal = ease(t, 2.82, 4.33);
      const settle = ease(t, 4.7, 6.21);
      const blast = Math.sin(Math.PI * ease(t, 3.31, 5.26));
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

    compass(x, y, t) {
      const g = this.g;
      const open = ease(t, 2.83, 4.16);
      const settle = ease(t, 5.17, 6.22);
      g.save();
      g.translate(x, y);
      g.globalAlpha = open;
      g.strokeStyle = '#7985cb';
      g.lineWidth = .72;
      line(g, 0, -189, 0, 208);
      line(g, -195, 0, 157, 0);
      for (const r of [48, 75, 112, 146]) {
        arc(g, 0, 0, r);
        g.stroke();
      }

      g.rotate(mix(-1.21, 0, settle));
      g.beginPath();
      for (let i = 0; i < 96; i++) {
        const a = i * TURN / 96;
        g.moveTo(...point(136 - (i % 8 === 0 ? 7 : 0), a));
        g.lineTo(...point(140, a));
      }
      g.strokeStyle = '#c1c8ef';
      g.stroke();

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
      const pivot = ease(t, 2.72, 3.45);
      if (!pivot || t > 7.58) return;
      const wings = ease(t, 4.31, 5.29);
      const flight = ease(t, 4.89, 7.42);
      const angle = mix(-Math.PI / 2, .28, ease(t, 3.12, 4.53)) - wings * .9;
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
      const reveal = ease(t, 4.57, 5.39);
      if (!reveal) return;
      const quiet = ease(t, 6.36, 8.05);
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
        const u = (t - 5.08 - i * .14) / 2.02;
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
      const flight = ease(t, 5.94, 7.85);
      if (!flight) return;
      g.save();
      for (const [x, y, size, angle, offset] of [[81, 209, .48, -.44, -24], [115, 186, .34, -.34, -17], [278, 195, .50, -.1, 23], [325, 214, .36, .25, 35]]) {
        g.globalAlpha = flight * .87;
        swallow(g, x + (1 - flight) * offset, y + 37 * (1 - flight), size, angle, .66, PAPER);
      }
      g.restore();
    }

    title(t) {
      const g = this.g;
      const reveal = ease(t, 6.27, 7.43);
      g.save();
      g.globalAlpha = reveal;
      g.translate(200, mix(647, 634, reveal));
      g.textAlign = 'center';
      g.fillStyle = PAPER;
      g.font = '400 38px "Songti SC", "Noto Serif CJK SC", "Noto Serif CJK", serif';
      g.letterSpacing = '6px';
      g.fillText('月月小手机', 3, 0);
      g.letterSpacing = '0px';
      g.fillStyle = '#b3bdf6';
      g.font = 'italic 23px Georgia, serif';
      g.fillText('Atlas Lunae', 0, 36);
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
      g.font = 'italic 52px Georgia, serif';
      g.fillText('Luna', 33, 169);
      label(g, 'PHASES OF THE MOON', 37, 191, '#343a65');
    }

    lunarOptic(t, night) {
      const g = this.g;
      const fill = ease(t, .18, 1.86);
      const bore = ease(t, 2.11, 3.22);
      const rim = 87 + 32 * ease(t, 0, 2.29);
      const unslot = ease(t, 3.19, 3.98);
      const x = CENTER_X + 7 * (1 - fill), y = CENTER_Y - 11 * (1 - fill);
      const color = night ? '#3649dc' : BLUE;
      const paper = night ? NIGHT : '#d2cdda';
      if (unslot === 1) return;
      g.save();
      g.translate(x, y);
      g.globalAlpha = 1 - unslot;
      if (night) {
        const light = g.createRadialGradient(0, 0, rim * .77, 0, 0, rim * 1.5);
        light.addColorStop(0, '#3d50ea9a');
        light.addColorStop(.38, '#354fbe51');
        light.addColorStop(1, '#405eff00');
        disc(g, 0, 0, rim * 1.51, light);
      } else {
        disc(g, -4.5, 4.5, rim + 1, '#536697');
      }
      disc(g, 0, 0, rim, color);
      g.drawImage(this.texture, -rim, -rim, rim * 2, rim * 2);
      g.save();
      arc(g, 0, 0, rim);
      g.clip();
      if (bore > 0) {
        disc(g, 0, 0, rim * .88 * bore, paper);
      } else {
        const shadowX = mix(-.48, -2.15, fill) * rim;
        disc(g, shadowX, 0, rim * 1.13, night ? NIGHT : '#111936');
        g.strokeStyle = '#bbc5ff';
        g.lineWidth = .7;
        arc(g, shadowX, 0, rim * 1.13, -1.19, 1.19);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = night ? '#bdcaff' : '#6675c2';
      g.lineWidth = 1;
      arc(g, 0, 0, rim - .5);
      g.stroke();

      const route = ease(t, 1.69, 3.19);
      if (route > 0) {
        const a = -1.58 + TURN * route;
        g.lineWidth = 1.35;
        const [rx, ry] = point(rim + 12, a);
        arc(g, 0, 0, rim + 12, -1.58, a);
        g.stroke();
        disc(g, rx, ry, 3, night ? PAPER : BLUE);
      }
      const pin = ease(t, 1.05, 1.8);
      if (pin > 0) {
        disc(g, 0, 0, 12 * pin, night ? '#a7b9ff' : PAPER);
        disc(g, 0, 0, 4 * pin, INK);
      }
      g.restore();
    }

    prism(t) {
      const g = this.g;
      const light = ease(t, 3.06, 4.35) * (1 - ease(t, 5.43, 6.45));
      if (!light) return;
      const shift = ease(t, 3.92, 5.09);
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
      const rays = ease(t, 3.61, 4.59);
      g.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        g.globalAlpha = light * (i === 2 ? .94 : .30);
        g.strokeStyle = i === 2 ? '#b4c4ff' : NEON;
        line(g, x - 89 * rays, y + 55 * rays, x + 3, y - 5);
        line(g, x + 3, y - 5, x + (230 + i * 17) * rays, y - (201 - i * 14) * rays);
      }
      g.restore();
    }

    foreground(t, turn) {
      const g = this.g;
      const fly = ease(t, .68, 1.78);
      const sweep = ease(t, 3.88, 5.43);
      g.save();
      // These silhouettes sit close to the lens, in front of sharp birds at the moon.
      g.filter = 'blur(4px)';
      if (fly < 1) {
        g.globalAlpha = (1 - ease(t, 1.24, 1.75)) * .68;
        swallow(g, 3 + fly * 458, 626 - fly * 289, 2.9 - fly * 1.12, -.34, .81, '#162268');
      }
      if (sweep > 0 && sweep < 1) {
        g.globalAlpha = ease(t, 3.87, 4.11) * (1 - ease(t, 4.9, 5.39)) * .65;
        swallow(g, 429 - 485 * sweep, 158 + 292 * sweep, 3.05 - sweep * .79, 2.56, .73, '#98a8d2');
      }
      g.filter = 'none';
      g.restore();

      g.save();
      // An out-of-focus rim stays at the edge of frame as focus moves inward.
      g.globalAlpha = .68 * (1 - turn) + .42 * turn;
      const vignette = g.createRadialGradient(192, 400, 215, 192, 400, 459);
      vignette.addColorStop(0, '#10111900');
      vignette.addColorStop(1, turn > .5 ? '#010208ae' : '#35264055');
      disc(g, 192, 400, 650, vignette);
      g.restore();
    }

    plate(t, night, bounds, push) {
      const g = this.g;
      g.fillStyle = night ? NIGHT : PAPER;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      this.chart(night, t);
      if (!night) this.paperField(bounds);
      this.masthead(night);
      g.save();
      g.translate(CENTER_X, CENTER_Y);
      g.scale(1 + push, 1 + push);
      g.translate(-CENTER_X, -CENTER_Y);
      if (!night) this.paperOrbit(CENTER_X, CENTER_Y, 106, t, false);
      this.lunarOptic(t, night);
      if (!night) this.paperOrbit(CENTER_X, CENTER_Y, 106, t, true);
      if (night) {
        this.ribbon(CENTER_X, CENTER_Y, t);
        this.compass(CENTER_X, CENTER_Y, t);
        this.prism(t);
        this.wake(t, night);
        this.release(t, night);
      }
      this.phases(night, t);
      g.restore();
      if (night) {
        this.distantBirds(t);
        this.title(t);
      }
    }

    draw(time, width, height, dpr = 1) {
      const g = this.g;
      const t = Math.max(0, Math.min(time, DURATION));
      const scale = Math.min(width / WIDTH, height / HEIGHT);
      const left = (width - WIDTH * scale) / 2;
      const top = (height - HEIGHT * scale) / 2;
      const bounds = { x: -left / scale, y: -top / scale, w: width / scale, h: height / scale };
      g.setTransform(scale * dpr, 0, 0, scale * dpr, left * dpr, top * dpr);
      g.globalAlpha = 1;
      const push = .22 * ease(t, 2.29, 4.26) * (1 - ease(t, 4.71, 6.11));
      const turn = ease(t, 2.58, 3.46);
      if (turn < 1) this.plate(t, false, bounds, push);
      if (turn > 0) {
        const radius = mix(28, Math.hypot(bounds.w, bounds.h), turn);
        g.save();
        if (turn < 1) {
          arc(g, CENTER_X, CENTER_Y, radius);
          g.clip();
        }
        this.plate(t, true, bounds, push);
        g.restore();
        if (turn < 1) {
          g.strokeStyle = NEON;
          g.lineWidth = 1.7 + 2 * Math.sin(Math.PI * turn);
          arc(g, CENTER_X, CENTER_Y, radius);
          g.stroke();
        }
      }
      this.foreground(t, turn);
      g.fillStyle = this.grain;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    }
  }

  globalThis.YueyueAtlas = { createScene: g => new Atlas(g), duration: DURATION };
})();
