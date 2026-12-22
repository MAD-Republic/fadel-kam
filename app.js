/* فاضل كام — واجهة التطبيق */
(function () {
  'use strict';

  var KEY = 'fadelkam.state.v1';
  var C = window.BudgetCalc;

  var CATS = [
    { id: 'food', name: 'أكل', e: '🍞' },
    { id: 'transport', name: 'مواصلات', e: '🚌' },
    { id: 'home', name: 'بيت', e: '🏠' },
    { id: 'health', name: 'صحة', e: '💊' },
    { id: 'school', name: 'تعليم', e: '📚' },
    { id: 'fun', name: 'ترفيه', e: '🎬' },
    { id: 'clothes', name: 'لبس', e: '👕' },
    { id: 'other', name: 'تاني', e: '•' }
  ];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var QUICK = [10, 20, 50, 100, 200];

  var S = load();
  var view = 'home';

  /* ---------------- أدوات ---------------- */

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  /* أرقام عربية أو فيها فواصل → رقم عادي */
  function parseNum(v) {
    if (v == null) { return 0; }
    var s = String(v);
    s = s.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
    s = s.replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); });
    s = s.replace(/٫/g, '.').replace(/[,\s]/g, '').replace(/[^\d.\-]/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function fmt(n, maxDec) {
    var d = (maxDec == null) ? 2 : maxDec;
    var v = Math.round((Number(n) || 0) * 100) / 100;
    return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
  }
  function money(n, maxDec) { return '<span class="num">' + fmt(n, maxDec) + '</span>'; }

  function dayLabel(stamp) {
    var p = C.partsOf(stamp);
    return p.d + ' ' + MONTHS[p.m];
  }
  function fullDayLabel(stamp) {
    var p = C.partsOf(stamp);
    return p.d + ' ' + MONTHS[p.m] + ' ' + p.y;
  }
  function todayStamp() { return C.stampOf(new Date()); }
  function catOf(id) {
    for (var i = 0; i < CATS.length; i++) { if (CATS[i].id === id) { return CATS[i]; } }
    return CATS[CATS.length - 1];
  }

  /* ---------------- الحالة ---------------- */

  function blank() {
    return {
      v: 1,
      setupDone: false,
      salary: '',
      payday: 25,
      fixed: [
        { id: uid(), name: 'كهربا', amount: '', kind: 'bill' },
        { id: uid(), name: 'غاز', amount: '', kind: 'bill' },
        { id: uid(), name: 'نت', amount: '', kind: 'bill' },
        { id: uid(), name: 'موبايل', amount: '', kind: 'bill' },
        { id: uid(), name: 'جمعية', amount: '', kind: 'gam3eya' }
      ],
      expenses: [],
      lastCat: 'food'
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) { return blank(); }
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') { return blank(); }
      if (!Array.isArray(s.fixed)) { s.fixed = []; }
      if (!Array.isArray(s.expenses)) { s.expenses = []; }
      if (!s.lastCat) { s.lastCat = 'food'; }
      return s;
    } catch (e) { return blank(); }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* التخزين ممتلئ أو مقفول */ }
  }

  function fixedOf(kind) {
    return S.fixed.filter(function (f) { return f.kind === kind; });
  }

  /* ---------------- شاشات ---------------- */

  function render() {
    if (!S.setupDone) {
      renderSetup();
      document.getElementById('screen-setup').hidden = false;
      document.getElementById('screen-main').hidden = true;
      document.getElementById('tabbar').hidden = true;
      document.getElementById('fab').hidden = true;
      return;
    }
    document.getElementById('screen-setup').hidden = true;
    document.getElementById('screen-main').hidden = false;
    document.getElementById('tabbar').hidden = false;
    renderHome();
    renderExpenses();
    renderSettings();
    applyTab();
  }

  function applyTab() {
    ['home', 'expenses', 'settings'].forEach(function (name) {
      var el = document.getElementById('view-' + name);
      if (el) { el.hidden = (name !== view); }
    });
    Array.prototype.forEach.call(document.querySelectorAll('#tabbar button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-tab') === view);
    });
    document.getElementById('fab').hidden = (view === 'settings');
  }

  function setTab(name) {
    view = name;
    applyTab();
    window.scrollTo(0, 0);
  }

  /* ---------- شاشة الإعداد ---------- */

  function paydayOptions(sel) {
    var out = '';
    for (var d = 1; d <= 31; d++) {
      out += '<option value="' + d + '"' + (Number(sel) === d ? ' selected' : '') + '>يوم ' + d + '</option>';
    }
    return out;
  }

  function fixedRows(kind) {
    var list = fixedOf(kind);
    if (!list.length) {
      return '<p class="card-hint" style="margin:10px 0 0">مفيش حاجة مسجلة.</p>';
    }
    return list.map(function (f) {
      return '<div class="fixed-row" data-id="' + f.id + '">' +
        '<input type="text" data-k="name" value="' + esc(f.name) + '" placeholder="الاسم" aria-label="الاسم">' +
        '<input type="text" inputmode="decimal" data-k="amount" value="' + (f.amount === '' || f.amount == null ? '' : fmt(f.amount)) + '" placeholder="0" aria-label="المبلغ">' +
        '<button class="del" data-act="del-fixed" data-id="' + f.id + '" aria-label="حذف">✕</button>' +
        '</div>';
    }).join('');
  }

  function gam3eyaRow() {
    var g = fixedOf('gam3eya')[0];
    if (!g) {
      g = { id: uid(), name: 'جمعية', amount: '', kind: 'gam3eya' };
      S.fixed.push(g);
      save();
    }
    return '<div class="fixed-row" data-id="' + g.id + '" style="grid-template-columns:1fr 130px">' +
      '<div style="color:#cbd5e1">الجمعية الشهرية</div>' +
      '<input type="text" inputmode="decimal" data-k="amount" value="' + (g.amount === '' || g.amount == null ? '' : fmt(g.amount)) + '" placeholder="0" aria-label="مبلغ الجمعية">' +
      '</div>';
  }

  function renderSetup() {
    var el = document.getElementById('screen-setup');
    el.innerHTML =
      '<div class="setup-hero">' +
        '<div class="brand"><span class="brand-mark">ف</span> فاضل كام</div>' +
        '<p class="setup-sub">فلوسك بتخلص قبل الشهر؟ خلينا نعرف فاضل لك كام كل يوم.</p>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-title">الراتب</div>' +
        '<div class="field"><label for="su-salary">الراتب الشهري</label>' +
          '<div class="money-input"><input id="su-salary" type="text" inputmode="decimal" value="' + (S.salary === '' ? '' : fmt(S.salary)) + '" placeholder="0"><span class="suffix">ج.م</span></div>' +
        '</div>' +
        '<div class="field"><label for="su-payday">يوم القبض</label>' +
          '<select id="su-payday">' + paydayOptions(S.payday) + '</select>' +
          '<p class="card-hint" style="margin:6px 0 0">اليوم اللي الراتب بينزل فيه. الدورة بتبدأ من اليوم ده لليوم اللي قبله في الشهر اللي بعده.</p>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-title">الفواتير الثابتة كل شهر</div>' +
        '<p class="card-hint">كهربا، غاز، نت، موبايل، وأي حاجة تانية بتدفعها كل شهر.</p>' +
        fixedRows('bill') +
        '<button class="add-row" data-act="add-fixed" data-kind="bill">+ أضف بند</button>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-title">الأقساط</div>' +
        '<p class="card-hint">كل قسط بتدفعه في الشهر.</p>' +
        fixedRows('installment') +
        '<button class="add-row" data-act="add-fixed" data-kind="installment">+ أضف قسط</button>' +
      '</div>' +

      '<div class="card">' +
        '<div class="card-title">الجمعية</div>' +
        '<p class="card-hint">اللي بتدفعه كل شهر في الجمعية.</p>' +
        gam3eyaRow() +
      '</div>' +

      '<div class="summary-line" id="su-summary"></div>' +
      '<button class="btn" data-act="finish-setup">ابدأ</button>' +
      '<p class="card-hint" style="text-align:center;margin:14px 0 0">كل بياناتك بتتسجل على الموبايل بس. مفيش حساب ومفيش سيرفر.</p>';

    updateSetupSummary();
  }

  function updateSetupSummary() {
    var el = document.getElementById('su-summary');
    if (!el) { return; }
    var salary = parseNum(S.salary);
    var fixed = C.fixedTotal(S);
    var left = salary - fixed;
    if (!salary) {
      el.innerHTML = 'اكتب الراتب، وبعدين الثابت، وهنحسب لك فاضل كام كل يوم.';
      return;
    }
    el.innerHTML = 'الثابت كل شهر: <b>' + money(fixed) + ' ج.م</b><br>' +
      'فاضل للصرف في الشهر: <b>' + money(left) + ' ج.م</b>' +
      (left < 0 ? '<br><span style="color:#f0605a">الثابت أكبر من الراتب — راجع الأرقام.</span>' : '');
  }

  /* ---------- الرئيسية ---------- */

  function renderHome() {
    var s = C.summary(S, new Date());
    var daily = Math.trunc(s.dailyAllowance);
    var neg = s.remaining < -0.005;
    var pct = Math.max(0, Math.min(100, Math.round(s.usedRatio * 100)));
    var barClass = s.level === 'over' ? 'over' : (s.level === 'today-over' ? 'warn' : '');

    var html = '';
    html += '<div class="top">' +
      '<div class="brand"><span class="brand-mark">ف</span> فاضل كام</div>' +
      '<div class="top-date">' + dayLabel(s.today) + '</div>' +
      '</div>';

    if (s.level === 'over') {
      html += '<div class="banner over"><span class="ico">⚠️</span><div>خلصت المتاح للشهر كله. متأخر بـ <b>' + money(s.overBy) + ' ج.م</b> — قلل الصرف أو راجع الثابت.</div></div>';
    } else if (s.level === 'today-over') {
      html += '<div class="banner warn"><span class="ico">👀</span><div>صرفت النهاردة أكتر من نصيب اليوم بـ <b>' + money(s.overBy) + ' ج.م</b>. بكرة النصيب هيقل.</div></div>';
    }

    html += '<div class="hero' + (neg ? ' neg' : '') + '">' +
      '<div class="hero-label">فاضل لك النهاردة</div>' +
      '<div class="hero-amount"><span class="v">' + fmt(daily, 0) + '</span><span class="cur">ج.م</span></div>' +
      '<div class="hero-sub">' + (s.daysLeft === 1 ? 'آخر يوم في الدورة — ده كل اللي فاضل' : 'الفاضل بعد الثابت ÷ ' + s.daysLeft + ' يوم باقية') + '</div>' +
      '</div>';

    html += '<div class="stats">' +
      '<div class="stat"><div class="stat-label">فاضل لحد آخر الشهر</div>' +
        '<div class="stat-value num">' + fmt(s.remaining) + ' <small>ج.م</small></div>' +
        '<div class="stat-label">آخر يوم ' + dayLabel(s.lastDay) + '</div></div>' +
      '<div class="stat"><div class="stat-label">باقي أيام</div>' +
        '<div class="stat-value num">' + s.daysLeft + ' <small>من ' + s.cycleDays + '</small></div>' +
        '<div class="stat-label">' + (s.daysLeft === 1 ? 'آخر يوم' : 'شاملة النهاردة') + '</div></div>' +
      '</div>';

    html += '<div class="bar-wrap">' +
      '<div class="bar-top"><span>صرفت في الدورة</span><span><span class="num">' + fmt(s.spent) + '</span> من <span class="num">' + fmt(s.spendable) + '</span></span></div>' +
      '<div class="bar ' + barClass + '"><i style="width:' + pct + '%"></i></div>' +
      '</div>';

    html += '<p class="cycle-note">صرفت النهاردة <b class="num">' + fmt(s.spentToday) + '</b> ج.م · نصيب النهاردة <b class="num">' + fmt(s.todayAllowance) + '</b> ج.م</p>';
    html += '<p class="cycle-note">الدورة: ' + dayLabel(s.cycleStart) + ' → ' + dayLabel(s.lastDay) + '</p>';

    var recent = C.expensesInCycle(S, new Date()).slice(0, 3);
    if (recent.length) {
      html += '<div class="section-title"><span>آخر مصاريف</span><a href="#" data-act="go-expenses">كل المصاريف</a></div>';
      html += '<div class="mini-list">' + recent.map(function (e) {
        var c = catOf(e.cat);
        return '<div class="mini-item"><span class="emoji">' + c.e + '</span>' +
          '<span class="what"><b>' + esc(c.name) + '</b><span>' + (e.note ? esc(e.note) : dayLabel(C.stampOf(new Date(e.ts)))) + '</span></span>' +
          '<span class="amt num">' + fmt(e.amount) + '</span></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="section-title"><span>مصاريف الشهر</span></div>' +
        '<div class="mini-list"><div class="empty" style="padding:22px 16px">لسه مفيش مصاريف. اضغط «+ مصروف» وسجّل أول واحد.</div></div>';
    }

    document.getElementById('view-home').innerHTML = html;
  }

  /* ---------- المصاريف ---------- */

  function renderExpenses() {
    var s = C.summary(S, new Date());
    var list = C.expensesInCycle(S, new Date());
    var html = '<div class="view-head"><h1>مصاريف الشهر</h1>' +
      '<p>' + dayLabel(s.cycleStart) + ' → ' + dayLabel(s.lastDay) + ' · <b class="num">' + fmt(s.spent) + '</b> ج.م في ' + s.expenseCount + ' مصروف</p></div>';

    if (!list.length) {
      html += '<div class="empty"><span class="big">🧾</span>مفيش مصاريف مسجلة في الدورة دي.<br>أول ما تصرف حاجة، سجّلها.</div>';
    } else {
      var groups = [];
      var byStamp = {};
      list.forEach(function (e) {
        var st = C.stampOf(new Date(e.ts));
        if (!byStamp[st]) { byStamp[st] = []; groups.push(st); }
        byStamp[st].push(e);
      });
      groups.forEach(function (st) {
        var items = byStamp[st];
        var total = items.reduce(function (a, b) { return a + (Number(b.amount) || 0); }, 0);
        var label = (st === todayStamp()) ? 'النهاردة' : (st === todayStamp() - C.DAY ? 'امبارح' : dayLabel(st));
        html += '<div class="day-group"><div class="day-head"><b>' + label + '</b><span class="num">' + fmt(total) + ' ج.م</span></div>';
        items.forEach(function (e) {
          var c = catOf(e.cat);
          html += '<div class="exp-row">' +
            '<span class="emoji">' + c.e + '</span>' +
            '<span class="what"><b>' + esc(c.name) + '</b>' + (e.note ? '<span>' + esc(e.note) + '</span>' : '') + '</span>' +
            '<span class="amt num">' + fmt(e.amount) + '</span>' +
            '<button class="del" data-act="del-expense" data-id="' + e.id + '" aria-label="حذف">✕</button>' +
            '</div>';
        });
        html += '</div>';
      });
    }
    document.getElementById('view-expenses').innerHTML = html;
  }

  /* ---------- الإعدادات ---------- */

  function renderSettings() {
    var s = C.summary(S, new Date());
    var html = '<div class="view-head"><h1>الإعدادات</h1><p>الأرقام دي بتتحسب عليها الشاشة الرئيسية.</p></div>';

    html += '<div class="card">' +
      '<div class="card-title">الراتب ويوم القبض</div>' +
      '<div class="field"><label>الراتب الشهري</label><div class="money-input"><input id="st-salary" type="text" inputmode="decimal" value="' + (S.salary === '' ? '' : fmt(S.salary)) + '"><span class="suffix">ج.م</span></div></div>' +
      '<div class="field"><label>يوم القبض</label><select id="st-payday">' + paydayOptions(S.payday) + '</select></div>' +
      '</div>';

    html += '<div class="card">' +
      '<div class="card-title">الثابت كل شهر <span style="color:#2fbf71;font-size:13px" class="num">' + fmt(s.fixedTotal) + ' ج.م</span></div>' +
      '<p class="card-hint">فواتير ' + fmt(s.fixedBills) + ' · أقساط ' + fmt(s.fixedInstallments) + ' · جمعية ' + fmt(s.fixedGam3eya) + '</p>' +
      fixedRows('bill') +
      '<button class="add-row" data-act="add-fixed" data-kind="bill">+ أضف بند</button>' +
      '<div style="height:14px"></div>' +
      fixedRows('installment') +
      '<button class="add-row" data-act="add-fixed" data-kind="installment">+ أضف قسط</button>' +
      '<div style="height:14px"></div>' +
      gam3eyaRow() +
      '</div>';

    html += '<div class="card">' +
      '<div class="card-title">البيانات</div>' +
      '<p class="card-hint">المصاريف بتتسجل على الموبايل. مفيش نسخة على أي سيرفر.</p>' +
      '<button class="btn ghost" data-act="reset-cycle">امسح مصاريف الدورة الحالية</button>' +
      '<button class="btn danger" data-act="wipe">امسح كل حاجة وابدأ من الأول</button>' +
      '</div>';

    html += '<div class="card">' +
      '<div class="card-title">عن التطبيق</div>' +
      '<p class="about"><b>فاضل كام</b> — ميزانية شخصية بسيطة. الرقم الكبير هو الفاضل لك النهاردة: الراتب ناقص الثابت (فواتير + أقساط + جمعية) ناقص اللي صرفته، مقسوم على الأيام الباقية في دورة الراتب.<br><br>' +
      'مفيش حساب، مفيش إعلانات، ومفيش أي اتصال بالإنترنت. الإصدار 1.0</p>' +
      '</div>';

    document.getElementById('view-settings').innerHTML = html;
  }

  /* ---------- شيت المصروف ---------- */

  function updateSheetPreview() {
    var el = document.getElementById('sh-preview');
    var inp = document.getElementById('sh-amt');
    if (!el || !inp) { return; }
    var s = C.summary(S, new Date());
    var amt = parseNum(inp.value);
    var after = s.remaining - amt;
    var dailyAfter = s.daysLeft ? after / s.daysLeft : after;
    el.className = 'preview' + (after < 0 ? ' neg' : '');
    if (!amt) {
      el.innerHTML = 'فاضل لك النهاردة <b class="num">' + fmt(Math.trunc(s.dailyAllowance), 0) + '</b> ج.م · فاضل للشهر <b class="num">' + fmt(s.remaining) + '</b> ج.م';
      return;
    }
    el.innerHTML = 'بعد الخصم: فاضل للشهر <b class="num">' + fmt(after) + '</b> ج.م · النهاردة <b class="num">' + fmt(Math.trunc(dailyAfter), 0) + '</b> ج.م';
  }

  function openSheet() {
    var el = document.getElementById('sheet');
    el.innerHTML = '<div class="backdrop" data-act="close-sheet"></div>' +
      '<div class="panel">' +
        '<div class="grip"></div>' +
        '<p class="sheet-title">مصروف جديد</p>' +
        '<div class="amount-box"><input id="sh-amt" type="text" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="المبلغ"><span class="cur">ج.م</span></div>' +
        '<div class="quick">' + QUICK.map(function (q) {
          return '<button data-act="quick" data-v="' + q + '">+' + q + '</button>';
        }).join('') + '</div>' +
        '<div class="cats">' + CATS.map(function (c) {
          return '<button data-act="cat" data-id="' + c.id + '"' + (c.id === S.lastCat ? ' class="on"' : '') + '><span class="e">' + c.e + '</span>' + c.name + '</button>';
        }).join('') + '</div>' +
        '<input id="sh-note" type="text" placeholder="ملاحظة (اختياري)" autocomplete="off">' +
        '<div class="preview" id="sh-preview"></div>' +
        '<button class="btn" data-act="save-expense">سجّل المصروف</button>' +
      '</div>';
    el.hidden = false;
    updateSheetPreview();
    var inp = document.getElementById('sh-amt');
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 80);
  }

  function closeSheet() {
    var el = document.getElementById('sheet');
    el.hidden = true;
    el.innerHTML = '';
  }

  function saveExpense() {
    var inp = document.getElementById('sh-amt');
    var note = document.getElementById('sh-note');
    var amt = parseNum(inp ? inp.value : '');
    if (!(amt > 0)) {
      toast('اكتب المبلغ الأول');
      if (inp) { inp.focus(); }
      return;
    }
    S.expenses.push({
      id: uid(),
      ts: new Date().toISOString(),
      amount: Math.round(amt * 100) / 100,
      cat: S.lastCat || 'food',
      note: note ? note.value.trim() : ''
    });
    save();
    closeSheet();
    render();
    toast('اتسجل ' + fmt(amt) + ' ج.م');
  }

  /* ---------- تأكيد وتوست ---------- */

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { el.hidden = true; }, 1900);
  }

  function ask(opts) {
    var el = document.getElementById('modal');
    el.innerHTML = '<div class="backdrop" data-act="modal-cancel"></div>' +
      '<div class="box"><h3>' + esc(opts.title) + '</h3><p>' + esc(opts.text || '') + '</p>' +
      '<div class="btns"><button class="cancel" data-act="modal-cancel">إلغاء</button>' +
      '<button class="ok ' + (opts.neutral ? 'neutral' : '') + '" id="modal-ok">' + esc(opts.ok || 'امسح') + '</button></div></div>';
    el.hidden = false;
    document.getElementById('modal-ok').onclick = function () {
      el.hidden = true;
      el.innerHTML = '';
      opts.onOk();
    };
  }

  function closeModal() {
    var el = document.getElementById('modal');
    el.hidden = true;
    el.innerHTML = '';
  }

  /* ---------- الأحداث ---------- */

  function findFixedRow(node) {
    var row = node.closest ? node.closest('.fixed-row') : null;
    if (!row) { return null; }
    var id = row.getAttribute('data-id');
    for (var i = 0; i < S.fixed.length; i++) { if (S.fixed[i].id === id) { return S.fixed[i]; } }
    return null;
  }

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t) { return; }
    if (t.id === 'su-salary' || t.id === 'st-salary') {
      S.salary = parseNum(t.value);
      save();
      updateSetupSummary();
      return;
    }
    if (t.id === 'sh-amt') {
      updateSheetPreview();
      return;
    }
    var k = t.getAttribute ? t.getAttribute('data-k') : null;
    if (k) {
      var f = findFixedRow(t);
      if (f) {
        if (k === 'name') { f.name = t.value; }
        else { f.amount = parseNum(t.value); }
        save();
        updateSetupSummary();
      }
    }
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t) { return; }
    if (t.id === 'su-payday' || t.id === 'st-payday') {
      S.payday = C.clampPayday(t.value);
      save();
      if (S.setupDone) { render(); } else { updateSetupSummary(); }
      return;
    }
    if (t.getAttribute && t.getAttribute('data-k') === 'amount') {
      var f = findFixedRow(t);
      if (f) {
        f.amount = parseNum(t.value);
        save();
        if (S.setupDone) { render(); } else { updateSetupSummary(); }
      }
    }
  });

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) { return; }
    var act = t.getAttribute('data-act');

    if (act === 'add-fixed') {
      var kind = t.getAttribute('data-kind');
      S.fixed.push({ id: uid(), name: kind === 'installment' ? 'قسط' : 'بند', amount: '', kind: kind });
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'del-fixed') {
      var id = t.getAttribute('data-id');
      S.fixed = S.fixed.filter(function (f) { return f.id !== id; });
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'finish-setup') {
      if (!(parseNum(S.salary) > 0)) { toast('اكتب الراتب الأول'); return; }
      S.payday = C.clampPayday(S.payday);
      S.setupDone = true;
      save();
      render();
      toast('يلا بينا');
      return;
    }

    if (act === 'open-sheet') { openSheet(); return; }
    if (act === 'close-sheet') { closeSheet(); return; }

    if (act === 'quick') {
      var inp = document.getElementById('sh-amt');
      var add = parseNum(t.getAttribute('data-v'));
      inp.value = fmt(parseNum(inp.value) + add);
      updateSheetPreview();
      return;
    }

    if (act === 'cat') {
      S.lastCat = t.getAttribute('data-id');
      save();
      Array.prototype.forEach.call(document.querySelectorAll('.cats button'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-id') === S.lastCat);
      });
      return;
    }

    if (act === 'save-expense') { saveExpense(); return; }

    if (act === 'del-expense') {
      var eid = t.getAttribute('data-id');
      ask({
        title: 'تمسح المصروف؟',
        text: 'هيتشال من حساب الشهر.',
        ok: 'امسح',
        onOk: function () {
          S.expenses = S.expenses.filter(function (e) { return e.id !== eid; });
          save();
          render();
          toast('اتمسح');
        }
      });
      return;
    }

    if (act === 'modal-cancel') { closeModal(); return; }

    if (act === 'go-expenses') { ev.preventDefault(); setTab('expenses'); return; }

    if (act === 'reset-cycle') {
      var s = C.summary(S, new Date());
      ask({
        title: 'امسح مصاريف الدورة؟',
        text: 'هتمسح مصاريف ' + dayLabel(s.cycleStart) + ' → ' + dayLabel(s.lastDay) + ' بس. الراتب والثابت هيفضلوا زي ما هما.',
        ok: 'امسح',
        onOk: function () {
          S.expenses = S.expenses.filter(function (e) {
            var st = C.stampOf(new Date(e.ts));
            return st < s.cycleStart || st >= s.cycleEnd;
          });
          save();
          render();
          toast('اتمسحت');
        }
      });
      return;
    }

    if (act === 'wipe') {
      ask({
        title: 'امسح كل حاجة؟',
        text: 'الراتب والثابت وكل المصاريف هيتمسحوا، وهتبدأ من الأول.',
        ok: 'امسح الكل',
        onOk: function () {
          try { localStorage.removeItem(KEY); } catch (e) {}
          S = blank();
          view = 'home';
          save();
          render();
          toast('بدأنا من جديد');
        }
      });
      return;
    }
  });

  Array.prototype.forEach.call(document.querySelectorAll('#tabbar button'), function (b) {
    b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { render(); }
  });

  /* ---------- تشغيل ---------- */

  render();

  if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'appassets.androidplatform.net') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
