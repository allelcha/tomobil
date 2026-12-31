/* ============================================================
   10-world.js : الكرهبة، البيئات الجزائرية، المناظر، المرور، الماء
   ============================================================ */

/* ---------- مولّد هيكل الكرهبة (loft حقيقي، ماشي علبة) ---------- */
function loftBody(sections, segs) {
  var P = segs || 16, verts = [], idx = [];
  for (var s = 0; s < sections.length; s++) {
    var sec = sections[s];
    var cy = (sec.y0 + sec.y1) / 2, h = (sec.y1 - sec.y0) / 2;
    for (var i = 0; i < P; i++) {
      var t = (i / P) * Math.PI * 2;
      var ct = Math.cos(t), st = Math.sin(t);
      var px = (ct < 0 ? -1 : 1) * Math.pow(Math.abs(ct), 0.82) * sec.w;
      var py = cy + (st < 0 ? -1 : 1) * Math.pow(Math.abs(st), 0.82) * h;
      verts.push(px, py, sec.z);
    }
  }
  for (var s2 = 0; s2 < sections.length - 1; s2++) {
    for (var i2 = 0; i2 < P; i2++) {
      var a = s2 * P + i2, b = s2 * P + (i2 + 1) % P;
      var c = (s2 + 1) * P + i2, d = (s2 + 1) * P + (i2 + 1) % P;
      idx.push(a, b, c, b, d, c);
    }
  }
  var first = 0, last = (sections.length - 1) * P;
  for (var i3 = 1; i3 < P - 1; i3++) {
    idx.push(last, last + i3, last + i3 + 1);
    idx.push(first, first + i3 + 1, first + i3);
  }
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* مقطع الهيكل: من الخلف (-z) للقدام (+z) */
var SECT_BODY = [
  { z: -2.16, w: 0.78, y0: 0.40, y1: 0.78 },
  { z: -1.96, w: 0.88, y0: 0.33, y1: 0.90 },
  { z: -1.55, w: 0.89, y0: 0.29, y1: 0.96 },
  { z: -1.00, w: 0.93, y0: 0.28, y1: 0.99 },
  { z: -0.20, w: 0.94, y0: 0.28, y1: 1.00 },
  { z:  0.55, w: 0.93, y0: 0.28, y1: 0.98 },
  { z:  1.25, w: 0.90, y0: 0.30, y1: 0.91 },
  { z:  1.86, w: 0.86, y0: 0.35, y1: 0.82 },
  { z:  2.16, w: 0.76, y0: 0.40, y1: 0.74 }
];
var SECT_GREEN = [
  { z: -1.48, w: 0.54, y0: 0.95, y1: 1.01 },
  { z: -1.16, w: 0.70, y0: 0.95, y1: 1.25 },
  { z: -0.62, w: 0.75, y0: 0.95, y1: 1.38 },
  { z:  0.10, w: 0.74, y0: 0.95, y1: 1.39 },
  { z:  0.62, w: 0.65, y0: 0.95, y1: 1.19 },
  { z:  0.96, w: 0.55, y0: 0.95, y1: 1.01 }
];

var GEO_CAR_BODY = loftBody(SECT_BODY, 18);
var GEO_CAR_GREEN = loftBody(SECT_GREEN, 16);
var GEO_CAR_ROOF = new THREE.BoxGeometry(1.16, 0.045, 1.02);
var GEO_CAR_TIRE = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20);
GEO_CAR_TIRE.rotateZ(Math.PI / 2);
var GEO_CAR_RIM = new THREE.CylinderGeometry(0.205, 0.205, 0.28, 12);
GEO_CAR_RIM.rotateZ(Math.PI / 2);
var GEO_CAR_HL = new THREE.SphereGeometry(1, 10, 7);
var GEO_CAR_TAIL = new THREE.BoxGeometry(1, 1, 1);

var MAT_CAR_GLASS = new THREE.MeshStandardMaterial({ color: 0x33506e, metalness: 0.30, roughness: 0.14, emissive: 0x0e1a28, emissiveIntensity: 1.3 });
var MAT_CAR_RUBBER = new THREE.MeshStandardMaterial({ color: 0x0c0c0f, roughness: 0.96, metalness: 0.0 });
var MAT_CAR_RIM = new THREE.MeshStandardMaterial({ color: 0xc3cad8, metalness: 0.92, roughness: 0.26 });
var MAT_CAR_DARK = new THREE.MeshStandardMaterial({ color: 0x14111c, roughness: 0.7, metalness: 0.25 });
var MAT_CAR_CHROME = new THREE.MeshStandardMaterial({ color: 0xd7dded, metalness: 0.95, roughness: 0.22 });

function makeCar(paintHex, opts) {
  opts = opts || {};
  var g = new THREE.Group();
  var ws = [];
  var paint = new THREE.MeshStandardMaterial({
    color: paintHex, metalness: 0.40, roughness: 0.34,
    normalMap: TEX.paintNormal, normalScale: new THREE.Vector2(0.22, 0.22),
    roughnessMap: TEX.paintRough
  });
  var body = new THREE.Mesh(GEO_CAR_BODY, paint);
  body.castShadow = true; body.receiveShadow = true; g.add(body);

  var green = new THREE.Mesh(GEO_CAR_GREEN, MAT_CAR_GLASS);
  green.castShadow = true; g.add(green);

  var roof = new THREE.Mesh(GEO_CAR_ROOF, paint);
  roof.position.set(0, 1.372, -0.30); roof.castShadow = true; g.add(roof);

  // عجلات
  [[-0.87, 1.36], [0.87, 1.36], [-0.87, -1.34], [0.87, -1.34]].forEach(function (p) {
    var w = new THREE.Mesh(GEO_CAR_TIRE, MAT_CAR_RUBBER);
    w.position.set(p[0], 0.36, p[1]); w.castShadow = true;
    g.add(w); ws.push(w);
    var rim = new THREE.Mesh(GEO_CAR_RIM, MAT_CAR_RIM);
    rim.position.set(p[0], 0.36, p[1]);
    g.add(rim); ws.push(rim);
  });

  // أضواء أمامية
  var headMat = new THREE.MeshStandardMaterial({ color: 0xfff8e0, emissive: 0xfff0c0, emissiveIntensity: opts.night ? 2.2 : 0.7, roughness: 0.15, metalness: 0.1 });
  [-0.52, 0.52].forEach(function (x) {
    var hl = new THREE.Mesh(GEO_CAR_HL, headMat);
    hl.scale.set(0.26, 0.09, 0.10);
    hl.position.set(x, 0.74, 2.03); g.add(hl);
  });
  // أضواء خلفية + شريط
  var tailMat = new THREE.MeshStandardMaterial({ color: 0xff2a33, emissive: 0xff1f2a, emissiveIntensity: 1.1, roughness: 0.3 });
  [-0.50, 0.50].forEach(function (x) {
    var tl = new THREE.Mesh(GEO_CAR_TAIL, tailMat);
    tl.scale.set(0.30, 0.11, 0.06);
    tl.position.set(x, 0.79, -2.10); g.add(tl);
  });
  var bar = new THREE.Mesh(GEO_CAR_TAIL, tailMat);
  bar.scale.set(0.52, 0.045, 0.05); bar.position.set(0, 0.79, -2.11); g.add(bar);

  // شبك + مصدّات
  var grille = new THREE.Mesh(GEO_CAR_TAIL, MAT_CAR_DARK);
  grille.scale.set(0.80, 0.16, 0.06); grille.position.set(0, 0.56, 2.09); g.add(grille);
  var lipF = new THREE.Mesh(GEO_CAR_TAIL, MAT_CAR_DARK);
  lipF.scale.set(1.28, 0.10, 0.14); lipF.position.set(0, 0.40, 1.98); g.add(lipF);
  var lipR = new THREE.Mesh(GEO_CAR_TAIL, MAT_CAR_DARK);
  lipR.scale.set(1.22, 0.10, 0.14); lipR.position.set(0, 0.40, -2.02); g.add(lipR);

  if (opts.detail) {
    // مرايا + سبويلر + عادم
    [-1.02, 1.02].forEach(function (x) {
      var m = new THREE.Mesh(GEO_CAR_TAIL, MAT_CAR_DARK);
      m.scale.set(0.16, 0.07, 0.10); m.position.set(x, 1.00, 0.62); g.add(m);
    });
    var sp = new THREE.Mesh(GEO_CAR_TAIL, MAT_CAR_DARK);
    sp.scale.set(1.30, 0.05, 0.22); sp.position.set(0, 1.02, -1.92); g.add(sp);
    var ex = new THREE.Mesh(GEO_CAR_TAIL, MAT_CAR_CHROME);
    ex.scale.set(0.16, 0.09, 0.10); ex.position.set(0.44, 0.33, -2.14); g.add(ex);
  }
  g.userData.proc = g.children.slice();
  if (opts.model) useRealModel(g, opts.model);
  return { group: g, wheels: ws, paint: paint, head: headMat };
}

/* ---------- كرهبة اللاعب ---------- */
var player = new THREE.Group();
var _pc = makeCar(0x7b3ff2, { detail: true, night: true });
var playerWheels = _pc.wheels;
var playerPaint = _pc.paint;
var playerHeadMat = _pc.head;
player.add(_pc.group);
player.position.set(0, 0, 0);
scene.add(player);


/* ---------- موديل سيارة حقيقي (GLB مضمّن) ---------- */
var REAL_CAR = null, realCarReady = false;
(function loadRealCarModel() {
  if (window.location.search.indexOf('nocar=1') >= 0) return;
  if (!window.__CARB64 || !THREE.GLTFLoader) return;
  try {
    var bin = atob(window.__CARB64);
    var n = bin.length, buf = new Uint8Array(n);
    for (var i = 0; i < n; i++) buf[i] = bin.charCodeAt(i);
    window.__CARB64 = null;
    var ldr = new THREE.GLTFLoader();
    ldr.parse(buf.buffer, '', function (gltf) {
      var root = gltf.scene;
      var box = new THREE.Box3().setFromObject(root);
      var size = box.getSize(new THREE.Vector3());
      if (size.x > size.z) root.rotation.y = Math.PI / 2;
      if (window.location.search.indexOf('flipcar=1') >= 0) root.rotation.y += Math.PI;
      root.updateMatrixWorld(true);
      box.setFromObject(root); size = box.getSize(new THREE.Vector3());
      var sc = 4.35 / size.z;
      root.scale.setScalar(sc);
      root.updateMatrixWorld(true);
      box.setFromObject(root);
      var c = box.getCenter(new THREE.Vector3());
      root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y;
      root.traverse(function (o) {
        if (o.isMesh) {
          o.castShadow = true; o.receiveShadow = true;
          if (o.material) { o.material.metalness = Math.min(1, (o.material.metalness === undefined ? 0.6 : o.material.metalness)); }
        }
      });
      REAL_CAR = root;
      realCarReady = true;
      for (var k = 0; k < _pc.group.children.length; k++) _pc.group.children[k].visible = false;
      player.add(root);
      window.__carLoaded = true;
    }, function (err) { window.__carError = String(err && err.message || err); });
  } catch (e) { window.__carError = String(e && e.message || e); }
})();

/* ---------- مكتبة موديلات السيارات ---------- */
var CAR_LIB = { ready: {}, pending: [] };
var MODEL_FLIP = {};

function fitCarModel(root, len, key) {
  var box = new THREE.Box3().setFromObject(root);
  var size = box.getSize(new THREE.Vector3());
  if (size.x > size.z) root.rotation.y = Math.PI / 2;
  if (MODEL_FLIP[key]) root.rotation.y += Math.PI;
  root.updateMatrixWorld(true);
  box.setFromObject(root); size = box.getSize(new THREE.Vector3());
  root.scale.setScalar(len / Math.max(0.001, size.z));
  root.updateMatrixWorld(true);
  box.setFromObject(root);
  var c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y;
  root.traverse(function (o) {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  return root;
}

function mountRealModel(group, proto) {
  if (group.userData.real) return;
  var clone = proto.clone(true);
  var proc = group.userData.proc || [];
  for (var i = 0; i < proc.length; i++) proc[i].visible = false;
  group.userData.real = clone;
  group.add(clone);
}

function useRealModel(group, key) {
  if (group.userData.real) return;
  if (CAR_LIB.ready[key]) { mountRealModel(group, CAR_LIB.ready[key]); return; }
  CAR_LIB.pending.push({ group: group, key: key });
}

(function loadCarModels() {
  var MB = window.__MB;
  if (!MB || !THREE.GLTFLoader) return;
  if (window.location.search.indexOf('nocar=1') >= 0) return;
  var keys = [], k;
  for (k in MB) if (Object.prototype.hasOwnProperty.call(MB, k)) keys.push(k);
  var ldr = new THREE.GLTFLoader();
  var done = 0;
  keys.forEach(function (key) {
    try {
      var s = MB[key]; MB[key] = null;
      var bin = atob(s), n = bin.length, buf = new Uint8Array(n);
      for (var i = 0; i < n; i++) buf[i] = bin.charCodeAt(i);
      ldr.parse(buf.buffer, '', function (gltf) {
        CAR_LIB.ready[key] = fitCarModel(gltf.scene, key === 'police' ? 4.60 : 4.35, key);
        done++; window.__modelsLoaded = done;
        var keep = [];
        for (var j = 0; j < CAR_LIB.pending.length; j++) {
          var p = CAR_LIB.pending[j];
          if (CAR_LIB.ready[p.key]) mountRealModel(p.group, CAR_LIB.ready[p.key]);
          else keep.push(p);
        }
        CAR_LIB.pending = keep;
      }, function (err) { window.__modelsError = String(err && err.message || err); });
    } catch (e) { window.__modelsError = String(e && e.message || e); }
  });
})();

/* ---------- البيئات ---------- */
var BIOMES = [
  { // 0 — الصحراء
    name: 'الصحراء', key: 'desert',
    ground: 0xd6a468, groundRough: 0.95,
    skyTop: 0x2b2350, horizon: 0xff9f5c, fog: 0xd9a06a,
    sun: 0xffd2a0, sunI: 1.9, hemiSky: 0x9fb4ff, hemiGround: 0x6b4a2a,
    water: 0x2f6f8a, waterOn: true
  },
  { // 1 — جرجرة
    name: 'جرجرة', key: 'mountain',
    ground: 0x5d6b4a, groundRough: 0.9,
    skyTop: 0x1d2a52, horizon: 0x9fc4ff, fog: 0x93a9c9,
    sun: 0xfff0d0, sunI: 2.1, hemiSky: 0xa8c8ff, hemiGround: 0x2f3a26,
    water: 0x2f6f8a, waterOn: false
  },
  { // 2 — الساحل
    name: 'الساحل', key: 'coast',
    ground: 0xcbb083, groundRough: 0.92,
    skyTop: 0x122a4a, horizon: 0xffb680, fog: 0xa9bccf,
    sun: 0xffe0b0, sunI: 1.9, hemiSky: 0x9fc4ff, hemiGround: 0x4a3b2a,
    water: 0x1f5f7a, waterOn: true
  },
  { // 3 — المدينة
    name: 'المدينة', key: 'city',
    ground: 0x8a867f, groundRough: 0.98,
    skyTop: 0x25314a, horizon: 0xc9b6a2, fog: 0xb6aea3,
    sun: 0xffe9c8, sunI: 1.65, hemiSky: 0x9fb0c8, hemiGround: 0x4a453e,
    water: 0x2f6f8a, waterOn: false
  }
];
var BIOME_LEN = 760;

function biomeIndexAt(z) {
  var d = Math.max(0, z);
  return Math.floor(d / BIOME_LEN) % BIOMES.length;
}
function biomeBlend(z) {
  var inBiome = (z % BIOME_LEN) / BIOME_LEN;
  var t = smoothstep(0.82, 1.0, inBiome);
  return { a: biomeIndexAt(z), b: (biomeIndexAt(z) + 1) % BIOMES.length, t: t };
}

/* تعديل التضاريس: حوض ماء على اليسار في الصحراء والساحل */
G.terrainMod = function (x, z, h) {
  var b = biomeIndexAt(z);
  if (b === 0 || b === 2) {
    var d = x - roadX(z);
    var basin = smoothstep(-42, -72, d);
    if (basin > 0) h = lerp(h, -3.4, basin * (b === 2 ? 1.0 : 0.85));
  }
  return h;
};
buildChunks();

/* ---------- الماء: انعكاس مستوي (planar reflection) ---------- */
var waterGeo = new THREE.PlaneGeometry(240, 320, 1, 1);
var water = new THREE.Reflector(waterGeo, {
  clipBias: 0.004,
  textureWidth: 320,
  textureHeight: 320,
  color: 0x9fb6c9
});
water.rotation.x = -Math.PI / 2;
water.position.set(-160, -0.35, 160);
scene.add(water);

/* ---------- الأشجار والنباتات (subsurface scattering) ---------- */
function sssMaterial(baseColor, transColor) {
  var m = new THREE.ShaderMaterial({
    uniforms: {
      base: { value: new THREE.Color(baseColor) },
      trans: { value: new THREE.Color(transColor) },
      sunDir: { value: new THREE.Vector3(0.3, 0.8, 0.4).normalize() },
      sunCol: { value: new THREE.Color(0xfff0d0) },
      sunI: { value: 1.6 },
      amb: { value: new THREE.Color(0x445566) },
      fogColor: { value: new THREE.Color(0xd9a06a) },
      fogDensity: { value: 0.0042 }
    },
    vertexShader: [
      'varying vec3 vN; varying vec3 vW;',
      'void main(){',
      '  vec4 wp = modelMatrix * vec4(position,1.0);',
      '  vW = wp.xyz;',
      '  vN = normalize(mat3(modelMatrix) * normal);',
      '  gl_Position = projectionMatrix * viewMatrix * wp;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 base, trans, sunDir, sunCol, amb, fogColor;',
      'uniform float sunI, fogDensity;',
      'varying vec3 vN; varying vec3 vW;',
      'void main(){',
      '  vec3 N = normalize(vN);',
      '  vec3 L = normalize(sunDir);',
      '  vec3 V = normalize(cameraPosition - vW);',
      // wrap diffuse (نبات رطب)
      '  float wrap = clamp((dot(N,L) + 0.45) / 1.45, 0.0, 1.0);',
      // الضوء النافذ من ورا الورقة
      '  float back = pow(clamp(dot(-N, L), 0.0, 1.0), 1.4);',
      '  float trans2 = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * back;',
      '  vec3 col = base * (amb + sunCol * sunI * wrap * 0.85);',
      '  col += trans * trans2 * sunI * 1.5;',
      '  float fd = length(cameraPosition - vW);',
      '  float f = 1.0 - exp(-fogDensity*fogDensity*fd*fd);',
      '  col = mix(col, fogColor, clamp(f,0.0,1.0));',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  });
  return m;
}
var frondMat = sssMaterial(0x2f6b2a, 0x9fe06a);
var cactusMat = sssMaterial(0x3f7a3a, 0x8fd06a);
var leafMat = sssMaterial(0x28572a, 0x7fd05a);

function makePalm() {
  var g = new THREE.Group();
  var trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2a, roughness: 0.95 });
  var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 5.2, 6), trunkMat);
  trunk.position.y = 2.6; trunk.castShadow = true; g.add(trunk);
  var frondGeo = new THREE.ConeGeometry(0.5, 3.1, 4, 1, true);
  frondGeo.rotateX(Math.PI / 2);
  frondGeo.translate(0, 0, 1.5);
  for (var i = 0; i < 7; i++) {
    var f = new THREE.Mesh(frondGeo, frondMat);
    f.position.y = 5.1;
    f.rotation.y = (i / 7) * Math.PI * 2;
    f.rotation.x = -0.35 - (i % 3) * 0.18;
    f.scale.set(1, 0.55, 1);
    g.add(f);
  }
  return g;
}
function makePine() {
  var g = new THREE.Group();
  var trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.0, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a3423, roughness: 0.95 }));
  trunk.position.y = 1.0; g.add(trunk);
  for (var i = 0; i < 3; i++) {
    var c = new THREE.Mesh(new THREE.ConeGeometry(1.5 - i * 0.36, 1.8, 7), leafMat);
    c.position.y = 1.8 + i * 1.05; c.castShadow = true; g.add(c);
  }
  return g;
}
function makeCactus() {
  var g = new THREE.Group();
  var body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 2.6, 8), cactusMat);
  body.position.y = 1.3; body.castShadow = true; g.add(body);
  var arm = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.1, 6), cactusMat);
  arm.position.set(0.42, 1.7, 0); arm.rotation.z = 0.5; g.add(arm);
  var arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 6), cactusMat);
  arm2.position.set(-0.4, 1.25, 0.1); arm2.rotation.z = -0.6; g.add(arm2);
  return g;
}
function makeRock() {
  var geo = new THREE.IcosahedronGeometry(1, 0);
  var p = geo.attributes.position;
  for (var i = 0; i < p.count; i++) {
    p.setXYZ(i, p.getX(i) * (0.7 + hash2(i, 1) * 0.8), p.getY(i) * (0.5 + hash2(i, 2) * 0.7), p.getZ(i) * (0.7 + hash2(i, 3) * 0.8));
  }
  geo.computeVertexNormals();
  var m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    color: 0x8a7256, roughness: 0.95, metalness: 0.0,
    normalMap: TEX.groundNormal, normalScale: new THREE.Vector2(1.2, 1.2), roughnessMap: TEX.groundRough
  }));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function makeKsur() { // قصر صحراوي
  var g = new THREE.Group();
  var w = 3 + hash2(1, 2) * 2, h = 2.6 + hash2(2, 3) * 1.8, d = 3 + hash2(3, 4) * 2;
  var m = new THREE.MeshStandardMaterial({ color: 0xc08a5a, roughness: 0.93 });
  var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
  var par = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 0.28, d * 1.04), new THREE.MeshStandardMaterial({ color: 0xa8744a, roughness: 0.95 }));
  par.position.y = h + 0.1; g.add(par);
  // فتحات
  var win = new THREE.MeshStandardMaterial({ color: 0x2a1a12, roughness: 0.8 });
  for (var i = 0; i < 3; i++) {
    var wm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.7, 0.08), win);
    wm.position.set(-w / 2 + 0.9 + i * 1.1, h * 0.55, d / 2 + 0.02); g.add(wm);
  }
  return g;
}
function makeHouse() { // دار ساحلية
  var g = new THREE.Group();
  var w = 3.2, h = 2.8, d = 3.2;
  var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: 0xf0eadc, roughness: 0.85 }));
  b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
  var roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.82, 1.1, 4), new THREE.MeshStandardMaterial({ color: 0xb35a3c, roughness: 0.8 }));
  roof.position.y = h + 0.5; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  var door = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.08), new THREE.MeshStandardMaterial({ color: 0x2c5fa8, roughness: 0.6 }));
  door.position.set(0, 0.75, d / 2 + 0.02); g.add(door);
  return g;
}
function makeStoneHouse() { // دار جبلية
  var g = new THREE.Group();
  var w = 3.0, h = 2.6, d = 3.0;
  var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({
    color: 0x9a8f7a, roughness: 0.95, normalMap: TEX.groundNormal, normalScale: new THREE.Vector2(1.4, 1.4)
  }));
  b.position.y = h / 2; b.castShadow = true; b.receiveShadow = true; g.add(b);
  var roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.8, 1.2, 4), new THREE.MeshStandardMaterial({ color: 0x8a3f2a, roughness: 0.85 }));
  roof.position.y = h + 0.55; roof.rotation.y = Math.PI / 4; g.add(roof);
  return g;
}

/* ---------- لوحات الطرق بالعربية ---------- */
function signTexture(lines, bg, fg) {
  var c = document.createElement('canvas'); c.width = 512; c.height = 256;
  var x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 512, 256);
  x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(10, 10, 492, 236);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.direction = 'rtl';
  var n = lines.length;
  for (var i = 0; i < n; i++) {
    x.font = 'bold ' + (n > 1 ? 74 : 96) + 'px "Noto Sans Arabic", Tahoma, sans-serif';
    x.fillText(lines[i], 256, 128 + (i - (n - 1) / 2) * 92);
  }
  var t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 4;
  return t;
}
var SIGN_TEXTS = [
  { l: ['الجزائر', '١٦ كم'], bg: '#1b4f9c', fg: '#ffffff' },
  { l: ['قسنطينة', '٤٥ كم'], bg: '#1b4f9c', fg: '#ffffff' },
  { l: ['جرجرة'], bg: '#1a6b3c', fg: '#ffffff' },
  { l: ['تلمسان', '١٢٠ كم'], bg: '#1b4f9c', fg: '#ffffff' },
  { l: ['خطر', 'منعرجات'], bg: '#f2c200', fg: '#1a1a1a' },
  { l: ['السرعة', '٨٠'], bg: '#ffffff', fg: '#c1121f' }
];
function makeSign(i) {
  var g = new THREE.Group();
  var post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.8, roughness: 0.4 }));
  post.position.y = 1.6; g.add(post);
  var s = SIGN_TEXTS[i % SIGN_TEXTS.length];
  var panel = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2),
    new THREE.MeshStandardMaterial({ map: signTexture(s.l, s.bg, s.fg), roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide }));
  panel.position.set(0, 2.9, 0.06);
  panel.castShadow = true;
  g.add(panel);
  return g;
}

/* ---------- أعمدة النور + شعاع ضوئي (volumetric) ---------- */
function makeLamp() {
  var g = new THREE.Group();
  var metal = new THREE.MeshStandardMaterial({ color: 0x6f7784, metalness: 0.85, roughness: 0.35 });
  var post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.4, 6), metal);
  post.position.y = 3.2; post.castShadow = true; g.add(post);
  var arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), metal);
  arm.position.set(0.75, 6.35, 0); g.add(arm);
  var headMat = new THREE.MeshStandardMaterial({ color: 0xfff0c0, emissive: 0xffcf80, emissiveIntensity: 0.2, roughness: 0.3 });
  var head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.3), headMat);
  head.position.set(1.45, 6.28, 0); g.add(head);
  var beamMat = new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide
  });
  var beam = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 10, 1, true), beamMat);
  beam.position.set(1.45, 2.1, 0);
  beam.rotation.x = Math.PI; // مقلوب: القمة فوق
  g.add(beam);
  g.userData.head = headMat;
  g.userData.beam = beamMat;
  return g;
}

/* ---------- مجمّع المناظر ---------- */
function Pool(count, spacing, builder, opts) {
  this.items = [];
  this.count = count;
  this.spacing = spacing;
  this.opts = opts || {};
  for (var i = 0; i < count; i++) {
    var o = builder(i);
    scene.add(o);
    this.items.push({ obj: o, z: i * spacing, side: i % 2 ? 1 : -1, seed: i * 7.31 + 1 });
  }
}
Pool.prototype.update = function (carZ, placer) {
  for (var i = 0; i < this.items.length; i++) {
    var it = this.items[i];
    if (it.z < carZ - 70) it.z += this.count * this.spacing;
    placer(it);
  }
};

var palms = new Pool(16, 34, makePalm);
var pines = new Pool(16, 32, makePine);
var cacti = new Pool(10, 46, makeCactus);
var rocks = new Pool(18, 30, makeRock);
var ksurs = new Pool(6, 150, makeKsur);
var houses = new Pool(8, 120, makeHouse);
var stoneHouses = new Pool(6, 140, makeStoneHouse);
var signs = new Pool(6, 190, makeSign);
var lamps = new Pool(12, 52, makeLamp);

/* ---------- المدينة ---------- */
var _cityWinTex = (function () {
  var c = document.createElement('canvas'); c.width = 64; c.height = 64;
  var x = c.getContext('2d');
  x.fillStyle = '#1d2129'; x.fillRect(0, 0, 64, 64);
  for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
    var lit = ((i * 7 + j * 13 + 5) % 5) < 3;
    x.fillStyle = lit ? '#ffe6a8' : '#2b3140';
    x.fillRect(i * 16 + 3, j * 16 + 4, 10, 9);
  }
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.encoding = THREE.sRGBEncoding;
  return t;
})();

function makeBuilding(i) {
  var g = new THREE.Group();
  var r1 = hash2(i * 3.1, 1.7), r2 = hash2(i * 5.3, 2.9), r3 = hash2(i * 7.9, 6.1);
  var w = 6 + r1 * 7, d = 6 + r2 * 8, h = 9 + r3 * 25;
  var tex = _cityWinTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(h / 3.2)));
  var mat = new THREE.MeshStandardMaterial({
    color: 0xd9d3c9, roughness: 0.86, metalness: 0.04,
    map: tex, emissiveMap: tex, emissive: 0xffd9a0, emissiveIntensity: 0
  });
  var body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  var roof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.9, d * 0.5),
    new THREE.MeshStandardMaterial({ color: 0x8f8a82, roughness: 0.95 }));
  roof.position.y = h + 0.45; g.add(roof);
  // قاعدة كتغطي ميلان الأرض
  var plinth = new THREE.Mesh(new THREE.BoxGeometry(w * 1.04, 5.5, d * 1.04),
    new THREE.MeshStandardMaterial({ color: 0x8d877f, roughness: 0.97 }));
  plinth.position.y = -2.5; plinth.receiveShadow = true; g.add(plinth);
  g.userData.mat = mat;
  return g;
}

function makeSidewalk() {
  var m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.3, 29),
    new THREE.MeshStandardMaterial({ color: 0xb8b3ab, roughness: 0.96 }));
  m.receiveShadow = true;
  return m;
}

function makeTrafficLight(i) {
  var g = new THREE.Group();
  var metal = new THREE.MeshStandardMaterial({ color: 0x3b3f47, metalness: 0.8, roughness: 0.42 });
  var post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.6, 6), metal);
  post.position.y = 2.3; g.add(post);
  var arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.12), metal);
  arm.position.set(-1.3, 4.5, 0); g.add(arm);
  var box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.92, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.75 }));
  box.position.set(-2.4, 4.05, 0); g.add(box);
  var cols = [0xff2b2b, 0xffb020, 0x2bff5a];
  var lamps = [];
  for (var k = 0; k < 3; k++) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(0.115, 8, 6),
      new THREE.MeshStandardMaterial({ color: cols[k], emissive: cols[k], emissiveIntensity: 0.12, roughness: 0.4 }));
    m.position.set(-2.4, 4.34 - k * 0.29, 0.17); g.add(m); lamps.push(m);
  }
  g.userData.lamps = lamps;
  g.userData.phase = (i % 3);
  return g;
}

function makeCrosswalk() {
  var c = document.createElement('canvas'); c.width = 128; c.height = 32;
  var x = c.getContext('2d');
  x.clearRect(0, 0, 128, 32);
  x.fillStyle = '#f0efe9';
  for (var i = 0; i < 8; i++) x.fillRect(i * 16 + 3, 0, 9, 32);
  var tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  var m = new THREE.Mesh(new THREE.PlaneGeometry(15, 3.6),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.9 }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

var BILL_ADS = ['طوموبيل 3D', 'قهوة الصباح', 'روح للبحر', 'عنابة', 'شباب الجزائر', 'فول و زيت'];
function makeBillboard(i) {
  var g = new THREE.Group();
  var postMat = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.7, roughness: 0.5 });
  [-1.6, 1.6].forEach(function (x) {
    var p = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 5.4, 6), postMat);
    p.position.set(x, 2.7, 0); g.add(p);
  });
  var c = document.createElement('canvas'); c.width = 512; c.height = 192;
  var x = c.getContext('2d');
  var hue = (i * 47) % 360;
  x.fillStyle = 'hsl(' + hue + ',62%,42%)';
  x.fillRect(0, 0, 512, 192);
  x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(0, 120, 512, 72);
  x.fillStyle = '#fff';
  x.font = 'bold 66px system-ui, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(BILL_ADS[i % BILL_ADS.length], 256, 74);
  x.font = 'bold 30px system-ui, sans-serif';
  x.fillStyle = '#ffe6a8';
  x.fillText('الطريق الجزائري', 256, 148);
  var tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding;
  var panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.7, 0.16),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.25 }));
  panel.position.y = 4.6; panel.castShadow = true; g.add(panel);
  return g;
}

var cityBuildingsPool = new Pool(12, 38, makeBuilding);
var sidewalks = new Pool(14, 28, makeSidewalk);
var trafficLights = new Pool(9, 72, makeTrafficLight);
var crosswalks = new Pool(4, 165, makeCrosswalk);
var billboards = new Pool(5, 130, makeBillboard);

/* ---------- المرور ---------- */
var TRAFFIC_COLORS = [0xe8e8ea, 0x1f6fb2, 0xc1121f, 0x2a9d8f, 0xe9a44c, 0x8a8f98];
var TRAFFIC_MODELS = ['sedan', 'hatch', 'taxi'];
function makeTrafficCar(color, key) {
  return makeCar(color, { detail: false, model: key || 'sedan' }).group;
}
var traffic = [];
for (var ti = 0; ti < 7; ti++) {
  var tc = makeTrafficCar(TRAFFIC_COLORS[ti % TRAFFIC_COLORS.length], TRAFFIC_MODELS[ti % TRAFFIC_MODELS.length]);
  scene.add(tc);
  traffic.push({
    obj: tc,
    z: 60 + ti * 55,
    lane: [-2.6, 0, 2.6][ti % 3],
    speed: 11 + (ti % 4) * 3,
    color: TRAFFIC_COLORS[ti % TRAFFIC_COLORS.length]
  });
}


/* ---------- الشرطة ---------- */
var police = [];
var POLICE_N = 3;
var _polMat = {
  blue: new THREE.MeshStandardMaterial({ color: 0x2b6bff, emissive: 0x1e5bff, emissiveIntensity: 3.0, roughness: 0.4 }),
  red: new THREE.MeshStandardMaterial({ color: 0xff2233, emissive: 0xff1122, emissiveIntensity: 3.0, roughness: 0.4 }),
  white: new THREE.MeshStandardMaterial({ color: 0xf2f4fa, metalness: 0.4, roughness: 0.35 })
};
(function buildPolice() {
  for (var i = 0; i < POLICE_N; i++) {
    var car = makeCar(0xf2f4fa, { detail: true, model: 'police' });
    // شريط الأضواء فوق السقف
    var barB = new THREE.Mesh(GEO_CAR_TAIL, _polMat.blue);
    barB.scale.set(0.34, 0.09, 0.20); barB.position.set(-0.26, 1.42, -0.30); car.group.add(barB);
    var barR = new THREE.Mesh(GEO_CAR_TAIL, _polMat.red);
    barR.scale.set(0.34, 0.09, 0.20); barR.position.set(0.26, 1.42, -0.30); car.group.add(barR);
    // شريط أزرق على الجنب
    var stripe = new THREE.Mesh(GEO_CAR_TAIL, _polMat.blue);
    stripe.scale.set(0.06, 0.16, 2.4); stripe.position.set(-0.93, 0.62, -0.1); car.group.add(stripe);
    var stripe2 = new THREE.Mesh(GEO_CAR_TAIL, _polMat.blue);
    stripe2.scale.set(0.06, 0.16, 2.4); stripe2.position.set(0.93, 0.62, -0.1); car.group.add(stripe2);
    // هالة ضوء
    var halo = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0x3b7bff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(0, 1.45, -0.30); car.group.add(halo);
    var haloR = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xff3344, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    haloR.position.set(0, 1.45, -0.30); car.group.add(haloR);
    car.group.visible = false;
    scene.add(car.group);
    police.push({ obj: car.group, z: 0, lane: 0, speed: 0, active: false, cd: 0, blue: barB, red: barR, halo: halo, haloR: haloR });
  }
})();

function resetPolice(carZ) {
  for (var i = 0; i < police.length; i++) {
    var p = police[i];
    p.active = false;
    p.obj.visible = false;
    p.z = carZ - 14 - i * 10;
    p.lane = (i - 1) * 2.2;
    p.speed = 0;
    p.cd = 0;
  }
}

function updatePolice(dt, carZ, carX, playerLat, playerSpeed, heatOn) {
  var t = performance.now() * 0.001;
  for (var i = 0; i < police.length; i++) {
    var p = police[i];
    // يظهرو غير كي تطلع الشدّة
    if (!p.active) {
      if (heatOn) { p.active = true; p.obj.visible = true; p.z = carZ - 58 - i * 15; p.lane = (i - 1) * 2.2; }
      else continue;
    }
    // كل واحد عندو بلاصة: واحد قدام، واحد جنب، واحد ورا
    var slot = [7.5, 2.5, -13][i % 3];
    var err = (carZ + slot) - p.z;
    p.speed = Math.max(8, playerSpeed + clamp(err * 1.1, -14, 34));
    p.z += p.speed * dt;
    // يتقربو من مسار اللاعب (بلاصة بلاصة، ماشي فوقو)
    var want = clamp(playerLat + [2.7, -2.7, 0][i % 3], -3.6, 3.6);
    p.lane += (want - p.lane) * clamp(dt * 1.4, 0, 1);
    var px = roadX(p.z) + p.lane;
    p.obj.position.set(px, 0, p.z);
    p.obj.rotation.y = Math.atan2(roadX(p.z + 2) - roadX(p.z - 2), 4);
    // أضواء وامضة
    if (p.cd > 0) p.cd -= dt;
    var f = (Math.sin(t * 9 + i * 2) > 0) ? 1 : 0;
    p.blue.material.emissiveIntensity = f ? 4.5 : 0.5;
    p.red.material.emissiveIntensity = f ? 0.5 : 4.5;
    p.halo.material.opacity = f ? 0.75 : 0.05;
    p.haloR.material.opacity = f ? 0.05 : 0.75;
  }
}

function nearestCopDist(carZ, carX) {
  var best = 999;
  for (var i = 0; i < police.length; i++) {
    var p = police[i];
    if (!p.active) continue;
    var dz = p.z - carZ;
    var dx = p.obj.position.x - carX;
    var d = Math.sqrt(dz * dz + dx * dx);
    if (d < best) best = d;
  }
  return best;
}


/* ---------- المتسابقين (سباق) ---------- */
var rivals = [];
var RIVAL_COLORS = [0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d];
(function buildRivals() {
  for (var i = 0; i < 3; i++) {
    var c = makeCar(RIVAL_COLORS[i % RIVAL_COLORS.length], { detail: true, model: ['hatch', 'taxi', 'sedan'][i % 3] });
    c.group.visible = false;
    scene.add(c.group);
    rivals.push({ obj: c.group, dist: -10 - i * 8, speed: 0, lane: (i - 1) * 2.4, base: 44 + i * 2.5, ph: i * 1.7, finished: false });
  }
})();
function resetRivals() {
  for (var i = 0; i < rivals.length; i++) {
    var r = rivals[i];
    r.dist = -10 - i * 8; r.speed = 0; r.lane = (i - 1) * 2.4; r.finished = false;
    r.obj.visible = false;
  }
}
function updateRivals(dt, playerDist, raceOn) {
  for (var i = 0; i < rivals.length; i++) {
    var r = rivals[i];
    if (!raceOn) { r.obj.visible = false; continue; }
    r.obj.visible = true;
    var t = performance.now() * 0.001 + r.ph;
    var target = r.base + Math.sin(t * 0.5) * 4;
    r.speed += (target - r.speed) * clamp(dt * 1.5, 0, 1);
    r.dist += r.speed * dt;
    r.lane = clamp(Math.sin(t * 0.37) * 2.3, -2.8, 2.8);
    var z = r.dist;
    r.obj.position.set(roadX(z) + r.lane, 0, z);
    r.obj.rotation.y = Math.atan2(roadX(z + 2) - roadX(z - 2), 4);
    var dz = z - playerDist;
    r.obj.visible = dz > -60 && dz < 320;
  }
}


/* ---------- خط النهاية ---------- */
var finishGroup = new THREE.Group();
(function buildFinish() {
  var c = document.createElement('canvas'); c.width = 256; c.height = 32;
  var x = c.getContext('2d');
  for (var i = 0; i < 16; i++) for (var j = 0; j < 2; j++) {
    x.fillStyle = ((i + j) % 2) ? '#f2f2f2' : '#121212';
    x.fillRect(i * 16, j * 16, 16, 16);
  }
  var tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  var line = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 2.8), new THREE.MeshBasicMaterial({ map: tex }));
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.24, 0);
  finishGroup.add(line);

  var postMat = new THREE.MeshStandardMaterial({ color: 0x17141f, roughness: 0.7, metalness: 0.3 });
  [-7.6, 7.6].forEach(function (px) {
    var p = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.32), postMat);
    p.position.set(px, 3.1, 0);
    finishGroup.add(p);
  });
  var bc = document.createElement('canvas'); bc.width = 512; bc.height = 96;
  var bx = bc.getContext('2d');
  bx.fillStyle = '#0d0a18'; bx.fillRect(0, 0, 512, 96);
  bx.strokeStyle = '#ffc65c'; bx.lineWidth = 6; bx.strokeRect(6, 6, 500, 84);
  bx.fillStyle = '#ffc65c'; bx.font = 'bold 52px sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle';
  bx.fillText('النهاية', 256, 50);
  var btex = new THREE.CanvasTexture(bc); btex.encoding = THREE.sRGBEncoding;
  var banner = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 2.3),
    new THREE.MeshBasicMaterial({ map: btex, side: THREE.DoubleSide }));
  banner.position.set(0, 5.6, 0);
  finishGroup.add(banner);

  finishGroup.visible = false;
  scene.add(finishGroup);
})();

/* ---------- تحيين العالم ---------- */
var _v3 = new THREE.Vector3();

function placeScenery(it, carZ, opts) {
  var z = it.z;
  var r = hash2(it.seed, 3.7);
  var off = (opts.min + r * (opts.max - opts.min)) * it.side;
  var x = roadX(z) + off;
  var y = terrainH(x, z);
  it.obj.position.set(x, y, z);
  it.obj.rotation.y = hash2(it.seed, 9.1) * Math.PI * 2;
  var sc = opts.scale ? (0.8 + hash2(it.seed, 5.5) * 0.5) : 1;
  it.obj.scale.set(sc, sc, sc);
  var b = biomeIndexAt(z);
  it.obj.visible = opts.biomes.indexOf(b) >= 0 && Math.abs(off) > 8;
}

function updateWorld(dt) {
  var carZ = G.carZ;

  palms.update(carZ, function (it) { placeScenery(it, carZ, { min: 11, max: 40, biomes: [0, 2], scale: true }); });
  pines.update(carZ, function (it) { placeScenery(it, carZ, { min: 12, max: 46, biomes: [1], scale: true }); });
  cacti.update(carZ, function (it) { placeScenery(it, carZ, { min: 12, max: 38, biomes: [0], scale: true }); });
  rocks.update(carZ, function (it) { placeScenery(it, carZ, { min: 10, max: 52, biomes: [0, 1, 2], scale: true }); });
  ksurs.update(carZ, function (it) { placeScenery(it, carZ, { min: 20, max: 52, biomes: [0], scale: true }); });
  houses.update(carZ, function (it) { placeScenery(it, carZ, { min: 20, max: 50, biomes: [2], scale: true }); });
  stoneHouses.update(carZ, function (it) { placeScenery(it, carZ, { min: 22, max: 52, biomes: [1], scale: true }); });

  signs.update(carZ, function (it) {
    var z = it.z;
    var side = it.side;
    var x = roadX(z) + side * 7.4;
    it.obj.position.set(x, terrainH(x, z), z);
    it.obj.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    it.obj.visible = true;
  });

  lamps.update(carZ, function (it) {
    var z = it.z;
    var side = it.side;
    var x = roadX(z) + side * 7.8;
    it.obj.position.set(x, terrainH(x, z), z);
    it.obj.rotation.y = side > 0 ? Math.PI : 0;
    it.obj.visible = true;
    var glow = G.nightAmt;
    it.obj.userData.head.emissiveIntensity = 0.15 + glow * 5.0;
    it.obj.userData.beam.opacity = glow * 0.035;
  });

  // المدينة
  var cityNow = biomeIndexAt(carZ);
  cityBuildingsPool.update(carZ, function (it) {
    var z = it.z, r = hash2(it.seed, 2.3);
    var off = (15 + r * 27) * it.side;
    var x = roadX(z) + off;
    var hw = 7;
    var gy = Math.min(terrainH(x, z), terrainH(x + hw, z), terrainH(x - hw, z),
                      terrainH(x, z + hw), terrainH(x, z - hw));
    it.obj.position.set(x, gy + 0.15, z);
    it.obj.rotation.y = hash2(it.seed, 8.2) * 0.7 - 0.35 + (it.side > 0 ? Math.PI : 0);
    it.obj.visible = biomeIndexAt(z) === 3;
    if (it.obj.visible) it.obj.userData.mat.emissiveIntensity = 0.2 + G.nightAmt * 1.6;
  });

  sidewalks.update(carZ, function (it) {
    var z = it.z, x = roadX(z) + it.side * 6.9;
    it.obj.position.set(x, terrainH(x, z) + 0.2, z);
    it.obj.rotation.y = Math.atan2(roadX(z + 2) - roadX(z - 2), 4);
    it.obj.visible = biomeIndexAt(z) === 3;
  });

  crosswalks.update(carZ, function (it) {
    var z = it.z;
    it.obj.position.set(roadX(z), 0.23, z);
    it.obj.rotation.z = Math.atan2(roadX(z + 2) - roadX(z - 2), 4);
    it.obj.visible = biomeIndexAt(z) === 3;
  });

  billboards.update(carZ, function (it) {
    var z = it.z, x = roadX(z) + it.side * 12.5;
    it.obj.position.set(x, terrainH(x, z), z);
    it.obj.rotation.y = it.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    it.obj.visible = biomeIndexAt(z) === 3;
  });

  var tPhase = Math.floor(performance.now() / 1000) % 9;
  trafficLights.update(carZ, function (it) {
    var z = it.z, x = roadX(z) + it.side * 7.9;
    it.obj.position.set(x, terrainH(x, z), z);
    it.obj.rotation.y = it.side > 0 ? Math.PI : 0;
    var on = biomeIndexAt(z) === 3;
    it.obj.visible = on;
    if (on) {
      var st = (tPhase + it.obj.userData.phase * 3) % 9;
      var lamps = it.obj.userData.lamps;
      var live = st < 4 ? 0 : (st < 5 ? 1 : 2);
      for (var li = 0; li < 3; li++) lamps[li].material.emissiveIntensity = (li === live ? 2.4 : 0.08);
    }
  });

  // المرور
  for (var i = 0; i < traffic.length; i++) {
    var t = traffic[i];
    t.z += t.speed * dt;
    if (t.z < carZ - 30) {
      t.z = carZ + 220 + Math.random() * 160;
      t.lane = [-2.6, 0, 2.6][Math.floor(Math.random() * 3)];
      t.speed = 10 + Math.random() * 14;
    }
    if (t.z > carZ + 400) t.z = carZ + 120;
    var tx = roadX(t.z) + t.lane;
    t.obj.position.set(tx, 0, t.z);
    t.obj.rotation.y = Math.atan2(roadX(t.z + 2) - roadX(t.z - 2), 4);
  }

  updateRidges();

  // الماء يتبع الكرهبة
  var wb = biomeIndexAt(carZ);
  water.visible = (BIOMES[wb].waterOn || BIOMES[(wb + 1) % 3].waterOn) && G.waterOn;
  water.position.set(roadX(carZ) - 165, -0.35, carZ + 120);
  water.material.uniforms.color.value.setHex(BIOMES[wb].water);
}


/* ---------- سلاسل جبال بعيدة (طبقات ضبابية) ---------- */
function ridgeTexture(seed, jag) {
  var c = document.createElement('canvas'); c.width = 512; c.height = 128;
  var x = c.getContext('2d');
  x.clearRect(0, 0, 512, 128);
  x.fillStyle = '#fff';
  x.beginPath();
  x.moveTo(0, 128);
  var y = 64;
  for (var i = 0; i <= 512; i += 4) {
    var n = fbm(i * 0.012 + seed, seed * 0.7, 4);
    var peak = 40 + n * jag + Math.sin(i * 0.03 + seed) * 8;
    x.lineTo(i, 128 - peak);
  }
  x.lineTo(512, 128);
  x.closePath();
  x.fill();
  var t = new THREE.CanvasTexture(c);
  return t;
}

var ridges = [];
[0, 1, 2].forEach(function (i) {
  var tex = ridgeTexture(i * 13.7 + 3, 62 - i * 12);
  var mat = new THREE.MeshBasicMaterial({
    color: 0xffffff, map: tex, transparent: true, alphaMap: tex,
    depthWrite: false, fog: false, opacity: 0.85
  });
  var geo = new THREE.PlaneGeometry(2400, 320);
  var m = new THREE.Mesh(geo, mat);
  m.rotation.y = Math.PI;
  m.position.set(0, 60 + i * 22, 900 + i * 420);
  m.renderOrder = -5 + i;
  scene.add(m);
  ridges.push({ mesh: m, dist: 900 + i * 420, height: 60 + i * 22 });
});

function updateRidges() {
  for (var i = 0; i < ridges.length; i++) {
    var r = ridges[i];
    r.mesh.position.set(roadX(G.carZ + r.dist) * 0.5, r.height, G.carZ + r.dist);
    var fogC = scene.fog.color;
    r.mesh.material.color.copy(fogC).multiplyScalar(0.9 - i * 0.12);
    r.mesh.material.opacity = 0.9 - i * 0.18;
  }
}
