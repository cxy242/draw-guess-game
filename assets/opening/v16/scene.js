/* Atlas Lunae · The live opening and film render the same seekable frames. */
(() => {
  'use strict';

  const WIDTH = 400;
  const HEIGHT = 860;
  const DURATION = 23.2;
  const BALL_END = 4.60;
  const LOCK_TIME = 17.68;
  const FINALE_START = 18.40;
  const EDIT = [
    [BALL_END, .83], [5.78, 1.67], [6.68, 2.34], [7.28, 2.78],
    [7.70, 3.02], [8.96, 3.65], [10.75, 4.40], [11.50, 4.72],
    [12.55, 4.96], [13.35, 5.37], [14.72, 5.87]
  ];
  const PAPER_CUT = 3.41;
  const PAPER_IN = 3.02;
  const PAPER_OUT = 3.65;
  const IRIS_IN = 4.72;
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

    paperPhases() {
      const g = this.g;
      const nodes = [[62, 492, 6, -.76], [95, 524, 9, -.34], [137, 549, 15, 0], [189, 555, 10, .4], [236, 539, 7, .86]];
      g.save();
      g.strokeStyle = '#4e5596';
      g.lineWidth = .75;
      g.beginPath();
      g.moveTo(nodes[0][0], nodes[0][1]);
      g.quadraticCurveTo(149, 581, nodes[4][0], nodes[4][1]);
      g.stroke();
      for (const [x, y, r, phase] of nodes) moon(g, x, y, r, phase, false);
      label(g, '01—05', 45, 475, '#4e5596');
      g.restore();
    }

    ribbon(t) {
      const g = this.g;
      const count = 58;
      const outline = ease(t, 11.76, 13.42);
      if (!outline) return;
      const charge = unit((t - 13.08) / (LOCK_TIME - 13.08)) ** 1.75;
      const trace = 2.45 * TURN;
      const twist = -1.48 * (1 - ease(t, 11.65, 13.33))
        - .12 * (1 - ease(t, 16.94, LOCK_TIME));
      const position = (u, edge) => {
        const radius = 25 + 159 * u ** 1.87;
        return point(radius + (7 + 29 * u ** 2.15) * edge, 2.93 + (u - 1) * trace + twist);
      };

      g.save();
      g.translate(CENTER_X, CENTER_Y);
      g.lineWidth = .75;
      for (let i = count - 1; i >= 0; i--) {
        const a = i / count, b = (i + .79) / count;
        const wire = ease(outline, a * .67, .29 + a * .70);
        if (!wire) continue;
        const terminal = i === count - 1;
        const fill = terminal ? Number(t >= LOCK_TIME) : unit(charge * count - i);
        const front = terminal || (i > 44 ? i % 6 < 3 : i % 12 < 7);
        const corners = [position(a, -.56), position(a, .61), position(b, .61), position(b, -.56)];
        g.beginPath();
        g.moveTo(...corners[0]);
        for (let j = 1; j < corners.length; j++) g.lineTo(...corners[j]);
        g.closePath();
        g.globalAlpha = fill * wire;
        g.fillStyle = front ? (i % 7 === 0 || terminal ? '#b0b9f1' : PAPER) : '#252c46';
        g.fill();
        g.globalAlpha = wire * (.26 + .65 * fill);
        g.strokeStyle = front && fill > .4 ? '#b9c4e6' : '#676f9c';
        g.stroke();
      }

      for (const [edge, color, width] of [[-.71, '#ddd9cf', .8], [.81, NEON, 1.9], [1.13, '#7c87d9', .5]]) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.globalAlpha = .34 * outline;
        g.beginPath();
        g.moveTo(...position(0, edge));
        for (let i = 1; i <= 200 * outline; i++) g.lineTo(...position(i / 200, edge));
        g.stroke();

        const steps = Math.ceil(charge * 200);
        if (steps === 0) continue;
        g.globalAlpha = .9;
        g.beginPath();
        g.moveTo(...position(0, edge));
        for (let i = 1; i <= steps; i++) g.lineTo(...position(Math.min(i / 200, charge), edge));
        g.stroke();
      }
      if (charge > 0 && charge < 1) {
        const [x, y] = position(charge, .81);
        g.globalAlpha = .88;
        disc(g, x, y, 3.2, '#c0d0ff');
      }
      g.restore();
    }

    rings(t, phase) {
      const g = this.g;
      const draw = ease(t, 11.53, 13.27);
      const align = ease(t, 16.96, LOCK_TIME);
      const drift = 1 - ease(t, 11.64, 13.36);
      if (!draw) return;

      g.save();
      g.translate(CENTER_X, CENTER_Y);
      g.globalAlpha = draw * .72;
      g.lineWidth = .69;
      g.strokeStyle = '#8594d8';
      const reach = draw * 183;
      line(g, 0, -reach, 0, reach + 25 * draw);
      line(g, -reach, 0, reach * .83, 0);

      for (const [r, speed, direction] of [[48,.92,1], [75,1.24,-1], [112,1.46,1], [148,1.68,-1]]) {
        const heading = -Math.PI / 2 + (drift * speed + (1 - align) * .29) * direction;
        arc(g, 0, 0, r, heading, heading + draw * TURN);
        g.stroke();
      }

      const interval = TURN / 75;
      for (const [count, radius, yaw, length] of [
        [75, 151, 1.61 * drift + .35 * (1 - align) + phase * interval, 3.7],
        [96, 134, -1.35 * drift - .42 * (1 - align), 5.1]
      ]) {
        g.beginPath();
        for (let i = 0; i < Math.ceil(count * draw); i++) {
          const a = i * TURN / count + yaw;
          const long = count === 96 && i % 8 === 0 ? 3 : 0;
          g.moveTo(...point(radius - length - long, a));
          g.lineTo(...point(radius, a));
        }
        g.strokeStyle = count === 75 ? '#8b99ce' : '#c6ceef';
        g.stroke();
      }

      g.globalAlpha = draw * (.55 + .34 * align);
      g.strokeStyle = PAPER;
      for (const a of [0, Math.PI / 2, Math.PI]) {
        const [x, y] = point(52, a);
        line(g, x * .18, y * .18, x, y);
      }
      disc(g, 0, 0, 9, NEON);
      disc(g, 0, 0, 6, NIGHT);
      disc(g, 0, 0, 2.3, PAPER);
      g.restore();

      g.save();
      g.globalAlpha = ease(t, 13.12, 14.25) * (.60 + .40 * align);
      label(g, 'N', CENTER_X, CENTER_Y - 166, '#d4d8ff', 'center');
      label(g, 'E', CENTER_X + 160, CENTER_Y + 3, '#d4d8ff', 'center');
      label(g, 'S', CENTER_X, CENTER_Y + 168, '#d4d8ff', 'center');
      label(g, 'W', CENTER_X - 167, CENTER_Y + 3, '#d4d8ff', 'center');
      diamond(g, CENTER_X, CENTER_Y + 208, 4, NEON);
      g.restore();
    }

    needle(t) {
      const g = this.g;
      const visible = ease(t, 16.46, 16.68);
      if (!visible) return;
      const flight = ease(t, 16.46, LOCK_TIME);
      const form = ease(t, 16.98, LOCK_TIME);
      g.save();
      g.globalAlpha = visible;
      g.translate(mix(161, CENTER_X, flight), mix(504, CENTER_Y, flight));
      g.rotate(mix(-.68, -Math.PI / 2, form));
      g.scale(mix(.76, 1, form), mix(.76, 1, form));
      g.fillStyle = PAPER;
      g.beginPath();
      for (let i = 0; i < NEEDLE.length; i++) {
        const [nx, ny] = NEEDLE[i];
        const [wx, wy] = WING[i];
        const x = mix(wx, nx, form);
        const y = mix(wy * (1 + .12 * Math.sin(t * 16)), ny, form);
        if (i === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.closePath();
      g.fill();
      g.lineWidth = .85;
      g.strokeStyle = NEON;
      line(g, -24, 0, mix(23, 54, form), 0);
      g.restore();
    }

    lockFlock(t) {
      const g = this.g;
      g.save();
      for (let i = 0; i < 4; i++) {
        const flight = (t - LOCK_TIME + .25 - i * .075) / .70;
        if (flight <= 0 || flight >= 1) continue;
        const x = mix(72, 390, flight);
        const y = mix(552, 533, flight) - 24 * Math.sin(flight * Math.PI) + i * 7;
        g.globalAlpha = ease(flight, 0, .16) * (1 - ease(flight, .68, 1));
        swallow(g, x, y, .76 - i * .10, -.31, .65 + .2 * Math.sin(t * 11 - i), PAPER);
      }
      g.restore();
    }

    title(t) {
      if (t < LOCK_TIME) return;
      const g = this.g;
      const snap = ease(t, LOCK_TIME, LOCK_TIME + .22);
      g.save();
      g.translate(200, 634);
      g.textAlign = 'center';
      g.fillStyle = PAPER;
      g.shadowColor = '#819aff';
      g.shadowBlur = 13 * (1 - snap);
      g.font = '400 38px "Songti SC", "Noto Serif CJK SC", "Noto Serif CJK", serif';
      g.letterSpacing = mix(7.0, 5.0, snap) + 'px';
      g.fillText('月月小手机', 3, 0);
      g.letterSpacing = '0px';
      g.shadowBlur = 0;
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
      g.font = 'italic 54px Georgia, serif';
      g.fillText('Luna', 34, 168);
      label(g, 'PHASES OF THE MOON', 39, 193, '#343a65');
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
      this.paperPhases();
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

    nightShot(t, bounds) {
      const g = this.g;
      g.fillStyle = NIGHT;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      const wash = ease(t, 11.50, 13.24);
      g.save();
      g.globalAlpha = wash;
      // Keep the camera and chart registered to the axis through the whole build.
      this.chart(true, 7.82);
      g.restore();
      g.save();
      g.globalAlpha = ease(t, 14.66, 16.8);
      this.masthead(true);
      g.restore();

      const cycle = DURATION - FINALE_START;
      const phase = Math.max(0, t - FINALE_START) % cycle / cycle;
      this.rings(t, phase);
      this.ribbon(t);
      this.nightPhases(t, phase);
      this.needle(t);
      this.lockFlock(t);
      this.lockFlash(t);
      this.ambientBirds(t, phase);
      this.title(t);
    }

    nightPhases(t, phase) {
      const g = this.g;
      const rail = ease(t, 13.22, 16.92);
      if (!rail) return;

      g.save();
      g.strokeStyle = '#778bd9';
      g.globalAlpha = rail * .72;
      g.lineWidth = .65;
      arc(g, CENTER_X, CENTER_Y, 160, 2.91, mix(2.91, 4.49, rail));
      g.stroke();

      const positions = [2.93, 3.22, 3.56, 3.94, 4.47];
      for (let i = 0; i < positions.length; i++) {
        const start = 13.68 + i * .70;
        const seat = ease(t, start, start + .60);
        if (!seat) continue;
        const angle = positions[i] - .28 * (1 - seat);
        const [x, y] = point(160 + (1 - seat) * 22, angle);
        const r = 7 + i * 1.7;
        g.globalAlpha = seat;
        moon(g, CENTER_X + x, CENTER_Y + y, r, -.75 + i * .39, true);

        const breath = .5 + .5 * Math.cos((phase + i * .16) * TURN);
        g.globalAlpha = ease(t, LOCK_TIME, FINALE_START) * (.10 + breath * .19);
        g.strokeStyle = '#a4b7ff';
        g.lineWidth = 1;
        arc(g, CENTER_X + x, CENTER_Y + y, r + 2.55, -1.22, .93);
        g.stroke();
      }
      g.restore();
    }

    lockFlash(t) {
      const g = this.g;
      const age = t - LOCK_TIME;
      if (age < 0 || age >= .29) return;
      const strength = 1 - ease(age, 0, .29);
      g.save();
      g.globalAlpha = strength * .75;
      g.strokeStyle = '#adbeff';
      g.lineWidth = 1.8 * strength + .5;
      arc(g, CENTER_X, CENTER_Y, 147 + 8 * (1 - strength), -.7, 4.72);
      g.stroke();
      g.globalAlpha = strength * .20;
      const light = g.createRadialGradient(CENTER_X, CENTER_Y, 0, CENTER_X, CENTER_Y, 148);
      light.addColorStop(0, '#a4b9ff');
      light.addColorStop(.33, '#4567e878');
      light.addColorStop(1, '#4567e800');
      disc(g, CENTER_X, CENTER_Y, 152, light);
      g.restore();
    }

    ambientBirds(t, phase) {
      const g = this.g;
      const arrive = ease(t, LOCK_TIME + .15, FINALE_START);
      if (!arrive) return;
      g.save();
      for (const [x, y, size, tilt, drift] of [[79, 202, .43, -.33, 31], [138, 166, .34, -.25, 26]]) {
        const swing = 1 - Math.cos(phase * TURN);
        g.globalAlpha = arrive * .67;
        swallow(g, x + drift * swing, y - 7 * Math.sin(phase * TURN), size, tilt, .65, PAPER);
      }
      for (const [x, y, offset] of [[61,182,.2],[106,233,.34],[301,164,.7],[337,249,.45],[61,542,.1],[329,584,.82]]) {
        g.globalAlpha = arrive * (.16 + .34 * (.5 - .5 * Math.cos((phase + offset) * TURN)));
        disc(g, x, y, 1.25, '#b4c8ef');
      }
      g.restore();
    }

    revealLayer(bounds, paint, mask) {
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
      ink.save();
      ink.globalCompositeOperation = 'destination-in';
      ink.fillStyle = mask(ink);
      ink.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      ink.restore();
      g.save();
      g.resetTransform();
      g.drawImage(layer, 0, 0);
      g.restore();
    }

    draw(time, width, height, dpr = 1) {
      const g = this.g;
      const elapsed = Math.max(0, Math.min(time, DURATION));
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

      const t = elapsed < EDIT.at(-1)[0] ? shotTime(elapsed) : IRIS_OUT;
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
        this.revealLayer(bounds, () => this.nightShot(elapsed, bounds), ink => {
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
        this.nightShot(elapsed, bounds);
      }

      g.globalAlpha = ease(t, PAPER_IN, PAPER_OUT);
      g.fillStyle = this.grain;
      g.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
      g.globalAlpha = 1;
    }
  }

  globalThis.YueyueAtlas = { createScene: g => new Atlas(g), duration: DURATION, finaleStart: FINALE_START };
})();
