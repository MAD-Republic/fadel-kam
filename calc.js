/* فاضل كام — حساب دورة الراتب والميزانية اليومية.
   منطق خالص بدون DOM، عشان يختبر لوحده في node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.BudgetCalc = factory(); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var DAY = 86400000;

  function daysInMonth(y, m) { return new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); }

  function clampPayday(p) {
    p = Math.round(Number(p) || 1);
    if (p < 1) { p = 1; }
    if (p > 31) { p = 31; }
    return p;
  }

  /* يوم القبض في شهر معين، مقصوص على آخر يوم في الشهر (31 في فبراير = 28/29) */
  function paydayStamp(y, m, payday) {
    return Date.UTC(y, m, Math.min(clampPayday(payday), daysInMonth(y, m)));
  }

  /* من تاريخ عادي (بتوقيت الجهاز) لتاريخ اليوم بالساعة 00:00 UTC */
  function stampOf(date) {
    var d = (date instanceof Date) ? date : new Date(date);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function partsOf(stamp) {
    var d = new Date(stamp);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate() };
  }

  function addMonths(y, m, delta) {
    var t = y * 12 + m + delta;
    return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
  }

  /* الدورة اللي فيها اليوم: من يوم القبض لليوم اللي قبله في الشهر اللي بعده */
  function cycleFor(todayStamp, payday) {
    var p = partsOf(todayStamp);
    var startThisMonth = paydayStamp(p.y, p.m, payday);
    if (todayStamp >= startThisMonth) {
      var n = addMonths(p.y, p.m, 1);
      return { start: startThisMonth, end: paydayStamp(n.y, n.m, payday) };
    }
    var v = addMonths(p.y, p.m, -1);
    return { start: paydayStamp(v.y, v.m, payday), end: startThisMonth };
  }

  function toNum(v) {
    var n = Number(v);
    return isFinite(n) ? n : 0;
  }

  /* مصاريف الأطفال: اللي له مبلغ بيتحسب لوحده، واللي من غير مبلغ بيدخل في بند واحد إجمالي */
  function childrenTotal(state) {
    var kids = (state && state.children) || [];
    var total = 0;
    var hasBlank = false;
    for (var i = 0; i < kids.length; i++) {
      var v = kids[i] ? kids[i].cost : null;
      if (v === '' || v === null || v === undefined) { hasBlank = true; }
      else { total += toNum(v); }
    }
    if (hasBlank) { total += toNum(state && state.childTotal); }
    return total;
  }

  function fixedByKind(state, kind) {
    var list = (state && state.fixed) || [];
    var total = 0;
    for (var i = 0; i < list.length; i++) {
      if (list[i].kind === kind) { total += toNum(list[i].amount); }
    }
    return total;
  }

  function fixedTotal(state) {
    var list = (state && state.fixed) || [];
    var total = 0;
    for (var i = 0; i < list.length; i++) { total += toNum(list[i].amount); }
    return total + childrenTotal(state);
  }

  /* المصروفات اللي بتحصل مرة في السنة، واللي بتبدأ في شهر معين */
  function annualList(state) {
    var list = (state && state.annual) || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      var amount = toNum(a.amount);
      var month = Math.round(Number(a.month) || 1);
      if (month < 1) { month = 1; }
      if (month > 12) { month = 12; }
      if (!amount) { continue; }
      out.push({ id: a.id, name: a.name || 'مصروف سنوي', amount: amount, month: month });
    }
    return out;
  }

  /* المصروف السنوي بيتخصم من الدورة اللي بيبدأ فيها شهره (يوم 1 من الشهر جوه الدورة) */
  function annualInCycle(state, cycle) {
    var list = annualList(state);
    var out = [];
    var y0 = partsOf(cycle.start).y;
    for (var i = 0; i < list.length; i++) {
      for (var yy = y0; yy <= y0 + 1; yy++) {
        var t = Date.UTC(yy, list[i].month - 1, 1);
        if (t >= cycle.start && t < cycle.end) {
          out.push({ id: list[i].id, name: list[i].name, amount: list[i].amount, month: list[i].month, when: t });
        }
      }
    }
    return out;
  }

  /* أقرب مرة جاية لكل مصروف سنوي، الأقرب الأول */
  function annualUpcoming(state, now, limit) {
    var today = stampOf(now == null ? new Date() : now);
    var p = partsOf(today);
    var list = annualList(state);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var t = Date.UTC(p.y, list[i].month - 1, 1);
      if (t < today) { t = Date.UTC(p.y + 1, list[i].month - 1, 1); }
      out.push({
        id: list[i].id, name: list[i].name, amount: list[i].amount, month: list[i].month,
        when: t, daysAway: Math.round((t - today) / DAY)
      });
    }
    out.sort(function (a, b) { return a.when - b.when; });
    return limit ? out.slice(0, limit) : out;
  }

  /* ---------------- الديون المؤجلة ---------------- */

  /* تاريخ الاستحقاق: yyyy-mm-dd أو نص تاريخ؛ فاضي معناه إنه مستحق دلوقتي */
  function dueStamp(v) {
    if (v === null || v === undefined) { return null; }
    var s = String(v).trim();
    if (!s) { return null; }
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
    if (m) { return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])); }
    var d = new Date(s);
    if (isNaN(d.getTime())) { return null; }
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  }

  /* الديون اللي لسه عليها فلوس (مش متعلّمة مدفوعة)، الأقرب استحقاق الأول */
  function debtList(state, now) {
    var today = stampOf(now == null ? new Date() : now);
    var list = (state && state.debts) || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var d = list[i] || {};
      if (d.paid) { continue; }
      var amount = toNum(d.amount);
      if (!amount) { continue; }
      var due = dueStamp(d.due);
      out.push({
        id: d.id,
        name: d.name || 'دين',
        amount: amount,
        due: (due == null ? today : due),
        dated: due != null
      });
    }
    out.sort(function (a, b) { return a.due - b.due; });
    return out;
  }

  /* الديون المستحقة في الدورة دي: اللي ميعادها جواها أو عدّى (المتأخر مبيختفيش) */
  function debtsInCycle(state, cycle, now) {
    var today = stampOf(now == null ? new Date() : now);
    var all = debtList(state, now);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].due >= cycle.end) { continue; }
      out.push({
        id: all[i].id,
        name: all[i].name,
        amount: all[i].amount,
        due: all[i].due,
        daysAway: Math.round((all[i].due - today) / DAY),
        overdue: all[i].due < today,
        undated: !all[i].dated
      });
    }
    return out;
  }

  /* ديون مستحقة بعد الدورة الحالية */
  function debtsUpcoming(state, cycle, now) {
    var today = stampOf(now == null ? new Date() : now);
    var all = debtList(state, now);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      if (all[i].due < cycle.end) { continue; }
      out.push({
        id: all[i].id,
        name: all[i].name,
        amount: all[i].amount,
        due: all[i].due,
        daysAway: Math.round((all[i].due - today) / DAY)
      });
    }
    return out;
  }

  /* ---------------- الشهور: مفتاح لكل شهر ---------------- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* مفتاح الشهر = الشهر الميلادي اللي بتبدأ فيه الدورة، زي 2026-12 */
  function keyOf(y, m) { return y + '-' + pad2(m + 1); }

  function keyParts(key) {
    var mm = /^(\d{4})-(\d{1,2})$/.exec(String(key == null ? '' : key).trim());
    if (!mm) { return null; }
    var y = Number(mm[1]), m = Number(mm[2]) - 1;
    if (m < 0 || m > 11) { return null; }
    return { y: y, m: m };
  }

  function keyOk(key) { return keyParts(key) ? String(key) : ''; }

  function addKey(key, delta) {
    var p = keyParts(key);
    if (!p) { return ''; }
    var n = addMonths(p.y, p.m, delta);
    return keyOf(n.y, n.m);
  }

  /* كام شهر من غير ما نحسب آخر شهر (لأقساط الدين مثلًا) */
  function keysBetween(a, b) {
    var pa = keyParts(a), pb = keyParts(b);
    if (!pa || !pb) { return 0; }
    return (pb.y * 12 + pb.m) - (pa.y * 12 + pa.m) + 1;
  }

  function clampDay(v) {
    var d = Math.round(Number(v) || 1);
    if (d < 1) { d = 1; }
    if (d > 31) { d = 31; }
    return d;
  }

  /* بداية الشهر: يوم القبض، أو تاريخ ظبطه هو بالإيد للشهر ده */
  function monthStartStamp(state, key) {
    var p = keyParts(key);
    if (!p) { return NaN; }
    var ov = (state && state.monthStart) ? state.monthStart[key] : null;
    if (ov) {
      var t = dueStamp(ov);
      if (t != null) { return t; }
    }
    return paydayStamp(p.y, p.m, state && state.payday);
  }

  function monthWindow(state, key) {
    var p = keyParts(key);
    if (!p) { return null; }
    var start = monthStartStamp(state, key);
    var end = monthStartStamp(state, addKey(key, 1));
    if (!(end > start)) { end = start + DAY; }
    return {
      key: key, y: p.y, m: p.m,
      start: start, end: end, lastDay: end - DAY,
      days: Math.round((end - start) / DAY),
      override: (state && state.monthStart && state.monthStart[key]) ? String(state.monthStart[key]).slice(0, 10) : ''
    };
  }

  /* الشهر اللي فيه النهاردة */
  function cycleKeyFor(state, todayStamp) {
    var p = partsOf(todayStamp);
    var k = keyOf(p.y, p.m);
    if (todayStamp >= monthStartStamp(state, k)) { return k; }
    return addKey(k, -1);
  }

  function cycleForState(state, todayStamp) {
    var w = monthWindow(state, cycleKeyFor(state, todayStamp));
    return { start: w.start, end: w.end, key: w.key };
  }

  /* ---------------- البنود المتكررة (الخطة) ---------------- */

  /*
   * كل بند متكرر ليه:
   *   amount   = المبلغ الشهري اللي بيخرج (أو اللي بيدخل لو النوع «in»)
   *   day      = يوم الشهر اللي بيتحسب فيه
   *   start    = أول شهر (مفتاح زي 2026-12)
   *   end      = آخر شهر، وفاضي معناه مفتوح
   *   inAmount + inMonth = مبلغ داخل مرة واحدة في الشهر ده (قبض الجمعية، أو قرض استلمته)
   *
   * النوع «in» معناه البند كله فلوس داخلة في شهر واحد (استلاف، أو أي دخل لمرة واحدة).
   */
  var PLAN_KINDS = ['installment', 'gam3eya', 'credit', 'custom', 'in'];

  function planList(state) {
    var list = (state && state.plan) || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i] || {};
      var start = keyOk(p.start);
      if (!start) { continue; }
      var end = keyOk(p.end);
      if (end && end < start) { end = start; }
      var amount = toNum(p.amount);
      var inAmount = toNum(p.inAmount);
      if (!amount && !inAmount) { continue; }
      var kind = PLAN_KINDS.indexOf(p.kind) >= 0 ? p.kind : 'custom';
      out.push({
        id: p.id,
        name: p.name || 'بند',
        kind: kind,
        amount: amount,
        day: clampDay(p.day),
        start: start,
        end: end,
        inAmount: inAmount,
        inMonth: keyOk(p.inMonth) || (inAmount ? start : ''),
        inDay: clampDay(p.inDay),
        paid: (p.paid && typeof p.paid === 'object') ? p.paid : {},
        note: p.note || ''
      });
    }
    out.sort(function (a, b) { return (a.start < b.start ? -1 : (a.start > b.start ? 1 : 0)); });
    return out;
  }

  /* سطور الخطة اللي بتقع في شهر معين.
     اللي اتعلّم إنه خلص في الشهر ده بيتشال من الحساب (لأنه بقى مصروف مسجل)،
     وبيترجع في outPaid عشان يبان في الشاشة. */
  function planLinesInMonth(state, key) {
    var list = planList(state);
    var outs = [], ins = [], paid = [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (p.kind === 'in') {
        if (key === p.start && p.amount > 0) {
          ins.push({ src: 'plan', id: p.id, name: p.name, amount: p.amount, dir: 'in', day: p.day, kind: p.kind });
        }
        continue;
      }
      var within = (key >= p.start) && (!p.end || key <= p.end);
      var line = { src: 'plan', id: p.id, name: p.name, amount: p.amount, dir: 'out', day: p.day, kind: p.kind };
      if (within && p.amount > 0) {
        if (p.paid && p.paid[key]) { paid.push(line); }
        else { outs.push(line); }
      }
      if (p.inAmount > 0 && p.inMonth === key) {
        ins.push({ src: 'plan', id: p.id, name: p.name, amount: p.inAmount, dir: 'in', day: p.inDay, kind: p.kind, payout: true });
      }
    }
    return { out: outs, in: ins, outPaid: paid };
  }

  /* الثابت الشهري: بيتحسب كل شهر */
  function fixedLines(state) {
    var list = (state && state.fixed) || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i] || {};
      var amount = toNum(f.amount);
      if (!amount) { continue; }
      out.push({ src: 'fixed', id: f.id, name: f.name || 'ثابت', amount: amount, dir: 'out', kind: f.kind || 'bill' });
    }
    var kids = childrenTotal(state);
    if (kids) { out.push({ src: 'kids', id: 'kids', name: 'مصاريف الأطفال', amount: kids, dir: 'out', kind: 'kids' }); }
    return out;
  }

  /* المصروف السنوي بيقع في الشهر الميلادي بتاعه */
  function annualLines(state, win) {
    var list = annualList(state);
    var out = [];
    for (var i = 0; i < list.length; i++) {
      for (var yy = win.y - 1; yy <= win.y + 1; yy++) {
        var t = Date.UTC(yy, list[i].month - 1, 1);
        if (t >= win.start && t < win.end) {
          out.push({ src: 'annual', id: list[i].id, name: list[i].name, amount: list[i].amount, dir: 'out', month: list[i].month, when: t });
        }
      }
    }
    return out;
  }

  /* الديون اللي ميعادها في الشهر ده؛ والمتأخر بيفضل محسوب في الشهر الحالي */
  function debtLines(state, win, today, isCurrent) {
    var all = debtList(state, today);
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var d = all[i];
      var inWindow = isCurrent ? (d.due < win.end) : (d.due >= win.start && d.due < win.end);
      if (!inWindow) { continue; }
      out.push({ src: 'debt', id: d.id, name: d.name, amount: d.amount, dir: 'out', due: d.due, overdue: d.due < today, undated: !d.dated });
    }
    return out;
  }

  function expenseLines(state, win) {
    var list = (state && state.expenses) || [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i] || {};
      var t = stampOf(new Date(e.ts));
      if (t >= win.start && t < win.end) {
        out.push({ src: 'expense', id: e.id, name: e.note || '', amount: toNum(e.amount), dir: 'out', cat: e.cat || 'other', when: t, debtId: e.debtId || '' });
      }
    }
    out.sort(function (a, b) { return b.when - a.when; });
    return out;
  }

  function sumLines(list) {
    var t = 0;
    for (var i = 0; i < list.length; i++) { t += list[i].amount; }
    return t;
  }

  /* كل أرقام شهر واحد */
  function monthView(state, key, now) {
    var today = stampOf(now == null ? new Date() : now);
    var win = monthWindow(state, key);
    if (!win) { return null; }
    var curKey = cycleKeyFor(state, today);
    var isCurrent = (key === curKey);
    var isPast = !isCurrent && win.end <= today;
    var isFuture = !isCurrent && !isPast;

    var plan = planLinesInMonth(state, key);
    var salary = toNum(state && state.salary);

    var inLines = plan.in.slice();
    if (salary > 0) { inLines.unshift({ src: 'salary', id: 'salary', name: 'الراتب', amount: salary, dir: 'in' }); }

    var fixed = fixedLines(state);
    var annual = annualLines(state, win);
    var debts = debtLines(state, win, today, isCurrent);
    var outLines = fixed.concat(annual, debts, plan.out);
    var expenses = expenseLines(state, win);
    var paidLines = plan.outPaid;

    var inTotal = sumLines(inLines);
    var outTotal = sumLines(outLines);
    var available = inTotal - outTotal;
    var spent = sumLines(expenses);
    var left = available - spent;

    var daysLeft = 0;
    if (isCurrent) { daysLeft = Math.max(1, Math.round((win.end - today) / DAY)); }
    else if (isFuture) { daysLeft = win.days; }

    return {
      key: key, y: win.y, m: win.m,
      start: win.start, end: win.end, lastDay: win.lastDay, days: win.days,
      override: win.override,
      isCurrent: isCurrent, isPast: isPast, isFuture: isFuture,
      salary: salary,
      inLines: inLines, outLines: outLines, paidLines: paidLines, expenses: expenses,
      planOut: sumLines(plan.out), planIn: sumLines(plan.in),
      fixedTotal: sumLines(fixed), annualTotal: sumLines(annual), debtsTotal: sumLines(debts),
      inTotal: inTotal, outTotal: outTotal, available: available,
      spent: spent, left: left,
      daysLeft: daysLeft,
      daily: daysLeft > 0 ? left / daysLeft : 0
    };
  }

  /* جدول سنة كاملة: ١٢ شهر + إجمالياتها */
  function yearView(state, year, now) {
    var months = [];
    var inT = 0, outT = 0, spentT = 0, count = 0;
    for (var m = 0; m < 12; m++) {
      var v = monthView(state, keyOf(year, m), now);
      months.push(v);
      inT += v.inTotal;
      outT += v.outTotal;
      spentT += v.spent;
      if (v.isCurrent) { count = m + 1; }
    }
    return {
      year: year, months: months,
      inTotal: inT, outTotal: outT, spentTotal: spentT,
      availableTotal: inT - outT, leftTotal: inT - outT - spentT,
      currentMonth: count
    };
  }

  /* كل الأرقام اللي الشاشة الرئيسية محتاجاها */
  function summary(state, now) {
    var today = stampOf(now == null ? new Date() : now);
    var payday = clampPayday(state && state.payday);
    var cyc = cycleForState(state, today);
    var cycleDays = Math.round((cyc.end - cyc.start) / DAY);
    var daysLeft = Math.round((cyc.end - today) / DAY);
    if (daysLeft < 1) { daysLeft = 1; }

    var salary = toNum(state && state.salary);
    var fixed = fixedTotal(state);
    var annualItems = annualInCycle(state, cyc);
    var annualDue = 0;
    for (var a = 0; a < annualItems.length; a++) { annualDue += annualItems[a].amount; }

    /* الديون المستحقة في الدورة (أو اللي فات ميعادها) بتتحسب زي المصروف السنوي:
       متخصومة من المتاح قبل ما تبدأ تصرف، ومش مصروف مسجل */
    var debtItems = debtsInCycle(state, cyc, now);
    var debtsDue = 0;
    for (var d0 = 0; d0 < debtItems.length; d0++) { debtsDue += debtItems[d0].amount; }
    var openDebts = debtList(state, now);
    var debtsOpenTotal = 0;
    for (var d1 = 0; d1 < openDebts.length; d1++) { debtsOpenTotal += openDebts[d1].amount; }

    /* البنود المتكررة اللي بتقع في الدورة دي: الخارجة بتتخصم زي الدين، والداخلة بتزود */
    var planCur = planLinesInMonth(state, cyc.key);
    var planOut = 0, planIn = 0;
    for (var po = 0; po < planCur.out.length; po++) { planOut += planCur.out[po].amount; }
    for (var pi = 0; pi < planCur.in.length; pi++) { planIn += planCur.in[pi].amount; }

    var spendable = salary + planIn - fixed - annualDue - debtsDue - planOut;

    var spent = 0, spentBefore = 0, spentToday = 0, count = 0;
    var list = (state && state.expenses) || [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      var t = stampOf(new Date(e.ts));
      if (t < cyc.start || t >= cyc.end) { continue; }
      var amt = toNum(e.amount);
      spent += amt;
      count++;
      if (t < today) { spentBefore += amt; }
      else if (t === today) { spentToday += amt; }
    }

    var remaining = spendable - spent;

    /* لو كتب الفلوس اللي في إيده فعلاً، هي الأساس في الحساب بدل الرقم المحسوب */
    var hasCash = !!(state && state.cash !== '' && state.cash !== null && state.cash !== undefined);
    var cash = hasCash ? toNum(state.cash) : 0;
    /* لو كتب الفلوس اللي في إيده، المستحق (ديون) بيتخصم منها برضه، عشان الرقم
       اليومي ميلخبطش لو عليه دين لازم يتدفع قبل آخر الشهر */
    var basis = hasCash ? (cash - debtsDue - planOut) : remaining;

    var dailyAllowance = basis / daysLeft;
    var todayAllowance = (basis + spentToday) / daysLeft;

    var level = 'ok';
    var overBy = 0;
    if (basis < -0.005) {
      level = 'over';
      overBy = -basis;
    } else if (spentToday > todayAllowance + 0.005) {
      level = 'today-over';
      overBy = spentToday - todayAllowance;
    }

    var kidsTotal = childrenTotal(state);
    var sideTotal = fixedByKind(state, 'side');

    return {
      today: today,
      payday: payday,
      cycleStart: cyc.start,
      cycleEnd: cyc.end,
      lastDay: cyc.end - DAY,
      cycleDays: cycleDays,
      dayIndex: Math.round((today - cyc.start) / DAY) + 1,
      daysLeft: daysLeft,
      salary: salary,
      fixedTotal: fixed,
      fixedBills: fixedByKind(state, 'bill'),
      fixedInstallments: fixedByKind(state, 'installment'),
      fixedGam3eya: fixedByKind(state, 'gam3eya'),
      fixedSide: sideTotal,
      childrenTotal: kidsTotal,
      childrenCount: ((state && state.children) || []).length,
      people: Math.max(1, Math.round(Number(state && state.people) || 1)),
      household: (state && state.household) === 'single' ? 'single' : 'family',
      annualItems: annualItems,
      annualDue: annualDue,
      annualUpcoming: annualUpcoming(state, now, 3),
      debtItems: debtItems,
      debtsDue: debtsDue,
      debtsUpcoming: debtsUpcoming(state, cyc, now),
      debtsOpen: openDebts,
      debtsOpenTotal: debtsOpenTotal,
      planItems: planCur.out,
      planInItems: planCur.in,
      planOut: planOut,
      planIn: planIn,
      dueNow: annualDue + debtsDue + planOut,
      spendable: spendable,
      spent: spent,
      spentBefore: spentBefore,
      spentToday: spentToday,
      expenseCount: count,
      remaining: remaining,
      hasCash: hasCash,
      cash: cash,
      basis: basis,
      cashGap: hasCash ? cash - remaining : 0,
      dailyAllowance: dailyAllowance,
      todayAllowance: todayAllowance,
      initialDaily: spendable / cycleDays,
      usedRatio: spendable > 0 ? spent / spendable : (spent > 0 ? 1 : 0),
      level: level,
      overBy: overBy
    };
  }

  /* مصاريف الدورة الحالية، الأحدث الأول */
  function expensesInCycle(state, now) {
    var s = summary(state, now);
    var out = [];
    var list = (state && state.expenses) || [];
    for (var i = 0; i < list.length; i++) {
      var t = stampOf(new Date(list[i].ts));
      if (t >= s.cycleStart && t < s.cycleEnd) { out.push(list[i]); }
    }
    out.sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); });
    return out;
  }

  return {
    DAY: DAY,
    stampOf: stampOf,
    partsOf: partsOf,
    cycleFor: cycleFor,
    cycleForState: cycleForState,
    cycleKeyFor: cycleKeyFor,
    keyOf: keyOf,
    keyOk: keyOk,
    keyParts: keyParts,
    addKey: addKey,
    keysBetween: keysBetween,
    monthStartStamp: monthStartStamp,
    monthWindow: monthWindow,
    clampDay: clampDay,
    planList: planList,
    planLinesInMonth: planLinesInMonth,
    fixedLines: fixedLines,
    annualLines: annualLines,
    debtLines: debtLines,
    expenseLines: expenseLines,
    monthView: monthView,
    yearView: yearView,
    clampPayday: clampPayday,
    paydayStamp: paydayStamp,
    summary: summary,
    expensesInCycle: expensesInCycle,
    fixedTotal: fixedTotal,
    childrenTotal: childrenTotal,
    annualList: annualList,
    annualInCycle: annualInCycle,
    annualUpcoming: annualUpcoming,
    dueStamp: dueStamp,
    debtList: debtList,
    debtsInCycle: debtsInCycle,
    debtsUpcoming: debtsUpcoming
  };
}));
