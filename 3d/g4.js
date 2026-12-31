/* ============================================================
   30-game.js : الحلقة، التحكم، الكاميرا، الألوان، الواجهة
   ============================================================ */

G.carZ = 0;
G.resizeFx = function () { allocTargets(); };

var MAX_SPEED = 62;        // m/s
var clock = new THREE.Clock();
var camPos = new THREE.Vector3(0, 4, -9);
var camLook = new THREE.Vector3(0, 1, 6);
var blackTex = (function () {
  var d = new Uint8Array([0, 0, 0, 255]);
  var t = new THREE.DataTexture(d, 1, 1, THREE.RGBAFormat);
  t.needsUpdate = true;
  return t;
})();

/* ---------- ألوان البيئة والنهار/الليل ---------- */
var _c1 = new THREE.Color(), _c2 = new THREE.Color(), _c3 = new THREE.Color();
var fogBase = new THREE.Color();

function updateEnvironment() {
  var bl = biomeBlend(G.carZ);
  var A = BIOMES[bl.a], B = BIOMES[bl.b], t = bl.t;

  // أرضية البيئة
  _c1.setHex(A.ground).lerp(_c2.setHex(B.ground), t);
  terrainMat.color.copy(_c1);
  // ضباب
  _c1.setHex(A.fog).lerp(_c2.setHex(B.fog), t);
  fogBase.copy(_c1);
  scene.fog.color.copy(fogBase);
  // سماء
  _c1.setHex(A.skyTop).lerp(_c2.setHex(B.skyTop), t);
  skyUniforms.topColor.value.copy(_c1);
  _c1.setHex(A.horizon).lerp(_c2.setHex(B.horizon), t);
  skyUniforms.horizonColor.value.copy(_c1);
  _c1.setHex(A.sun).lerp(_c2.setHex(B.sun), t);
  skyUniforms.sunColor.value.copy(_c1);
  sun.color.copy(_c1);
  hemi.color.setHex(A.hemiSky).lerp(_c2.setHex(B.hemiSky), t);
  hemi.groundColor.setHex(A.hemiGround).lerp(_c2.setHex(B.hemiGround), t);

  G.biomeName = t > 0.5 ? B.name : A.name;

  // دورة النهار/الليل: كل 1800 متر
  var dayT = ((G.carZ % 1800) + 1800) % 1800 / 1800;
  var elev = Math.sin((dayT + 0.07) * Math.PI * 2);   // نبداو نهار
  var night = clamp(-elev * 2.4, 0, 1);
  G.nightAmt = night;
  G.sunElev = elev;

  var az = Math.cos(dayT * Math.PI * 2);
  var dir = new THREE.Vector3(0.22 + az * 0.34, 0.06 + Math.max(0, elev) * 0.40, 0.94).normalize();
  skyUniforms.sunDir.value.copy(dir);
  sun.position.set(G.carX + dir.x * 60, 30 + dir.y * 70, G.carZ + dir.z * 60);
  sun.target.position.set(G.carX, 0, G.carZ + 12);
  sun.target.updateMatrixWorld();

  var dayAmt = clamp(elev * 2.2 + 0.22, 0.08, 1.0);
  sun.intensity = (A.sunI * (1 - t) + B.sunI * t) * dayAmt;
  hemi.intensity = lerp(0.5, 0.3, night);
  headLight.intensity = G.lightsOn ? night * 3.2 : 0;
  headLight.position.set(G.carX, 1.1, G.carZ + 2.2);
  headLight.target.position.set(G.carX + G.steer * 3, 0, G.carZ + 30);
  headLight.target.updateMatrixWorld();

  skyUniforms.starAmt.value = night * 1.0;
  skyUniforms.sunIntensity.value = lerp(2.4, 1.1, night);
  skyUniforms.glow.value = lerp(0.12, 0.22, night);

  // الشمس تغيب: الضباب يغمق
  scene.fog.color.lerp(_c3.setRGB(0.015, 0.015, 0.05), night * 0.7);
  scene.fog.density = lerp(0.0022, 0.0060, night);

  // مادة النبات: نفس اتجاه الشمس والضباب
  [frondMat, cactusMat, leafMat].forEach(function (m) {
    m.uniforms.sunDir.value.copy(dir);
    m.uniforms.sunI.value = sun.intensity * 0.55;
    m.uniforms.fogColor.value.copy(scene.fog.color);
    m.uniforms.fogDensity.value = scene.fog.density;
  });
  dustMat.uniforms.fogDensity.value = scene.fog.density;

  // أشعة المصابيح
  moon.position.set(G.carX - 40, 50, G.carZ + 30);
  moon.intensity = night * 0.35;
  var beamOpacity = G.lightsOn ? night * 0.055 : 0;
  for (var i = 0; i < headBeams.length; i++) headBeams[i].material.opacity = beamOpacity;
  for (var j = 0; j < playerWheels.length; j++) playerWheels[j].rotation.x += 0;
}

/* ---------- تحكم ---------- */
var touchActive = false;
var touchId = null;

function setSteerFromX(x) {
  G.steerInput = clamp((W / 2 - x) / (W * 0.30), -1, 1);
}

canvas.addEventListener('pointerdown', function (e) {
  if (G.state !== 'play') return;
  touchActive = true; touchId = e.pointerId;
  setSteerFromX(e.clientX);
  canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', function (e) {
  if (!touchActive || e.pointerId !== touchId) return;
  setSteerFromX(e.clientX);
});
function endTouch(e) {
  if (e && e.pointerId !== touchId) return;
  touchActive = false; touchId = null; G.steerInput = 0;
}
canvas.addEventListener('pointerup', endTouch);
canvas.addEventListener('pointercancel', endTouch);
canvas.addEventListener('pointerleave', endTouch);


/* ---------- المقود ---------- */
var wheelEl = document.getElementById('wheel');
var wheelDrag = false, wheelId = null, wheelStartX = 0;
function wheelVisual(v) { wheelEl.style.transform = 'rotate(' + (-v * 130).toFixed(1) + 'deg)'; }
wheelEl.addEventListener('pointerdown', function (e) {
  if (G.state !== 'play') return;
  wheelDrag = true; wheelId = e.pointerId; wheelStartX = e.clientX;
  wheelEl.classList.add('grab');
  try { wheelEl.setPointerCapture(e.pointerId); } catch (err) {}
  e.preventDefault(); e.stopPropagation();
});
wheelEl.addEventListener('pointermove', function (e) {
  if (!wheelDrag || e.pointerId !== wheelId) return;
  var v = clamp((wheelStartX - e.clientX) / 62, -1, 1);
  G.steerInput = v; wheelVisual(v);
  e.preventDefault();
});
function wheelEnd(e) {
  if (e && e.pointerId !== wheelId) return;
  wheelDrag = false; wheelId = null; G.steerInput = 0;
  wheelEl.classList.remove('grab'); wheelVisual(0);
}
wheelEl.addEventListener('pointerup', wheelEnd);
wheelEl.addEventListener('pointercancel', wheelEnd);
wheelEl.addEventListener('lostpointercapture', wheelEnd);

/* ---------- بالعرض ---------- */
function isPhonePortrait() {
  return window.matchMedia('(orientation:portrait) and (max-width:620px)').matches;
}
function goLandscape() {
  var el = document.documentElement;
  var p = el.requestFullscreen ? el.requestFullscreen() : Promise.resolve();
  Promise.resolve(p).then(function () {
    if (screen.orientation && screen.orientation.lock) {
      try { screen.orientation.lock('landscape'); } catch (e) {}
    }
  }).catch(function () {});
}
var landBtn = document.getElementById('landBtn');
if (landBtn) landBtn.addEventListener('click', goLandscape);

var keys = {};
window.addEventListener('keydown', function (e) {
  keys[e.key] = true;
  if (e.key === 'ArrowLeft' || e.key === 'a') G.steerInput = 1;
  if (e.key === 'ArrowRight' || e.key === 'd') G.steerInput = -1;
  if (e.key === 'ArrowDown' || e.key === 's') G.brake = true;
  if (e.key === 'ArrowUp' || e.key === 'w') { G.gas = true; document.getElementById('gas').classList.add('on'); }
  if (e.key === 'Shift') { G.handbrake = true; document.getElementById('handbrake').classList.add('on'); }
  if (e.key === 'r' || e.key === 'R') { G.reverse = true; document.getElementById('reverse').classList.add('on'); }
  if (e.key === 'l' || e.key === 'L') { G.lightsOn = !G.lightsOn; document.getElementById('lightsBtn').classList.toggle('on', G.lightsOn); }
  if (e.key === 'h' || e.key === 'H') hornBlip();
  if (e.key === ' ' && G.state !== 'play') startRun('endless');
});
window.addEventListener('keyup', function (e) {
  keys[e.key] = false;
  if (['ArrowLeft', 'a', 'ArrowRight', 'd'].indexOf(e.key) >= 0) G.steerInput = 0;
  if (e.key === 'ArrowDown' || e.key === 's') G.brake = false;
  if (e.key === 'ArrowUp' || e.key === 'w') { G.gas = false; document.getElementById('gas').classList.remove('on'); }
  if (e.key === 'Shift') { G.handbrake = false; document.getElementById('handbrake').classList.remove('on'); }
  if (e.key === 'r' || e.key === 'R') { G.reverse = false; document.getElementById('reverse').classList.remove('on'); }
});


/* ---------- الصوت (محرك مركّب بـWebAudio، بلا ملفات) ---------- */
var actx = null, engOsc = null, engGain = null, engFilter = null, windGain = null, soundOn = true, sirenOsc = null, sirenGain = null;
function initAudio() {
  if (actx) { if (actx.state === 'suspended') actx.resume(); return; }
  var AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { actx = new AC(); } catch (e) { actx = null; return; }
  engOsc = actx.createOscillator(); engOsc.type = 'sawtooth';
  var sub = actx.createOscillator(); sub.type = 'square';
  var subGain = actx.createGain(); subGain.gain.value = 0.35;
  engFilter = actx.createBiquadFilter(); engFilter.type = 'lowpass';
  engFilter.frequency.value = 900; engFilter.Q.value = 4;
  engGain = actx.createGain(); engGain.gain.value = 0.0;
  engOsc.connect(engFilter); sub.connect(subGain); subGain.connect(engFilter);
  engFilter.connect(engGain); engGain.connect(actx.destination);
  engOsc.start(); sub.start();

  var len = Math.floor(actx.sampleRate * 2);
  var buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
  for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  var noise = actx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  var nf = actx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 0.6;
  windGain = actx.createGain(); windGain.gain.value = 0;
  noise.connect(nf); nf.connect(windGain); windGain.connect(actx.destination);
  noise.start();

  // صافرة الشرطة (نغمتين تتبدلو)
  sirenOsc = actx.createOscillator(); sirenOsc.type = 'square';
  sirenOsc.frequency.value = 820;
  var sirenLfo = actx.createOscillator(); sirenLfo.type = 'sine'; sirenLfo.frequency.value = 1.9;
  var lfoGain = actx.createGain(); lfoGain.gain.value = 170;
  sirenLfo.connect(lfoGain); lfoGain.connect(sirenOsc.frequency);
  var sirenFilt = actx.createBiquadFilter(); sirenFilt.type = 'lowpass'; sirenFilt.frequency.value = 2200;
  sirenGain = actx.createGain(); sirenGain.gain.value = 0;
  sirenOsc.connect(sirenFilt); sirenFilt.connect(sirenGain); sirenGain.connect(actx.destination);
  sirenOsc.start(); sirenLfo.start();
}
function updateAudio() {
  if (!actx || actx.state !== 'running') return;
  var sp = clamp(G.speed / MAX_SPEED, 0, 1.8);
  var f = 52 + sp * 128 + (G.boosting ? 52 : 0);
  engOsc.frequency.setTargetAtTime(f, actx.currentTime, 0.06);
  engFilter.frequency.setTargetAtTime(420 + sp * 2100, actx.currentTime, 0.08);
  var on = G.state === 'play' && soundOn;
  engGain.gain.setTargetAtTime(on ? 0.035 + sp * 0.05 : 0.0, actx.currentTime, 0.15);
  windGain.gain.setTargetAtTime(on ? sp * sp * 0.055 : 0, actx.currentTime, 0.2);
  if (sirenGain) {
    var nd = (G.state === 'play') ? nearestCopDist(G.carZ, G.carX) : 999;
    var prox = clamp((70 - nd) / 70, 0, 1);
    sirenGain.gain.setTargetAtTime(on ? prox * prox * 0.055 : 0, actx.currentTime, 0.25);
  }
}

/* ---------- نقاط وجوائز ---------- */
var MS_PTS = [500, 1500, 3000, 6000, 10000];
var MS_NAME = ['سواق مبتدئ 🚗', 'ولد البلاد 🛣️', 'سواق قسنطينة 🌉', 'ملك الطريق 👑', 'أسطورة الصحراء 🏜️'];
var toastEl = null, toastT = 0;
function toast(msg) {
  if (!toastEl) toastEl = document.getElementById('toast');
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  toastT = 2.2;
}
function tickToast(dt) {
  if (toastT > 0) { toastT -= dt; if (toastT <= 0 && toastEl) toastEl.classList.remove('show'); }
}
function addScore(n) {
  G.score += n;
  for (var i = 0; i < MS_PTS.length; i++) {
    if (G.score >= MS_PTS[i] && !G.ms[i]) {
      G.ms[i] = true;
      G.score += MS_PTS[i] * 0.2;
      toast('🏅 ' + MS_NAME[i]);
    }
  }
}

/* ---------- نيترو ---------- */
var nitroEl = document.getElementById('nitro');
var flames = [];
(function buildFlames() {
  var fm = new THREE.MeshBasicMaterial({ color: 0x66e2ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  var core = new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  [-0.34, 0.34].forEach(function (x) {
    var outer = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.15, 8), fm);
    outer.rotation.x = -Math.PI / 2;
    outer.position.set(x, 0.36, -2.75);
    outer.visible = false;
    player.add(outer);
    var inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.6, 8), core);
    inner.rotation.x = -Math.PI / 2;
    inner.position.set(x, 0.36, -2.48);
    inner.visible = false;
    player.add(inner);
    flames.push(outer, inner);
  });
})();
function setNitroHold(v) {
  if (G.state !== 'play') { G.boosting = false; return; }
  G.boosting = v && G.nitro > 0.02 && !G.brake;
  nitroEl.classList.toggle('on', !!G.boosting);
}
nitroEl.addEventListener('pointerdown', function (e) {
  e.preventDefault(); e.stopPropagation();
  setNitroHold(true);
  try { nitroEl.setPointerCapture(e.pointerId); } catch (err) {}
});
nitroEl.addEventListener('pointerup', function (e) { e.preventDefault(); setNitroHold(false); });
nitroEl.addEventListener('pointercancel', function () { setNitroHold(false); });
nitroEl.addEventListener('lostpointercapture', function () { setNitroHold(false); });
window.addEventListener('keydown', function (e) { if (e.key === 'Shift' && G.state === 'play') setNitroHold(true); });
window.addEventListener('keyup', function (e) { if (e.key === 'Shift') setNitroHold(false); });

/* ---------- زر الصوت ---------- */
var sndBtn = document.getElementById('snd');
sndBtn.addEventListener('click', function (e) {
  e.stopPropagation();
  initAudio();
  soundOn = !soundOn;
  sndBtn.textContent = soundOn ? '🔊' : '🔇';
  if (actx) { if (soundOn) actx.resume(); }
  updateAudio();
});


/* ---------- آثار العجلات + دخان + مطر ---------- */
var skidMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0c, transparent: true, opacity: 0.55, depthWrite: false });
var skidGeo = new THREE.PlaneGeometry(0.26, 1.2);
var skids = [], skidIdx = 0, skidAcc = 0;
for (var si = 0; si < 48; si++) {
  var sm = new THREE.Mesh(skidGeo, skidMat);
  sm.rotation.x = -Math.PI / 2;
  sm.visible = false;
  sm.renderOrder = 1;
  scene.add(sm);
  skids.push(sm);
}
function addSkid(x, z, yaw) {
  var m = skids[skidIdx++ % skids.length];
  m.position.set(x, 0.21, z);
  m.rotation.set(-Math.PI / 2, 0, -yaw);
  m.visible = true;
}

/* مطر */
var rainGeo = new THREE.BufferGeometry();
var RAIN_N = 900, rainPos = new Float32Array(RAIN_N * 3);
for (var ri = 0; ri < RAIN_N; ri++) {
  rainPos[ri * 3] = (Math.random() - 0.5) * 60;
  rainPos[ri * 3 + 1] = Math.random() * 26;
  rainPos[ri * 3 + 2] = (Math.random() - 0.5) * 70;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
var rainMat = new THREE.PointsMaterial({ color: 0xbcd4ff, size: 0.13, transparent: true, opacity: 0.55, depthWrite: false });
var rain = new THREE.Points(rainGeo, rainMat);
rain.visible = false;
scene.add(rain);
var rainVel = 26;
function updateRain(dt) {
  if (!rain.visible) return;
  var pos = rain.geometry.attributes.position;
  for (var i = 0; i < RAIN_N; i++) {
    var y = pos.getY(i) - rainVel * dt;
    if (y < 0) { y += 26; pos.setX(i, (Math.random() - 0.5) * 60); pos.setZ(i, (Math.random() - 0.5) * 70); }
    pos.setY(i, y);
  }
  pos.needsUpdate = true;
  rain.position.set(player.position.x, 0, player.position.z);
}

/* ---------- الحالة ---------- */
function startRun(mode) {
  if (mode !== 'time' && mode !== 'endless' && mode !== 'race') mode = 'endless';
  G.mode = mode;
  G.state = 'play';
  G.dist = 0; G.speed = 8; G.lat = 0; G.steer = 0; G.steerInput = 0;
  G.carZ = 0;
  G.crashed = false;
  G.nitro = 1; G.boosting = false; G.score = 0; G.ms = [];
  G.checkpoints = 0;
  G.timeLeft = mode === 'time' ? 75 : 0;
  G.heat = 0; G.caught = false; G.policeOn = false; G.chaseT = 0; G.rank = 1; G.shake = 0;
  resetRivals();
  resetPolice(0);
  document.getElementById('heatWrap').classList.toggle('hidden', mode === 'race');
  document.getElementById('heatLbl').classList.toggle('hidden', mode === 'race');
  player.position.set(0, 0, 0);
  player.rotation.set(0, 0, 0);
  for (var i = 0; i < traffic.length; i++) {
    traffic[i].z = 70 + i * 60;
    traffic[i].lane = [-2.6, 0, 2.6][i % 3];
    traffic[i].near = false;
  }
  for (var d = 0; d < DUST_MAX; d++) { dustLife[d] = 0; dustAlpha[d] = 0; }
  document.getElementById('menu').classList.add('hidden');
  document.getElementById('over').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('brake').classList.remove('hidden');
  document.getElementById('gas').classList.remove('hidden');
  ['handbrake','reverse','lightsBtn','hornBtn'].forEach(function(k){ document.getElementById(k).classList.remove('hidden'); });
  document.getElementById('timePill').classList.toggle('hidden', mode !== 'time');
  document.getElementById('rankPill').classList.toggle('hidden', mode !== 'race');
  finishGroup.visible = mode === 'race';
  finishGroup.position.set(roadX(G.raceLen), 0, G.raceLen);
  wheelEl.classList.remove('hidden');
  nitroEl.classList.remove('hidden');
  nitroEl.style.setProperty('--p', '1');
  lastHud = {};
  initAudio();
  if (isPhonePortrait()) goLandscape();
  clock.getDelta();
}

function hit() {
  if (G.state !== 'play') return;
  G.lives--;
  G.shake = 1.2;
  if (G.lives <= 0) { crash('caught'); return; }
  toast('💥 خسرت قلب — باقي ' + G.lives);
  document.getElementById('hearts').textContent = new Array(G.lives + 1).join('❤️');
  G.speed *= 0.35;
  G.lat *= 0.25;
  G.heat = Math.max(0, G.heat - 0.12);
  for (var ti2 = 0; ti2 < traffic.length; ti2++) {
    if (Math.abs(traffic[ti2].z - G.carZ) < 16) traffic[ti2].z = G.carZ + 70;
  }
}

function crash(reason) {
  if (G.state !== 'play') return;
  G.state = 'over';
  G.crashed = true;
  G.boosting = false;
  G.shake = 1.4;
  var title = document.getElementById('overTitle');
  var sub = document.getElementById('overSub');
  if (reason === 'time') { title.textContent = 'انتهى الوقت ⏱'; sub.textContent = 'الوقت خلاص...'; }
  else if (reason === 'caught') { title.textContent = 'شدّوك 🚓'; sub.textContent = 'الشرطة حاوطوك...'; G.caught = true; }
  else { title.textContent = 'ياخي! 💥'; sub.textContent = 'ضربت...'; }
  document.getElementById('heatWrap').classList.add('hidden');
  document.getElementById('heatLbl').classList.add('hidden');
  if (G.dist > G.best) {
    G.best = Math.floor(G.dist);
    try { localStorage.setItem('tomobil3d_best', String(G.best)); } catch (e) {}
  }
  var bs = +(localStorage.getItem('tomobil3d_score') || 0);
  if (G.score > bs) { try { localStorage.setItem('tomobil3d_score', String(Math.floor(G.score))); } catch (e) {} }
  document.getElementById('overScore').textContent = Math.floor(G.dist) + ' م';
  document.getElementById('overBest').textContent = G.best + ' م';
  document.getElementById('overPts').textContent = Math.floor(G.score);
  document.getElementById('over').classList.remove('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('brake').classList.add('hidden');
  document.getElementById('gas').classList.add('hidden');
  ['handbrake','reverse','lightsBtn','hornBtn'].forEach(function(k){ document.getElementById(k).classList.add('hidden'); });
  wheelEl.classList.add('hidden');
  nitroEl.classList.add('hidden');
  document.getElementById('heatWrap').classList.add('hidden');
  document.getElementById('heatLbl').classList.add('hidden');
  setNitroHold(false);
}

function toMenu() {
  G.state = 'menu';
  document.getElementById('over').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('brake').classList.add('hidden');
  document.getElementById('gas').classList.add('hidden');
  ['handbrake','reverse','lightsBtn','hornBtn'].forEach(function(k){ document.getElementById(k).classList.add('hidden'); });
  wheelEl.classList.add('hidden');
  nitroEl.classList.add('hidden');
  setNitroHold(false);
}

/* ---------- كاميرا ---------- */
var _fwd = new THREE.Vector3(), _tmp = new THREE.Vector3(), _right = new THREE.Vector3();
var yawSmooth = 0;
function updateCamera(dt) {
  var yawRaw = Math.atan2(roadX(G.carZ + 8) - roadX(G.carZ - 8), 16);
  yawSmooth += (yawRaw - yawSmooth) * Math.min(1, dt * 6);
  var yaw = yawSmooth;
  _fwd.set(Math.sin(yaw), 0, Math.cos(yaw));
  _right.set(Math.cos(yaw), 0, -Math.sin(yaw));

  var back = 9.4 + G.speed * 0.05;
  var height = 4.1 + G.speed * 0.008;
  if (G.debugClose) { back = 4.6; height = 1.75; }
  if (G.debugOrbit) {
    camera.position.set(player.position.x + 4.4, 2.15, player.position.z - 5.2);
    camera.lookAt(player.position.x, 0.75, player.position.z);
    camera.fov = 42; camera.updateProjectionMatrix();
    return;
  }
  camPos.copy(player.position)
    .addScaledVector(_fwd, -back)
    .addScaledVector(_right, -G.steer * 1.1 + (G.debugClose ? 1.9 : 0));
  camPos.y = height;
  camera.position.copy(camPos);

  camLook.copy(player.position).addScaledVector(_fwd, 12);
  camLook.y = 1.5;
  camera.lookAt(camLook);
  camera.rotateZ(-G.steer * 0.03);
  camera.fov = 66 + G.speed * 0.14 + (G.boosting ? 9 : 0);
  camera.updateProjectionMatrix();
  // اهتزاز الكاميرا
  G.shake = Math.max(0, G.shake - dt * 1.6);
  var sh = G.shake * 0.35 + clamp((G.speed - 34) / 40, 0, 1) * 0.045;
  if (sh > 0.001) {
    camera.position.x += (Math.random() - 0.5) * sh;
    camera.position.y += (Math.random() - 0.5) * sh * 0.7;
    camera.rotation.z += (Math.random() - 0.5) * sh * 0.05;
  }
}

/* ---------- تحديث اللعب ---------- */
var dustAcc = 0;

function updatePlay(dt) {
  var boostOn = G.boosting && G.nitro > 0.02 && !G.brake;
  var maxSpeed = MAX_SPEED * (boostOn ? 1.55 : 1);
  var gas = !!G.gas || !!G.autoGas;
  var targetSpeed;
  if (G.reverse) targetSpeed = (G.speed > 0.6 ? 0 : -9);
  else if (G.brake) targetSpeed = 0;
  else targetSpeed = gas ? maxSpeed : 10;
  var offRoad = Math.abs(G.lat) > ROAD_HALF - 0.4;

  if (offRoad) targetSpeed *= 0.55;
  if (G.crashed) targetSpeed = 0;

  var accel;
  if (G.speed < targetSpeed) accel = boostOn ? 15.0 : (gas ? 9.4 : 2.2);
  else accel = G.brake ? -26.0 : (G.reverse ? -6.5 : (gas ? -2.6 : -7.0));
  if (G.handbrake) accel -= 7.0;
  G.speed = clamp(G.speed + accel * dt, -9, maxSpeed);
  if (boostOn) { G.nitro = clamp(G.nitro - dt * 0.42, 0, 1); addScore(dt * 8); }
  else { G.nitro = clamp(G.nitro + dt * 0.055, 0, 1); if (G.boosting && G.nitro <= 0.02) G.boosting = false; }

  // توجيه ناعم
  var steerRate = 1.9 + (1 - G.speed / MAX_SPEED) * 1.4;
  G.steer += (G.steerInput - G.steer) * clamp(dt * steerRate * 6, 0, 1);
  if (!wheelDrag) wheelVisual(G.steer);
  var driftMul = (G.handbrake && G.speed > 8) ? 1.85 : 1;
  var lateral = G.steer * (7.5 + G.speed * 0.10) * driftMul * dt;
  G.lat = clamp(G.lat + lateral, -13, 13);

  G.carZ += G.speed * dt;
  G.dist += G.speed * dt;
  addScore(G.speed * dt * 0.5);

  if (G.mode === 'time') {
    G.timeLeft -= dt;
    var cp = Math.floor(G.dist / 400);
    if (cp > G.checkpoints) { G.checkpoints = cp; G.timeLeft += 6; toast('⏱ +6 ثانية'); }
    if (G.timeLeft <= 0) { G.timeLeft = 0; crash('time'); return; }
  }

  var yaw = Math.atan2(roadX(G.carZ + 8) - roadX(G.carZ - 8), 16);
  G.carX = roadX(G.carZ) + G.lat;

  player.position.set(G.carX, 0, G.carZ);
  var driftTarget = (G.handbrake && G.speed > 8) ? -G.steer * 0.45 : 0;
  G.drift += (driftTarget - G.drift) * clamp(dt * 6, 0, 1);
  player.rotation.y = yaw + G.drift;
  player.rotation.z = -G.steer * 0.045;
  // عجلات تدور
  var spin = G.speed * dt * 1.6;
  for (var i = 0; i < playerWheels.length; i++) playerWheels[i].rotation.x -= spin;

  // غبار ورا الكرهبة
  dustAcc += dt * (offRoad ? 90 : 26) * clamp(G.speed / 30, 0, 1.4);
  while (dustAcc > 1) {
    dustAcc -= 1;
    spawnDust(G.carX + (Math.random() - 0.5) * 1.4, 0.25, G.carZ - 2.0, offRoad ? 1.6 : 0.7);
  }

  // تصادم مع المرور
  var raceMode = G.mode === 'race';
  for (var j = 0; j < traffic.length; j++) {
    var t = traffic[j];
    if (raceMode) { t.obj.visible = false; continue; }
    t.obj.visible = true;
    var dx = Math.abs(G.carX - t.obj.position.x);
    var dz = Math.abs(G.carZ - t.z);
    if (dz < 3.6 && dx < 2.0) { hit(); break; }
    if (!t.near && dz < 6.5 && dx < 3.7) { t.near = true; addScore(25); }
    if (t.near && dz > 14) t.near = false;
  }

  // الخروج بزاف على الطريق = حادث
  if (Math.abs(G.lat) > 11.5) { hit(); G.lat = 0; }

  // ---------- المطاردة ----------
  if (!G.policeOn && G.mode !== 'race') {
    G.chaseT += dt;
    if (G.chaseT > 14 && G.dist > 500) { G.policeOn = true; toast('🚓 الشرطة جاية!'); }
  }
  updatePolice(dt, G.carZ, G.carX, G.lat, G.speed, G.policeOn);
  var nd = nearestCopDist(G.carZ, G.carX);
  var close = (G.policeOn && G.mode !== 'race') ? clamp((24 - nd) / 24, 0, 1) : 0;
  G.heat = clamp(G.heat + dt * (close * 0.10 - (1 - close) * 0.09), 0, 1);
  if (close > 0.25) addScore(dt * 16 * close);
  // التصادم مع الشرطة
  for (var pi = 0; pi < police.length; pi++) {
    var pc = police[pi];
    if (!pc.active) continue;
    var pdz = Math.abs(pc.z - G.carZ);
    var pdx = Math.abs(pc.obj.position.x - G.carX);
    if (pdz < 4.4 && pdx < 2.1 && pc.cd <= 0) {
      pc.cd = 1.6;
      G.heat = clamp(G.heat + 0.16, 0, 1);
      G.speed *= 0.72; G.shake = 0.9;
      pc.z = G.carZ - 16;
      toast('💥 ضربة من الشرطة!');
    }
  }
  if (G.heat >= 1) { crash('caught'); return; }

  // طقس: صافي / غيوم / مطر كل 1400 متر
  var wIdx = Math.floor(G.dist / 1400) % 3;
  if (G.weather !== wIdx) {
    G.weather = wIdx;
    rain.visible = wIdx === 2;
    if (wIdx === 2) toast('🌧️ بدا المطر');
    else if (wIdx === 1) toast('☁️ غيوم');
  }

  // آثار الفران + دخان
  var brakingHard = G.brake && G.speed > 15;
  var drifting = Math.abs(G.steer) > 0.55 && G.speed > 26;
  if (brakingHard || drifting) {
    skidAcc += dt;
    if (skidAcc > 0.05) {
      skidAcc = 0;
      var yaw = Math.atan2(roadX(G.carZ + 2) - roadX(G.carZ - 2), 4);
      addSkid(G.carX - 0.8, G.carZ - 1.4, yaw);
      addSkid(G.carX + 0.8, G.carZ - 1.4, yaw);
    }
    dustMat.uniforms.color.value.setHex(0xd7d2cc);
  } else {
    dustMat.uniforms.color.value.setHex(0xd8b184);
  }
  if (drifting || brakingHard) {
    for (var sd = 0; sd < 2; sd++) spawnDust(G.carX + (Math.random() - 0.5) * 2.0, 0.3, G.carZ - 1.8, 1.2);
  }

  // ---------- السباق ----------
  updateRivals(dt, G.dist, G.mode === 'race');
  if (G.mode === 'race') {
    var ahead = 0;
    for (var ri = 0; ri < rivals.length; ri++) {
      if (rivals[ri].dist > G.dist) ahead++;
      if (rivals[ri].dist >= G.raceLen && !rivals[ri].finished) rivals[ri].finished = true;
    }
    G.rank = ahead + 1;
    if (G.dist >= G.raceLen) { finishRace(G.rank); return; }
  }

  updateHUD();
  updateRain(dt);

  // لهب النيترو
  var fl = G.boosting && G.state === 'play';
  for (var fi = 0; fi < flames.length; fi++) {
    flames[fi].visible = fl;
    if (fl) {
      var k = 0.75 + Math.random() * 0.6;
      flames[fi].scale.set(k, k, k * (0.9 + Math.random() * 0.5));
    }
  }
  tickToast(dt);
  updateAudio();
}

function finishRace(rank) {
  if (G.state !== 'play') return;
  G.state = 'over';
  var title = document.getElementById('overTitle');
  var sub = document.getElementById('overSub');
  if (rank === 1) { title.textContent = 'ربحت! 🏁'; sub.textContent = 'وصلت الأول — مبروك!'; }
  else { title.textContent = 'المركز ' + rank + ' 🏁'; sub.textContent = 'وصلت، بصح ماشي الأول'; }
  var bs = +(localStorage.getItem('tomobil3d_score') || 0);
  if (G.score > bs) { try { localStorage.setItem('tomobil3d_score', String(Math.floor(G.score))); } catch (e) {} }
  document.getElementById('overScore').textContent = Math.floor(G.dist) + ' م';
  document.getElementById('overBest').textContent = G.best + ' م';
  document.getElementById('overPts').textContent = Math.floor(G.score);
  document.getElementById('over').classList.remove('hidden');
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('brake').classList.add('hidden');
  document.getElementById('gas').classList.add('hidden');
  ['handbrake','reverse','lightsBtn','hornBtn'].forEach(function(k){ document.getElementById(k).classList.add('hidden'); });
  wheelEl.classList.add('hidden');
  nitroEl.classList.add('hidden');
  document.getElementById('heatWrap').classList.add('hidden');
  document.getElementById('heatLbl').classList.add('hidden');
  setNitroHold(false);
}

var lastHud = {};
function updateHUD() {
  var kmh = Math.floor(G.speed * 3.6);
  var m = Math.floor(G.dist);
  if (lastHud.kmh !== kmh) { document.getElementById('hSpeed').textContent = kmh; lastHud.kmh = kmh; }
  if (lastHud.m !== m) { document.getElementById('hDist').textContent = m; lastHud.m = m; }
  if (lastHud.best !== G.best) { document.getElementById('hBest').textContent = G.best; lastHud.best = G.best; }
  if (lastHud.biome !== G.biomeName) { document.getElementById('hBiome').textContent = G.biomeName; lastHud.biome = G.biomeName; }
  var sc = Math.floor(G.score);
  if (lastHud.sc !== sc) { document.getElementById('hScore').textContent = sc; lastHud.sc = sc; }
  var np = Math.round(G.nitro * 50);
  if (lastHud.np !== np) {
    nitroEl.style.setProperty('--p', G.nitro.toFixed(3));
    nitroEl.classList.toggle('empty', G.nitro < 0.15);
    lastHud.np = np;
  }
  if (G.mode === 'race' && lastHud.rank !== G.rank) {
    document.getElementById('hRank').textContent = G.rank + '/4';
    lastHud.rank = G.rank;
  }
  var hp = Math.round(G.heat * 100);
  if (lastHud.hp !== hp) {
    var hf = document.getElementById('heatFill');
    if (hf) hf.style.width = Math.max(4, hp) + '%';
    lastHud.hp = hp;
  }
  if (G.mode === 'time') {
    var tl = Math.ceil(G.timeLeft);
    if (lastHud.tl !== tl) { document.getElementById('hTime').textContent = tl; lastHud.tl = tl; }
  }
}

/* ---------- الرندر ---------- */
function renderFrame(dt, now) {
  renderer.setRenderTarget(rtScene);
  renderer.clear();
  renderer.render(scene, camera);

  var bloomOn = G.quality >= 2;
  if (bloomOn) {
    brightMat.uniforms.tDiffuse.value = rtScene.texture;
    renderPassToScreen(brightMat, rtBloomA);

    blurMat.uniforms.tDiffuse.value = rtBloomA.texture;
    blurMat.uniforms.dir.value.set(1, 0);
    blurMat.uniforms.texel.value.set(1 / (W / bloomScale), 1 / (H / bloomScale));
    renderPassToScreen(blurMat, rtBloomB);

    blurMat.uniforms.tDiffuse.value = rtBloomB.texture;
    blurMat.uniforms.dir.value.set(0, 1);
    renderPassToScreen(blurMat, rtBloomA);
  }

  finalMat.uniforms.tDiffuse.value = rtScene.texture;
  finalMat.uniforms.tBloom.value = bloomOn ? rtBloomA.texture : blackTex;
  finalMat.uniforms.bloomStrength.value = bloomOn ? 0.75 : 0.0;
  finalMat.uniforms.blurStrength.value = clamp((G.speed - 12) / 50, 0, 1) * 0.85 + (G.boosting ? 0.30 : 0);
  finalMat.uniforms.time.value = now * 0.001;
  renderPassToScreen(finalMat, null);
}

/* ---------- الحلقة ---------- */
var last = performance.now();
var fpsAcc = 0, fpsFrames = 0, fpsVal = 0;

function loop() {
  requestAnimationFrame(loop);
  var now = performance.now();
  var dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  G.time += dt;

  if (G.state === 'play') {
    updatePlay(dt);
  } else {
    // في القائمة: الكرهبة تتمايل شوية
    G.carZ += 2.0 * dt;
    G.carX = roadX(G.carZ);
    player.position.set(G.carX, 0, G.carZ);
    var yaw = Math.atan2(roadX(G.carZ + 8) - roadX(G.carZ - 8), 16);
    player.rotation.y = yaw;
  }

  sky.position.copy(camera.position);
  updateEnvironment();
  updateWorld(dt);
  recycleChunks();
  updateCamera(dt);
  updateDust(dt);
  measureQuality(dt, now);

  renderFrame(dt, now);

  fpsAcc += dt; fpsFrames++;
  if (fpsAcc > 0.5) { fpsVal = fpsFrames / fpsAcc; fpsAcc = 0; fpsFrames = 0; }
}

document.getElementById('startBtn').addEventListener('click', function () { startRun('endless'); });
var timeBtnEl = document.getElementById('timeBtn');
if (timeBtnEl) timeBtnEl.addEventListener('click', function () { startRun('time'); });
var raceBtnEl = document.getElementById('raceBtn');
if (raceBtnEl) raceBtnEl.addEventListener('click', function () { startRun('race'); });
document.getElementById('againBtn').addEventListener('click', startRun);
document.getElementById('menuBtn').addEventListener('click', toMenu);
var brakeBtn = document.getElementById('brake');
brakeBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); G.brake = true; brakeBtn.classList.add('on'); });
brakeBtn.addEventListener('pointerup', function (e) { e.preventDefault(); G.brake = false; brakeBtn.classList.remove('on'); });
brakeBtn.addEventListener('pointercancel', function () { G.brake = false; brakeBtn.classList.remove('on'); });
var gasBtn = document.getElementById('gas');
function gasOn(e) { if (e) e.preventDefault(); G.gas = true; gasBtn.classList.add('on'); }
function gasOff() { G.gas = false; gasBtn.classList.remove('on'); }
gasBtn.addEventListener('pointerdown', gasOn);
gasBtn.addEventListener('pointerup', function (e) { e.preventDefault(); gasOff(); });
gasBtn.addEventListener('pointercancel', gasOff);
gasBtn.addEventListener('pointerleave', gasOff);

function hornBlip() {
  if (!soundOn) return;
  try {
    if (!actx) initAudio();
    if (!actx) return;
    var t0 = actx.currentTime;
    [415, 523].forEach(function (f) {
      var o = actx.createOscillator(), gn = actx.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(f, t0);
      gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(0.10, t0 + 0.02);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.42);
      o.connect(gn); gn.connect(actx.destination); o.start(t0); o.stop(t0 + 0.45);
    });
  } catch (e) {}
}
var hbBtn = document.getElementById('handbrake');
hbBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); G.handbrake = true; hbBtn.classList.add('on'); });
hbBtn.addEventListener('pointerup', function (e) { e.preventDefault(); G.handbrake = false; hbBtn.classList.remove('on'); });
hbBtn.addEventListener('pointercancel', function () { G.handbrake = false; hbBtn.classList.remove('on'); });
hbBtn.addEventListener('pointerleave', function () { G.handbrake = false; hbBtn.classList.remove('on'); });
var revBtn = document.getElementById('reverse');
revBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); G.reverse = true; revBtn.classList.add('on'); });
revBtn.addEventListener('pointerup', function (e) { e.preventDefault(); G.reverse = false; revBtn.classList.remove('on'); });
revBtn.addEventListener('pointercancel', function () { G.reverse = false; revBtn.classList.remove('on'); });
revBtn.addEventListener('pointerleave', function () { G.reverse = false; revBtn.classList.remove('on'); });
var lightsBtn = document.getElementById('lightsBtn');
lightsBtn.classList.add('on');
lightsBtn.addEventListener('click', function (e) {
  e.preventDefault(); G.lightsOn = !G.lightsOn;
  lightsBtn.classList.toggle('on', G.lightsOn);
});
var hornBtn = document.getElementById('hornBtn');
hornBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); hornBlip(); hornBtn.classList.add('on'); });
hornBtn.addEventListener('pointerup', function () { hornBtn.classList.remove('on'); });
hornBtn.addEventListener('pointercancel', function () { hornBtn.classList.remove('on'); });

document.getElementById('bestMenu').textContent = G.best;

/* ---------- أدوات تجربة (?auto=1&dist=1200) ---------- */
(function () {
  var q = location.search || '';
  var mDist = /dist=(\d+)/.exec(q);
  if (mDist) { G.carZ = +mDist[1]; G.dist = +mDist[1]; }
  if (/auto=1/.test(q)) {

    startRun();
    G.autoGas = true;
    if (mDist) { G.carZ = +mDist[1]; G.dist = +mDist[1]; }
  }
  if (/close=1/.test(q)) G.debugClose = true;
  if (/orbit=1/.test(q)) G.debugOrbit = true;
  var hide = /hide=([a-z,]+)/.exec(q);
  if (hide) {
    hide[1].split(',').forEach(function (k) {
      if (k === 'water') water.visible = false;
      if (k === 'ridges') ridges.forEach(function (r) { r.mesh.visible = false; });
      if (k === 'terrain') chunks.forEach(function (c) { c.terrain.visible = false; });
      if (k === 'road') chunks.forEach(function (c) { c.road.visible = false; c.shoulder.visible = false; });
      if (k === 'traffic') traffic.forEach(function (t) { t.obj.visible = false; });
    });
  }
  if (/dump=1/.test(q)) {
    setTimeout(function () {
      var info = chunks.map(function (c) {
        return [Math.round(c.road.position.z), Math.round(c.terrain.position.z), +c.terrain.geometry.attributes.position.getY(0).toFixed(1)];
      });
      var pol = police.map(function (p) { return [Math.round(p.z), p.active ? 1 : 0, p.obj.visible ? 1 : 0, +p.obj.position.x.toFixed(1), Math.round(p.speed)]; });
      document.title = 'DUMP carZ=' + Math.round(G.carZ) + ' cam=' + camera.position.z.toFixed(1) + ' heat=' + G.heat.toFixed(2) + ' pol=' + JSON.stringify(pol);
    }, 3000);
  }
  if (/fps=1/.test(q)) {
    var b = document.createElement('div');
    b.id = 'fpsBadge';
    b.style.cssText = 'position:fixed;top:4px;left:6px;z-index:99;font:11px monospace;color:#9effa0;background:rgba(0,0,0,.55);padding:3px 6px;border-radius:6px;pointer-events:none';
    document.body.appendChild(b);
    setInterval(function () {
      b.textContent = fpsVal.toFixed(0) + 'fps q' + G.quality + ' ' + Math.round(G.dist) + 'm';
    }, 500);
  }
  window.__tomobil = {
    G: G, start: startRun, crash: crash, menu: toMenu,
    stats: function () { return { fps: +fpsVal.toFixed(1), ms: +(1000 / fpsVal).toFixed(2), quality: G.quality, dist: Math.floor(G.dist), speed: Math.round(G.speed * 3.6) }; },
    models: function () {
      var r = {};
      for (var k in CAR_LIB.ready) if (Object.prototype.hasOwnProperty.call(CAR_LIB.ready, k)) {
        var b = new THREE.Box3().setFromObject(CAR_LIB.ready[k]);
        var sz = b.getSize(new THREE.Vector3());
        r[k] = { len: +sz.z.toFixed(2), w: +sz.x.toFixed(2), h: +sz.y.toFixed(2) };
      }
      return { loaded: window.__modelsLoaded || 0, err: window.__modelsError || null, ready: r,
        traffic: traffic.length, trafficReal: traffic.filter(function (t) { return !!t.obj.userData.real; }).length,
        police: police.length, policeReal: police.filter(function (p) { return !!p.obj.userData.real; }).length,
        rivals: rivals.length, rivalsReal: rivals.filter(function (r) { return !!r.obj.userData.real; }).length };
    }
  };
  if (/race=1/.test(q)) { startRun('race'); var rm = /dist=(\d+)/.exec(q); if (rm) { G.carZ = +rm[1]; G.dist = +rm[1]; } }
  if (/heat=1/.test(q)) { G.heat = 1; G.policeOn = true; }
  if (/probe=1/.test(q)) setTimeout(function () { var mm = window.__MB || {}; document.title = 'PROBE mb=' + Object.keys(mm).map(function(k){return k+':'+((mm[k]||'').length);}).join('|') + ' ' + JSON.stringify(window.__tomobil.models()); }, 9000);
})();

loop();
setTimeout(function () { document.getElementById('loading').classList.add('hidden'); }, 350);
