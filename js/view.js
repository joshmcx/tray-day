// All the 3D drawing. It reads the run and never changes it.
{
  const T = TD.T;
  // Each hill is a five-colour snow, a five-band sky and a few mountain colours.
  // snow runs from the steep downhill you want to land on, to the climb that costs you speed.
  // The colour follows the steepness: the brightest band is the steepest downhill, plum is a climb.
  const LOOKS = [
    { sky: ['#1f6f78', '#4f9088', '#a9b98a', '#f3c877', '#f9b352'], snow: ['#fff1cf', '#fdcea2', '#e78981', '#a25987', '#84406f'], sun: '#fff1d2', peak: '#c4523f', dark: '#8a2c43', near: '#6b2f52', cap: '#fff1d2', tree: '#1d5560', fog: '#8e4e7c', shade: '#5a1a3e' },
    { sky: ['#23707f', '#4c98a0', '#8cc0b6', '#cfdcbd', '#f4e6bd'], snow: ['#fff6dd', '#fbdfae', '#a9cfc2', '#5c9aa3', '#3c7486'], sun: '#fff6dd', peak: '#5b98a0', dark: '#2f6474', near: '#34667a', cap: '#fff6dd', tree: '#c4523f', fog: '#6ba3a9', shade: '#1d4a5c' },
    { sky: ['#1b1838', '#2b2450', '#453469', '#6b4680', '#96598c'], snow: ['#fbe3c4', '#e3b0a8', '#a9739b', '#5f4a86', '#41366c'], sun: '#fff1d2', peak: '#5a3a72', dark: '#33254f', near: '#2f2450', cap: '#e8cdbf', tree: '#17394a', fog: '#4f3f78', shade: '#1f1740' }
  ];
  const MOON = { sky: ['#0e0b1a', '#15112a', '#1f1839', '#2c2149', '#3d2c58'], snow: ['#f7ecd2', '#d8c8b8', '#9f909f', '#655a78', '#443b5c'], sun: '#3f9a98', peak: '#4b3f66', dark: '#2c2342', near: '#292140', cap: '#cbbcb0', tree: '#6d5f78', fog: '#4a4064', shade: '#1b1430' };
  const COLS = [-420, -190, -95, -66, -46, -32, -23, -17, -13, -10.2, -6.8, -3.4, 0, 3.4, 6.8, 10.2, 13, 17, 23, 32, 46, 66, 95, 190, 420];
  const ROWS = 124, STEP = 5;

  const NIGHT = new THREE.Color('#0d1f33');
  // Shared by every material: the colour far things fade into, in steps like printed layers.
  const FOG = { value: new THREE.Color() };
  const VERT = head => `${head} varying vec3 vN, vW; varying float vD;
    void main() {
      mat4 m = modelMatrix;
      #ifdef USE_INSTANCING
        m = m * instanceMatrix;
      #endif
      vec4 w = m * vec4(position, 1.); vec4 v = viewMatrix * w; mat3 k = mat3(m);
      vN = k * (normal / vec3(dot(k[0], k[0]), dot(k[1], k[1]), dot(k[2], k[2])));
      vW = w.xyz; vD = -v.z; gl_Position = projectionMatrix * v; EXTRA
    }`;
  const FADE = `uniform vec3 fog; varying vec3 vN, vW; varying float vD;
    vec3 fade(vec3 c) { return mix(c, fog, floor(clamp((vD - 230.) / 330., 0., 1.) * 5.) / 5. * .85); }
    float edge(float at, float v) { float w = fwidth(v) * .75 + 1e-5; return smoothstep(at - w, at + w, v); }`;
  const ink = (c, o = {}) => {
    const m = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(c) }, fog: FOG }, side: o.side || THREE.FrontSide,
      vertexShader: VERT('').replace('EXTRA', ''),
      fragmentShader: FADE + `uniform vec3 c;
        void main() {
          vec3 n = normalize(${o.flatShading === false ? 'gl_FrontFacing ? vN : -vN' : 'cross(dFdx(vW), dFdy(vW))'});
          vec3 k = mix(c * vec3(.62, .47, .6), c, edge(.12, dot(n, vec3(.48, .76, .43))));
          k = mix(k, k * .72 + vec3(.28, .24, .15), edge(.8, dot(n, vec3(-.55, .8, -.23))));
          gl_FragColor = vec4(fade(k), 1.);
        }`
    });
    m.color = m.uniforms.c.value; m.extensions = { derivatives: true };
    return m;
  };
  // Snow in flat bands. ex = distance along, distance across, how steep.
  const snowInk = () => {
    const m = new THREE.ShaderMaterial({
      uniforms: { fog: FOG, snow: { value: [0, 1, 2, 3, 4].map(() => new THREE.Color()) }, good: { value: .19 } },
      vertexShader: VERT('attribute vec3 ex; varying vec3 vE;').replace('EXTRA', 'vE = ex;'),
      fragmentShader: FADE + `uniform vec3 snow[5]; uniform float good; varying vec3 vE;
        void main() {
          float off = edge(10.1 + .35 * sin(vE.x * .13) + .2 * sin(vE.x * .37), abs(vE.y));
          float d = -vE.z + (.006 + .03 * off) * (sin(vE.y * .55 + vE.x * .05) + .6 * sin(vE.y * 1.3 - vE.x * .03));
          vec3 k = mix(snow[4], snow[3], edge(-.13, d));
          k = mix(k, snow[2], edge(0., d)); k = mix(k, snow[1], edge(good * .55, d)); k = mix(k, snow[0], edge(good, d));
          k *= mix(vec3(1.), vec3(.93, .87, .92), off);
          gl_FragColor = vec4(fade(k), 1.);
        }`
    });
    m.extensions = { derivatives: true };
    return m;
  };
  let gl, scene, cam, sun, terrain, course, courseGroup, far, rider, band, trail, spray, flakes, flag, posts, night, rings, pools = {};
  const O = () => new THREE.Object3D();
  const tmp = O(), colour = new THREE.Color();
  const mat = ink;
  const mesh = (g, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o;
  };

  // Many copies of one shape, refilled every frame.
  const pool = (name, geo, material, max) => {
    const p = new THREE.InstancedMesh(geo, material, max);
    p.frustumCulled = false; p.count = 0; scene.add(p); pools[name] = p;
  };
  const put = (name, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) => {
    const p = pools[name];
    if (p.count >= p.instanceMatrix.count) return;
    tmp.position.set(x, y, z); tmp.scale.set(sx, sy, sz); tmp.rotation.set(rx, ry, rz); tmp.updateMatrix();
    p.setMatrixAt(p.count++, tmp.matrix);
  };

  // A flat strip laid on the snow: ramps, pads, lines and the trail.
  const strip = (s0, s1, x, half, lift, material, height = () => 0, solid = false) => {
    const n = Math.max(2, Math.ceil((s1 - s0) / 1)), pos = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const s = s0 + (s1 - s0) * i / n, cx = course.bend(s) + x, y = course.hill(s) + lift, h = height((s - s0) / (s1 - s0));
      pos.push(cx - half, y + h, -s, cx + half, y + h, -s, cx - half - .15, y - .3, -s, cx + half + .15, y - .3, -s);
      if (i < n) {
        const a = i * 4, b = a + 4;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
        if (solid) idx.push(a + 2, a, b + 2, a, b, b + 2, a + 1, a + 3, b + 1, a + 3, b + 3, b + 1);
      }
    }
    if (solid) { const e = n * 4; idx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, material); courseGroup.add(m); return m;
  };

  const label = (text, bg, fg) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, 256, 96);
    x.fillStyle = fg; x.font = '74px "League Gothic", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 128, 52, 236);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) });
  };

  // Our rider: a capybara. Big simple shapes, so it still reads when it is small and fast.
  const makeRider = () => {
    const ball = new THREE.SphereGeometry(1, 20, 14), smooth = { flatShading: false };
    const fur = mat('#b4512f', smooth), dark = mat('#4a1f3d', smooth), wool = mat('#f7b733', smooth), cream = mat('#fff1d2', smooth);
    const black = new THREE.MeshBasicMaterial({ color: '#2a0f26' }), glint = new THREE.MeshBasicMaterial({ color: '#fff1d2' });
    const g = new THREE.Group(), tray = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group();
    const turned = (o, x, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
    body.add(turned(mesh(ball, fur, 0, .76, .28, .68, .64, .9), -.12), mesh(ball, fur, 0, .9, -.32, .62, .64, .58));
    for (const s of [-1, 1]) {
      body.add(mesh(ball, fur, s * .54, .36, .52, .3, .32, .46), mesh(ball, dark, s * .62, .2, .92, .2, .14, .26),
        turned(mesh(ball, fur, s * .48, .5, -.7, .18, .37, .21), -.6, 0, s * .15), mesh(ball, dark, s * .54, .24, -.94, .18, .13, .21));
    }
    head.position.set(0, 1.52, -.5);
    const snout = new THREE.SphereGeometry(1, 18, 12), p = snout.attributes.position; // a ball squared off towards a box
    for (let i = 0; i < p.count; i++) { const q = v => Math.sign(v) * Math.abs(v) ** .55; p.setXYZ(i, q(p.getX(i)), q(p.getY(i)), q(p.getZ(i))); }
    snout.computeVertexNormals();
    head.add(mesh(ball, fur, 0, .05, .03, .47, .45, .49), mesh(snout, fur, 0, -.06, -.42, .29, .25, .36), mesh(snout, dark, 0, .06, -.77, .2, .11, .05));
    for (const s of [-1, 1]) head.add(mesh(ball, dark, s * .41, .36, .2, .12, .15, .08), mesh(ball, black, s * .385, .12, -.27, .08, .1, .09), mesh(ball, glint, s * .44, .16, -.32, .026, .03, .026));
    const hat = turned(mesh(new THREE.SphereGeometry(1, 20, 10, 0, 7, 0, Math.PI / 2), wool, 0, .27, .06, .48, .45, .5), .12);
    head.add(hat, turned(mesh(new THREE.TorusGeometry(1, .24, 10, 22), cream, 0, .29, .06, .44, .45, .4), Math.PI / 2 + .12), mesh(ball, cream, 0, .78, .11, .17, .17, .17));
    body.add(turned(mesh(new THREE.TorusGeometry(1, .28, 10, 22), wool, 0, 1.24, -.4, .44, .52, .5), Math.PI / 2 - .3));
    // Scarf: two tails that stream behind
    const scarf = new THREE.Group(); scarf.position.set(-.3, 1.28, -.25); body.add(scarf);
    for (const [len, up, w] of [[1.5, .42, .17], [1.15, .05, .14]]) {
      const pos = [], idx = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, y = t * up + Math.sin(t * 7 + up * 5) * .09 * (.4 + t), ww = w * (1 + .4 * t); pos.push(-t * len * .62, y - ww, t * len * .8, -t * len * .62, y + ww, t * len * .8); if (i < 12) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setIndex(idx); s.computeVertexNormals();
      scarf.add(new THREE.Mesh(s, mat('#f7b733', { side: THREE.DoubleSide })));
    }
    const pack = new THREE.Group(); pack.position.set(0, .85, .95); body.add(pack);
    const flame = new THREE.Group();
    const cone = (c, r, l) => turned(mesh(new THREE.ConeGeometry(r, l, 8), new THREE.MeshBasicMaterial({ color: c }), 0, 0, l / 2), Math.PI / 2);
    flame.add(cone('#d9402f', .38, 1.9), cone('#f7b733', .27, 2), cone('#fff1d2', .15, 2.05)); flame.position.set(0, .75, 1.15); body.add(flame);
    body.add(head); g.add(tray, body);
    Object.assign(g.userData, { tray, body, head, scarf, pack, flame });
    return g;
  };

  // One simple shape per sled type. The rider faces -z. Returns how high the rider sits.
  const box = () => new THREE.BoxGeometry(1, 1, 1), tube = (r, h, n = 10) => new THREE.CylinderGeometry(r, r, h, n);
  const SLEDS = [
    g => { // Lunch tray
      const m = mat('#1f7f86'); g.add(mesh(box(), m, 0, .12, 0, 1.7, .12, 2.3));
      for (const s of [-1, 1]) {
        const side = mesh(box(), m, s * .92, .22, 0, .12, .32, 2.4); side.rotation.z = -s * .35;
        const end = mesh(box(), m, 0, .24, s * 1.2, 1.8, .34, .12); end.rotation.x = s * .45; g.add(side, end);
      }
      return 0;
    },
    g => { // Snow tube
      const blue = mat('#d9402f', { flatShading: false }), white = mat('#fff1d2', { flatShading: false });
      for (let i = 0; i < 8; i++) {
        const part = mesh(new THREE.TorusGeometry(1, .38, 8, 6, Math.PI / 4), i % 2 ? white : blue, 0, .4, 0);
        part.rotation.set(-Math.PI / 2, 0, i * Math.PI / 4); g.add(part);
      }
      g.add(mesh(tube(.95, .1, 16), mat('#8a2c43'), 0, .3, 0));
      return .22;
    },
    g => { // Toboggan
      const light = mat('#e79a4b'), dark = mat('#b4612f');
      for (let i = -2; i <= 2; i++) {
        g.add(mesh(box(), i % 2 ? dark : light, i * .36, .14, .1, .33, .12, 3));
        const curl = mesh(new THREE.TorusGeometry(.42, .08, 5, 9, Math.PI * 1.15), i % 2 ? dark : light, i * .36, .56, -1.4, 1, 1, 2);
        curl.rotation.y = Math.PI / 2; curl.rotation.x = 0; curl.rotation.z = 0; curl.scale.set(1, 1, 2); curl.rotation.order = 'YXZ'; curl.rotation.z = -Math.PI / 2 - Math.PI * .15; g.add(curl);
      }
      for (const z of [-.8, .2, 1.2]) g.add(mesh(box(), mat('#4a1f3d'), 0, .24, z, 1.9, .1, .18));
      return .08;
    },
    g => { // Bobsled
      const teal = mat('#1f7f86'), gold = mat('#f7b733'), steel = mat('#3a1733');
      g.add(mesh(box(), teal, 0, .4, .3, 1.7, .22, 2.4));
      const nose = mesh(new THREE.ConeGeometry(.92, 1.5, 8), teal, 0, .52, -1.6, 1, 1, .5); nose.rotation.x = -Math.PI / 2; g.add(nose);
      for (const s of [-1, 1]) {
        g.add(mesh(box(), teal, s * .86, .72, .3, .14, .6, 2.4), mesh(box(), gold, s * .94, .74, .3, .04, .16, 2.4), mesh(box(), steel, s * .7, .08, -.1, .1, .14, 3.4));
      }
      g.add(mesh(box(), gold, 0, .78, 1.5, 1.8, .5, .12));
      return .2;
    },
    g => { // Hover sled
      const glow = new THREE.MeshBasicMaterial({ color: '#9fdccb' }), violet = mat('#8a2c43'), gold = mat('#f7b733');
      g.add(mesh(new THREE.CylinderGeometry(1.25, .8, .34, 12), violet, 0, .55, 0, 1, 1, 1.3), mesh(tube(1.02, .1, 14), glow, 0, .34, 0, 1, 1, 1.3));
      for (const s of [-1, 1]) {
        const jet = mesh(tube(.24, 1, 9), gold, s * 1.15, .62, .9), fire = mesh(tube(.17, .1, 9), glow, s * 1.15, .62, 1.42);
        jet.rotation.x = fire.rotation.x = Math.PI / 2;
        g.add(jet, fire, mesh(box(), violet, s * 1.15, .95, 1.1, .08, .5, .5));
      }
      return .42;
    }
  ];

  // Boosters, strapped to the rider's back. Flames point along +z.
  const PACKS = [
    g => { const s = mesh(tube(.03, 1, 5), mat('#6b2f52'), .3, .4, 0); s.rotation.z = -.3; g.add(s, mesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: '#f7b733' }), .46, .95, 0)); },
    g => { const r = mesh(tube(.2, .8, 9), mat('#d9402f'), 0, .1, .1); r.rotation.x = .5; const b = mesh(tube(.215, .14, 9), mat('#f7b733'), 0, .1, .1); b.rotation.x = .5; g.add(r, b); },
    g => { const r = mesh(tube(.24, .9, 9), mat('#fff1d2'), 0, .2, .12), n = mesh(new THREE.ConeGeometry(.24, .45, 9), mat('#d9402f'), 0, .87, .12); g.add(r, n); for (const s of [-1, 1]) g.add(mesh(box(), mat('#d9402f'), s * .32, -.15, .12, .26, .4, .06)); },
    g => { for (const s of [-1, 1]) g.add(mesh(tube(.21, .9, 9), mat('#1d5560'), s * .27, .15, .12), mesh(new THREE.SphereGeometry(.21, 9, 6), mat('#f7b733'), s * .27, .6, .12)); g.add(mesh(box(), mat('#3a1733'), 0, .2, .02, .7, .16, .16)); },
    g => { g.add(mesh(new THREE.IcosahedronGeometry(.4, 1), new THREE.MeshBasicMaterial({ color: '#9fdccb' }), 0, .3, .2)); const r = mesh(new THREE.TorusGeometry(.6, .06, 6, 18), mat('#8a2c43'), 0, .3, .2); r.rotation.x = 1.1; g.add(r); }
  ];

  // Slingshot posts, built standing on y = 0. The band ties on at 2 m.
  const POSTS = [
    { band: '#4a1f3d', thick: .06, make: (g, s) => { // Twigs
      const m = mat('#b4612f'), a = mesh(tube(.1, 2.4, 6), m, 0, 1.2, 0), b = mesh(tube(.07, .8, 5), m, s * .22, 2.1, 0);
      a.rotation.z = s * .05; b.rotation.z = -s * .7; g.add(a, b);
    } },
    { band: '#d9402f', thick: .09, make: g => { // Timber
      g.add(mesh(tube(.3, 2.6, 8), mat('#5a2540'), 0, 1.3, 0), mesh(tube(.34, .16, 8), mat('#fff1d2'), 0, 2.66, 0), mesh(tube(.35, .2, 8), mat('#f7b733'), 0, 1.7, 0));
    } },
    { band: '#d9402f', thick: .12, make: g => { // Steel
      const m = mat('#8fa39a', { shininess: 60 }), red = mat('#d9402f');
      g.add(mesh(box(), m, 0, 1.4, 0, .4, 2.8, .4), mesh(box(), m, 0, .15, 0, 1, .3, 1));
      for (const y of [.9, 1.6, 2.6]) g.add(mesh(box(), red, 0, y, 0, .46, .22, .46));
    } },
    { band: '#8a2c43', thick: .14, make: g => { // Big springs
      const m = mat('#f7b733', { flatShading: false }), v = mat('#8a2c43');
      for (let i = 0; i < 7; i++) { const r = mesh(new THREE.TorusGeometry(.42, .09, 6, 14), m, 0, .35 + i * .34, 0); r.rotation.x = Math.PI / 2 + .16; g.add(r); }
      g.add(mesh(tube(.16, 2.9, 8), v, 0, 1.45, 0), mesh(new THREE.SphereGeometry(.36, 10, 8), v, 0, 3, 0));
    } },
    { band: '#7cc4ba', thick: .16, make: g => { // Rocket rig
      const v = mat('#8a2c43'), p = mat('#d9402f'), w = mat('#fff1d2');
      g.add(mesh(tube(.42, 2.6, 10), w, 0, 1.6, 0), mesh(new THREE.ConeGeometry(.42, .9, 10), p, 0, 3.35, 0), mesh(tube(.45, .3, 10), v, 0, 2, 0));
      for (let i = 0; i < 4; i++) { const f = mesh(box(), p, Math.cos(i * Math.PI / 2) * .55, .55, Math.sin(i * Math.PI / 2) * .55, .5, .8, .08); f.rotation.y = -i * Math.PI / 2; g.add(f); }
      g.add(mesh(new THREE.ConeGeometry(.3, .5, 8), new THREE.MeshBasicMaterial({ color: '#9fdccb' }), 0, .1, 0));
    } }
  ];
  const clear = g => { while (g.children.length) { const o = g.children[0]; g.remove(o); o.traverse(c => { if (c.geometry) { c.geometry.dispose(); c.material.dispose(); } }); } };

  const paint = (group, round) => {
    if (round < 1) return;
    const c = new THREE.Color(TD.finishes[Math.min(Math.floor(round), TD.finishes.length) - 1].color);
    group.traverse(o => { if (o.material) o.material.color.lerp(c, .7); });
  };

  TD.view = {
    // Swap the sled and slingshot models when their type changes.
    // Past the last model they start again, repainted in a new finish.
    setGear(sled, sling, pack) {
      const D = rider.userData;
      if (D.sled !== sled) { D.sled = sled; clear(D.tray); D.body.position.y = SLEDS[sled % SLEDS.length](D.tray); paint(D.tray, sled / SLEDS.length); }
      if (D.packType !== pack) { D.packType = pack; clear(D.pack); PACKS[pack % PACKS.length](D.pack); paint(D.pack, pack / PACKS.length); }
      if (posts.userData.type !== sling) {
        posts.userData.type = sling; clear(posts);
        const P = POSTS[sling % POSTS.length];
        for (const e of [-1, 1]) { const one = new THREE.Group(); one.position.x = e * 3.4; P.make(one, e); posts.add(one); }
        paint(posts, sling / POSTS.length);
        for (const b of band) { b.material.color.set(P.band); b.userData.thick = P.thick; }
      }
    },
    drop: 5.4,
    init(canvas) {
      gl = new THREE.WebGLRenderer({ canvas, antialias: true });
      gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      scene = new THREE.Scene();
      cam = new THREE.PerspectiveCamera(66, 1, .3, 2600);

      const g = new THREE.BufferGeometry(), n = (ROWS + 1) * COLS.length, idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('ex', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS.length - 1; c++) {
        const a = r * COLS.length + c, b = a + COLS.length;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      g.setIndex(idx);
      terrain = new THREE.Mesh(g, snowInk()); terrain.frustumCulled = false; scene.add(terrain);

      const cone = new THREE.ConeGeometry(1, 1, 7), rock = new THREE.IcosahedronGeometry(1, 0);
      const ball = new THREE.SphereGeometry(1, 10, 8), cyl = new THREE.CylinderGeometry(1, 1, 1, 7);
      const flat = new THREE.CircleGeometry(1, 14); flat.rotateX(-Math.PI / 2);
      const see = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
      pool('shadow', flat, see('#5a1a3e', .42), 700);
      pool('leaf', cone, mat('#1d5560'), 900);
      pool('cap', cone, mat('#fff1d2'), 450);
      pool('wood', cyl, mat('#5a2540'), 500);
      pool('rock', rock, mat('#6b2f52'), 320);
      pool('snowball', ball, mat('#fff1d2', { flatShading: false }), 320);
      pool('carrot', cone, mat('#f08a2c'), 60);
      pool('hat', cyl, mat('#3a1733'), 80);
      const disc = new THREE.CylinderGeometry(.55, .55, .14, 16); disc.rotateX(Math.PI / 2);
      pool('coin', disc, new THREE.MeshBasicMaterial({ color: '#f7b733' }), 260);
      // A dark rim keeps coins readable on every snow colour
      const rim = new THREE.CylinderGeometry(.67, .67, .1, 18), mid = new THREE.CylinderGeometry(.3, .3, .18, 14); rim.rotateX(Math.PI / 2); mid.rotateX(Math.PI / 2);
      pool('rim', rim, new THREE.MeshBasicMaterial({ color: '#6b1f3a' }), 260); pool('mid', mid, new THREE.MeshBasicMaterial({ color: '#fff1d2' }), 260);
      pool('spark', rock, new THREE.MeshBasicMaterial({ color: '#f7b733' }), 160);
      pool('puff', ball, mat('#fff1d2', { flatShading: false }), 160);

      // Flat paper mountains, a big sun and a banded sky. Nothing here is lit: every shape is one colour.
      const mg = far = new THREE.Group(), D = mg.userData; scene.add(mg);
      for (const k of ['peak', 'dark', 'cap', 'near', 'sun']) D[k] = new THREE.MeshBasicMaterial();
      let layer = 0;
      const cutout = (m, pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); mg.add(mesh(new THREE.ShapeGeometry(s), m, 0, 0, -1000 + (layer += .8))); };
      mg.add(mesh(new THREE.CircleGeometry(52, 48), D.sun, -104, 104, -1010));
      const mount = (x, h, w) => {
        cutout(D.peak, [[x - w, -900], [x - w, 0], [x - w * .55, h * .42], [x - w * .42, h * .4], [x, h], [x + w * .3, h * .62], [x + w * .44, h * .6], [x + w, 0], [x + w, -900]]);
        cutout(D.dark, [[x, h], [x + w * .3, h * .62], [x + w * .44, h * .6], [x + w, 0], [x + w, -900], [x + w * .1, -900], [x - w * .06, h * .3], [x + w * .1, h * .52], [x + w * .02, h * .7]]);
        cutout(D.cap, [[x, h], [x - w * .15, h * .79], [x - w * .07, h * .82], [x - w * .01, h * .72], [x + w * .07, h * .82], [x + w * .17, h * .78]]);
      };
      for (const m of [[-900, 210, 260], [900, 230, 280], [-560, 170, 230], [560, 185, 240], [-330, 215, 200], [40, 120, 170], [-150, 96, 170], [330, 150, 190], [180, 262, 200]]) mount(m[0] * .8, m[1] * .62, m[2] * .72);
      const hills = [[-2400, -900], [-2400, 60]]; for (let x = -1500; x <= 1500; x += 60) hills.push([x, 34 + 26 * Math.sin(x / 90) + 16 * Math.sin(x / 41 + 1)]);
      cutout(D.near, [...hills, [2400, 60], [2400, -900]]);

      rider = makeRider(); posts = new THREE.Group(); scene.add(rider, posts);
      band = [0, 1].map(() => { const m = mesh(cyl, mat('#3a1733')); scene.add(m); return m; });

      const tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(80 * 6), 3));
      const ti = []; for (let i = 0; i < 79; i++) ti.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      tg.setIndex(ti);
      trail = new THREE.Mesh(tg, see('#5a1a3e', .38)); trail.material.side = THREE.DoubleSide; trail.frustumCulled = false; scene.add(trail);
      trail.userData.points = [];

      spray = [];
      const fg = new THREE.BufferGeometry(), fp = new Float32Array(260 * 3);
      for (let i = 0; i < fp.length; i++) fp[i] = Math.random() * 60;
      fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
      const dot = document.createElement('canvas'); dot.width = dot.height = 32;
      const dx = dot.getContext('2d'); dx.fillStyle = '#fff'; dx.beginPath(); dx.arc(16, 16, 15, 0, 7); dx.fill();
      flakes = new THREE.Points(fg, new THREE.PointsMaterial({ color: '#fff1d2', size: .15, map: new THREE.CanvasTexture(dot), alphaTest: .5 }));
      flakes.frustumCulled = false; scene.add(flakes);
      // Night: a dark sheet behind everything, then stars. Both fade in as you climb.
      const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512;
      const sky = mesh(new THREE.PlaneGeometry(6000, 1600), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), depthWrite: false }), 0, 300, -1500);
      sky.material.map.magFilter = sky.material.map.minFilter = THREE.LinearFilter; sky.material.map.generateMipmaps = false; sky.frustumCulled = false; sky.renderOrder = -4;
      const sheet = mesh(new THREE.PlaneGeometry(6000, 6000), new THREE.MeshBasicMaterial({ color: '#0b1a2c', transparent: true, opacity: 0, fog: false, depthWrite: false }), 0, 0, -1450);
      const sg = new THREE.BufferGeometry(), sp = [], sc = [];
      for (let i = 0; i < 900; i++) {
        const a = (Math.random() - .5) * 2.4, h = Math.random() ** 1.3 * 1.5 - .35, b = .5 + Math.random() * .5;
        sp.push(Math.sin(a) * Math.cos(h) * 1400, Math.sin(h) * 1400, -Math.cos(a) * Math.cos(h) * 1400);
        sc.push(b, b * .95, b * (i % 5 ? .84 : .5));
      }
      sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
      const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 3.2 * gl.getPixelRatio(), sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      sheet.renderOrder = -3; stars.renderOrder = -2; sheet.frustumCulled = stars.frustumCulled = false;
      night = new THREE.Group(); night.add(sky, sheet, stars); night.userData = { cv, sky,  sheet, stars, now: 0 }; scene.add(night);
      rings = [0, 1].map(() => { const g = new THREE.RingGeometry(.86, 1, 40); g.rotateX(-Math.PI / 2); const m = mesh(g, new THREE.MeshBasicMaterial({ color: '#f7b733', transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; m.userData.life = 0; scene.add(m); return m; });
      // Paper grain over the whole picture, like a screen print
      const speck = new Uint8Array(128 * 128 * 4); for (let i = 0; i < speck.length; i += 4) { speck.fill(Math.random() > .5 ? 255 : 30, i, i + 3); speck[i + 3] = Math.random() * (Math.random() > .985 ? 50 : 14); }
      const paper = new THREE.DataTexture(speck, 128, 128, THREE.RGBAFormat); paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.needsUpdate = true;
      const grain = mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: paper }, k: { value: 1 / (128 * Math.max(1, gl.getPixelRatio() * .7)) } }, transparent: true, depthTest: false, depthWrite: false,
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform float k; void main() { gl_FragColor = texture2D(t, gl_FragCoord.xy * k); }' }));
      grain.frustumCulled = false; grain.renderOrder = 99; scene.add(grain);
      TD.view.size();
    },

    // Draw with fewer pixels when a device can't keep up. 1 is full sharpness.
    quality(q) { gl.setPixelRatio(Math.max(.75, Math.min(2, devicePixelRatio || 1) * q)); night.userData.stars.material.size = 3.2 * gl.getPixelRatio(); TD.view.size(); },

    size() {
      const w = innerWidth, h = innerHeight;
      gl.setSize(w, h, false); cam.aspect = w / h;
    },

    setCourse(c, best) {
      course = c;
      const L = c.moon ? MOON : LOOKS[(c.hillNumber - 1) % 3 + (c.hillNumber > 3 && c.hillNumber % 3 === 1 ? 2 : 0)];
      if (courseGroup) {
        scene.remove(courseGroup);
        courseGroup.traverse(o => { if (o.geometry) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); } });
      }
      courseGroup = new THREE.Group(); scene.add(courseGroup);
      // Sky bands, from high up down to the horizon. Heights are metres on a sheet 1500 m away.
      const N = night.userData, x = N.cv.getContext('2d');
      L.sky.forEach((c, i) => { x.fillStyle = c; const top = [1100, 262, 214, 166, 116][i]; x.fillRect(0, (1100 - top) / 1600 * 512, 4, 512); });
      N.sky.material.map.needsUpdate = true; scene.background = new THREE.Color(L.sky[0]);
      Object.assign(N, { low: new THREE.Color(L.fog), now: 0, tints: ['peak', 'dark', 'cap', 'near'].map(k => [far.userData[k].color.set(L[k]), new THREE.Color(L[k])]) });
      far.userData.sun.color.set(L.sun); FOG.value.set(L.fog);
      const U = terrain.material.uniforms; L.snow.forEach((c, i) => U.snow.value[i].set(c)); U.good.value = T.slope + .06;
      terrain.userData = { row: null };
      pools.leaf.material.color.set(L.tree); pools.shadow.material.color.set(L.shade); trail.material.color.set(L.shade);
      pools.cap.material.color.set(L.cap);

      const orange = mat('#d9402f'), cream = mat('#fff1d2'), pink = new THREE.MeshBasicMaterial({ color: '#d9402f' });
      for (const r of c.ramps) {
        strip(r.s, r.s + r.len, r.x, r.half, .04, orange, t => t * r.height, true);
        strip(r.s + r.len - 1.4, r.s + r.len, r.x, r.half, .08, cream, t => r.height * (1 - 1.4 / r.len + t * 1.4 / r.len));
      }
      for (const i of c.items) if (i.type === 'pad') {
        for (let k = 0; k < 3; k++) strip(i.s - 1.6 + k * 1.3, i.s - .9 + k * 1.3, i.x, 1.5 - k * .3, .09, pink);
      }
      const ice = new THREE.MeshBasicMaterial({ color: '#7cc4ba' }), glint = new THREE.MeshBasicMaterial({ color: '#fff1d2' });
      const powder = new THREE.MeshBasicMaterial({ color: '#f6c9ae' });
      for (const p of c.patches) {
        const mid = (p.x0 + p.x1) / 2, half = (p.x1 - p.x0) / 2;
        strip(p.s0, p.s1, mid, half, .06, p.type === 'ice' ? ice : powder);
        if (p.type === 'ice') for (let d = p.s0 + 2, k = 0; d < p.s1 - 5; d += 6, k++) strip(d, d + 4, mid + (k % 3 - 1) * half * .55, .07, .1, glint);
      }
      const pole = (s, px, h, m) => {
        const y = c.terrain(s, px);
        const p = mesh(new THREE.CylinderGeometry(.12, .12, h, 6), m, c.bend(s) + px, y + h / 2, -s); courseGroup.add(p);
        return y + h;
      };
      const banner = (s, text, bg, fg, w = 5, h = 7.6) => {
        for (const e of [-1, 1]) pole(s, e * 10.6, h, orange);
        courseGroup.add(mesh(new THREE.BoxGeometry(21.2, .12, .12), orange, c.bend(s), c.hill(s) + h, -s));
        courseGroup.add(mesh(new THREE.PlaneGeometry(w, w * .375), label(text, bg, fg), c.bend(s), c.hill(s) + h - w * .19, -s + .1));
      };
      c.ridges.forEach((r, i) => banner(r.s, 'Ridge ' + (i + 1), '#8a2c43', '#fff1d2', 7));
      banner(c.length, 'Finish', '#d9402f', '#fff1d2', 9, 9);
      for (let s = 500; s < c.length; s += 500) {
        if (c.ridges.some(r => Math.abs(r.s - s) < 12)) continue;
        const px = (s / 500) % 2 ? 10.8 : -10.8, top = pole(s, px, 3.4, cream);
        courseGroup.add(mesh(new THREE.PlaneGeometry(4, 1.5), label(s + ' m', '#fff1d2', '#3a1733'), c.bend(s) + px, top, -s + .15));
      }
      const DEALS = { ice: ['Ice: fast', '#1f7f86'], coins: ['Coins: slow', '#a85c12'], jump: ['Big jump', '#c93a2a'] };
      for (const f of c.forks) f.kinds.forEach((k, i) => {
        const px = i ? 6.4 : -6.4, h = 6;
        const top = pole(f.s, i ? 10.4 : -10.4, h, cream);
        courseGroup.add(mesh(new THREE.BoxGeometry(5.4, .12, .12), cream, c.bend(f.s) + (i ? 7.7 : -7.7), top, -f.s));
        courseGroup.add(mesh(new THREE.PlaneGeometry(6, 2.25), label(DEALS[k][0], DEALS[k][1], '#fff1d2'), c.bend(f.s) + px, top - 1.2, -f.s + .1));
      });
      flag = null;
      if (best > 5 && best < c.length) TD.view.plantFlag(best);
      posts.position.set(c.bend(4), c.terrain(4, 3.4), -4);
      trail.userData.points.length = 0; spray.length = 0;
      TD.view.camAt = null;
    },

    // Back to the top of the same hill
    reset(best) {
      TD.view.plantFlag(best > 5 && best < course.length ? best : 0);
      trail.userData.points.length = 0; spray.length = 0; TD.view.camAt = null;
    },

    // The line to beat: a stripe across the snow with a flag at each end.
    // beside: also stand one next to the sled, for the moment a record is set.
    plantFlag(s, beside) {
      if (flag) for (const o of flag) { courseGroup.remove(o); o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); }
      flag = null;
      if (!s) return;
      const teal = new THREE.MeshBasicMaterial({ color: '#1f7f86' }), cream = mat('#fff1d2');
      const cloth = label('Best ' + Math.floor(s) + ' m', '#1f7f86', '#fff1d2'); cloth.side = THREE.DoubleSide;
      flag = [strip(s - .45, s + .45, 0, 9.8, .08, teal), strip(s + .45, s + .7, 0, 9.8, .08, cream), strip(s - .7, s - .45, 0, 9.8, .08, cream)];
      const spots = [[-9.8, 1], [9.8, -1]];
      if (beside !== undefined) spots.push([beside + (beside > 0 ? -1.9 : 1.9), beside > 0 ? 1 : -1]); // flies over the rider
      for (const [x, side] of spots) {
        const X = course.bend(s) + x, y = course.terrain(s, x);
        const p = mesh(new THREE.CylinderGeometry(.1, .1, 5.4, 6), cream, X, y + 2.7, -s);
        const g = new THREE.PlaneGeometry(3.2, 1.2, 8, 1); g.translate(1.6 * side, 0, 0);
        const f = mesh(g, cloth, X, y + 4.7, -s + .1); f.userData.wave = side;
        courseGroup.add(p, f); flag.push(p, f);
      }
    },

    // A clean landing: rings spread across the snow
    ring(s, x) { for (let i = 0; i < 2; i++) rings[i].userData.life = 1 + i * .25, rings[i].userData.at = [s, x]; },

    burst(s, x, y, n, big = 1, gold = false) {
      if (gold && big === 1.3) TD.view.ring(s, x);
      for (let i = 0; i < n && spray.length < 150; i++) spray.push({
        s, x, y: y + .3, vs: (Math.random() - .3) * 7 * big, vx: (Math.random() - .5) * 8 * big, vy: (1 + Math.random() * 4) * big, life: .7, gold, size: (.1 + Math.random() * .2) * big
      });
    },

    // state: { mode: 'ready' | 'run' | 'done', pull: 0..1, aim, run, time, shake, calm }
    draw(state, dt) {
      const { run, mode } = state, D = rider.userData;
      const ready = mode === 'ready';
      const s = ready ? 1 - state.pull * 6 : run.s, x = ready ? state.aim * .35 : run.x;
      const floor = course.ground(s, x), y = ready ? floor : run.y;
      const wx = course.bend(s) + x;
      const heading = Math.atan2(course.bend(s + 2) - course.bend(s - 2), 4);

      // Snow surface, rebuilt when we move to a new row
      const row = Math.floor(s / STEP) - 6;
      if (terrain.userData.row !== row) {
        terrain.userData.row = row;
        const p = terrain.geometry.attributes.position, c = terrain.geometry.attributes.ex;
        let i = 0;
        for (let r = 0; r <= ROWS; r++) {
          const d = (row + r) * STEP, b = course.bend(d), mid = course.hill(d), steep = (course.hill(d + 1) - course.hill(d - 1)) / 2;
          for (const cx of COLS) { p.setXYZ(i, b + cx, mid + course.side(d, cx), -d); c.setXYZ(i++, d, cx, steep); }
        }
        p.needsUpdate = c.needsUpdate = true;
      }

      // Things on the hill
      for (const k in pools) pools[k].count = 0;
      const near = s - 16, end = s + 600;
      const tree = (o, h) => {
        const X = course.bend(o.s) + o.x, Z = -o.s, z = o.size;
        put('shadow', X + .7 * z, h + .06, Z - .3, 1.5 * z, 1, 1.1 * z);
        put('wood', X, h + .5 * z, Z, .2 * z, 1.2 * z, .2 * z);
        put('leaf', X, h + 1.7 * z, Z, 1.35 * z, 1.9 * z, 1.35 * z, o.turn);
        put('leaf', X, h + 2.75 * z, Z, 1.02 * z, 1.7 * z, 1.02 * z, o.turn + 1);
        put('cap', X, h + 3.42 * z, Z, .6 * z, 1.05 * z, .6 * z, o.turn + 1);
      };
      const stone = (o, h) => {
        const X = course.bend(o.s) + o.x, z = o.size;
        put('shadow', X + .5, h + .06, -o.s, 1.4 * z, 1, 1.1 * z);
        put('rock', X, h + .35 * z, -o.s, 1.05 * z, .85 * z, z, o.turn);
        put('snowball', X, h + .85 * z, -o.s, .62 * z, .3 * z, .6 * z);
      };
      for (const o of course.scenery) {
        if (o.s < near) continue; if (o.s > end) break;
        if (o.type === 'mound') put('snowball', course.bend(o.s) + o.x, course.hill(o.s) + .02, -o.s, o.size * 1.3, o.size * .4, o.size);
        else (o.type === 'tree' ? tree : stone)(o, course.terrain(o.s, o.x));
      }
      const taken = run && run.taken, passed = run && run.passed;
      for (const o of course.items) {
        if (o.s < near) continue; if (o.s > end) break;
        if (taken && taken.has(o) && !passed.has(o)) continue;
        const h = course.ground(o.s, o.x), X = course.bend(o.s) + o.x;
        if (o.type === 'coin') {
          if (o.s < s - 3) continue; // missed: don't let it fill the camera
          put('shadow', X, h + .06, -o.s, .45, 1, .3);
          for (const part of ['coin', 'rim', 'mid']) put(part, X, course.hill(o.s) + o.y + .85, -o.s, 1, 1, 1, state.time * 3 + o.s * .15);
        } else if (o.type === 'tree') tree(o, h);
        else if (o.type === 'rock') stone(o, h);
        else if (o.type === 'snowman') {
          put('shadow', X + .5, h + .06, -o.s, 1.2, 1, .9);
          put('snowball', X, h + .6, -o.s, .85, .8, .85); put('snowball', X, h + 1.65, -o.s, .6, .57, .6); put('snowball', X, h + 2.4, -o.s, .4, .4, .4);
          put('carrot', X, h + 2.4, -o.s + .5, .1, .5, .1, 0, Math.PI / 2);
          put('hat', X, h + 2.75, -o.s, .5, .06, .5); put('hat', X, h + 3, -o.s, .32, .5, .32);
          for (const e of [-1, 1]) { put('hat', X + e * .15, h + 2.52, -o.s + .36, .05, .05, .05); put('wood', X + e * .95, h + 1.85, -o.s, .05, 1, .05, 0, 0, -e * 1.1); }
        }
      }

      if (flag) for (const f of flag) if (f.userData.wave) {
        const p = f.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(state.time * 6 - Math.abs(p.getX(i)) * 2) * .12 * Math.abs(p.getX(i)));
        p.needsUpdate = true;
      }

      // Rider
      const speed = run ? run.v : 0, tuck = !ready && run.tuck;
      const lean = !ready ? run.vx * .04 : -state.aim * .03;
      const pitch = ready ? 0 : run.inAir ? Math.max(-.5, Math.min(.5, run.vy * .04)) : Math.atan(course.ground(s + 1, x) - course.ground(s - 1, x)) * .7;
      const ease = Math.min(1, dt * 10);
      rider.position.set(wx, y, -s);
      rider.rotation.order = 'YXZ';
      rider.rotation.y = -heading - (ready ? lean : Math.atan2(run.vx, Math.max(6, speed)) * 1.25);
      rider.rotation.x += (pitch - rider.rotation.x) * ease;
      rider.rotation.z += (-lean - rider.rotation.z) * ease;
      D.body.scale.y += ((tuck ? .72 : 1) - D.body.scale.y) * ease;
      D.body.rotation.x += ((tuck ? -.18 : ready ? state.pull * .25 : .1) - D.body.rotation.x) * ease;
      const look = ready && state.pull < .05 ? 2.5 + Math.sin(state.time * .8) * .25 : 0; // looks back at you while waiting
      D.head.rotation.y += (look - D.head.rotation.y) * ease;
      D.scarf.rotation.x = Math.sin(state.time * (6 + speed * .4)) * .2 + .1;
      TD.view.setGear(TD.tier('sled'), TD.tier('sling'), TD.tier('boost'));
      D.flame.visible = !ready && run.boosting > 0;
      if (D.flame.visible) D.flame.scale.setScalar((.8 + Math.random() * .4) * (.75 + .12 * run.power));
      const lift = Math.max(0, y - floor);
      put('shadow', wx + lift * .3, floor + .08, -s, 1.25 / (1 + lift * .035), 1, 1.6 / (1 + lift * .035));

      // Slingshot band
      band.forEach((b, i) => {
        const e = i ? 1 : -1;
        b.visible = ready || run.s < 5;
        const a = new THREE.Vector3(course.bend(4) + e * 3.4, course.terrain(4, 3.4) + 2, -4);
        const z = ready ? new THREE.Vector3(wx + e * .8, y + .75, -s + 1.25) : new THREE.Vector3(course.bend(4), course.hill(4) + 1.2, -4);
        b.position.copy(a).add(z).multiplyScalar(.5);
        b.scale.set(b.userData.thick, a.distanceTo(z), b.userData.thick);
        b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), z.sub(a).normalize());
      });

      // Groove in the snow
      const pts = trail.userData.points, last = pts[pts.length - 1];
      if (!ready && (!last || s - last.s > .8)) {
        pts.push({ s, x: wx, y: floor + .05, w: run.inAir ? 0 : .6 });
        if (pts.length > 80) pts.shift();
      }
      const tp = trail.geometry.attributes.position;
      for (let i = 0; i < 80; i++) {
        const q = pts[Math.min(i, pts.length - 1)] || { s, x: wx, y: floor, w: 0 };
        tp.setXYZ(i * 2, q.x - q.w, q.y, -q.s); tp.setXYZ(i * 2 + 1, q.x + q.w, q.y, -q.s);
      }
      tp.needsUpdate = true;

      for (const m of rings) {
        const u = m.userData; if (!(m.visible = u.life > 0 && u.life <= 1)) { u.life = Math.max(0, u.life - dt * 1.7); continue; }
        const [rs, rx] = u.at, t = 1 - u.life; u.life = Math.max(0, u.life - dt * 1.7);
        m.position.set(course.bend(rs) + rx, course.ground(rs, rx) + .3, -rs); m.rotation.x = Math.atan((course.hill(rs + 1) - course.hill(rs - 1)) / 2);
        m.scale.setScalar(1.5 + 8 * (1 - (1 - t) ** 3)); m.material.opacity = 1 - t * t;
      }

      // Loose snow, plus sparks while boosting
      if (!ready && !run.inAir && run.surface !== 'ice' && speed > 6 && Math.random() < dt * ((run.surface === 'powder' ? 70 : 15) + Math.abs(run.vx) * 5)) TD.view.burst(s - 1, x + (Math.random() - .5) * 1.6, floor, 1, .8);
      if (!ready && run.boosting > 0) TD.view.burst(s - 1.6, x, y + .2, 1, 1.4);
      for (let i = spray.length; i--;) {
        const p = spray[i];
        p.life -= dt; p.vy -= 12 * dt; p.s += p.vs * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.life <= 0) { spray.splice(i, 1); continue; }
        const z = p.size * Math.min(1, p.life * 3);
        put(p.gold ? 'spark' : 'puff', course.bend(p.s) + p.x, p.y, -p.s, z, z, z);
      }
      for (const k in pools) pools[k].instanceMatrix.needsUpdate = true;

      // Camera: behind and above, wider when fast
      const back = ready ? 8.6 + state.pull * 1.5 : 9.5 + Math.min(5, lift * .25), cs = s - back, gx = x * .8;
      const want = { x: course.bend(cs) + gx, y: Math.max(y, floor + lift * .8) + 5 };
      const c = TD.view.camAt || (TD.view.camAt = { ...want });
      c.x += (want.x - c.x) * Math.min(1, dt * 14); c.y += (want.y - c.y) * Math.min(1, dt * 9);
      const floorCam = course.terrain(cs, gx) + 2.2;
      const j = state.calm ? 0 : state.shake;
      cam.position.set(c.x + (Math.random() - .5) * j, Math.max(c.y, floorCam) + (Math.random() - .5) * j, -cs);
      // While the shop or results are showing, look lower so the rider sits above it
      const drop = ready ? 5.4 * (1 - Math.min(1, state.pull * 3))  : mode === 'done' ? 7 : 0;
      TD.view.drop += (drop - TD.view.drop) * Math.min(1, dt * 6);
      const aheadY = course.hill(s + 12);
      cam.lookAt(course.bend(s + 14) + x * .7, y - Math.min(5.5, (y - aheadY) / 2) + 1.2 - TD.view.drop, -s - 12);
      const fov = 64 + (state.calm ? 0 : Math.min(20, speed * .28) + (run && run.boosting > 0 ? 6 : 0));
      cam.fov += (fov - cam.fov) * Math.min(1, dt * 5); cam.updateProjectionMatrix();
      far.position.set(cam.position.x * .9, cam.position.y - 30, cam.position.z);

      // The higher you fly, the darker it gets. Moon hills are always dark enough for stars.
      const N = night.userData, up = Math.max(0, lift - T.skyFrom) / (T.skyFull - T.skyFrom), dark = Math.min(1, up) * (ready ? 0 : 1);
      N.now += (dark - N.now) * Math.min(1, dt * 2.5);
      night.position.copy(cam.position);
      N.sheet.material.opacity = N.now * .96; N.stars.material.opacity = Math.max(course.moon ? .8 : 0, Math.min(1, N.now * 1.5 - .3));
      N.sheet.visible = N.now > .01; N.stars.visible = N.stars.material.opacity > .01;
      FOG.value.copy(N.low).lerp(NIGHT, N.now * .8); for (const [c, day] of N.tints) c.copy(day).lerp(NIGHT, N.now * .7);

      flakes.position.set(cam.position.x - 30, cam.position.y - 25, cam.position.z - 58);
      const f = flakes.geometry.attributes.position;
      for (let i = 0; i < f.count; i++) {
        f.setY(i, (f.getY(i) - dt * 3 + 60) % 60); f.setZ(i, (f.getZ(i) + dt * (1 + speed * .5)) % 60);
      }
      f.needsUpdate = true;
      gl.render(scene, cam);
    }
  };
}
