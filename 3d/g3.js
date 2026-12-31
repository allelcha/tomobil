/* ============================================================
   20-fx.js : HDR pipeline، bloom، motion blur، color grade، غبار، أشعة
   ============================================================ */

/* ---------- أهداف الرندر ---------- */
var rtScene, rtBloomA, rtBloomB;
var bloomScale = 4;

function makeRT(w, h, type) {
  return new THREE.WebGLRenderTarget(Math.max(2, Math.floor(w)), Math.max(2, Math.floor(h)), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: type || THREE.HalfFloatType,
    stencilBuffer: false,
    depthBuffer: true
  });
}

function allocTargets() {
  var dpr = renderer.getPixelRatio();
  var w = Math.floor(W * dpr), h = Math.floor(H * dpr);
  if (rtScene) { rtScene.dispose(); rtBloomA.dispose(); rtBloomB.dispose(); }
  rtScene = makeRT(w, h);
  rtBloomA = makeRT(w / bloomScale, h / bloomScale);
  rtBloomB = makeRT(w / bloomScale, h / bloomScale);
}
allocTargets();

/* ---------- quad كامل الشاشة ---------- */
var fsScene = new THREE.Scene();
var fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
var fsGeo = new THREE.PlaneGeometry(2, 2);
var fsMesh = new THREE.Mesh(fsGeo, new THREE.MeshBasicMaterial());
fsMesh.frustumCulled = false;
fsScene.add(fsMesh);

var FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/* pass 1: استخراج الأضواء الساطعة */
var brightMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, threshold: { value: 1.15 } },
  vertexShader: FS_VERT,
  fragmentShader: [
    'uniform sampler2D tDiffuse; uniform float threshold; varying vec2 vUv;',
    'void main(){',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
    '  float l = dot(c, vec3(0.2126,0.7152,0.0722));',
    '  float k = max(0.0, l - threshold);',
    '  gl_FragColor = vec4(c * (k / max(l, 1e-4)), 1.0);',
    '}'
  ].join('\n')
});

/* pass 2/3: blur أفقي/عمودي */
var blurMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) }, texel: { value: new THREE.Vector2(1, 1) } },
  vertexShader: FS_VERT,
  fragmentShader: [
    'uniform sampler2D tDiffuse; uniform vec2 dir; uniform vec2 texel; varying vec2 vUv;',
    'void main(){',
    '  vec3 sum = vec3(0.0);',
    '  float w[5];',
    '  w[0]=0.227; w[1]=0.194; w[2]=0.121; w[3]=0.054; w[4]=0.016;',
    '  sum += texture2D(tDiffuse, vUv).rgb * w[0];',
    '  for(int i=1;i<5;i++){',
    '    vec2 o = dir * texel * float(i) * 1.4;',
    '    sum += texture2D(tDiffuse, vUv + o).rgb * w[i];',
    '    sum += texture2D(tDiffuse, vUv - o).rgb * w[i];',
    '  }',
    '  gl_FragColor = vec4(sum, 1.0);',
    '}'
  ].join('\n')
});

/* pass 4: الدمج + motion blur + tone mapping + color grade */
var finalMat = new THREE.ShaderMaterial({
  uniforms: {
    tDiffuse: { value: null },
    tBloom: { value: null },
    bloomStrength: { value: 0.45 },
    blurStrength: { value: 0.0 },
    exposure: { value: 0.78 },
    contrast: { value: 1.1 },
    saturation: { value: 1.12 },
    vignette: { value: 0.5 },
    grain: { value: 0.035 },
    time: { value: 0 },
    shadowTint: { value: new THREE.Color(0.86, 0.94, 1.12) },
    highTint: { value: new THREE.Color(1.06, 1.0, 0.94) }
  },
  vertexShader: FS_VERT,
  fragmentShader: [
    'uniform sampler2D tDiffuse, tBloom;',
    'uniform float bloomStrength, blurStrength, exposure, contrast, saturation, vignette, grain, time;',
    'uniform vec3 shadowTint, highTint;',
    'varying vec2 vUv;',
    'vec3 aces(vec3 x){',
    '  const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14;',
    '  return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);',
    '}',
    'float rand(vec2 co){ return fract(sin(dot(co, vec2(12.9898,78.233))) * 43758.5453); }',
    'void main(){',
    '  vec2 dir = vUv - vec2(0.5);',
    '  vec3 col = vec3(0.0);',
    '  float tot = 0.0;',
    // motion blur: عينات شعاعية من مركز الشاشة (قوة حسب السرعة)
    '  for(int i=0;i<6;i++){',
    '    float t = float(i) / 5.0;',
    '    float s = 1.0 - blurStrength * 0.10 * t;',
    '    float wgt = 1.0 - t * 0.55;',
    '    col += texture2D(tDiffuse, vec2(0.5) + dir * s).rgb * wgt;',
    '    tot += wgt;',
    '  }',
    '  col /= tot;',
    '  col += texture2D(tBloom, vUv).rgb * bloomStrength;',
    '  col = aces(col * exposure);',
    // color grade: teal shadows / warm highlights + contrast + saturation
    '  float l = dot(col, vec3(0.2126,0.7152,0.0722));',
    '  col *= mix(shadowTint, highTint, smoothstep(0.15, 0.85, l));',
    '  col = mix(vec3(l), col, saturation);',
    '  col = clamp((col - 0.5) * contrast + 0.5, 0.0, 1.0);',
    // vignette
    '  float v = smoothstep(0.95, 0.28, length(dir));',
    '  col *= mix(1.0, v, vignette);',
    // grain
    '  col += (rand(vUv * 1000.0 + time) - 0.5) * grain;',
    '  gl_FragColor = vec4(pow(max(col, 0.0), vec3(1.0/2.2)), 1.0);',
    '}'
  ].join('\n')
});

function renderPassToScreen(mat, target) {
  fsMesh.material = mat;
  renderer.setRenderTarget(target || null);
  renderer.render(fsScene, fsCam);
}

/* ---------- غبار العجلات (particles) ---------- */
var DUST_MAX = 420;
var dustGeo = new THREE.BufferGeometry();
var dustPos = new Float32Array(DUST_MAX * 3);
var dustVel = new Float32Array(DUST_MAX * 3);
var dustLife = new Float32Array(DUST_MAX);
var dustSize = new Float32Array(DUST_MAX);
var dustAlpha = new Float32Array(DUST_MAX);
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
dustGeo.setAttribute('size', new THREE.BufferAttribute(dustSize, 1));
dustGeo.setAttribute('alpha', new THREE.BufferAttribute(dustAlpha, 1));

function dustTexture() {
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var x = c.getContext('2d');
  var g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  var t = new THREE.CanvasTexture(c);
  return t;
}

var dustMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: dustTexture() }, color: { value: new THREE.Color(0xd8b184) }, fogDensity: { value: 0.0042 } },
  transparent: true, depthWrite: false, blending: THREE.NormalBlending,
  vertexShader: [
    'attribute float size; attribute float alpha;',
    'varying float vA; varying float vFog;',
    'void main(){',
    '  vA = alpha;',
    '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
    '  gl_PointSize = size * 300.0 / max(0.001, -mv.z);',
    '  vFog = -mv.z;',
    '  gl_Position = projectionMatrix * mv;',
    '}'
  ].join('\n'),
  fragmentShader: [
    'uniform sampler2D map; uniform vec3 color; uniform float fogDensity;',
    'varying float vA; varying float vFog;',
    'void main(){',
    '  vec4 tex = texture2D(map, gl_PointCoord);',
    '  float f = 1.0 - exp(-fogDensity*fogDensity*vFog*vFog);',
    '  gl_FragColor = vec4(color, tex.a * vA * (1.0 - f*0.85));',
    '}'
  ].join('\n')
});
var dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
scene.add(dust);

var dustCursor = 0;
function spawnDust(x, y, z, power) {
  var i = dustCursor; dustCursor = (dustCursor + 1) % DUST_MAX;
  dustPos[i * 3] = x + (Math.random() - 0.5) * 1.6;
  dustPos[i * 3 + 1] = y + Math.random() * 0.4;
  dustPos[i * 3 + 2] = z + (Math.random() - 0.5) * 1.6;
  dustVel[i * 3] = (Math.random() - 0.5) * 3.5;
  dustVel[i * 3 + 1] = 0.6 + Math.random() * 2.0;
  dustVel[i * 3 + 2] = -2 - Math.random() * 6 * power;
  dustLife[i] = 1.0;
  dustSize[i] = 0.35 + Math.random() * 0.9;
  dustAlpha[i] = 0.55;
}

function updateDust(dt) {
  var camZ = camera.position.z, camX = camera.position.x;
  for (var i = 0; i < DUST_MAX; i++) {
    if (dustLife[i] <= 0) { dustAlpha[i] = 0; continue; }
    var dxc = dustPos[i * 3] - camX, dzc = dustPos[i * 3 + 2] - camZ;
    if (dxc * dxc + dzc * dzc < 9) { dustAlpha[i] = 0; dustLife[i] = 0; continue; }
    dustLife[i] -= dt * 0.9;
    dustPos[i * 3] += dustVel[i * 3] * dt;
    dustPos[i * 3 + 1] += dustVel[i * 3 + 1] * dt;
    dustPos[i * 3 + 2] += dustVel[i * 3 + 2] * dt;
    dustVel[i * 3 + 1] -= 1.2 * dt;
    dustSize[i] += dt * 2.2;
    dustAlpha[i] = Math.max(0, dustLife[i]) * 0.5;
  }
  dustGeo.attributes.position.needsUpdate = true;
  dustGeo.attributes.size.needsUpdate = true;
  dustGeo.attributes.alpha.needsUpdate = true;
}

/* ---------- أشعة الضوء (volumetric) من المصابيح الأمامية ---------- */
var beamMat = new THREE.MeshBasicMaterial({
  color: 0xffe6b8, transparent: true, opacity: 0.0,
  blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
});
var headBeams = [];
[-0.66, 0.66].forEach(function (x) {
  var cone = new THREE.Mesh(new THREE.ConeGeometry(2.0, 18, 12, 1, true), beamMat);
  cone.position.set(x, 0.62, 9.4);
  cone.rotation.x = -Math.PI / 2;
  player.add(cone);
  headBeams.push(cone);
});

/* ---------- جودة تلقائية ---------- */
var frameTimes = [];
var lastQualityCheck = 0;
function measureQuality(dt, now) {
  frameTimes.push(dt);
  if (frameTimes.length > 90) frameTimes.shift();
  if (now - lastQualityCheck < 3000 || frameTimes.length < 60) return;
  lastQualityCheck = now;
  var sum = 0;
  for (var i = 0; i < frameTimes.length; i++) sum += frameTimes[i];
  var avg = sum / frameTimes.length;
  G.frameMs = avg * 1000;
  if (avg > 0.028) {           // أقل من ~36 إطار
    if (G.quality === 2) { G.quality = 1; }
    else if (G.quality === 1) { G.quality = 0; renderer.setPixelRatio(1); allocTargets(); G.resizeFx(); }
  } else if (avg < 0.0175 && G.quality < 2) {
    G.quality++;
  }
}
