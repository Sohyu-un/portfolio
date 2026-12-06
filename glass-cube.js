(() => {
  const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
  const softCanvas = document.createElement('canvas'), softCtx = softCanvas.getContext('2d');
  const l1 = document.getElementById('l1'), l2 = document.getElementById('l2');
  const hero = document.getElementById('hero'), stage = cv.closest('.stage');
  const copy = stage.querySelector('.copy');
  const mobile = matchMedia('(max-width: 768px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, DPR = 1, sceneTop = 0;
  const fadeSteps = 64;
  const strokeGradients = new Map();

  function buildStrokeGradients(viewportHeight) {
    const x = W / 2, y = viewportHeight / 2 - sceneTop;
    const radius = Math.hypot(W, viewportHeight) / 2;
    // Cache the assembly blend so the same gradients serve both stroke passes.
    for (const rgb of ['240,241,234', '99,133,245']) {
      const gradients = Array.from({ length: fadeSteps }, (_, i) => {
        const strength = (i + 1) / fadeSteps;
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `rgb(${rgb})`);
        for (let stop = 0; stop <= 12; stop++) {
          const u = stop / 12;
          const faded = 1 - .8 * strength * u*u*(3 - 2*u);
          gradient.addColorStop(.35 + .60*u, `rgba(${rgb},${faded})`);
        }
        return gradient;
      });
      strokeGradients.set(rgb, gradients);
    }
  }

  function size() {
    DPR = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth;
    const viewportHeight = cv.clientHeight;
    // Keep the mobile composition below the copy on the full-height canvas.
    sceneTop = mobile.matches ? Math.min(viewportHeight - 1, copy.offsetTop + copy.offsetHeight) : 0;
    H = viewportHeight - sceneTop;
    cv.width = W * DPR;
    cv.height = viewportHeight * DPR;
    softCanvas.width = cv.width;
    softCanvas.height = cv.height;
    buildStrokeGradients(viewportHeight);
  }

  // ---------- math ----------
  const I = () => [[1,0,0],[0,1,0],[0,0,1]];
  const mul = (A,B) => A.map((r,i) => [0,1,2].map(j => r[0]*B[0][j] + r[1]*B[1][j] + r[2]*B[2][j]));
  const mv = (A,v) => [0,1,2].map(i => A[i][0]*v[0] + A[i][1]*v[1] + A[i][2]*v[2]);
  const T = A => [0,1,2].map(i => [A[0][i], A[1][i], A[2][i]]);
  function axisRot(ax, a) { const c = Math.cos(a), s = Math.sin(a);
    if (ax === 0) return [[1,0,0],[0,c,-s],[0,s,c]]; if (ax === 1) return [[c,0,s],[0,1,0],[-s,0,c]]; return [[c,-s,0],[s,c,0],[0,0,1]]; }
  function aa(u, a) { const [x,y,z] = u, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    return [[t*x*x+c, t*x*y-s*z, t*x*z+s*y],[t*x*y+s*z, t*y*y+c, t*y*z-s*x],[t*x*z-s*y, t*y*z+s*x, t*z*z+c]]; }
  function toAA(R) { const tr = R[0][0]+R[1][1]+R[2][2]; const a = Math.acos(Math.max(-1, Math.min(1, (tr-1)/2)));
    if (a < 1e-5) return [[1,0,0], 0];
    let u = [R[2][1]-R[1][2], R[0][2]-R[2][0], R[1][0]-R[0][1]]; let n = Math.hypot(...u);
    if (n < 1e-5) { // ~180°
      const xx = Math.sqrt(Math.max(0,(R[0][0]+1)/2)), yy = Math.sqrt(Math.max(0,(R[1][1]+1)/2)), zz = Math.sqrt(Math.max(0,(R[2][2]+1)/2));
      u = [xx, Math.sign(R[0][1]||1)*yy, Math.sign(R[0][2]||1)*zz]; n = Math.hypot(...u); }
    return [u.map(v => v/n), a]; }
  const slerpR = (A, B, t) => { const [u, a] = toAA(mul(B, T(A))); return mul(aa(u, a*t), A); };
  const ease = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2;
  const clamp = (v,a=0,b=1) => Math.max(a, Math.min(b, v));
  const random = s => () => (s = (s*16807) % 2147483647) / 2147483647;
  const rnd = random(42);

  // ---------- camera ----------
  const eye = [11*2.6, 9*2.6, 8.5*2.6], up = [0,0,1];
  const cameraDistance = Math.hypot(...eye);
  const sub = (a,b) => a.map((v,i)=>v-b[i]), dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const nrm = a => { const n = Math.hypot(...a); return a.map(v=>v/n); };
  const fwd = nrm(sub([0,0,0], eye)), rgt = nrm(cross(fwd, up)), upv = cross(rgt, fwd);
  let CX, CY, F;
  function setView() {
    CX = W/2;
    CY = H * .68;
    F = Math.min(W, H) * 1.7 * 2.6 * (mobile.matches ? 1 : .88);
    if (!mobile.matches) {
      // Bound the projected height of any corner, including during the turns.
      const reach = Math.sqrt(3) * (1 + A/2) + .25;
      const clearance = CY - copy.offsetTop - copy.offsetHeight - 20;
      if (clearance > 0) F = Math.min(F, clearance * (cameraDistance - reach) / reach);
    }
  }
  function proj(p) { const d = sub(p, eye); const z = dot(d, fwd); return [CX + dot(d, rgt)*F/z, CY - dot(d, upv)*F/z, z]; }

  // ---------- cube model ----------
  const A = 0.9;                       // cubie edge (gap between cubies)
    const cubies = [];
  for (let x=-1;x<=1;x++) for (let y=-1;y<=1;y++) for (let z=-1;z<=1;z++)
    cubies.push({ home:[x,y,z], blue: false, top: z === 1, g:[x,y,z], R:I(), dots: null });
  // constellation dots inside a few cubies
  cubies.forEach(c => { if (c.blue || rnd() < .22) { c.dots = Array.from({length: 16}, () => [rnd()-.5, rnd()-.5, rnd()-.5].map(v => v*A*.8)); } });

  // solving moves (axis, layer, quarter turns). Scramble = inverse, applied in reverse.
  const MOVES = [[0, 1, 1], [1, 1, -1]];
  function applyMove(state, [ax, layer, q], frac = 1) {
    const Rm = axisRot(ax, q * Math.PI/2 * frac);
    return state.map(s => s.g[ax] === layer || Math.round(s.g[ax]) === layer ? { g: mv(Rm, s.g), R: mul(Rm, s.R) } : s);
  }
  const snap = st => st.map(s => ({ g: s.g.map(Math.round), R: s.R.map(r => r.map(Math.round)) }));
  let scr = cubies.map(c => ({ g: c.home.slice(), R: I() }));
  for (let i = MOVES.length-1; i >= 0; i--) { const [a,l,q] = MOVES[i]; scr = snap(applyMove(scr, [a,l,-q])); }
  // keyframes after each solving move
  const keys = [scr]; MOVES.forEach(m => keys.push(snap(applyMove(keys[keys.length-1], m))));

  // scattered state: random world positions spread around the screen, random orientation
  // screen point (+ depth) -> world position
  function unproj(sx, sy, z) { return [0,1,2].map(i => eye[i] + fwd[i]*z + rgt[i]*(sx-CX)*z/F + upv[i]*(CY-sy)*z/F); }
  const LAYOUT = [
    { x: .93,  y: .86, s: .40 },
    { x: .06,  y: .24, s: .26 },
    { x: .618, y: .50, s: .14 },
    { x: .24,  y: .62, s: .13 },
    { x: .40,  y: .80, s: .11 },
    { x: .85,  y: .20, s: .08 },
    { x: .382, y: .50, s: .07 },
    { x: .74,  y: .66, s: .075 },
  ];

  // Shuffle a copy so each piece keeps its index in the solving keyframes.
  const scattered = cubies.slice();
  const layoutRandom = random(27);
  for (let i = scattered.length - 1; i > 0; i--) {
    const j = Math.floor(layoutRandom() * (i + 1));
    [scattered[i], scattered[j]] = [scattered[j], scattered[i]];
  }

  const tilt = degrees => (layoutRandom() * 2 - 1) * degrees * Math.PI / 180;
  cubies.forEach(c => {
    c.sR = mul(axisRot(2, tilt(40)), mul(axisRot(0, tilt(25)), axisRot(1, tilt(25))));
    c.delay = rnd();
    c.ph = rnd() * 6.28;
  });
  LAYOUT.forEach(({ s }, i) => {
    const c = scattered[i];
    c.layoutSize = s;
    c.delay *= .25;
  });
  const background = [1.3, 1.6, 2, 2.4, 2.9].map((depth, i) => {
    const c = scattered[LAYOUT.length + i];
    c.delay = .25 + rnd() * .20;
    return { c, z: cameraDistance * depth };
  });
  const deep = scattered.slice(LAYOUT.length + background.length).map(c => {
    c.startsHidden = true;
    c.delay = .45 + rnd() * .40;
    return { c, x: .3 + rnd() * .4, y: .45 + rnd() * .4, z: cameraDistance * (5 + rnd() * 2) };
  });
  const headline = [...stage.querySelectorAll('.hi, .l')];

  function initScatter() {
    setView();
    const D = cameraDistance;
    const base = (A * F / D) * .7 / H;
    const canvas = cv.getBoundingClientRect();
    const textBounds = headline.map(line => {
      const range = document.createRange();
      range.selectNodeContents(line);
      return range.getBoundingClientRect();
    });
    const layoutBounds = [];

    LAYOUT.forEach(({ x, y, s }, i) => {
      const c = scattered[i];
      const sx = x * W, z = D * base / s;
      let sy = y * H;
      c.scatterBlur = s < .06 ? 1.5 : 0;
      c.scatterOpacity = s < .06 ? .5 : .8;

      // Check all eight corners at the loose scale, allowing for blur and wobble.
      const corners = FACES.slice(0, 2).flatMap(([, vertices]) =>
        vertices.map(v => mv(c.sR, v.map(axis => axis * A * .7 / 2)))
      );
      const padding = 3 * (s >= .2 ? 6 : c.scatterBlur) + s * H * .14 + 8;
      for (const text of textBounds) {
        const center = unproj(sx, sy, z);
        const points = corners.map(v => proj(v.map((axis, j) => axis + center[j])));
        const xs = points.map(p => p[0] + canvas.left);
        const ys = points.map(p => p[1] + canvas.top + sceneTop);
        if (Math.max(...xs) + padding >= text.left && Math.min(...xs) - padding <= text.right &&
            Math.max(...ys) + padding >= text.top && Math.min(...ys) - padding <= text.bottom) {
          sy += (text.bottom - Math.min(...ys) + padding) * Math.max(...points.map(p => p[2])) / z;
        }
      }
      c.sp = unproj(sx, sy, z);
      const points = corners.map(v => proj(v.map((axis, j) => axis + c.sp[j])));
      layoutBounds.push({
        left: Math.min(...points.map(p => p[0])),
        right: Math.max(...points.map(p => p[0])),
        top: Math.min(...points.map(p => p[1])),
        bottom: Math.max(...points.map(p => p[1])),
      });
    });

    const centers = scattered.slice(0, LAYOUT.length).map(c => proj(c.sp));
    const positionRandom = random(73);
    const spacing = (.09 * W)**2;
    background.forEach(({ c, z }) => {
      const padding = A * F / z + 4;
      let point = [W / 2, .95 * H];
      let bestGap = -1;
      for (let attempt = 0; attempt < 50; attempt++) {
        const x = (.08 + positionRandom() * .84) * W;
        const y = (.34 + positionRandom() * .61) * H;
        const screenX = x + canvas.left;
        const screenY = y + canvas.top + sceneTop;
        if (textBounds.some(text => screenX + padding >= text.left && screenX - padding <= text.right &&
                                    screenY + padding >= text.top && screenY - padding <= text.bottom)) continue;
        if (layoutBounds.some(box => x + padding >= box.left && x - padding <= box.right &&
                                     y + padding >= box.top && y - padding <= box.bottom)) continue;

        const gap = Math.min(...centers.map(([cx, cy]) => (x - cx)**2 + (y - cy)**2));
        if (gap > bestGap) {
          point = [x, y];
          bestGap = gap;
        }
        if (gap >= spacing) break;
      }
      centers.push(point);
      c.sp = unproj(...point, z);
      c.scatterBlur = 0;
      c.scatterOpacity = .8;
    });

    deep.forEach(({ c, x, y, z }) => {
      c.sp = unproj(W * x, H * y, z);
      c.scatterBlur = 0;
      c.scatterOpacity = 1;
    });
  }

  // ---------- draw ----------
  const FACES = [[[1,0,0],[[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]]], [[-1,0,0],[[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]]],
                 [[0,1,0],[[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]]], [[0,-1,0],[[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]]],
                 [[0,0,1],[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]], [[0,0,-1],[[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]]];
  function drawCubie({ c, pos, R, a: alpha, sc: scale = 1, grid, blur, t = 1, visibility = 1, z }, inversePose, zMid) {
    const loose = 1 - t;
    const near = c.layoutSize >= .2 ? loose : 0;
    const effectiveFar = (c.layoutSize ?? 0) < .1 ? clamp((z - zMid) / (zMid * .9)) * loose : 0;
    if (near > 0) {
      softCtx.setTransform(DPR,0,0,DPR,0,0);
      softCtx.clearRect(0,0,W,H + sceneTop);
      softCtx.translate(0, sceneTop);
    }
    const paint = near > 0 ? softCtx : ctx;
    const s = A/2 * scale, center = proj(pos);
    const edgeAlpha = alpha * (1 - .65*effectiveFar);
    const edgeWidth = 1.2 * (1 - .4*effectiveFar) * (1 - .15*near);
    const glowAlpha = alpha * (1 - .85*effectiveFar) * (1 - .7*near);
    const faceAlpha = alpha * (1 - .5*effectiveFar);
    const gradientAlpha = faceAlpha * (1 - .4*near);
    const edgeFilter = blur ? `blur(${blur * DPR}px)` : 'none';
    // Preserve the loose pieces' shading while using a solid base to occlude distant pieces.
    const shade = .94 * gradientAlpha;
    const baseFill = grid
      ? `rgba(34,36,35,${shade})`
      : `rgba(${25 + 9*shade},${27 + 9*shade},${26 + 9*shade},${(.94 + .06*loose)*visibility})`;
    const faces = FACES.map(([n, vs]) => {
      const wn = mv(R, n), pts = vs.map(v => proj(mv(R, v.map(k => k*s)).map((q,i) => q + pos[i])));
      const facing = dot(wn, nrm(sub(eye, pos))) > 0;
      const inner = grid && grid.every(v => Math.abs(v - Math.round(v)) < 1e-3) &&
        mv(inversePose, wn).every((v,i) => Math.abs(Math.round(grid[i] + v)) <= 1);
      return { pts, facing, z: pts.reduce((a,p)=>a+p[2],0)/4, wn, inner, blue: false };
    }).filter(f => !f.inner).sort((a,b) => b.z - a.z);
    const rgb = c.blue ? '99,133,245' : '240,241,234';
    const fadeIndex = Math.round(loose * fadeSteps) - 1;
    const path = pts => { paint.beginPath(); pts.forEach((p,i) => i ? paint.lineTo(p[0],p[1]) : paint.moveTo(p[0],p[1])); paint.closePath(); };
    paint.filter = edgeFilter;
    // soft glow behind blue cubies
    if (c.blue) { const r = F*A/center[2]*1.3; const g = paint.createRadialGradient(center[0],center[1],0,center[0],center[1],r);
      g.addColorStop(0, `rgba(99,133,245,${.28*glowAlpha})`); g.addColorStop(1, 'rgba(99,133,245,0)'); paint.fillStyle = g; paint.fillRect(center[0]-r, center[1]-r, r*2, r*2); }
    // front faces: frosted, with a soft gradient + glowing edge; the top layer carries one blue face
    faces.filter(f => f.facing).forEach(f => {
      const rgb = f.blue ? '99,133,245' : '240,241,234';
      const light = clamp(.35 + .65*dot(f.wn, nrm([.4,.3,1])), .2, 1);
      const [a, b] = [f.pts[0], f.pts[2]];
      if (f.blue) { const cx = (a[0]+b[0])/2, cy = (a[1]+b[1])/2, r = Math.hypot(b[0]-a[0], b[1]-a[1])*1.1;
        const gl = paint.createRadialGradient(cx,cy,0,cx,cy,r); gl.addColorStop(0, `rgba(99,133,245,${.22*glowAlpha})`); gl.addColorStop(1, 'rgba(99,133,245,0)');
        paint.fillStyle = gl; paint.fillRect(cx-r, cy-r, r*2, r*2); }
      const g = paint.createLinearGradient(a[0], a[1], b[0], b[1]);
      g.addColorStop(0, `rgba(${rgb},${(f.blue?.55:.16)*light*gradientAlpha})`); g.addColorStop(1, `rgba(${rgb},${(f.blue?.25:.02)*light*gradientAlpha})`);
      paint.filter = 'none';
      path(f.pts); paint.fillStyle = baseFill; paint.fill();
      paint.fillStyle = g; paint.fill();
      paint.filter = edgeFilter;
      const gradient = strokeGradients.get(rgb)[fadeIndex];
      strokeEdge(paint, rgb, gradient, (f.blue?.18:.10)*glowAlpha, 6);
      const lineOpacity = (f.blue?.95:.75)*edgeAlpha*(1 - near) + .6*near;
      strokeEdge(paint, rgb, gradient, lineOpacity, edgeWidth);
    });
    paint.filter = 'none';
    if (near > 0) {
      ctx.filter = `blur(${2 * near * DPR}px)`;
      ctx.drawImage(softCanvas, 0, -sceneTop, W, H + sceneTop);
      ctx.filter = 'none';
    }
  }

  function strokeEdge(paint, rgb, gradient, opacity, width) {
    if (opacity === 0) return;
    paint.strokeStyle = gradient ?? `rgba(${rgb},${opacity})`;
    paint.globalAlpha = gradient ? opacity : 1;
    paint.lineWidth = width;
    paint.stroke();
    paint.globalAlpha = 1;
  }

  function drawShadow(rotation, lift, assembled, landed) {
    const floor = lift - (1 + A/2) * rotation[2].reduce((sum, v) => sum + Math.abs(v), 0);
    const [x, y, z] = proj([0, 0, floor - .10]);
    const radius = F / z * (2.3 - .55*assembled - .20*landed);
    const opacity = assembled * (.17 + .10*landed);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, .24);
    const shadow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    shadow.addColorStop(0, `rgba(0,0,0,${opacity})`);
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(-radius, -radius, 2*radius, 2*radius);
    ctx.restore();
  }

  // ---------- timeline (0..1 from scroll) ----------
  const flat = I();
  const corner = mul(axisRot(2, .35), aa([Math.SQRT1_2, -Math.SQRT1_2, 0], Math.acos(1/Math.sqrt(3))));
  let prog = 0;

  function poseAt(p) {
    const settle = clamp((p - .82) / .10);
    const back = settle - 1;
    const t = 1 + 2.4*back**3 + 1.4*back**2;
    const rotation = settle === 0 ? corner : settle === 1 ? flat : slerpR(corner, flat, t);
    return { rotation, lift: .25 * (1 - t), settle };
  }

  function stateAt(p, time, rotation, lift, assemble) {
    const twist = clamp((p - .56) / .24);              // 0.56 – 0.80 : two quick turns
    let st = keys[0];
    if (twist > 0) {
      const n = MOVES.length, f = twist * n, i = Math.min(n-1, Math.floor(f)), local = ease(clamp((f - i) / .7));
      st = applyMove(keys[i], MOVES[i], local);
      if (twist >= 1) st = keys[n];
    }
    return cubies.map((c, k) => {
      const t = ease(clamp((assemble - c.delay*.55) / .45));
      const target = st[k];
      const targetPos = mv(rotation, target.g);
      targetPos[2] += lift;
      const targetRotation = mul(rotation, target.R);
      if (t >= 1) return { c, pos: targetPos, R: targetRotation, a: 1, grid: target.g };
      const bob = Math.sin(time*.0009 + c.ph) * .08 * (1 - t);
      const pos = c.sp.map((v,i) => v + (targetPos[i] - v)*t + (i===2 ? bob : 0));
      const wob = (1-t) * .07;
      const R = slerpR(mul(axisRot(0, wob*Math.sin(time*.0013 + c.ph)), mul(axisRot(1, wob*Math.cos(time*.0011 + c.ph*1.7)), c.sR)), targetRotation, t);
      const visibility = c.startsHidden ? clamp(t / .4) : 1;
      return {
        c, pos, R,
        a: (c.scatterOpacity + (1 - c.scatterOpacity)*t) * visibility,
        sc: .7 + .3*t,
        blur: c.scatterBlur*(1 - t),
        t,
        visibility,
      };
    });
  }
  function frame(time) {
    const p = prog;
    ctx.setTransform(DPR,0,0,DPR,0,0);
    ctx.clearRect(0,0,W,H + sceneTop);
    ctx.translate(0, sceneTop);
    const assemble = clamp((p - .08) / .42);
    const { rotation, lift, settle } = poseAt(p);
    const inversePose = T(rotation);
    if (assemble > 0) drawShadow(rotation, lift, ease(assemble), settle);

    const items = stateAt(p, reduce ? 0 : time, rotation, lift, assemble).map(it => ({...it, z: proj(it.pos)[2]}));
    const zMid = proj([0,0,0])[2];
    items.sort((a,b) => b.z - a.z).forEach(it => {
      if (it.visibility === 0) return;
      drawCubie(it, inversePose, zMid);
    });

    const flash = Math.sin(Math.PI * clamp((p - .88) / .09));
    if (flash > 0 && p < .97) {
      const [cx, cy, z] = proj([0,0,lift]), r = F*3.2/z;
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r*1.3);
      g.addColorStop(0, `rgba(99,133,245,${.12*flash})`);
      g.addColorStop(.5, `rgba(99,133,245,${.04*flash})`);
      g.addColorStop(1, 'rgba(99,133,245,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx-r*1.3, cy-r*1.3, r*2.6, r*2.6);
      ctx.globalCompositeOperation = 'source-over';
    }
    const swap = p > .54; l1.classList.toggle('dim', swap); l2.classList.toggle('on', swap);
    if (!reduce) requestAnimationFrame(frame);
  }
  function onScroll() {
    prog = clamp(-hero.getBoundingClientRect().top / (hero.offsetHeight - stage.offsetHeight));
  }
  size();
  initScatter();
  if (reduce) {
    prog = 1;
    frame(0);
  } else {
    addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    requestAnimationFrame(frame);
  }

  const observer = new ResizeObserver(() => {
    size();
    initScatter();
    if (reduce) frame(0);
    else onScroll();
  });
  observer.observe(cv);
  observer.observe(copy);
  document.fonts.ready.then(initScatter);

  const header = document.querySelector('.site-header');
  const heroObserver = new IntersectionObserver(([entry]) => {
    header.classList.toggle('is-over-hero', entry.isIntersecting);
  });
  heroObserver.observe(hero);
})();
