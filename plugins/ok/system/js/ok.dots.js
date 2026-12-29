// OK dots. The dot engine, the four studies and interference() are Jason's own work, copied unchanged
// from hey-dudes (dots/studio/public/motion.mjs and design.mjs, MIT). scatter() and mount() are new.
// Load with a <script> tag, or `import './ok.dots.js'`. Either way it sets globalThis.OKDots.
(() => {
function engine() {
  const { sin, cos, PI, min, max, exp, sqrt } = Math,
    tau = 2 * PI;
  const ease = (x) => {
    x = min(1, max(0, x));
    return x * x * x * (10 - 15 * x + 6 * x * x);
  };
  const clamp = (x) => min(1, max(0, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const gauss = (x, y) => exp(-x * x - y * y);
  // Profile contours, in a 200-unit-high local coordinate system.
  // Each station gives the back and front edges at the same elevation.
  const outline = [
    [0, 95, 95],
    [2, 79, 111],
    [7, 67, 123],
    [15, 56, 133],
    [25, 49, 139],
    [36, 44, 142],
    [46, 43, 143],
    [52, 43, 146],
    [57, 44, 144],
    [62, 44, 143],
    [69, 46, 148],
    [78, 50, 155],
    [80, 51, 155],
    [82, 52, 152],
    [84, 53, 145],
    [88, 56, 144],
    [91, 58, 147],
    [93, 60, 146],
    [95, 61, 142],
    [97, 62, 146],
    [100, 63, 145],
    [103, 64, 142],
    [108, 65, 143],
    [113, 66, 141],
    [116, 66, 136],
    [117, 66, 130],
    [118, 66, 116],
    [120, 66, 111],
    [128, 63, 109],
    [139, 57, 112],
    [149, 42, 122],
    [161, 21, 141],
    [174, 8, 155],
    [190, 2, 165],
    [200, 0, 170],
  ];
  const stations = Array.from({ length: 64 }, (_, j) => {
    const y = ((j + 0.5) * 200) / 64;
    const k = outline.findIndex((p) => p[0] >= y);
    const a = outline[k - 1],
      b = outline[k],
      f = (y - a[0]) / (b[0] - a[0]);
    const l = mix(a[1], b[1], f),
      r = mix(a[2], b[2], f);
    return { y, l, r, count: Math.round((r - l) / 2.82) };
  });
  const sites = [];
  for (const { y, l, r, count } of stations)
    for (let i = 0; i < count; i++) {
      const x = mix(l, r, (i + 0.36 + 0.26 * (sites.length % 2)) / count);
      const u = (x - l) / (r - l),
        z = sqrt(max(0, 4 * u * (1 - u)));
      const edge = sqrt(((x - 87) / 10) ** 2 + ((y - 74) / 16) ** 2);
      const hair = clamp((94 - 0.32 * y + 13 * sin(0.061 * y) - x) / 10);
      const light =
        0.23 +
        0.63 * (1 - u) +
        0.16 * z +
        0.27 * hair +
        0.26 * gauss((x - 123) / 11, (y - 58) / 5) +
        0.58 * gauss((x - 129) / 7, (y - 62) / 1.95) -
        0.36 * gauss((x - 124) / 12, (y - 74) / 8) +
        0.34 * gauss((x - 142) / 7, (y - 82) / 2.1) +
        0.45 * gauss((x - 138) / 10, (y - 95) / 1.8) -
        0.26 * gauss((x - 132) / 10, (y - 108) / 5) +
        0.26 * gauss((x - 89) / 5, (y - 77) / 8) -
        0.37 * exp(-((edge - 1) ** 2) / 0.06) +
        0.35 * gauss((x - 105) / 25, (y - 119) / 9) -
        0.2 * gauss((x - 99) / 9, (y - 141) / 24) +
        0.12 * sin(x * 0.17 + y * 0.31) * clamp((y - 146) / 12);
      sites.push([x, y, z, light]);
    }
  // Split one lattice into a pair of close, gently counter-rotating meshes.
  const cols = 96,
    rows = 48,
    N = cols * rows;
  const faces = Array.from({ length: N }, (_, i) => {
    const [x, y, z, light] = sites[Math.floor((i * sites.length) / N)];
    const s = sin(i * 753.12) * 0.55,
      t = cos(i * 713.44) * 0.56;
    return [
      (x - 87 + s) * 2.71,
      (y - 100 + t) * 2.71,
      z,
      clamp(light),
      Math.floor(((i + 1) * sites.length) / N) >
        Math.floor((i * sites.length) / N),
    ];
  });
  const roll = (frame, i) =>
    1 - ease((frame - i * 3) / 17) - ease((frame - 214 - i * 3) / 16);
  function points(key, frame, tilt = 0) {
    const f = ((frame % 240) + 240) % 240,
      t = (f * tau) / 240;
    const passage = key === 'passage',
      human = key === 'figure';
    const intoFace = human
      ? ease((f - 14) / 46) * (1 - ease((f - 162) / 61))
      : passage
        ? ease((f - 46) / 36) * (1 - ease((f - 124) / 36))
        : 0;
    const waves =
      human || key === 'sheets'
        ? 1
        : passage
          ? ease((f - 124) / 36) * (1 - ease((f - 190) / 50))
          : 0;
    const out = [];
    // The aperture folds and precesses in space. Dots on the far side narrow.
    const tiltX = 0.66 + 0.47 * sin(t + (passage ? -2.12 : 0.36)) + tilt * 0.16,
      ax = cos(tiltX),
      ay = sin(tiltX);
    const spin = t + 0.32 * sin(t) + tilt * 0.21,
      cs = cos(spin),
      ss = sin(spin);
    const twist = -0.42 + 0.15 * cos(t),
      c = cos(twist),
      s = sin(twist);
    for (let i = 0; i < N; i++) {
      const col = i % cols,
        row = (i - col) / cols;
      let x = 0,
        y = 0,
        r = 0;
      if (waves < 1 && intoFace < 1) {
        const a = (col * tau) / cols,
          b = (row * tau) / rows;
        const width = 73 + 16 * cos(3 * a - t) + 10 * sin(2 * a + t);
        const radius =
          165 +
          17 * sin(3 * a + t) +
          12 * cos(2 * a - 2 * t) +
          width * cos(b + 0.23 * sin(a + t));
        const height =
          width * 0.98 * sin(b + 0.23 * sin(a + t)) +
          52 * sin(2 * a + t) +
          10 * cos(3 * a - 2 * t);
        const u = radius * cos(a),
          v = radius * sin(a);
        const X = u * cs - v * ss,
          Y = v * cs + u * ss,
          Z = Y * ay + height * ax;
        const V = Y * ax - height * ay;
        const perspective = 1070 / (1130 - Z * 0.65);
        x = perspective * (X * c - V * s) * 0.92;
        y = perspective * (V * c + X * s) * 0.92;
        r =
          (1.04 + 2.15 * clamp((Z + 174) / 350) + 0.44 * cos(b)) * perspective;
      }
      if (waves > 0 && intoFace < 1) {
        const layer = row % 2 ? 1 : -1;
        const a = (col + 0.5) / cols - 0.5,
          b = (Math.floor(row / 2) + 0.5) / (rows / 2) - 0.5;
        const phase = a * 6.4 + t + layer * (0.2 + 0.21 * cos(t) + 0.42 * b);
        const v = phase + 0.66 * b + 0.34 * sin(t + a * 4);
        const X =
          a * 938 +
          25 * sin(t * 2 + b * 4 + layer * 0.35) +
          layer * (9 + 15 * sin(t)) * b;
        const Y =
          b * (289 + 33 * sin(phase + layer * 0.2)) +
          80 * sin(v) +
          31 * cos(2 * v + layer * 0.2) +
          layer * 6 * cos(t * 2 + a * 7) +
          tilt * 14 * a;
        x = mix(x, X, waves);
        y = mix(y, Y, waves);
        r = mix(
          r,
          2.35 + 1.05 * cos(v + b * 2 + 0.34 * layer) + 0.24 * sin(phase * 2),
          waves,
        );
      }
      if (intoFace > 0) {
        const [X, Y, z, d, visible] = faces[i];
        const arc = sin(PI * intoFace);
        x =
          mix(x, X + 10 * z * sin(t) + tilt * z * 9, intoFace) +
          arc * 32 * sin(0.11 * y + t);
        y =
          mix(y, Y + 3 * sin(2 * t + X * 0.009), intoFace) +
          arc * 22 * sin(0.07 * x - t);
        r = mix(r, visible ? 1.15 + d * 3.22 : 0, intoFace);
      }
      out.push([x, y, max(0, r)]);
    }
    return out;
  }
  return { points, roll };
}
  const studies = {
    'open-dot': {
      name: 'Open dot',
      still: 150,
      description:
        'A hollow volume turns slowly. The opening pinches and widens as the back surface moves through the front.',
      cue: 'Rotate an asymmetric open dot in depth. Keep the aperture visible and let the rear dots recede.',
    },
    figure: {
      name: 'Figure',
      still: 106,
      description:
        'Two rippling fields gather into a profile. Light comes from the spacing and weight of the dots.',
      cue: 'Let the dots gather into a human profile, hold the face in silence, then release it into two fields.',
    },
    sheets: {
      name: 'Overprint',
      still: 92,
      description:
        'Two dot grids roll over each other. Small differences in phase make a third, slower wave.',
      cue: 'Roll two moiré sheets past one another with a slight offset. Keep the edges soft through dot size alone.',
    },
    passage: {
      name: 'Passage',
      still: 102,
      description:
        'The open dot becomes a person, unfolds into two waves and returns to its original form.',
      cue: 'Start with Open dot. Resolve a profile at 2.8 seconds, fold it into Overprint at 5.3 and return to the opening at 8.',
    },
  };
  const tau = 2 * Math.PI;
  const ease = (x) => {
    x = Math.min(1, Math.max(0, x));
    return x * x * x * (10 - 15 * x + 6 * x * x);
  };
  function interference(frame, h) {
    const time = (((frame % 240) + 240) % 240) / 30,
      phase = (time * tau) / 8;
    const merge = ease((time - 1.82) / 2.32) * (1 - ease((time - 6) / 2));
    const sphere = ease((time - 3.02) / 1.23) * (1 - ease((time - 6) / 1.2));
    const tall = h === 1920,
      cy = tall ? 1074 : 849;
    const R = (tall ? 368 : 290) * (1 + 0.018 * Math.sin(phase * 4));
    const pts = [];
    for (let k = 0; k < 3; k++) {
      const side = k - 1;
      const wave = phase + (tau * k) / 3;
      const cx =
        540 +
        ((tall ? 255 : 275) * side +
          24 * Math.cos(wave) +
          46 * Math.sin(merge * Math.PI) * Math.sin(wave)) *
          (1 - merge);
      const y0 =
        cy +
        ((side ? -1 : 1) * (tall ? 162 : 115) + 21 * Math.sin(wave * 2)) *
          (1 - merge);
      const radius = (tall ? 189 : 149) * (1 - merge) + R * merge;
      const a =
        (side * 0.34 + Math.sin(phase * (k + 1) + k) * 0.25) * (1 - sphere) +
        (0.23 + 0.07 * Math.sin(phase * 2)) * sphere;
      const ca = Math.cos(a),
        sa = Math.sin(a);
      for (let j = -17; j <= 17; j++)
        for (let i = -17; i <= 17; i++) {
          const x = (i + side / 3) / 17.3,
            y = (j + side / 3) / 17.3;
          const dist = x * x + y * y;
          if (dist > 0.996) continue;
          const z = Math.sqrt(1 - dist);
          // Project equally spaced sites onto a curved surface while retaining the identity of each site.
          const curve = 1 + sphere * (0.42 * (1 - dist));
          const u = x * curve,
            v = y * curve + (0.2 * x * x - 0.1) * sphere * z;
          const size =
            (1 - sphere) *
              (2.85 +
                (tall ? 0.45 : 0) +
                1.9 * merge +
                0.6 * Math.cos(6 * x + wave)) +
            sphere *
              (1.35 + 3.55 * z + 0.85 * x + 0.65 * Math.sin(4 * y + phase * 4)) *
              (tall ? 1.18 : 1);
          pts.push([
            cx + radius * (u * ca - v * sa),
            y0 + radius * (v * ca + u * sa),
            Math.max(0.55, size),
          ]);
        }
    }
    return pts;
  }

  // Fine particles: snow, dust, sparks. The same seed always gives the same points.
  function scatter(seed, count, width, height) {
    let state = seed >>> 0;
    const next = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return Array.from({ length: count }, () => [next() * width, next() * height, 0.6 + 1.8 * next() ** 2]);
  }

  // Draws a study in the canvas's text colour. Plays only while it can be seen.
  function mount(canvas, { study = 'open-dot', frame, playing = true, interactive = false, color } = {}) {
    if (!Object.hasOwn(studies, study)) throw new Error('Unknown study: ' + study);
    const still = studies[study].still;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const context = canvas.getContext('2d');
    const dots = engine();
    let now = frame ?? (reduced.matches ? still : 0);
    let on = playing;
    let asked = false; // pressing Play is a request for motion, even when the system asks for less
    let seen = true;
    let last;
    let request = 0;
    let tilt = 0;
    let aim = 0;

    function draw() {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return;
      const density = Math.min(2, devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * density) || canvas.height !== Math.round(h * density)) {
        canvas.width = Math.round(w * density);
        canvas.height = Math.round(h * density);
      }
      const fit = Math.min(canvas.width / 1080, canvas.height / 800);
      const scale = fit * (study === 'open-dot' ? 1.43 : 1);
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = color ?? getComputedStyle(canvas).color;
      context.beginPath();
      for (const [x, y, r] of dots.points(study, now, tilt)) {
        if (r < 0.22) continue;
        const X = canvas.width / 2 + x * scale;
        const Y = canvas.height / 2 + y * scale;
        context.moveTo(X + r * scale, Y);
        context.arc(X, Y, r * scale, 0, tau);
      }
      context.fill();
    }
    const wanted = () => on && (asked || !reduced.matches);
    const live = () => wanted() && seen && !document.hidden;
    function tick(time) {
      request = 0;
      if (!live()) return (last = undefined);
      last ??= time;
      const steps = Math.floor((time - last) * 0.03);
      if (steps > 0) {
        now = (now + Math.min(steps, 6)) % 240;
        last = steps > 6 ? time : last + steps / 0.03;
        tilt += (aim - tilt) * 0.1;
        draw();
      }
      request = requestAnimationFrame(tick);
    }
    const wake = () => {
      if (!request && live()) request = requestAnimationFrame(tick);
    };

    new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      wake();
    }).observe(canvas);
    new ResizeObserver(draw).observe(canvas);
    document.addEventListener('visibilitychange', wake);
    reduced.addEventListener('change', () => {
      if (reduced.matches) now = still;
      draw();
      wake();
    });
    if (interactive) {
      addEventListener('pointermove', (e) => { aim = (2 * e.clientX) / innerWidth - 1; }, { passive: true });
      document.documentElement.addEventListener('pointerleave', () => { aim = 0; });
    }
    draw();
    wake();
    return {
      play() { on = asked = true; wake(); },
      pause() { on = false; },
      seek(value) { now = ((value % 240) + 240) % 240; draw(); },
      get frame() { return now; },
      get playing() { return wanted(); },
    };
  }

  globalThis.OKDots = { engine, studies, interference, scatter, mount };
})();
