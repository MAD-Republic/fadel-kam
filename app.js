/* فاضل كام — واجهة التطبيق */
(function () {
  'use strict';

  var KEY = 'fadelkam.state.v2';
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

  /* تصنيف بيتسجل لوحده (مصروف الدين اللي بيتسجل أوتوماتيك لما تعلّم الدين مدفوع)،
     ومش معروض في قائمة المصروف الجديد */
  var HIDDEN_CATS = [{ id: 'debt', name: 'دين', e: '💳' }];

  var S = load();
  var view = 'home';

  /* ---------------- أدوات ---------------- */

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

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
  function todayStamp() { return C.stampOf(new Date()); }
  function catOf(id) {
    for (var i = 0; i < CATS.length; i++) { if (CATS[i].id === id) { return CATS[i]; } }
    for (var j = 0; j < HIDDEN_CATS.length; j++) { if (HIDDEN_CATS[j].id === id) { return HIDDEN_CATS[j]; } }
    return CATS[CATS.length - 1];
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  /* تاريخ من رقم يوم UTC لصيغة yyyy-mm-dd (اللي بتفهمها خانة التاريخ) */
  function ymdStamp(stamp) {
    var p = C.partsOf(stamp);
    return p.y + '-' + pad2(p.m + 1) + '-' + pad2(p.d);
  }
  function ymd(date) { return ymdStamp(C.stampOf(date)); }
  /* من yyyy-mm-dd لوقت مسجل (ظهر اليوم بتوقيت الجهاز، بعيد عن مشاكل التوقيت) */
  function isoOfYmd(v) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(v || '').trim());
    if (!m) { return null; }
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0).toISOString();
  }
  function inputVal(v) { return (v === '' || v === null || v === undefined) ? '' : fmt(v); }

  function daysText(n) {
    if (n === 1) { return 'يوم واحد'; }
    if (n === 2) { return 'يومين'; }
    if (n >= 3 && n <= 10) { return n + ' أيام'; }
    return n + ' يوم';
  }

  /* ---------------- الحالة ---------------- */

  function blank() {
    return {
      v: 2,
      setupDone: false,
      salary: '',
      cash: '',
      payday: 25,
      household: 'family',
      people: 4,
      children: [],
      childTotal: '',
      fixed: [
        { id: uid(), name: 'كهربا', amount: '', kind: 'bill' },
        { id: uid(), name: 'غاز', amount: '', kind: 'bill' },
        { id: uid(), name: 'نت', amount: '', kind: 'bill' },
        { id: uid(), name: 'موبايل', amount: '', kind: 'bill' },
        { id: uid(), name: 'جمعية', amount: '', kind: 'gam3eya' },
        { id: uid(), name: 'خروجات', amount: '', kind: 'side' },
        { id: uid(), name: 'هدايا', amount: '', kind: 'side' },
        { id: uid(), name: 'صيانة', amount: '', kind: 'side' }
      ],
      annual: [
        { id: uid(), name: 'مصاريف المدرسة', amount: '', month: 9 },
        { id: uid(), name: 'بداية العام الدراسي', amount: '', month: 9 },
        { id: uid(), name: 'رمضان', amount: '', month: 2 },
        { id: uid(), name: 'العيد', amount: '', month: 3 }
      ],
      expenses: [],
      debts: [],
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
      if (!Array.isArray(s.children)) { s.children = []; }
      if (!Array.isArray(s.annual)) { s.annual = []; }
      if (!Array.isArray(s.debts)) { s.debts = []; }
      if (!s.lastCat) { s.lastCat = 'food'; }
      if (s.cash === undefined || s.cash === null) { s.cash = ''; }
      if (!s.household) { s.household = 'family'; }
      if (!s.people) { s.people = 1; }
      return s;
    } catch (e) { return blank(); }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* التخزين ممتلئ أو مقفول */ }
  }

  function fixedOf(kind) {
    return S.fixed.filter(function (f) { return f.kind === kind; });
  }

  function kidsNeedTotal() {
    for (var i = 0; i < S.children.length; i++) {
      var v = S.children[i].cost;
      if (v === '' || v === null || v === undefined) { return true; }
    }
    return false;
  }

  function findExpense(id) {
    for (var i = 0; i < S.expenses.length; i++) { if (S.expenses[i].id === id) { return S.expenses[i]; } }
    return null;
  }

  function findDebt(id) {
    for (var i = 0; i < S.debts.length; i++) { if (S.debts[i].id === id) { return S.debts[i]; } }
    return null;
  }

  /* الفلوس اللي في إيده بتتظبط مع كل تسجيل أو تعديل أو مسح لمصروف */
  function cashAdd(delta) {
    if (!delta) { return; }
    if (S.cash === '' || S.cash === null || S.cash === undefined) { return; }
    S.cash = Math.round((parseNum(S.cash) + delta) * 100) / 100;
  }

  /* لما الدين يتعلّم مدفوع، بيتسجل مصروف بالفلوس اللي خرجت فعلًا،
     عشان ما يتعدّش مرتين: مرة في المستحق ومرة في المصروف */
  function addDebtExpense(d) {
    var amount = parseNum(d.amount);
    if (!(amount > 0)) { return; }
    S.expenses.push({
      id: uid(),
      ts: new Date().toISOString(),
      amount: Math.round(amount * 100) / 100,
      cat: 'debt',
      note: d.name || 'دين',
      debtId: d.id
    });
    cashAdd(-amount);
  }

  function removeDebtExpense(debtId) {
    var back = 0;
    S.expenses = S.expenses.filter(function (e) {
      if (e.debtId === debtId) { back += parseNum(e.amount); return false; }
      return true;
    });
    cashAdd(back);
  }

  function syncDebtExpense(d) {
    for (var i = 0; i < S.expenses.length; i++) {
      if (S.expenses[i].debtId === d.id) {
        var old = parseNum(S.expenses[i].amount);
        S.expenses[i].amount = Math.round(parseNum(d.amount) * 100) / 100;
        S.expenses[i].note = d.name || 'دين';
        cashAdd(old - S.expenses[i].amount);
      }
    }
  }

  /* ---------------- أجزاء الشاشات (مشتركة بين الإعداد والإعدادات) ---------- */

  /* سطر بيوضح الدورة الحالية: يوم كام من كام وفاضل كام يوم */
  function cycleHint() {
    var s = C.summary(S, new Date());
    var left = s.daysLeft === 1 ? 'آخر يوم في الدورة' : 'فاضل ' + daysText(s.daysLeft);
    return 'دورتك الحالية: ' + dayLabel(s.cycleStart) + ' → ' + dayLabel(s.lastDay) +
      ' (يوم القبض ' + s.payday + ') · يوم <b class="num">' + s.dayIndex + '</b> من <b class="num">' + s.cycleDays + '</b> · ' + left;
  }

  function heroSub(s) {
    if (s.daysLeft === 1) { return 'آخر يوم في الدورة، ده كل اللي فاضل'; }
    if (s.hasCash) {
      var b = s.debtsDue > 0 ? 'الفلوس اللي في إيدك بعد خصم المستحق' : 'الفلوس اللي في إيدك';
      return b + ' مقسومة على الأيام الفاضلة (' + daysText(s.daysLeft) + ')';
    }
    return 'الفاضل بعد الثابت' + (s.debtsDue > 0 ? ' والمستحق' : '') + ' مقسوم على ' + daysText(s.daysLeft);
  }

  function cashEcho(s) {
    var html = 'المتوقع من الحساب: <b class="num">' + fmt(s.remaining) + '</b> ج.م';
    if (s.hasCash) {
      var g = s.cashGap;
      if (Math.abs(g) >= 0.5) {
        html += ' · الفرق <b class="num">' + (g > 0 ? '+' : '−') + fmt(Math.abs(g)) + '</b> ج.م ' + (g > 0 ? '(معاك أكتر)' : '(معاك أقل)');
      } else {
        html += ' · مطابق';
      }
    }
    return html;
  }

  function cashCard() {
    var s = C.summary(S, new Date());
    return '<div class="card cash-card">' +
      '<div class="card-title">الفلوس اللي في إيدك دلوقتي</div>' +
      '<p class="card-hint">اكتب المبلغ الحقيقي اللي معاك. الرقم اليومي بيتحسب منه على الأيام الفاضلة، وتقدر تعدّله في أي وقت.</p>' +
      '<div class="money-input"><input type="text" inputmode="decimal" data-field="cash" id="cash-input" value="' + inputVal(S.cash) + '" placeholder="0" aria-label="الفلوس اللي في إيدك"><span class="suffix">ج.م</span></div>' +
      '<p class="cash-echo" id="cash-echo">' + cashEcho(s) + '</p>' +
      '</div>';
  }

  function updateCashEchoes() {
    var s = C.summary(S, new Date());
    var echo = document.getElementById('cash-echo');
    if (echo) { echo.innerHTML = cashEcho(s); }
    var hv = document.getElementById('hero-v');
    if (hv) { hv.textContent = fmt(Math.trunc(s.dailyAllowance), 0); }
    var hs = document.getElementById('hero-sub');
    if (hs) { hs.textContent = heroSub(s); }
    var hw = document.getElementById('hero-wrap');
    if (hw) { hw.classList.toggle('neg', s.dailyAllowance < -0.005); }
    var pv = document.getElementById('sh-preview');
    if (pv) { updateSheetPreview(); }
  }

  function salaryCard() {
    return '<div class="card">' +
      '<div class="card-title">الراتب ويوم القبض</div>' +
      '<div class="field"><label>الراتب الشهري</label>' +
        '<div class="money-input"><input type="text" inputmode="decimal" data-field="salary" value="' + inputVal(S.salary) + '" placeholder="0"><span class="suffix">ج.م</span></div>' +
      '</div>' +
      '<div class="field"><label>يوم القبض</label><select data-field="payday">' + paydayOptions(S.payday) + '</select>' +
        '<p class="card-hint" style="margin:6px 0 0">اليوم اللي الراتب بينزل فيه. الدورة بتبدأ من اليوم ده لليوم اللي قبله في الشهر اللي بعده.</p>' +
        '<p class="card-hint cycle-hint" style="margin:6px 0 0">' + cycleHint() + '</p>' +
      '</div>' +
      '</div>';
  }

  function paydayOptions(sel) {
    var out = '';
    for (var d = 1; d <= 31; d++) {
      out += '<option value="' + d + '"' + (Number(sel) === d ? ' selected' : '') + '>يوم ' + d + '</option>';
    }
    return out;
  }

  function householdCard() {
    var single = S.household === 'single';
    var html = '<div class="card">' +
      '<div class="card-title">البيت</div>' +
      '<div class="seg">' +
        '<button data-act="household" data-v="family" class="' + (single ? '' : 'on') + '">أسرة</button>' +
        '<button data-act="household" data-v="single" class="' + (single ? 'on' : '') + '">فرد</button>' +
      '</div>';

    if (single) {
      html += '<p class="card-hint" style="margin-top:12px">مصروفاتك لوحدك.</p></div>';
      return html;
    }

    html += '<div class="field" style="margin-top:14px"><label>عدد الأفراد (وأنت معاهم)</label>' +
      '<input type="text" inputmode="numeric" data-field="people" value="' + esc(S.people || '') + '" placeholder="4"></div>';

    html += '<div class="field"><label>الأطفال</label>';
    if (!S.children.length) {
      html += '<p class="card-hint" style="margin:0 0 6px">ضيف كل طفل بسنّه، ومصروفه الشهري لو عايز تحسبه لوحده.</p>';
    }
    S.children.forEach(function (k) {
      html += '<div class="kid-row" data-id="' + k.id + '">' +
        '<input type="text" data-field="child-name" value="' + esc(k.name) + '" placeholder="الاسم" aria-label="اسم الطفل">' +
        '<input type="text" inputmode="numeric" data-field="child-age" value="' + esc(k.age) + '" placeholder="السن" aria-label="السن">' +
        '<input type="text" inputmode="decimal" data-field="child-cost" value="' + inputVal(k.cost) + '" placeholder="مصروف شهري" aria-label="المصروف الشهري">' +
        '<button class="del" data-act="del-child" data-id="' + k.id + '" aria-label="حذف">✕</button>' +
        '</div>';
    });
    html += '<button class="add-row" data-act="add-child">+ أضف طفل</button>';

    if (S.children.length && kidsNeedTotal()) {
      html += '<div class="field" style="margin-top:12px"><label>مصاريف الأطفال الإجمالية (للأطفال اللي من غير مبلغ)</label>' +
        '<div class="money-input"><input type="text" inputmode="decimal" data-field="childTotal" value="' + inputVal(S.childTotal) + '" placeholder="0"><span class="suffix">ج.م</span></div>' +
        '<p class="card-hint" style="margin:6px 0 0">بتتحسب مرة واحدة. لو حطيت مبلغ لكل طفل، البند ده بيتجاهل.</p></div>';
    }

    html += '</div>';   /* قفل خانة الأطفال */
    html += '</div>';   /* قفل الكارت */
    return html;
  }

  function fixedRows(kind) {
    var list = fixedOf(kind);
    if (!list.length) {
      return '<p class="card-hint" style="margin:10px 0 0">مفيش حاجة مسجلة.</p>';
    }
    return list.map(function (f) {
      return '<div class="fixed-row" data-id="' + f.id + '">' +
        '<input type="text" data-field="fixed-name" value="' + esc(f.name) + '" placeholder="الاسم" aria-label="الاسم">' +
        '<input type="text" inputmode="decimal" data-field="fixed-amount" value="' + inputVal(f.amount) + '" placeholder="0" aria-label="المبلغ">' +
        '<button class="del" data-act="del-fixed" data-id="' + f.id + '" aria-label="حذف">✕</button>' +
        '</div>';
    }).join('');
  }

  function fixedCard(kind, title, hint, addLabel) {
    return '<div class="card">' +
      '<div class="card-title">' + title + '</div>' +
      (hint ? '<p class="card-hint">' + hint + '</p>' : '') +
      fixedRows(kind) +
      '<button class="add-row" data-act="add-fixed" data-kind="' + kind + '">' + addLabel + '</button>' +
      '</div>';
  }

  function gam3eyaCard() {
    var g = fixedOf('gam3eya')[0];
    if (!g) {
      g = { id: uid(), name: 'جمعية', amount: '', kind: 'gam3eya' };
      S.fixed.push(g);
      save();
    }
    return '<div class="card">' +
      '<div class="card-title">الجمعية</div>' +
      '<p class="card-hint">اللي بتدفعه كل شهر في الجمعية.</p>' +
      '<div class="fixed-row" data-id="' + g.id + '" style="grid-template-columns:1fr 140px">' +
        '<div style="color:#cbd5e1">الجمعية الشهرية</div>' +
        '<input type="text" inputmode="decimal" data-field="fixed-amount" value="' + inputVal(g.amount) + '" placeholder="0" aria-label="مبلغ الجمعية">' +
      '</div>' +
      '</div>';
  }

  function annualCard() {
    var html = '<div class="card">' +
      '<div class="card-title">مصروفات سنوية</div>' +
      '<p class="card-hint">اللي بتحصل مرة في السنة: مصاريف المدارس، رمضان، العيد. بتتخصم من دورة الشهر اللي بتقع فيه، عشان متتفاجئش بيها.</p>';

    if (!S.annual.length) {
      html += '<p class="card-hint" style="margin:10px 0 0">مفيش حاجة مسجلة.</p>';
    }
    S.annual.forEach(function (a) {
      html += '<div class="annual-row" data-id="' + a.id + '">' +
        '<input type="text" data-field="annual-name" value="' + esc(a.name) + '" placeholder="الاسم" aria-label="اسم المصروف">' +
        '<input type="text" inputmode="decimal" data-field="annual-amount" value="' + inputVal(a.amount) + '" placeholder="0" aria-label="المبلغ">' +
        '<select data-field="annual-month" aria-label="الشهر">' + monthOptions(a.month) + '</select>' +
        '<button class="del" data-act="del-annual" data-id="' + a.id + '" aria-label="حذف">✕</button>' +
        '</div>';
    });
    html += '<button class="add-row" data-act="add-annual">+ أضف مصروف سنوي</button>' +
      '<p class="card-hint" style="margin:8px 0 0">رمضان والعيد بيمشوا في التقويم الهجري، فبيتقدموا حوالي 11 يوم كل سنة. ظبط الشهر لما يقربوا.</p>' +
      '</div>';
    return html;
  }

  function monthOptions(sel) {
    var out = '';
    for (var i = 0; i < 12; i++) {
      out += '<option value="' + (i + 1) + '"' + (Number(sel) === i + 1 ? ' selected' : '') + '>' + MONTHS[i] + '</option>';
    }
    return out;
  }

  /* ---------------- الديون المؤجلة ---------------- */

  function debtWhen(d) {
    if (d.paid) { return { label: 'مدفوع', cls: 'paid' }; }
    var due = C.dueStamp(d.due);
    var today = todayStamp();
    if (due === null) { return { label: 'مستحق دلوقتي', cls: 'now' }; }
    if (due < today) { return { label: 'متأخر من ' + dayLabel(due), cls: 'late' }; }
    if (due === today) { return { label: 'مستحق النهاردة', cls: 'now' }; }
    var days = Math.round((due - today) / C.DAY);
    return { label: 'مستحق ' + dayLabel(due) + ' · بعد ' + daysText(days), cls: 'later' };
  }

  function debtRow(d) {
    var w = debtWhen(d);
    return '<button class="debt-row' + (d.paid ? ' paid' : '') + '" data-act="edit-debt" data-id="' + d.id + '">' +
      '<span class="dw"><b>' + esc(d.name || 'دين') + '</b>' +
      '<span class="debt-when ' + w.cls + '">' + w.label + '</span></span>' +
      '<span class="amt num">' + fmt(d.amount) + '</span></button>';
  }

  function debtsCard() {
    var s = C.summary(S, new Date());
    var open = S.debts.filter(function (d) { return !d.paid; });
    var paid = S.debts.filter(function (d) { return d.paid; });
    open.sort(function (a, b) {
      var x = C.dueStamp(a.due), y = C.dueStamp(b.due);
      if (x === null) { x = todayStamp(); }
      if (y === null) { y = todayStamp(); }
      return x - y;
    });
    var html = '<div class="card">' +
      '<div class="card-title">ديون مؤجلة <span class="num" style="color:' + (s.debtsOpenTotal ? '#f0605a' : '#2fbf71') + ';font-size:13px">' + fmt(s.debtsOpenTotal) + ' ج.م</span></div>' +
      '<p class="card-hint">فلوس عليك مش من ضمن الأقساط الشهرية: دين لحد، أو مبلغ مستحق في تاريخ. الدين بيتخصم من المتاح في الدورة اللي بيستحق فيها، والمتأخر بيفضل محسوب لحد ما تعلّمه مدفوع. اضغط على أي دين تعدّله.</p>';
    if (!open.length) {
      html += '<p class="card-hint" style="margin:10px 0 0">مفيش ديون مسجلة.</p>';
    } else {
      html += open.map(debtRow).join('');
    }
    if (paid.length) {
      html += '<p class="card-hint" style="margin:14px 0 0">مدفوع</p>' + paid.map(debtRow).join('');
    }
    html += '<button class="add-row" data-act="add-debt">+ أضف دين مؤجل</button>';
    html += '</div>';
    return html;
  }

  /* ---------------- تحديث التطبيق ---------------- */

  var APK_RELEASE_URL = 'https://github.com/MAD-Republic/fadel-kam/releases/latest';
  var UPD = { state: 'idle', current: null, latest: null, note: '' };

  function nativeUpdater() {
    return (typeof window.AndroidUpdater !== 'undefined' && window.AndroidUpdater) ? window.AndroidUpdater : null;
  }

  /* رقم النسخة اللي متسطّبة (بييجي من جافا، ومفيش في نسخة الويب) */
  function updVersion() {
    if (UPD.current) { return UPD.current; }
    var n = nativeUpdater();
    if (!n) { return null; }
    try { UPD.current = JSON.parse(n.version()); } catch (e) { UPD.current = null; }
    return UPD.current;
  }

  function updBox() {
    var n = nativeUpdater();
    if (!n) {
      return '<p class="card-hint">التحديث ده للتطبيق اللي على الموبايل بس. انت دلوقتي على نسخة الويب، ودي بتتحدّث لوحدها أول ما تفتحها.</p>' +
        '<a class="btn ghost" href="' + APK_RELEASE_URL + '" rel="noopener">تحميل آخر نسخة للموبايل</a>';
    }
    var cur = updVersion();
    var curName = (cur && cur.versionName) ? cur.versionName : '';
    var head = '<p class="card-hint">بيسأل GitHub على آخر نسخة، ولو فيه أحدث بينزّلها ويسطّبها فوق النسخة اللي عندك.' +
      (curName ? ' انت دلوقتي على نسخة <b class="num">' + esc(curName) + '</b>.' : '') + '</p>';

    if (UPD.state === 'checking') {
      return head + '<p class="upd-line">بيدوّر على آخر نسخة…</p>';
    }
    if (UPD.state === 'available') {
      var ln = (UPD.latest && UPD.latest.latestVersionName) ? UPD.latest.latestVersionName : '';
      return head + '<p class="upd-line ok">فيه نسخة جديدة' +
        (ln ? ' (<b class="num">' + esc(ln) + '</b>)' : '') + '.</p>' +
        '<button class="btn" data-act="install-update">نزّل وسطّب</button>';
    }
    if (UPD.state === 'current') {
      return head + '<p class="upd-line ok">انت على آخر نسخة.</p>' +
        '<button class="btn ghost" data-act="check-update">تحقّق تاني</button>';
    }
    if (UPD.state === 'permission') {
      return head + '<p class="upd-line warn">محتاج إذن «تسطيب تطبيقات غير معروفة» لفاضل كام. الإعدادات اتفتحت، فعّل الإذن وارجع للتطبيق وبعدين اضغط الزرار تاني.</p>' +
        '<button class="btn" data-act="install-update">نزّل وسطّب</button>';
    }
    if (UPD.state === 'downloading') {
      return head + '<p class="upd-line">بينزّل النسخة الجديدة… سيبه لحد ما شاشة التسطيب تفتح.</p>';
    }
    if (UPD.state === 'installing') {
      return head + '<p class="upd-line ok">فتحت شاشة التسطيب. كمّل «تثبيت» من هناك.</p>' +
        '<button class="btn ghost" data-act="check-update">تحقّق تاني</button>';
    }
    if (UPD.state === 'error') {
      return head + '<p class="upd-line warn">' + esc(UPD.note || 'مش قادر أوصل لسيرفر التحديث.') + '</p>' +
        '<button class="btn ghost" data-act="check-update">جرّب تاني</button>';
    }
    return head + '<button class="btn" data-act="check-update">تحديث</button>';
  }

  function updateCard() {
    return '<div class="card"><div class="card-title">تحديث التطبيق</div><div id="upd-box">' + updBox() + '</div></div>';
  }

  function paintUpdate() {
    var b = document.getElementById('upd-box');
    if (b) { b.innerHTML = updBox(); }
  }

  /* الردود من جافا */
  window.onUpdateCheck = function (raw) {
    var d = null;
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    if (!d || !d.ok) {
      UPD.state = 'error';
      UPD.note = 'مش قادر أوصل لسيرفر التحديث. اتأكد من النت وجرّب تاني.';
      paintUpdate();
      return;
    }
    /* بناخد رقم النسخة من جافا بس لو جايب رقم فعلاً؛ رقم ناقص معناه منعرضش تحديث وهمي */
    if (d.current && typeof d.current.versionCode === 'number' && d.current.versionCode > 0) {
      UPD.current = d.current;
    }
    if (!UPD.current) { updVersion(); }
    UPD.latest = d;
    var curCode = UPD.current ? Number(UPD.current.versionCode) : NaN;
    var newCode = Number(d.latestVersionCode) || 0;
    if (!isFinite(curCode) || curCode <= 0) {
      UPD.state = 'error';
      UPD.note = 'مش قادر أعرف رقم النسخة اللي عندك. اقفل التطبيق وافتحه وجرّب تاني.';
      paintUpdate();
      return;
    }
    UPD.state = (newCode > curCode) ? 'available' : 'current';
    UPD.note = '';
    paintUpdate();
  };

  window.onUpdateInstall = function (raw) {
    var d = null;
    try { d = JSON.parse(raw); } catch (e) { d = null; }
    var st = (d && d.state) ? d.state : 'error';
    if (st === 'downloading' || st === 'installing' || st === 'permission') {
      UPD.state = st;
      UPD.note = '';
    } else {
      UPD.state = 'error';
      UPD.note = 'التنزيل ما كملش. جرّب تاني، ولو فضل بيفشل نزّل النسخة من صفحة الإصدارات.';
    }
    paintUpdate();
  };

  /* ---------------- شاشة الإعداد ---------------- */

  function renderSetup() {
    var el = document.getElementById('screen-setup');
    el.innerHTML =
      '<div class="setup-hero">' +
        '<div class="brand"><span class="brand-mark">ف</span> فاضل كام</div>' +
        '<p class="setup-sub">فلوسك بتخلص قبل الشهر؟ خلينا نعرف فاضل لك كام كل يوم.</p>' +
      '</div>' +
      salaryCard() +
      householdCard() +
      fixedCard('bill', 'الفواتير الثابتة كل شهر', 'كهربا، غاز، نت، موبايل، وأي حاجة تانية بتدفعها كل شهر.', '+ أضف بند') +
      fixedCard('installment', 'الأقساط', 'كل قسط بتدفعه في الشهر.', '+ أضف قسط') +
      gam3eyaCard() +
      fixedCard('side', 'مصروفات جانبية', 'خروجات، هدايا، صيانة، أي حاجة بتحصل كل شهر. ضيف اللي تحبه.', '+ أضف بند') +
      annualCard() +
      debtsCard() +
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
    if (!salary) {
      el.innerHTML = 'اكتب الراتب، وبعدين الثابت، وهنحسب لك فاضل كام كل يوم.';
      return;
    }
    var left = salary - fixed;
    el.innerHTML = 'الثابت كل شهر: <b>' + money(fixed) + ' ج.م</b><br>' +
      'فاضل للصرف في الشهر: <b>' + money(left) + ' ج.م</b>' +
      (left < 0 ? '<br><span style="color:#f0605a">الثابت أكبر من الراتب. راجع الأرقام.</span>' : '');
  }

  /* ---------------- الرئيسية ---------------- */

  function renderHome() {
    var s = C.summary(S, new Date());
    var daily = Math.trunc(s.dailyAllowance);
    var neg = s.dailyAllowance < -0.005;
    var pct = Math.max(0, Math.min(100, Math.round(s.usedRatio * 100)));
    var barClass = s.level === 'over' ? 'over' : (s.level === 'today-over' ? 'warn' : '');

    var html = '';
    html += '<div class="top">' +
      '<div class="brand"><span class="brand-mark">ف</span> فاضل كام</div>' +
      '<div class="top-date">' + dayLabel(s.today) + ' · ' + (s.household === 'single' ? 'فرد' : s.people + ' أفراد') + '</div>' +
      '</div>';

    if (s.level === 'over') {
      html += '<div class="banner over"><span class="ico">⚠️</span><div>خلصت المتاح للشهر كله. متأخر بـ <b>' + money(s.overBy) + ' ج.م</b>. قلل الصرف أو راجع الثابت.</div></div>';
    } else if (s.level === 'today-over') {
      html += '<div class="banner warn"><span class="ico">👀</span><div>صرفت النهاردة أكتر من نصيب اليوم بـ <b>' + money(s.overBy) + ' ج.م</b>. بكرة النصيب هيقل.</div></div>';
    }

    html += '<div class="hero' + (neg ? ' neg' : '') + '" id="hero-wrap">' +
      '<div class="hero-label">فاضل لك النهاردة</div>' +
      '<div class="hero-amount"><span class="v" id="hero-v">' + fmt(daily, 0) + '</span><span class="cur">ج.م</span></div>' +
      '<div class="hero-sub" id="hero-sub">' + heroSub(s) + '</div>' +
      '<div class="hero-day">يوم <b class="num">' + s.dayIndex + '</b> من <b class="num">' + s.cycleDays + '</b>' + (s.dayIndex === 1 ? ' · الدورة بدأت النهاردة' : '') + '</div>' +
      '</div>';

    html += '<div class="stats">' +
      '<div class="stat"><div class="stat-label">فاضل لحد آخر الشهر</div>' +
        '<div class="stat-value num">' + fmt(s.remaining) + ' <small>ج.م</small></div>' +
        '<div class="stat-label">آخر يوم ' + dayLabel(s.lastDay) + '</div></div>' +
      '<div class="stat"><div class="stat-label">باقي أيام</div>' +
        '<div class="stat-value num">' + s.daysLeft + ' <small>من ' + s.cycleDays + '</small></div>' +
        '<div class="stat-label">' + (s.daysLeft === 1 ? 'آخر يوم' : 'شاملة النهاردة') + '</div></div>' +
      '</div>';

    html += cashCard();

    html += '<div class="bar-wrap">' +
      '<div class="bar-top"><span>صرفت في الدورة</span><span><span class="num">' + fmt(s.spent) + '</span> من <span class="num">' + fmt(s.spendable) + '</span></span></div>' +
      '<div class="bar ' + barClass + '"><i style="width:' + pct + '%"></i></div>' +
      '</div>';

    html += '<p class="cycle-note">صرفت النهاردة <b class="num">' + fmt(s.spentToday) + '</b> ج.م · نصيب النهاردة <b class="num">' + fmt(s.todayAllowance) + '</b> ج.م</p>';
    html += '<p class="cycle-note">الدورة: ' + dayLabel(s.cycleStart) + ' → ' + dayLabel(s.lastDay) + ' (يوم القبض ' + s.payday + ') · يوم <b class="num">' + s.dayIndex + '</b> من <b class="num">' + s.cycleDays + '</b> · ' + (s.daysLeft === 1 ? 'آخر يوم' : 'فاضل ' + daysText(s.daysLeft)) + '</p>';

    if (s.dueNow > 0) {
      html += '<div class="card" style="margin-top:14px">' +
        '<div class="card-title">مستحق في الدورة دي <span class="num" style="color:#f0b429;font-size:14px">' + fmt(s.dueNow) + ' ج.م</span></div>' +
        '<p class="card-hint" style="margin-bottom:8px">متخصوم من المتاح قبل ما تبدأ تصرف، مش مصروف مسجل.</p>';
      s.annualItems.forEach(function (a) {
        html += '<div class="mini-item due-item">' +
          '<span class="emoji">📅</span><span class="what"><b>' + esc(a.name) + '</b><span>' + MONTHS[a.month - 1] + '</span></span>' +
          '<span class="amt num">' + fmt(a.amount) + '</span></div>';
      });
      s.debtItems.forEach(function (d) {
        var when = d.overdue ? 'متأخر من ' + dayLabel(d.due) : (d.undated ? 'مستحق دلوقتي' : dayLabel(d.due));
        html += '<div class="mini-item due-item">' +
          '<span class="emoji">💳</span><span class="what"><b>' + esc(d.name) + '</b><span' + (d.overdue ? ' style="color:#f0605a"' : '') + '>' + when + '</span></span>' +
          '<span class="amt num">' + fmt(d.amount) + '</span></div>';
      });
      html += '</div>';
    }

    var up = s.annualUpcoming.filter(function (a) { return a.daysAway > 0; });
    if (up.length) {
      html += '<div class="section-title"><span>مصاريف جاية</span></div><div class="mini-list">';
      up.slice(0, 3).forEach(function (a) {
        html += '<div class="mini-item"><span class="emoji">📌</span>' +
          '<span class="what"><b>' + esc(a.name) + '</b><span>' + MONTHS[a.month - 1] + ' · بعد ' + a.daysAway + ' يوم</span></span>' +
          '<span class="amt num">' + fmt(a.amount) + '</span></div>';
      });
      html += '</div>';
    }

    if (s.debtsUpcoming.length) {
      html += '<div class="section-title"><span>ديون جاية</span><span style="color:#98a4b2;font-size:12.5px;font-weight:500">مش محسوبة في الدورة دي</span></div><div class="mini-list">';
      s.debtsUpcoming.slice(0, 3).forEach(function (d) {
        html += '<div class="mini-item" data-act="edit-debt" data-id="' + d.id + '"><span class="emoji">💳</span>' +
          '<span class="what"><b>' + esc(d.name) + '</b><span>' + dayLabel(d.due) + ' · بعد ' + daysText(d.daysAway) + '</span></span>' +
          '<span class="amt num">' + fmt(d.amount) + '</span></div>';
      });
      html += '</div>';
    }

    var recent = C.expensesInCycle(S, new Date()).slice(0, 3);
    if (recent.length) {
      html += '<div class="section-title"><span>آخر مصاريف</span><a href="#" data-act="go-expenses">كل المصاريف</a></div>';
      html += '<div class="mini-list">' + recent.map(function (e) {
        var c = catOf(e.cat);
        return '<div class="mini-item" data-act="edit-expense" data-id="' + e.id + '"><span class="emoji">' + c.e + '</span>' +
          '<span class="what"><b>' + esc(c.name) + '</b><span>' + (e.note ? esc(e.note) : dayLabel(C.stampOf(new Date(e.ts)))) + '</span></span>' +
          '<span class="amt num">' + fmt(e.amount) + '</span></div>';
      }).join('') + '</div>';
    } else {
      html += '<div class="section-title"><span>مصاريف الشهر</span></div>' +
        '<div class="mini-list"><div class="empty" style="padding:22px 16px">لسه مفيش مصاريف. اضغط «+ مصروف» وسجّل أول واحد.</div></div>';
    }

    document.getElementById('view-home').innerHTML = html;
  }

  /* ---------------- المصاريف ---------------- */

  function renderExpenses() {
    var s = C.summary(S, new Date());
    var list = C.expensesInCycle(S, new Date());
    var html = '<div class="view-head"><h1>مصاريف الشهر</h1>' +
      '<p>' + dayLabel(s.cycleStart) + ' → ' + dayLabel(s.lastDay) + ' · <b class="num">' + fmt(s.spent) + '</b> ج.م في ' + s.expenseCount + ' مصروف</p>' +
      '<p style="font-size:12.5px">اضغط على أي مصروف تعدّله في أي وقت.</p></div>';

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
          html += '<div class="exp-row" data-act="edit-expense" data-id="' + e.id + '">' +
            '<span class="emoji">' + c.e + '</span>' +
            '<span class="what"><b>' + esc(c.name) + '</b>' + (e.note ? '<span>' + esc(e.note) + '</span>' : '') + '</span>' +
            '<span class="amt num">' + fmt(e.amount) + '</span>' +
            '<span class="pen" aria-hidden="true">✎</span>' +
            '<button class="del" data-act="del-expense" data-id="' + e.id + '" aria-label="حذف">✕</button>' +
            '</div>';
        });
        html += '</div>';
      });
    }
    document.getElementById('view-expenses').innerHTML = html;
  }

  /* ---------------- الإعدادات ---------------- */

  function renderSettings() {
    var s = C.summary(S, new Date());
    var html = '<div class="view-head"><h1>الإعدادات</h1><p>الأرقام دي بتتحسب عليها الشاشة الرئيسية.</p></div>';

    html += salaryCard();
    html += cashCard();
    html += householdCard();

    html += '<div class="card">' +
      '<div class="card-title">الثابت كل شهر <span style="color:#2fbf71;font-size:13px" class="num">' + fmt(s.fixedTotal) + ' ج.م</span></div>' +
      '<p class="card-hint">فواتير ' + fmt(s.fixedBills) + ' · أقساط ' + fmt(s.fixedInstallments) +
      ' · جمعية ' + fmt(s.fixedGam3eya) + ' · جانبي ' + fmt(s.fixedSide) + ' · أطفال ' + fmt(s.childrenTotal) + '</p>' +
      fixedRows('bill') +
      '<button class="add-row" data-act="add-fixed" data-kind="bill">+ أضف بند</button>' +
      '<div style="height:14px"></div>' +
      fixedRows('installment') +
      '<button class="add-row" data-act="add-fixed" data-kind="installment">+ أضف قسط</button>' +
      '<div style="height:14px"></div>' +
      fixedRows('side') +
      '<button class="add-row" data-act="add-fixed" data-kind="side">+ أضف مصروف جانبي</button>' +
      '<div style="height:14px"></div>' +
      '<div class="fixed-row" data-id="' + (fixedOf('gam3eya')[0] || {}).id + '" style="grid-template-columns:1fr 140px">' +
        '<div style="color:#cbd5e1">الجمعية الشهرية</div>' +
        '<input type="text" inputmode="decimal" data-field="fixed-amount" value="' + inputVal((fixedOf('gam3eya')[0] || {}).amount) + '" placeholder="0" aria-label="مبلغ الجمعية">' +
      '</div>' +
      '</div>';

    html += annualCard();
    html += debtsCard();
    html += updateCard();

    html += '<div class="card">' +
      '<div class="card-title">البيانات</div>' +
      '<p class="card-hint">المصاريف بتتسجل على الموبايل. مفيش نسخة على أي سيرفر.</p>' +
      '<button class="btn ghost" data-act="reset-cycle">امسح مصاريف الدورة الحالية</button>' +
      '<button class="btn danger" data-act="wipe">امسح كل حاجة وابدأ من الأول</button>' +
      '</div>';

    html += '<div class="card">' +
      '<div class="card-title">عن التطبيق</div>' +
      '<p class="about"><b>فاضل كام</b>: ميزانية شخصية بسيطة. الرقم الكبير هو الفاضل لك النهاردة: لو كتبت «الفلوس اللي في إيدك» بيتقسم المبلغ ده (بعد خصم الديون المستحقة) على الأيام الفاضلة؛ ولو سبتها فاضية بيقسم الفاضل المحسوب (الراتب ناقص الثابت ناقص المصروف السنوي المستحق ناقص الديون المستحقة ناقص اللي صرفته).<br><br>' +
      'تقدر تعدّل أي بند دخلته في أي وقت: المصاريف، الديون، الفواتير، الأقساط، المصروف السنوي، والفلوس اللي في إيدك.<br><br>' +
      'مفيش حساب ومفيش إعلانات. الاتصال بالشبكة الوحيد في التطبيق هو فحص التحديث: بيسأل GitHub لو فيه نسخة أحدث، ومفيش أي حاجة تانية بتتبعت.</p>' +
      '</div>';

    document.getElementById('view-settings').innerHTML = html;
  }

  /* ---------------- شيت المصروف (جديد أو تعديل) ---------------- */

  /* اللي مفتوح دلوقتي في الشيت: مصروف جديد، أو تعديل مصروف موجود، أو دين */
  var sheet = { kind: 'expense', id: null, cat: 'food' };

  function updateSheetPreview() {
    var el = document.getElementById('sh-preview');
    var inp = document.getElementById('sh-amt');
    if (!el || !inp) { return; }
    var s = C.summary(S, new Date());
    var amt = parseNum(inp.value);
    var old = 0;
    if (sheet.kind === 'expense' && sheet.id) {
      var cur = findExpense(sheet.id);
      if (cur) { old = parseNum(cur.amount); }
    }
    var after = s.basis - (amt - old);
    var dailyAfter = s.daysLeft ? after / s.daysLeft : after;
    el.className = 'preview' + (after < 0 ? ' neg' : '');
    if (!amt && !old) {
      el.innerHTML = 'فاضل لك النهاردة <b class="num">' + fmt(Math.trunc(s.dailyAllowance), 0) + '</b> ج.م · ' +
        (s.hasCash ? 'في إيدك' : 'فاضل للشهر') + ' <b class="num">' + fmt(s.basis) + '</b> ج.م';
      return;
    }
    el.innerHTML = 'بعد الخصم: ' + (s.hasCash ? 'في إيدك' : 'فاضل للشهر') + ' <b class="num">' + fmt(after) + '</b> ج.م · النهاردة <b class="num">' + fmt(Math.trunc(dailyAfter), 0) + '</b> ج.م';
  }

  /* id فاضي = مصروف جديد، id موجود = تعديل */
  function openSheet(id) {
    var e = id ? findExpense(id) : null;
    sheet.kind = 'expense';
    sheet.id = e ? e.id : null;
    sheet.cat = e ? (e.cat || 'other') : (S.lastCat || 'food');
    var when = e ? new Date(e.ts) : new Date();
    var el = document.getElementById('sheet');
    el.innerHTML = '<div class="backdrop" data-act="close-sheet"></div>' +
      '<div class="panel">' +
        '<div class="grip"></div>' +
        '<p class="sheet-title">' + (e ? 'تعديل المصروف' : 'مصروف جديد') + '</p>' +
        '<div class="amount-box"><input id="sh-amt" type="text" inputmode="decimal" placeholder="0" autocomplete="off" aria-label="المبلغ" value="' + (e ? fmt(e.amount) : '') + '"><span class="cur">ج.م</span></div>' +
        '<div class="quick">' + QUICK.map(function (q) {
          return '<button data-act="quick" data-v="' + q + '">+' + q + '</button>';
        }).join('') + '</div>' +
        '<div class="cats">' + CATS.map(function (c) {
          return '<button data-act="cat" data-id="' + c.id + '"' + (c.id === sheet.cat ? ' class="on"' : '') + '><span class="e">' + c.e + '</span>' + c.name + '</button>';
        }).join('') + '</div>' +
        '<input id="sh-note" type="text" placeholder="ملاحظة (اختياري)" autocomplete="off" value="' + esc(e ? e.note : '') + '">' +
        '<div class="field" style="margin-top:12px"><label>التاريخ</label>' +
          '<input id="sh-date" type="date" value="' + ymd(when) + '"></div>' +
        '<div class="preview" id="sh-preview"></div>' +
        '<button class="btn" data-act="save-expense">' + (e ? 'حفظ التعديل' : 'سجّل المصروف') + '</button>' +
        (e ? '<button class="btn danger" data-act="del-expense" data-id="' + e.id + '">امسح المصروف</button>' : '') +
      '</div>';
    el.hidden = false;
    updateSheetPreview();
    var inp = document.getElementById('sh-amt');
    setTimeout(function () { try { inp.focus(); } catch (ex) {} }, 80);
  }

  function closeSheet() {
    var el = document.getElementById('sheet');
    el.hidden = true;
    el.innerHTML = '';
  }

  function saveExpense() {
    var inp = document.getElementById('sh-amt');
    var note = document.getElementById('sh-note');
    var dateInp = document.getElementById('sh-date');
    var amt = parseNum(inp ? inp.value : '');
    if (!(amt > 0)) {
      toast('اكتب المبلغ الأول');
      if (inp) { inp.focus(); }
      return;
    }
    amt = Math.round(amt * 100) / 100;
    var ts = (dateInp && dateInp.value) ? isoOfYmd(dateInp.value) : new Date().toISOString();
    if (!ts) { ts = new Date().toISOString(); }
    var text = note ? note.value.trim() : '';

    var e = sheet.id ? findExpense(sheet.id) : null;
    if (e) {
      var old = parseNum(e.amount);
      e.amount = amt;
      e.cat = sheet.cat;
      e.note = text;
      e.ts = ts;
      cashAdd(old - amt);
      save();
      closeSheet();
      render();
      toast('اتعدّل');
      return;
    }

    S.expenses.push({
      id: uid(),
      ts: ts,
      amount: amt,
      cat: sheet.cat || 'food',
      note: text
    });
    S.lastCat = sheet.cat || 'food';
    cashAdd(-amt);
    save();
    closeSheet();
    render();
    toast('اتسجل ' + fmt(amt) + ' ج.م');
  }

  /* ---------------- شيت الدين المؤجل ---------------- */

  function openDebtSheet(id) {
    var d = id ? findDebt(id) : null;
    var s = C.summary(S, new Date());
    var dueVal = d ? String(d.due || '').slice(0, 10) : ymdStamp(s.lastDay);
    var el = document.getElementById('sheet');
    el.innerHTML = '<div class="backdrop" data-act="close-sheet"></div>' +
      '<div class="panel">' +
        '<div class="grip"></div>' +
        '<p class="sheet-title">' + (d ? 'تعديل الدين' : 'دين مؤجل جديد') + '</p>' +
        '<div class="field"><label>الدين على إيه أو لمين</label>' +
          '<input id="dt-name" type="text" placeholder="مثلاً: دين لخالد" autocomplete="off" value="' + esc(d ? d.name : '') + '"></div>' +
        '<div class="field"><label>المبلغ</label>' +
          '<div class="money-input"><input id="dt-amt" type="text" inputmode="decimal" placeholder="0" value="' + (d ? fmt(d.amount) : '') + '"><span class="suffix">ج.م</span></div></div>' +
        '<div class="field"><label>ميعاد الاستحقاق</label>' +
          '<input id="dt-due" type="date" value="' + dueVal + '">' +
          '<p class="card-hint" style="margin:6px 0 0">لو سبت الميعاد فاضي، الدين بيتحسب مستحق دلوقتي وبيتخصم من المتاح على طول.</p></div>' +
        '<label class="switch"><input type="checkbox" id="dt-paid"' + (d && d.paid ? ' checked' : '') + '> <span>متسجل إنه مدفوع</span></label>' +
        '<p class="card-hint" style="margin:0 0 4px">لما تعلّمه مدفوع، بيتسجل مصروف بالمبلغ ده في يومه، وبطّل يتحسب من اللي عليك.</p>' +
        '<button class="btn" data-act="save-debt" data-id="' + (d ? d.id : '') + '">حفظ</button>' +
        (d ? '<button class="btn danger" data-act="del-debt" data-id="' + d.id + '">امسح الدين</button>' : '') +
      '</div>';
    el.hidden = false;
    var inp = document.getElementById('dt-amt');
    setTimeout(function () { try { inp.focus(); } catch (ex) {} }, 80);
  }

  function saveDebt(id) {
    var nameEl = document.getElementById('dt-name');
    var amtEl = document.getElementById('dt-amt');
    var dueEl = document.getElementById('dt-due');
    var paidEl = document.getElementById('dt-paid');
    var amt = parseNum(amtEl ? amtEl.value : '');
    if (!(amt > 0)) {
      toast('اكتب مبلغ الدين');
      if (amtEl) { amtEl.focus(); }
      return;
    }
    amt = Math.round(amt * 100) / 100;
    var name = (nameEl && nameEl.value.trim()) || 'دين';
    var due = (dueEl && dueEl.value) ? dueEl.value : '';
    var paid = !!(paidEl && paidEl.checked);

    var d = id ? findDebt(id) : null;
    if (!d) {
      d = { id: uid(), name: name, amount: amt, due: due, paid: false };
      S.debts.push(d);
    } else {
      d.name = name;
      d.amount = amt;
      d.due = due;
    }

    var wasPaid = !!d.paid;
    if (paid && !wasPaid) {
      d.paid = true;
      addDebtExpense(d);
    } else if (!paid && wasPaid) {
      d.paid = false;
      removeDebtExpense(d.id);
    } else if (paid && wasPaid) {
      syncDebtExpense(d);
    }

    save();
    closeSheet();
    render();
    toast('اتحفظ');
  }

  /* ---------------- تأكيد وتوست ---------------- */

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

  /* ---------------- التعديل المباشر على الحقول ---------------- */

  function rowItem(attr, fieldName, id) {
    if (fieldName === 'child-name' || fieldName === 'child-age' || fieldName === 'child-cost') {
      for (var i = 0; i < S.children.length; i++) { if (S.children[i].id === id) { return S.children[i]; } }
      return null;
    }
    if (fieldName === 'annual-name' || fieldName === 'annual-amount' || fieldName === 'annual-month') {
      for (var j = 0; j < S.annual.length; j++) { if (S.annual[j].id === id) { return S.annual[j]; } }
      return null;
    }
    for (var k = 0; k < S.fixed.length; k++) { if (S.fixed[k].id === id) { return S.fixed[k]; } }
    return null;
  }

  function handleField(node, isChange) {
    var f = node.getAttribute('data-field');
    if (!f) { return false; }
    var val = node.value;

    if (f === 'salary') { S.salary = parseNum(val); save(); if (!S.setupDone) { updateSetupSummary(); } return true; }
    if (f === 'cash') {
      S.cash = (val.trim() === '' ? '' : parseNum(val));
      save();
      updateCashEchoes();
      if (isChange) { if (!S.setupDone) { updateSetupSummary(); } else { render(); } }
      return true;
    }
    if (f === 'people') { S.people = Math.max(1, Math.round(parseNum(val)) || 1); save(); return true; }
    if (f === 'childTotal') { S.childTotal = parseNum(val); save(); if (!S.setupDone) { updateSetupSummary(); } return true; }
    if (f === 'payday') { S.payday = C.clampPayday(val); save(); if (isChange) { render(); } return true; }

    var row = node.closest ? node.closest('[data-id]') : null;
    if (!row) { return true; }
    var item = rowItem('data-id', f, row.getAttribute('data-id'));
    if (!item) { return true; }

    if (f === 'fixed-name') { item.name = val; }
    else if (f === 'fixed-amount') { item.amount = parseNum(val); }
    else if (f === 'child-name') { item.name = val; }
    else if (f === 'child-age') { item.age = val; }
    else if (f === 'child-cost') { item.cost = (val.trim() === '' ? '' : parseNum(val)); }
    else if (f === 'annual-name') { item.name = val; }
    else if (f === 'annual-amount') { item.amount = parseNum(val); }
    else if (f === 'annual-month') { item.month = Math.round(parseNum(val)) || 1; }

    save();
    if (!S.setupDone) { updateSetupSummary(); }
    if (isChange && (f === 'annual-month')) { render(); }
    return true;
  }

  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (!t) { return; }
    if (t.id === 'sh-amt') { updateSheetPreview(); return; }
    handleField(t, false);
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t) { return; }
    handleField(t, true);
  });

  /* ---------------- الأحداث ---------------- */

  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act]') : null;
    if (!t) { return; }
    var act = t.getAttribute('data-act');

    if (act === 'household') {
      S.household = t.getAttribute('data-v') === 'single' ? 'single' : 'family';
      if (S.household === 'single') { S.people = 1; }
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'add-fixed') {
      var kind = t.getAttribute('data-kind');
      var names = { bill: 'بند', installment: 'قسط', side: 'مصروف' };
      S.fixed.push({ id: uid(), name: names[kind] || 'بند', amount: '', kind: kind });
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

    if (act === 'add-child') {
      S.children.push({ id: uid(), name: '', age: '', cost: '' });
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'del-child') {
      var cid = t.getAttribute('data-id');
      S.children = S.children.filter(function (k) { return k.id !== cid; });
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'add-annual') {
      S.annual.push({ id: uid(), name: '', amount: '', month: new Date().getMonth() + 1 });
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'del-annual') {
      var aid = t.getAttribute('data-id');
      S.annual = S.annual.filter(function (a) { return a.id !== aid; });
      save();
      if (S.setupDone) { render(); } else { renderSetup(); }
      return;
    }

    if (act === 'finish-setup') {
      if (!(parseNum(S.salary) > 0)) { toast('اكتب الراتب الأول'); return; }
      S.payday = C.clampPayday(S.payday);
      if (S.household === 'single') { S.people = 1; }
      S.setupDone = true;
      save();
      render();
      toast('يلا بينا');
      return;
    }

    if (act === 'check-update') {
      var nu = nativeUpdater();
      if (!nu) { toast('التحديث للتطبيق على الموبايل بس'); return; }
      UPD.state = 'checking';
      UPD.note = '';
      paintUpdate();
      try { nu.check(); } catch (e) {
        UPD.state = 'error';
        UPD.note = 'مش قادر أشغّل فحص التحديث.';
        paintUpdate();
      }
      return;
    }

    if (act === 'install-update') {
      var ni = nativeUpdater();
      if (!ni) { toast('التحديث للتطبيق على الموبايل بس'); return; }
      try { ni.install(); } catch (e) {
        UPD.state = 'error';
        UPD.note = 'مش قادر أبدأ التنزيل.';
        paintUpdate();
      }
      return;
    }

    if (act === 'open-sheet') { openSheet(); return; }
    if (act === 'close-sheet') { closeSheet(); return; }
    if (act === 'edit-expense') { openSheet(t.getAttribute('data-id')); return; }
    if (act === 'add-debt') { openDebtSheet(null); return; }
    if (act === 'edit-debt') { openDebtSheet(t.getAttribute('data-id')); return; }
    if (act === 'save-debt') { saveDebt(t.getAttribute('data-id')); return; }

    if (act === 'del-debt') {
      var did = t.getAttribute('data-id');
      var dd = findDebt(did);
      ask({
        title: 'تمسح الدين؟',
        text: dd && dd.paid ? 'هيتشال من القايمة. المصروف اللي اتسجل وقت ما علّمته مدفوع هيفضل في المصاريف.' : 'هيتشال من القايمة ومن اللي عليك.',
        ok: 'امسح',
        onOk: function () {
          S.debts = S.debts.filter(function (x) { return x.id !== did; });
          save();
          closeSheet();
          render();
          toast('اتمسح');
        }
      });
      return;
    }

    if (act === 'quick') {
      var inp = document.getElementById('sh-amt');
      var add = parseNum(t.getAttribute('data-v'));
      inp.value = fmt(parseNum(inp.value) + add);
      updateSheetPreview();
      return;
    }

    if (act === 'cat') {
      sheet.cat = t.getAttribute('data-id');
      Array.prototype.forEach.call(document.querySelectorAll('.cats button'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-id') === sheet.cat);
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
          var gone = null;
          S.expenses = S.expenses.filter(function (e) {
            if (e.id === eid) { gone = e; return false; }
            return true;
          });
          if (gone) {
            cashAdd(parseNum(gone.amount));
            /* لو المصروف ده كان تسجيل دين مدفوع، الدين يرجع مستحق */
            if (gone.debtId) {
              var back = findDebt(gone.debtId);
              if (back) { back.paid = false; }
            }
          }
          save();
          closeSheet();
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
          var back = 0;
          S.expenses = S.expenses.filter(function (e) {
            var st = C.stampOf(new Date(e.ts));
            if (st >= s.cycleStart && st < s.cycleEnd) {
              back += parseNum(e.amount);
              if (e.debtId) {
                var dd = findDebt(e.debtId);
                if (dd) { dd.paid = false; }
              }
              return false;
            }
            return true;
          });
          cashAdd(back);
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

  /* ---------------- التنقل والتشغيل ---------------- */

  Array.prototype.forEach.call(document.querySelectorAll('#tabbar button'), function (b) {
    b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
  });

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

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { render(); }
  });

  render();

  if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname !== 'appassets.androidplatform.net') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
        if (reg && reg.update) { reg.update().catch(function () {}); }
      }).catch(function () {});
    });
  }
})();
