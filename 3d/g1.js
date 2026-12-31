/* ============================================================
   طوموبيل 3D — الطريق الجزائري
   00-core.js : الحساب، الإضاءة، السماء، الطريق، الأرض، الكرهبة
   ============================================================ */
var G = {
  state: 'menu',
  dist: 0,
  best: +(localStorage.getItem('tomobil3d_best') || 0),
  speed: 0,
  carX: 0,
  steer: 0,
  steerInput: 0,
  brake: false,
  gas: false,
  autoGas: false,
  handbrake: false,
  reverse: false,
  lightsOn: true,
  drift: 0,
  biome: 0,
  biomeName: 'الصحراء',
  time: 0,
  quality: 2,          // 2 = كلش، 1 = بلا bloom، 0 = خفيف
  nightAmt: 0,
  mode: 'endless',
  nitro: 1,
  boosting: false,
  score: 0,
  timeLeft: 0,
  checkpoints: 0,
  heat: 0,
  policeOn: false,
  chaseT: 0,
  rank: 1,
  raceLen: 2600,
  shake: 0,
  weather: 0,
  lives: 3,
  caught: false,
  ms: [],
  waterOn: true
};

/* ---------- ألوان: sRGB → linear (pipeline خطي HDR) ---------- */
(function () {
  var _setHex = THREE.Color.prototype.setHex;
  THREE.Color.prototype.setHex = function (h) {
    _setHex.call(this, h);
    return this.convertSRGBToLinear();
  };
})();

/* ---------- ضجيج إجرائي (procedural noise) ---------- */
function hash2(x, y) {
  var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function vnoise(x, y) {
  var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
function fbm(x, y, oct) {
  var s = 0, a = 0.5, f = 1, norm = 0;
  for (var i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f); norm += a; f *= 2; a *= 0.5; }
  return s / norm;
}
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/* ---------- خرائط إجرائية: normal / roughness / ao ---------- */
function heightField(size, freq, oct) {
  var h = new Float32Array(size * size);
  for (var y = 0; y < size; y++) {
    for (var x = 0; x < size; x++) {
      h[y * size + x] = fbm(x / size * freq, y / size * freq, oct);
    }
  }
  return h;
}
/* normal map حقيقي من تدرّج الحقل */
function normalMapFromHeight(h, size, strength) {
  var c = document.createElement('canvas'); c.width = c.height = size;
  var ctx = c.getContext('2d');
  var img = ctx.createImageData(size, size);
  for (var y = 0; y < size; y++) {
    for (var x = 0; x < size; x++) {
      var xm = (x - 1 + size) % size, xp = (x + 1) % size;
      var ym = (y - 1 + size) % size, yp = (y + 1) % size;
      var dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      var dy = (h[yp * size + x] - h[ym * size + x]) * strength;
      var nz = 1.0;
      var len = Math.sqrt(dx * dx + dy * dy + nz * nz);
      var i = (y * size + x) * 4;
      img.data[i] = (dx / len * 0.5 + 0.5) * 255;
      img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/* roughness map: بقع خشونة */
function roughMapFromHeight(h, size, lo, hi, invert) {
  var c = document.createElement('canvas'); c.width = c.height = size;
  var ctx = c.getContext('2d');
  var img = ctx.createImageData(size, size);
  for (var i = 0; i < size * size; i++) {
    var v = h[i];
    if (invert) v = 1 - v;
    var r = Math.round((lo + (hi - lo) * v) * 255);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = r;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/* ao map من الحقل: الأماكن المنخفضة بين الجيران تولي غامقة */
function aoMapFromHeight(h, size, strength) {
  var c = document.createElement('canvas'); c.width = c.height = size;
  var ctx = c.getContext('2d');
  var img = ctx.createImageData(size, size);
  var blur = new Float32Array(size * size);
  for (var y = 0; y < size; y++) {
    for (var x = 0; x < size; x++) {
      var s = 0, n = 0;
      for (var ky = -2; ky <= 2; ky++) for (var kx = -2; kx <= 2; kx++) {
        s += h[((y + ky + size) % size) * size + ((x + kx + size) % size)]; n++;
      }
      blur[y * size + x] = s / n;
    }
  }
  for (var i = 0; i < size * size; i++) {
    var cav = clamp((blur[i] - h[i]) * strength, 0, 1);
    var v = Math.round((1 - cav * 0.85) * 255);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
    img.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ---------- المشهد الأساسي ---------- */
var canvas = document.getElementById('cv');
var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputEncoding = THREE.LinearEncoding;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.autoClear = true;

var scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2a1d3a, 0.0042);

var camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.25, 2600);
camera.position.set(0, 3, -8);

var W = window.innerWidth, H = window.innerHeight;
function onResize() {
  W = window.innerWidth; H = window.innerHeight;
  renderer.setSize(W, H, false);
  camera.aspect = W / H; camera.updateProjectionMatrix();
  if (G.resizeFx) G.resizeFx();
}
window.addEventListener('resize', onResize);

/* ---------- الطريق ---------- */
var ROAD_HALF = 5.2;
function roadX(z) {
  return 15 * Math.sin(z * 0.0031) + 8 * Math.sin(z * 0.0087 + 1.7) + 3.6 * Math.sin(z * 0.019 + 4.2);
}
function roadDX(z) { return (roadX(z + 0.5) - roadX(z - 0.5)); }

/* ---------- تضاريس إجرائية ---------- */
function terrainH(x, z) {
  var d = Math.abs(x - roadX(z));
  var big = (fbm(x * 0.006 + 40, z * 0.006, 4) - 0.5) * 46;
  var mid = (fbm(x * 0.03 + 7, z * 0.03, 3) - 0.5) * 7;
  var flat = smoothstep(6.8, 26, d);
  var h = (big + mid) * flat;
  if (G.terrainMod) h = G.terrainMod(x, z, h);
  return h;
}

/* ---------- السماء (HDR) ---------- */
var skyUniforms = {
  topColor: { value: new THREE.Color(0x0b1030) },
  horizonColor: { value: new THREE.Color(0xff9a4d) },
  groundColor: { value: new THREE.Color(0x1a1020) },
  sunColor: { value: new THREE.Color(0xffd9a0) },
  sunDir: { value: new THREE.Vector3(0.4, 0.35, 0.85).normalize() },
  sunSize: { value: 0.006 },
  sunIntensity: { value: 2.6 },
  starAmt: { value: 0.0 },
  glow: { value: 0.12 }
};
var skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: [
    'varying vec3 vDir;',
    'void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
  ].join('\n'),
  fragmentShader: [
    'uniform vec3 topColor, horizonColor, groundColor, sunColor, sunDir;',
    'uniform float sunSize, sunIntensity, starAmt, glow;',
    'varying vec3 vDir;',
    'float h31(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }',
    'void main(){',
    '  vec3 d = normalize(vDir);',
    '  float y = d.y;',
    '  vec3 col = mix(horizonColor, topColor, pow(clamp(y,0.0,1.0), 0.38));',
    '  col = mix(col, groundColor, clamp(-y*3.0,0.0,1.0));',
    '  float sd = max(dot(d, normalize(sunDir)), 0.0);',
    '  col += sunColor * pow(sd, 9.0) * glow;',
    '  col += sunColor * pow(sd, 90.0) * glow * 1.6;',
    '  float disc = smoothstep(1.0 - sunSize, 1.0 - sunSize*0.45, sd);',
    '  col += sunColor * disc * sunIntensity;',
    '  if (starAmt > 0.001 && y > 0.02) {',
    '    vec3 sp = floor(d * 260.0);',
    '    float s = h31(sp);',
    '    float star = step(0.9977, s) * smoothstep(0.02, 0.3, y);',
    '    col += vec3(0.9,0.95,1.0) * star * starAmt * (1.5 + 1.5*h31(sp+3.0));',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n')
});
var sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 20), skyMat);
sky.frustumCulled = false;
scene.add(sky);

/* ---------- إضاءة ---------- */
var hemi = new THREE.HemisphereLight(0x8fa6ff, 0x2a1a12, 0.34);
scene.add(hemi);

var moon = new THREE.DirectionalLight(0x9fc4ff, 0.0);
scene.add(moon);

var sun = new THREE.DirectionalLight(0xffd0a0, 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 160;
sun.shadow.camera.left = -32; sun.shadow.camera.right = 32;
sun.shadow.camera.top = 32; sun.shadow.camera.bottom = -32;
sun.shadow.bias = -0.0012;
sun.shadow.radius = 3.2;           // ظلال ناعمة (soft shadows)
scene.add(sun);
scene.add(sun.target);

var headLight = new THREE.SpotLight(0xfff0d0, 0.0, 55, 0.62, 0.55, 1.6);
headLight.castShadow = false;
scene.add(headLight);
scene.add(headLight.target);

/* ---------- مواد مشتركة ---------- */
var TEX = {};
(function buildTextures() {
  var hPaint = heightField(128, 26, 3);
  TEX.paintNormal = normalMapFromHeight(hPaint, 128, 5.5);
  TEX.paintRough = roughMapFromHeight(heightField(128, 14, 3), 128, 0.12, 0.34, false);

  TEX.asphalt = (function () {
    var c = document.createElement('canvas'); c.width = 256; c.height = 512;
    var x = c.getContext('2d');
    x.fillStyle = '#6a6a74'; x.fillRect(0, 0, 256, 512);
    // حبيبات الإسفلت
    for (var i = 0; i < 3200; i++) {
      var g = 84 + Math.random() * 26;
      x.fillStyle = 'rgba(' + g + ',' + g + ',' + (g + 4) + ',' + (0.06 + Math.random() * 0.18) + ')';
      var sz = Math.random() * 2 + 0.7;
      x.fillRect(Math.random() * 256, Math.random() * 512, sz, sz);
    }
    // خطوط الحافة
    x.fillStyle = '#e8e4d8';
    x.fillRect(10, 0, 7, 512);
    x.fillRect(239, 0, 7, 512);
    // خط متقطع في الوسط
    x.fillStyle = '#f2ecd8';
    for (var y = 0; y < 512; y += 128) x.fillRect(122, y, 12, 64);
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 8;
    return t;
  })();

  var hAsphalt = heightField(128, 40, 3);
  TEX.roadNormal = normalMapFromHeight(hAsphalt, 128, 7.0);
  TEX.roadRough = roughMapFromHeight(heightField(128, 22, 3), 128, 0.80, 0.96, false);
  TEX.roadAO = aoMapFromHeight(heightField(128, 18, 3), 128, 2.4);

  var hGround = heightField(128, 12, 4);
  TEX.groundNormal = normalMapFromHeight(hGround, 128, 6.0);
  TEX.groundRough = roughMapFromHeight(heightField(128, 10, 3), 128, 0.72, 1.0, false);
  TEX.groundAO = aoMapFromHeight(hGround, 128, 3.0);

  [TEX.paintNormal, TEX.roadNormal, TEX.groundNormal].forEach(function (t) { t.encoding = THREE.LinearEncoding; });
  [TEX.paintRough, TEX.roadRough, TEX.groundRough, TEX.roadAO, TEX.groundAO].forEach(function (t) {
    t.encoding = THREE.LinearEncoding; t.repeat.set(1, 1);
  });
  TEX.roadNormal.repeat.set(4, 24);
  TEX.roadRough.repeat.set(4, 24);
  TEX.roadAO.repeat.set(4, 24);
  TEX.asphalt.repeat.set(1, 6);
})();

/* ---------- قطع الأرض والطريق ---------- */
var CHUNK_LEN = 150, CHUNK_COUNT = 7;
var chunks = [];

var roadMat = new THREE.MeshStandardMaterial({
  color: 0xffffff, roughness: 0.9, metalness: 0.0,
  normalMap: TEX.roadNormal, roughnessMap: TEX.roadRough, aoMap: TEX.roadAO, aoMapIntensity: 0.9,
  normalScale: new THREE.Vector2(0.09, 0.09), map: TEX.asphalt
});

var shoulderMat = new THREE.MeshStandardMaterial({ color: 0x3a3630, roughness: 0.95, metalness: 0.0 });

function buildRoadGeometry(worldZ0, worldZ1, half, y) {
  half = half || ROAD_HALF; y = (y === undefined) ? 0.06 : y;
  var steps = 30, verts = [], uvs = [], idx = [];
  for (var i = 0; i <= steps; i++) {
    var z = worldZ0 + (worldZ1 - worldZ0) * (i / steps);
    var cx = roadX(z);
    var dx = roadDX(z);
    // اتجاه عمودي على الطريق
    var nx = 1, nz = -dx * 0.0; // الطريق يتمايل قليل، نستعمل عمودي على z
    verts.push(cx - half, y, z, cx + half, y, z);
    uvs.push(0, i / steps, 1, i / steps);
  }
  for (var i2 = 0; i2 < steps; i2++) {
    var a = i2 * 2, b = a + 1, c = a + 2, d = a + 3;
    idx.push(a, c, b, b, c, d);
  }
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('uv2', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildTerrainGeometry() {
  var segX = 26, segZ = 14, w = 420, l = CHUNK_LEN;
  var g = new THREE.PlaneGeometry(w, l, segX, segZ);
  g.rotateX(-Math.PI / 2);
  g.userData = { segX: segX, segZ: segZ, w: w, l: l };
  return g;
}

var terrainMat = new THREE.MeshStandardMaterial({
  color: 0xc98f5a, roughness: 0.95, metalness: 0.0,
  normalMap: TEX.groundNormal, roughnessMap: TEX.groundRough, aoMap: TEX.groundAO, aoMapIntensity: 0.75,
  normalScale: new THREE.Vector2(0.8, 0.8), flatShading: false
});
TEX.groundNormal.repeat.set(18, 6);
TEX.groundRough.repeat.set(18, 6);
TEX.groundAO.repeat.set(18, 6);

function displaceTerrain(mesh, z0) {
  if (!mesh.geometry.attributes.uv2) {
    mesh.geometry.setAttribute('uv2', mesh.geometry.attributes.uv.clone());
  }
  var p = mesh.geometry.attributes.position;
  var base = z0;
  for (var i = 0; i < p.count; i++) {
    var x = p.getX(i), z = p.getZ(i) + base;
    p.setY(i, terrainH(x, z));
  }
  p.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}

function buildChunks() {
for (var ci = 0; ci < CHUNK_COUNT; ci++) {
  var z0 = ci * CHUNK_LEN;
  var tg = buildTerrainGeometry();
  var terr = new THREE.Mesh(tg, terrainMat);
  terr.receiveShadow = true;
  terr.position.set(0, 0, z0 + CHUNK_LEN / 2);
  displaceTerrain(terr, z0 + CHUNK_LEN / 2);
  scene.add(terr);

  var rg = buildRoadGeometry(z0, z0 + CHUNK_LEN, ROAD_HALF, 0.18);
  var road = new THREE.Mesh(rg, roadMat);
  road.position.set(0, 0, 0);
  road.receiveShadow = true;
  scene.add(road);

  var sg = buildRoadGeometry(z0, z0 + CHUNK_LEN, ROAD_HALF + 3.0, 0.10);
  var sh = new THREE.Mesh(sg, shoulderMat);
  sh.receiveShadow = true;
  scene.add(sh);

  chunks.push({ terrain: terr, road: road, shoulder: sh, index: ci, z0: z0 });
}
}

function recycleChunks() {
  var baseZ = Math.floor(G.carZ / CHUNK_LEN) * CHUNK_LEN;
  for (var i = 0; i < chunks.length; i++) {
    var ch = chunks[i];
    var targetZ = baseZ + (i - 1) * CHUNK_LEN;
    if (Math.abs(ch.z0 - targetZ) > 1) {
      ch.z0 = targetZ;
      ch.road.geometry.dispose();
      ch.road.geometry = buildRoadGeometry(targetZ, targetZ + CHUNK_LEN, ROAD_HALF, 0.18);
      ch.shoulder.geometry.dispose();
      ch.shoulder.geometry = buildRoadGeometry(targetZ, targetZ + CHUNK_LEN, ROAD_HALF + 3.0, 0.10);
      ch.terrain.position.z = targetZ + CHUNK_LEN / 2;
      displaceTerrain(ch.terrain, targetZ + CHUNK_LEN / 2);
    }
  }
}
