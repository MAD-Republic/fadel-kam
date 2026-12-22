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

  function fixedTotal(state) {
    var list = (state && state.fixed) || [];
    var total = 0;
    for (var i = 0; i < list.length; i++) { total += toNum(list[i].amount); }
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

  /* كل الأرقام اللي الشاشة الرئيسية محتاجاها */
  function summary(state, now) {
    var today = stampOf(now == null ? new Date() : now);
    var payday = clampPayday(state && state.payday);
    var cyc = cycleFor(today, payday);
    var cycleDays = Math.round((cyc.end - cyc.start) / DAY);
    var daysLeft = Math.round((cyc.end - today) / DAY);
    if (daysLeft < 1) { daysLeft = 1; }

    var salary = toNum(state && state.salary);
    var fixed = fixedTotal(state);
    var spendable = salary - fixed;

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
    var dailyAllowance = remaining / daysLeft;
    var todayAllowance = (spendable - spentBefore) / daysLeft;

    var level = 'ok';
    var overBy = 0;
    if (remaining < -0.005) {
      level = 'over';
      overBy = -remaining;
    } else if (spentToday > todayAllowance + 0.005) {
      level = 'today-over';
      overBy = spentToday - todayAllowance;
    }

    var initialDaily = spendable / cycleDays;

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
      spendable: spendable,
      spent: spent,
      spentBefore: spentBefore,
      spentToday: spentToday,
      expenseCount: count,
      remaining: remaining,
      dailyAllowance: dailyAllowance,
      todayAllowance: todayAllowance,
      initialDaily: initialDaily,
      usedRatio: spendable > 0 ? spent / spendable : 0,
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
    clampPayday: clampPayday,
    paydayStamp: paydayStamp,
    summary: summary,
    expensesInCycle: expensesInCycle,
    fixedTotal: fixedTotal
  };
}));
