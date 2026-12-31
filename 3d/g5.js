/* ---------- الكراج: شراء واختيار الكرهبة ---------- */
(function () {
  var CARS = [
    { key: 'sport', ico: '🏎️', name: 'السبور الحمرا', price: 0 },
    { key: 'sedan', ico: '🚗', name: 'الصالون البيضا', price: 250 },
    { key: 'hatch', ico: '🚙', name: 'الهاتشباك الزرقا', price: 450 },
    { key: 'taxi', ico: '🚕', name: 'الطاكسي', price: 800 },
    { key: 'police', ico: '🚓', name: 'كرهبة الشرطة', price: 1400 }
  ];
  var KEY_OWN = 'tomobil3d_owned', KEY_SEL = 'tomobil3d_car', KEY_COINS = 'tomobil3d_coins';

  function ls(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } }
  function ss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  var coins = +(ls(KEY_COINS, '0'));
  if (!isFinite(coins) || coins < 0) coins = 0;
  var selected = ls(KEY_SEL, 'sport');
  var own = (function () {
    try {
      var a = JSON.parse(ls(KEY_OWN, '["sport"]'));
      if (!Array.isArray(a) || !a.length) a = ['sport'];
      if (a.indexOf('sport') < 0) a.push('sport');
      return a;
    } catch (e) { return ['sport']; }
  })();

  var sportRoot = null, clones = {}, applied = null;

  function captureSport() {
    if (sportRoot) return;
    if (typeof player === 'undefined' || typeof _pc === 'undefined') return;
    for (var i = 0; i < player.children.length; i++) {
      var c = player.children[i];
      if (c === _pc.group || c.userData.__shopClone) continue;
      sportRoot = c;
      return;
    }
  }

  function setCar(key) {
    if (typeof player === 'undefined') return false;
    captureSport();
    var target = null;
    if (key === 'sport') {
      target = sportRoot;
    } else if (window.CAR_LIB && CAR_LIB.ready && CAR_LIB.ready[key]) {
      if (!clones[key]) {
        var cl = CAR_LIB.ready[key].clone(true);
        cl.userData.__shopClone = true;
        player.add(cl);
        clones[key] = cl;
      }
      target = clones[key];
    }
    if (!target) return false;
    for (var i = 0; i < player.children.length; i++) {
      player.children[i].visible = (player.children[i] === target);
    }
    applied = key;
    return true;
  }

  function render() {
    var wm = document.getElementById('walletMenu'), ws = document.getElementById('walletShop');
    if (!isFinite(coins)) coins = 0;
    if (wm) wm.textContent = coins;
    if (ws) ws.textContent = coins;
    var g = document.getElementById('shopGrid');
    if (!g) return;
    g.innerHTML = '';
    for (var i = 0; i < CARS.length; i++) {
      (function (c) {
        var has = own.indexOf(c.key) >= 0;
        var isOn = selected === c.key;
        var div = document.createElement('div');
        div.className = 'carCard' + (isOn ? ' on' : '');
        var ico = document.createElement('div'); ico.className = 'ico'; ico.textContent = c.ico;
        var nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = c.name;
        var pr = document.createElement('div'); pr.className = 'pr';
        pr.textContent = has ? (isOn ? 'مختارة ✓' : 'ملكك') : (c.price + ' 🪙');
        var b = document.createElement('button');
        if (!has) {
          b.textContent = 'شريها';
          b.disabled = coins < c.price;
          b.onclick = function () { buy(c.key, c.price); };
        } else if (isOn) {
          b.textContent = 'مختارة';
          b.disabled = true;
        } else {
          b.textContent = 'اختارها';
          b.onclick = function () { select(c.key); };
        }
        div.appendChild(ico); div.appendChild(nm); div.appendChild(pr); div.appendChild(b);
        g.appendChild(div);
      })(CARS[i]);
    }
  }

  function buy(key, price) {
    for (var ci = 0; ci < CARS.length; ci++) if (CARS[ci].key === key) price = CARS[ci].price;
    if (!isFinite(price) || coins < price || own.indexOf(key) >= 0) return;
    coins -= price;
    own.push(key);
    ss(KEY_COINS, String(coins));
    ss(KEY_OWN, JSON.stringify(own));
    select(key);
    toast('شريتها! 🎉');
  }

  function select(key) {
    selected = key;
    ss(KEY_SEL, key);
    setCar(key);
    render();
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); }, 1600);
  }

  var shopBtn = document.getElementById('shopBtn');
  if (shopBtn) shopBtn.onclick = function () {
    var m = document.getElementById('menu'); if (m) m.classList.add('hidden');
    var sp = document.getElementById('shop'); if (sp) sp.classList.remove('hidden');
    render();
  };
  var closeBtn = document.getElementById('shopClose');
  if (closeBtn) closeBtn.onclick = function () {
    var sp = document.getElementById('shop'); if (sp) sp.classList.add('hidden');
    var m = document.getElementById('menu'); if (m) m.classList.remove('hidden');
    render();
  };

  /* النقاط كتولي فلوس في نهاية كل جولة */
  var credited = false;
  setInterval(function () {
    if (typeof G === 'undefined') return;
    if (G.state === 'play' && G.dist < 6) credited = false;
    var over = document.getElementById('over');
    if (over && !over.classList.contains('hidden') && !credited) {
      credited = true;
      var earn = Math.floor(G.score || 0);
      if (earn > 0) { coins += earn; ss(KEY_COINS, String(coins)); render(); }
    }
    if (applied !== selected) setCar(selected);
  }, 450);

  render();
  setTimeout(function () { setCar(selected); }, 1200);

  /* أدوات تجربة: ?coins=2000&shop=1 */
  var q = location.search || '';
  var mc = /coins=(\d+)/.exec(q);
  if (mc) { coins = +mc[1]; ss(KEY_COINS, String(coins)); render(); }
  if (/shop=1/.test(q)) {
    var m0 = document.getElementById('menu'); if (m0) m0.classList.add('hidden');
    var s0 = document.getElementById('shop'); if (s0) s0.classList.remove('hidden');
    render();
  }
  window.__shop = {
    coins: function () { return coins; },
    selected: function () { return selected; },
    owned: function () { return own.slice(); },
    buy: buy, select: select, setCar: setCar,
    applied: function () { return applied; }
  };
})();
