/* ============================================================
   رفع جرد اليوم — يضيف زرار «رفع جرد اليوم» لبرنامج الجرد
   ============================================================ */
(function () {
  'use strict';
  if (window.__jardUploader) return;
  window.__jardUploader = true;

  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbyy56Chto08CYEkPIDubYFErZ-Y1DxdalopJ8ToxPSNtAIfIjiNQv7V5otDW1e3KKa1/exec';
  var CODE_KEY = 'jard.repcode.v1';
  var COUNT_KEY = 'jard.upload.count.v1';

  var PRODUCTS = {
    'ساده + فراوله': 'b01', 'دانيت': 'b02', 'زبادي كبير ١٧٠ جم': 'b03', 'قطع': 'b04',
    'بركه ١٣٠ جم': 'b05', 'كريم كراميل': 'b06', 'دانجو': 'b07', 'ماكس ٢٠٥جم': 'b08',
    'اكتيفيا ١٧٠ جم': 'b09', 'بخيره ½ ك': 'b10', 'بالهنا ١١٠ جم': 'b11', 'يوناني ١٣٠ جم': 'b12',
    'جهينه لتر': 'b13', 'يوناني ١٧٠ جم': 'b14', 'ماكس ٤٠٠': 'b15', 'جبنه بالهنا': 'b16',
    'بالهنا ١٠٠': 'b17', 'عرض 5+1': 'b18', 'سوبر': 'b19', 'رايب ٢٠٥ جم': 'b20'
  };

  /* ---------------- helpers ---------------- */
  function norm(s) {
    return String(s || '')
      .replace(/\u200f|\u200e|\u061c|\u202a-\u202e/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toEn(s) {
    var ar = '٠١٢٣٤٥٦٧٨٩', fa = '۰۱۲۳۴۵۶۷۸۹', out = '';
    s = String(s == null ? '' : s);
    for (var i = 0; i < s.length; i++) {
      var c = s[i], a = ar.indexOf(c), f = fa.indexOf(c);
      out += a >= 0 ? String(a) : (f >= 0 ? String(f) : c);
    }
    return out;
  }

  function num(s) {
    if (typeof s === 'number') return isFinite(s) ? Math.round(s) : 0;
    var t = toEn(s).replace(/[\u066c\u060c,\u00a0\s]/g, '').replace(/[\u2212\u2013\u2014]/g, '-');
    t = t.replace(/[^\d.\-]/g, '');
    if (t === '' || t === '-' || t === '.') return 0;
    var v = Number(t);
    return isFinite(v) ? Math.round(v) : 0;
  }

  function toast(msg, bad) {
    var el = document.getElementById('jard-up-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'jard-up-toast';
      el.style.cssText = 'position:fixed;left:12px;right:12px;bottom:74px;z-index:2147483000;' +
        'background:#0d3325;color:#fff;padding:12px 14px;border-radius:12px;font:15px/1.5 system-ui,sans-serif;' +
        'box-shadow:0 6px 24px rgba(0,0,0,.28);direction:rtl;text-align:right;white-space:pre-line;display:none';
      document.body.appendChild(el);
    }
    el.style.background = bad ? '#7a1d1d' : '#0d3325';
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.display = 'none'; }, bad ? 7000 : 4500);
  }

  /* ---------------- reading the screen ---------------- */
  function lineValues() {
    var map = {};
    var rows = document.querySelectorAll('.jard-line');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var valEl = row.querySelector('.jard-line-value');
      var label = norm(row.innerText || '');
      if (!valEl) continue;
      var v = norm(valEl.innerText || '');
      label = label.replace(v, '');
      label = norm(label).replace(/[+−\-]\s*$/, '').trim();
      if (label && !(label in map)) map[label] = Math.abs(num(v));   // الشاشة بتحط سالب قبل الخصومات — القيمة نفسها موجبة
    }
    return map;
  }

  function readProducts() {
    var out = [];
    var unknown = [];
    var rows = document.querySelectorAll('.jard-tr');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.classList.contains('jard-thead')) continue;
      var nameEl = row.querySelector('.jard-pname');
      if (!nameEl) continue;
      var name = norm(nameEl.innerText);
      var pid = PRODUCTS[name];
      var ins = row.querySelectorAll('input');
      if (!ins.length) continue;
      var oc = num(ins[0] && ins[0].value), ou = num(ins[1] && ins[1].value);
      var bc = num(ins[2] && ins[2].value), bu = num(ins[3] && ins[3].value);
      if (!oc && !ou && !bc && !bu) continue;
      if (!pid) { unknown.push(name); continue; }
      out.push({ pid: pid, outC: oc, out: ou, backC: bc, back: bu });
    }
    return { lines: out, unknown: unknown };
  }

  function readCount() {
    var ins = document.querySelectorAll('input[aria-label]');
    var total = 0, found = 0;
    for (var i = 0; i < ins.length; i++) {
      var al = norm(ins[i].getAttribute('aria-label'));
      var m = al.match(/فئة\s*(\d+)\s*جنيه/);
      if (!m) continue;
      found++;
      total += Number(m[1]) * num(ins[i].value);
    }
    return found ? total : null;
  }

  function currentDate() {
    var txt = '';
    var all = document.querySelectorAll('div,span,p,strong,b');
    for (var i = 0; i < all.length && i < 400; i++) {
      var t = norm(all[i].innerText || '');
      if (t.indexOf('يوم ') === 0 && t.length < 40) { txt = t; break; }
    }
    var m = txt.match(/(\d{1,2})\s*[\/‏]\s*(\d{1,2})/);
    var now = new Date();
    if (m) {
      var d = Number(toEn(m[1])), mo = Number(toEn(m[2]));
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
        var cand = new Date(now.getFullYear(), mo - 1, d, 12, 0, 0);
        if (cand.getTime() - now.getTime() > 3 * 86400000) cand = new Date(now.getFullYear() - 1, mo - 1, d, 12, 0, 0);
        return ymd(cand);
      }
    }
    return ymd(now);
  }

  function ymd(d) {
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  /* ---------------- payload ---------------- */
  function parseDay() {
    var L = lineValues();
    var need = ['صافي المبيعات', 'الخصومات', 'التوالف', 'المديونية', 'المصروفات',
      'التحويلات على الكاش', 'توريد مديونية', 'الصافي في الآخر'];
    for (var i = 0; i < need.length; i++) {
      if (!(need[i] in L)) return { ok: false, error: 'افتح تاب «اليوم» الأول وبعدين ارفع.' };
    }
    var sales = L['صافي المبيعات'], discounts = L['الخصومات'], damaged = L['التوالف'];
    var debtOut = L['المديونية'], expenses = L['المصروفات'], transfers = L['التحويلات على الكاش'];
    var debtIn = L['توريد مديونية'], net = L['الصافي في الآخر'];

    var check = sales - discounts - damaged - debtOut - expenses - transfers + debtIn +
      Math.round(transfers * 0.01);
    if (Math.abs(check - net) > 2) {
      return { ok: false, error: 'الأرقام اللي على الشاشة مش متطابقة — افتح الجرد تاني وارفع.' };
    }

    var date = currentDate();
    var pr = readProducts();
    var counted = readCount();
    if (counted === null) {
      try {
        var c = JSON.parse(localStorage.getItem(COUNT_KEY) || 'null');
        if (c && c.date === date) counted = c.total;
      } catch (e) { }
    } else {
      try { localStorage.setItem(COUNT_KEY, JSON.stringify({ date: date, total: counted })); } catch (e) { }
    }

    var code = '';
    try { code = localStorage.getItem(CODE_KEY) || ''; } catch (e) { }

    return {
      ok: true,
      payload: {
        v: 1, code: code, date: date,
        totals: { sales: sales, discounts: discounts, damaged: damaged, debtOut: debtOut,
          expenses: expenses, transfers: transfers, debtIn: debtIn },
        count: { total: counted === null ? 0 : counted },
        lines: pr.lines,
        extras: { discounts: [], damages: [], debts: [], collections: [] },
        client: { app: 'jard', v: 1, at: new Date().toISOString() }
      },
      meta: { unknownProducts: pr.unknown, hasCount: counted !== null, hasCode: !!code }
    };
  }

  /* ---------------- sending ---------------- */
  function send(payload, done) {
    var body = JSON.stringify(payload);
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: body,
      redirect: 'follow'
    }).then(function (r) { return r.text(); })
      .then(function (t) { done(true, t); })
      .catch(function () {
        fetch(ENDPOINT, {
          method: 'POST', mode: 'no-cors',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: body
        }).then(function () { done(false, ''); }).catch(function () { done(false, ''); });
      });
  }

  /* ---------------- UI ---------------- */
  function askCode(cb) {
    if (document.getElementById('jard-up-modal')) return;
    var wrap = document.createElement('div');
    wrap.id = 'jard-up-modal';
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483001;display:flex;' +
      'align-items:center;justify-content:center;padding:18px;direction:rtl';
    wrap.innerHTML =
      '<div style="background:#fff;border-radius:14px;padding:18px;max-width:420px;width:100%;font:15px/1.6 system-ui,sans-serif">' +
      '<div style="font-weight:700;font-size:17px;margin-bottom:6px">كود المندوب</div>' +
      '<div style="color:#555;margin-bottom:10px">اكتب الكود اللي صاحب الشغل بعتهولك. هيتحفظ على الموبايل ده مرة واحدة.</div>' +
      '<input id="jard-up-code" dir="ltr" inputmode="text" autocomplete="off" ' +
      'style="width:100%;padding:12px;border:1px solid #bbb;border-radius:10px;font:16px monospace;text-align:center" />' +
      '<div style="display:flex;gap:8px;margin-top:12px">' +
      '<button id="jard-up-save" style="flex:1;padding:12px;border:0;border-radius:10px;background:#1f6f54;color:#fff;font:700 15px system-ui">حفظ</button>' +
      '<button id="jard-up-cancel" style="padding:12px 16px;border:1px solid #ccc;border-radius:10px;background:#fff;font:15px system-ui">إلغاء</button>' +
      '</div></div>';
    document.body.appendChild(wrap);
    var inp = wrap.querySelector('#jard-up-code');
    inp.focus();
    wrap.querySelector('#jard-up-save').onclick = function () {
      var v = (inp.value || '').trim().replace(/\s+/g, '');
      if (v.length < 12) { toast('الكود قصير — راجع الكود اللي اتبعتلك.', true); return; }
      try { localStorage.setItem(CODE_KEY, v); } catch (e) { }
      document.body.removeChild(wrap);
      cb();
    };
    wrap.querySelector('#jard-up-cancel').onclick = function () { document.body.removeChild(wrap); };
  }

  function upload() {
    var p = parseDay();
    if (!p.ok) { toast(p.error, true); return; }
    if (!p.meta.hasCode) { askCode(upload); return; }
    toast('بيرفع…');
    send(p.payload, function (ok, text) {
      var res = null;
      try { res = JSON.parse(text); } catch (e) { }
      if (!ok) { toast('الرفع ماحصلش — اتأكد من النت وجرّب تاني.', true); return; }
      if (res && res.ok === false) {
        var msg = res.error === 'bad_code' ? 'الكود مش مقبول. راجع الكود مع صاحب الشغل.'
          : res.error === 'inactive' ? 'حسابك متوقف عند صاحب الشغل.'
            : res.error === 'bad_date' ? 'تاريخ اليوم مش مقبول — افتح جرد النهارده.'
              : 'الرفع اترفض (' + res.error + ').';
        if (res.error === 'bad_code') { try { localStorage.removeItem(CODE_KEY); } catch (e) { } }
        toast(msg, true);
        return;
      }
      if (!res || res.ok !== true) { toast('الرفع ماحصلش — اتأكد من النت وجرّب تاني.', true); return; }
      var lines = p.payload.lines.length;
      var extra = '';
      if (!p.meta.hasCount) extra += '\nعدّ الفلوس مش مقروء — افتح «التفريدة» وارفع تاني لو عايز المقارنة.';
      if (p.meta.unknownProducts.length) extra += '\nأصناف مش معروفة واتخطّت: ' + p.meta.unknownProducts.join('، ');
      toast('اترفع ✅ ' + lines + ' صنف' + extra);
    });
  }

  function boot() {
    if (document.getElementById('jard-up-btn')) return;
    var b = document.createElement('button');
    b.id = 'jard-up-btn';
    b.type = 'button';
    b.textContent = '⬆️ رفع جرد اليوم';
    b.style.cssText = 'position:fixed;left:12px;bottom:14px;z-index:2147482999;border:0;border-radius:24px;' +
      'padding:12px 18px;background:#1f6f54;color:#fff;font:700 15px system-ui,sans-serif;' +
      'box-shadow:0 4px 14px rgba(0,0,0,.25);direction:rtl';
    b.onclick = upload;
    document.body.appendChild(b);

    // كل شوية بنشوف لو شاشة التفريدة مفتوحة، ونحفظ عدّ الفلوس لليوم ده
    setInterval(function () {
      try {
        var c = readCount();
        if (c === null) return;
        var d = currentDate();
        var prev = localStorage.getItem(COUNT_KEY);
        var next = JSON.stringify({ date: d, total: c });
        if (prev !== next) localStorage.setItem(COUNT_KEY, next);
      } catch (e) { }
    }, 2000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  setTimeout(boot, 1500);

  window.__jardUploaderApi = { parseDay: parseDay, upload: upload };
})();
