/* اختبارات حساب فاضل كام — node tests/calc.test.js */
var C = require('../calc.js');
var assert = require('assert');

var fails = 0;
function check(name, got, want) {
  var ok;
  if (typeof want === 'number' && typeof got === 'number') { ok = Math.abs(got - want) < 1e-9; }
  else { ok = got === want; }
  if (!ok) { fails++; console.log('FAIL  ' + name + '\n      got  ' + got + '\n      want ' + want); }
  else { console.log('ok    ' + name + '  =  ' + got); }
}

function st(y, m, d) { return new Date(y, m - 1, d, 12, 0, 0); } // منتصف اليوم بتوقيت الجهاز

function baseState() {
  return {
    salary: 12000,
    payday: 25,
    household: 'family',
    people: 4,
    children: [
      { name: 'مالك', age: 12, cost: 600 },
      { name: 'سفيان', age: 8, cost: 400 }
    ],
    childTotal: '',
    fixed: [
      { name: 'كهربا', amount: 400, kind: 'bill' },
      { name: 'غاز', amount: 60, kind: 'bill' },
      { name: 'نت', amount: 300, kind: 'bill' },
      { name: 'موبايل', amount: 150, kind: 'bill' },
      { name: 'قسط التلاجة', amount: 1200, kind: 'installment' },
      { name: 'جمعية', amount: 500, kind: 'gam3eya' },
      { name: 'خروجات', amount: 300, kind: 'side' },
      { name: 'صيانة', amount: 200, kind: 'side' }
    ],
    annual: [
      { name: 'مصاريف المدرسة', amount: 6000, month: 9 },
      { name: 'رمضان', amount: 2000, month: 2 },
      { name: 'العيد', amount: 1500, month: 3 }
    ],
    expenses: [
      { ts: st(2026, 12, 22, 9).toISOString(), amount: 250, cat: 'food' },        // النهاردة
      { ts: st(2026, 12, 21, 20).toISOString(), amount: 120, cat: 'transport' },  // امبارح
      { ts: st(2026, 12, 20, 18).toISOString(), amount: 400, cat: 'home' },       // أول الدورة
      { ts: st(2026, 11, 10, 12).toISOString(), amount: 9999, cat: 'other' }      // دورة قديمة: تتجاهل
    ]
  };
}

console.log('--- 1) منتصف الدورة: 22 ديسمبر، القبض 25 ---');
var s = C.summary(baseState(), st(2026, 12, 22));
check('بداية الدورة', new Date(s.cycleStart).toISOString().slice(0, 10), '2026-11-25');
check('نهاية الدورة (غير داخلة)', new Date(s.cycleEnd).toISOString().slice(0, 10), '2026-12-25');
check('آخر يوم في الدورة', new Date(s.lastDay).toISOString().slice(0, 10), '2026-12-24');
check('طول الدورة بالأيام', s.cycleDays, 30);
check('اليوم رقم كام في الدورة', s.dayIndex, 28);
check('باقي أيام (شاملة النهاردة)', s.daysLeft, 3);
check('الثابت كله (فواتير+أقساط+جمعية+جانبي+أطفال)', s.fixedTotal, 4110);
check('فواتير بس', s.fixedBills, 910);
check('أقساط بس', s.fixedInstallments, 1200);
check('جمعية بس', s.fixedGam3eya, 500);
check('مصروفات جانبية بس', s.fixedSide, 500);
check('مصاريف الأطفال', s.childrenTotal, 1000);
check('عدد الأطفال', s.childrenCount, 2);
check('عدد الأفراد', s.people, 4);
check('نوع البيت', s.household, 'family');
check('مفيش مصروف سنوي في الدورة دي', s.annualDue, 0);
check('المتاح بعد الثابت', s.spendable, 7890);
check('مصروف الدورة (بدون القديم)', s.spent, 770);
check('عدد مصاريف الدورة', s.expenseCount, 3);
check('مصروف النهاردة', s.spentToday, 250);
check('مصروف قبل النهاردة', s.spentBefore, 520);
check('فاضل لحد آخر الدورة', s.remaining, 7120);
check('نصيب اليوم (7120/3)', s.dailyAllowance, 7120 / 3);
check('نصيب النهاردة قبل الصرف (7890-520)/3', s.todayAllowance, 7370 / 3);
check('الحالة', s.level, 'ok');

console.log('\n--- 2) تعدى نصيب النهاردة ---');
var s2state = baseState();
s2state.expenses.push({ ts: st(2026, 12, 22, 21).toISOString(), amount: 3000, cat: 'fun' });
var s2 = C.summary(s2state, st(2026, 12, 22));
check('مصروف النهاردة', s2.spentToday, 3250);
check('فاضل', s2.remaining, 4120);
check('الحالة', s2.level, 'today-over');
check('التعدي', s2.overBy, 3250 - 7370 / 3);

console.log('\n--- 3) خلص الفلوس ---');
var s3state = baseState();
s3state.expenses.push({ ts: st(2026, 12, 22, 22).toISOString(), amount: 9000, cat: 'other' });
var s3 = C.summary(s3state, st(2026, 12, 22));
check('فاضل', s3.remaining, -1880);
check('الحالة', s3.level, 'over');
check('متأخر بـ', s3.overBy, 1880);

console.log('\n--- 4) آخر يوم في الدورة (24 ديسمبر) ---');
var s4 = C.summary(baseState(), st(2026, 12, 24));
check('باقي أيام', s4.daysLeft, 1);
check('نصيب اليوم = الفاضل كله', s4.dailyAllowance, s4.remaining);

console.log('\n--- 5) يوم القبض نفسه (25 ديسمبر) = دورة جديدة ---');
var s5 = C.summary(baseState(), st(2026, 12, 25));
check('بداية الدورة', new Date(s5.cycleStart).toISOString().slice(0, 10), '2026-12-25');
check('نهاية الدورة', new Date(s5.cycleEnd).toISOString().slice(0, 10), '2027-01-25');
check('طول الدورة', s5.cycleDays, 31);
check('باقي أيام', s5.daysLeft, 31);
check('مصروف الدورة الجديدة', s5.spent, 0);
check('نصيب اليوم', s5.dailyAllowance, 7890 / 31);

console.log('\n--- 6) قبض 31 في فبراير (القص على آخر الشهر) ---');
var feb = { salary: 10000, payday: 31, fixed: [], expenses: [], children: [], annual: [] };
var f1 = C.summary(feb, st(2026, 2, 27));
check('قبل القبض: البداية', new Date(f1.cycleStart).toISOString().slice(0, 10), '2026-01-31');
check('قبل القبض: النهاية', new Date(f1.cycleEnd).toISOString().slice(0, 10), '2026-02-28');
var f2 = C.summary(feb, st(2026, 2, 28));
check('يوم القبض المقصوص: البداية', new Date(f2.cycleStart).toISOString().slice(0, 10), '2026-02-28');
check('يوم القبض المقصوص: النهاية', new Date(f2.cycleEnd).toISOString().slice(0, 10), '2026-03-31');
check('باقي أيام فبراير', f2.daysLeft, 31);
var f3 = C.summary(feb, st(2026, 3, 30));
check('آخر يوم في دورة فبراير', f3.daysLeft, 1);
check('بداية دورة 30 مارس', new Date(f3.cycleStart).toISOString().slice(0, 10), '2026-02-28');

console.log('\n--- 7) عبور السنة: 2 يناير 2027 والقبض 25 ---');
var y1 = C.summary(baseState(), st(2027, 1, 2));
check('البداية', new Date(y1.cycleStart).toISOString().slice(0, 10), '2026-12-25');
check('النهاية', new Date(y1.cycleEnd).toISOString().slice(0, 10), '2027-01-25');
check('باقي أيام', y1.daysLeft, 23);

console.log('\n--- 8) القبض أول الشهر ---');
var p1 = C.summary({ salary: 5000, payday: 1, fixed: [], expenses: [], children: [], annual: [] }, st(2026, 12, 22));
check('البداية', new Date(p1.cycleStart).toISOString().slice(0, 10), '2026-12-01');
check('النهاية', new Date(p1.cycleEnd).toISOString().slice(0, 10), '2027-01-01');
check('باقي أيام', p1.daysLeft, 10);
check('نصيب اليوم', p1.dailyAllowance, 500);

console.log('\n--- 9) دورة 28 يوم (قبض 1 فبراير) ---');
var p2 = C.summary({ salary: 5600, payday: 1, fixed: [], expenses: [], children: [], annual: [] }, st(2026, 2, 10));
check('طول الدورة', p2.cycleDays, 28);
check('نصيب اليوم', p2.dailyAllowance, 5600 / 19);

console.log('\n--- 10) مصاريف برة الدورة ما بتتحسبش ---');
var out = baseState();
out.expenses.push({ ts: st(2026, 12, 26, 10).toISOString(), amount: 500, cat: 'other' });
var s10 = C.summary(out, st(2026, 12, 22));
check('مصروف الدورة', s10.spent, 770);
check('قائمة الدورة', C.expensesInCycle(out, st(2026, 12, 22)).length, 3);

console.log('\n--- 11) مفيش مصاريف خالص ---');
var s11 = C.summary({ salary: 9300, payday: 25, fixed: [], expenses: [], children: [], annual: [] }, st(2026, 12, 22));
check('نصيب اليوم', s11.dailyAllowance, 3100);
check('الحالة', s11.level, 'ok');

console.log('\n--- 12) الثابت أكبر من الراتب ---');
var s12 = C.summary({ salary: 2000, payday: 25, fixed: [{ amount: 2500, kind: 'bill' }], expenses: [], children: [], annual: [] }, st(2026, 12, 22));
check('فاضل', s12.remaining, -500);
check('نصيب اليوم سالب', s12.dailyAllowance, -500 / 3);
check('الحالة', s12.level, 'over');

console.log('\n--- 13) مصروف سنوي في الدورة: بداية السنة الدراسية (سبتمبر) ---');
var sep = baseState();
sep.expenses = [];
var s13 = C.summary(sep, st(2026, 9, 3));  // دورة 25 أغسطس → 24 سبتمبر
check('بداية الدورة', new Date(s13.cycleStart).toISOString().slice(0, 10), '2026-08-25');
check('المستحق في الدورة دي', s13.annualItems.length, 1);
check('اسم المستحق', s13.annualItems[0].name, 'مصاريف المدرسة');
check('المبلغ المستحق', s13.annualDue, 6000);
check('المتاح بعد الثابت والمستحق', s13.spendable, 12000 - 4110 - 6000);
check('باقي أيام', s13.daysLeft, 22);
check('نصيب اليوم', s13.dailyAllowance, (12000 - 4110 - 6000) / 22);

console.log('\n--- 14) نفس المصروف مش بيتحسب مرتين في نفس الدورة ---');
var s14 = C.summary(sep, st(2026, 9, 20));
check('الدورة', new Date(s14.cycleStart).toISOString().slice(0, 10), '2026-08-25');
check('المستحق', s14.annualDue, 6000);
var s15 = C.summary(sep, st(2026, 9, 24)); // آخر يوم
check('آخر يوم في سبتمبر: المستحق لسه في نفس الدورة', s15.annualDue, 6000);
var s16 = C.summary(sep, st(2026, 9, 25)); // دورة جديدة
check('دورة جديدة: مفيش مستحق', s16.annualDue, 0);
check('المتاح رجع كامل', s16.spendable, 12000 - 4110);

console.log('\n--- 15) أكتر من مصروف في نفس الشهر ---');
var multi = baseState();
multi.annual = [
  { name: 'مصاريف المدرسة', amount: 6000, month: 9 },
  { name: 'بداية العام الدراسي', amount: 1500, month: 9 }
];
var s17 = C.summary(multi, st(2026, 9, 10));
check('المستحق في الدورة', s17.annualDue, 7500);

console.log('\n--- 16) المصروفات الجاية (أقرب 3) ---');
var up = C.annualUpcoming(sep, st(2026, 12, 22), 3);
check('عدد الجاي', up.length, 3);
check('الأقرب: رمضان', up[0].name, 'رمضان');
check('شهر رمضان', up[0].month, 2);
check('يوم 1 فبراير 2027', new Date(up[0].when).toISOString().slice(0, 10), '2027-02-01');
check('باقي كام يوم', up[0].daysAway, 41);
check('التاني: العيد', up[1].name, 'العيد');
check('التالت: مصاريف المدرسة', up[2].name, 'مصاريف المدرسة');
check('المدرسة سبتمبر 2027', new Date(up[2].when).toISOString().slice(0, 10), '2027-09-01');

console.log('\n--- 17) مصاريف الأطفال: الإجمالي لما مفيش مبلغ لكل طفل ---');
var kids = baseState();
kids.children = [
  { name: 'مالك', age: 12, cost: '' },
  { name: 'سفيان', age: 8, cost: '' }
];
kids.childTotal = 900;
check('الإجمالي', C.childrenTotal(kids), 900);
check('الثابت', C.fixedTotal(kids), 3110 + 900);
kids.children = [
  { name: 'مالك', age: 12, cost: 600 },
  { name: 'سفيان', age: 8, cost: '' }
];
check('واحد بمبلغ وواحد فاضي: الإجمالي بيتحسب', C.childrenTotal(kids), 600 + 900);
kids.children = [
  { name: 'مالك', age: 12, cost: 600 },
  { name: 'سفيان', age: 8, cost: 400 }
];
check('الكل بمبلغ: الإجمالي بيتجاهل', C.childrenTotal(kids), 1000);

console.log('\n--- 18) فرد لوحده (single) ---');
var single = C.summary({ salary: 8000, payday: 1, household: 'single', people: 1, children: [], fixed: [], annual: [], expenses: [] }, st(2026, 12, 22));
check('نوع البيت', single.household, 'single');
check('عدد الأفراد', single.people, 1);
check('نصيب اليوم', single.dailyAllowance, 800);

console.log('\n--- 19) مصروف سنوي بدون مبلغ ما بيتحسبش ---');
var zero = baseState();
zero.annual = [{ name: 'رمضان', amount: '', month: 2 }, { name: 'العيد', amount: 0, month: 3 }];
check('مفيش مستحق', C.summary(zero, st(2026, 2, 10)).annualDue, 0);
check('قائمة السنوي فاضية', C.annualList(zero).length, 0);

console.log('\n--- 20) الدورة من يوم القبض، والأيام الفاضلة بتبدأ من النهاردة ---');
function plain(payday) {
  return { salary: 12000, payday: payday, household: 'family', people: 1, children: [], fixed: [], annual: [], expenses: [] };
}
var p1 = C.summary(plain(1), st(2026, 12, 23));
check('قبض 1: بداية الدورة', new Date(p1.cycleStart).getUTCDate(), 1);
check('قبض 1: آخر يوم', new Date(p1.lastDay).getUTCDate(), 31);
check('قبض 1: طول الدورة', p1.cycleDays, 31);
check('قبض 1: النهاردة يوم كام', p1.dayIndex, 23);
check('قبض 1: فاضل أيام', p1.daysLeft, 9);
check('قبض 1: اليومي = الفاضل ÷ 9', p1.dailyAllowance, 12000 / 9);
var p25 = C.summary(plain(25), st(2026, 12, 23));
check('قبض 25: النهاردة يوم كام', p25.dayIndex, 29);
check('قبض 25: فاضل أيام', p25.daysLeft, 2);
check('قبض 25: اليومي = الفاضل ÷ 2', p25.dailyAllowance, 6000);
var p23 = C.summary(plain(23), st(2026, 12, 23));
check('قبض 23 (النهاردة): يوم كام', p23.dayIndex, 1);
check('قبض 23 (النهاردة): فاضل أيام', p23.daysLeft, 31);
var p31 = C.summary(plain(31), st(2026, 12, 23));
check('قبض 31: بداية الدورة 30 نوفمبر', new Date(p31.cycleStart).getUTCDate(), 30);
check('قبض 31: فاضل أيام', p31.daysLeft, 8);
var p1feb = C.summary(plain(1), st(2027, 2, 10));
check('فبراير: طول الدورة', p1feb.cycleDays, 28);
check('فبراير: فاضل أيام', p1feb.daysLeft, 19);

console.log('\n--- 21) الفلوس اللي في إيده ---');
var noCash = C.summary(plain(1), st(2026, 12, 23));
check('من غير فلوس: الأساس هو المحسوب', noCash.hasCash, false);
check('من غير فلوس: اليومي', noCash.dailyAllowance, 12000 / 9);
var withCash = plain(1); withCash.cash = 5400;
var c1 = C.summary(withCash, st(2026, 12, 23));
check('فيه فلوس: معروف', c1.hasCash, true);
check('فيه فلوس: اليومي = 5400 ÷ 9', c1.dailyAllowance, 600);
check('فيه فلوس: الفرق عن المحسوب', c1.cashGap, 5400 - 12000);
check('فيه فلوس: المحسوب لسه ظاهر', c1.remaining, 12000);
var zeroCash = plain(1); zeroCash.cash = 0;
var c0 = C.summary(zeroCash, st(2026, 12, 23));
check('صفر مكتوب: بيتحسب', c0.hasCash, true);
check('صفر مكتوب: اليومي صفر', c0.dailyAllowance, 0);
check('صفر مكتوب: حالة خلص', c0.level, 'ok');
var emptyCash = plain(1); emptyCash.cash = '';
check('فاضي: مش بيتحسب', C.summary(emptyCash, st(2026, 12, 23)).hasCash, false);
var overCash = plain(1); overCash.cash = -300;
var cneg = C.summary(overCash, st(2026, 12, 23));
check('سالب: حالة خلص', cneg.level, 'over');
check('سالب: متأخر بكام', cneg.overBy, 300);
var spendCash = plain(1); spendCash.cash = 900;
spendCash.expenses = [{ ts: st(2026, 12, 23).toISOString(), amount: 900, cat: 'food' }];
var cs = C.summary(spendCash, st(2026, 12, 23));
check('صرف النهاردة: الفلوس زي ما كتبها', cs.cash, 900);
check('صرف النهاردة: اليومي 900 ÷ 9', cs.dailyAllowance, 100);
check('صرف النهاردة: نصيب النهاردة قبل الصرف', cs.todayAllowance, 200);
check('صرف النهاردة: تحذير النهاردة', cs.level, 'today-over');
check('صرف النهاردة: زيادة النهاردة', cs.overBy, 700);

console.log('\n--- 22) الديون المؤجلة ---');
var noDebt = C.summary(baseState(), st(2026, 12, 22));
check('من غير ديون: فاضل الشهر', noDebt.remaining, 7120);
check('من غير ديون: اليومي', noDebt.dailyAllowance, 7120 / 3);

var inCycle = baseState();
inCycle.debts = [{ name: 'دين لخالد', amount: 1000, due: '2026-12-24' }];
var d1 = C.summary(inCycle, st(2026, 12, 22));
check('دين جوه الدورة: مستحق الدورة', d1.debtsDue, 1000);
check('دين جوه الدورة: المتاح', d1.spendable, 7890 - 1000);
check('دين جوه الدورة: فاضل الشهر', d1.remaining, 6120);
check('دين جوه الدورة: اليومي', d1.dailyAllowance, 6120 / 3);
check('دين جوه الدورة: مش متأخر', d1.debtItems[0].overdue, false);
check('دين جوه الدورة: مفيش ديون جاية', d1.debtsUpcoming.length, 0);
check('دين جوه الدورة: إجمالي اللي عليه', d1.debtsOpenTotal, 1000);

var later = baseState();
later.debts = [{ name: 'دين لخالد', amount: 1000, due: '2027-01-10' }];
var d2 = C.summary(later, st(2026, 12, 22));
check('دين بعد الدورة: مش متخصوم', d2.debtsDue, 0);
check('دين بعد الدورة: فاضل الشهر زي ما هو', d2.remaining, 7120);
check('دين بعد الدورة: اليومي زي ما هو', d2.dailyAllowance, 7120 / 3);
check('دين بعد الدورة: ظاهر في الجاي', d2.debtsUpcoming.length, 1);
check('دين بعد الدورة: بعد كام يوم', d2.debtsUpcoming[0].daysAway, 19);
check('دين بعد الدورة: لسه محسوب في اللي عليه', d2.debtsOpenTotal, 1000);

var edge = baseState();
edge.debts = [{ name: 'على أول يوم القبض', amount: 500, due: '2026-12-25' }];
var d3 = C.summary(edge, st(2026, 12, 22));
check('دين يوم القبض بالظبط: مش في الدورة دي', d3.debtsDue, 0);
check('دين يوم القبض بالظبط: في الجاي', d3.debtsUpcoming.length, 1);

var late = baseState();
late.debts = [{ name: 'دين قديم', amount: 700, due: '2026-11-01' }];
var d4 = C.summary(late, st(2026, 12, 22));
check('دين متأخر: بيتحسب', d4.debtsDue, 700);
check('دين متأخر: معلّم متأخر', d4.debtItems[0].overdue, true);
check('دين متأخر: فاضل الشهر', d4.remaining, 7120 - 700);

var undated = baseState();
undated.debts = [{ name: 'من غير ميعاد', amount: 300, due: '' }];
var d5 = C.summary(undated, st(2026, 12, 22));
check('دين من غير ميعاد: بيتحسب دلوقتي', d5.debtsDue, 300);
check('دين من غير ميعاد: معلّم كده', d5.debtItems[0].undated, true);
check('دين من غير ميعاد: مش متأخر', d5.debtItems[0].overdue, false);

var paid = baseState();
paid.debts = [{ name: 'اتدفع', amount: 1000, due: '2026-12-24', paid: true }];
var d6 = C.summary(paid, st(2026, 12, 22));
check('دين مدفوع: مش متخصوم', d6.debtsDue, 0);
check('دين مدفوع: مش في اللي عليه', d6.debtsOpenTotal, 0);
check('دين مدفوع: فاضل الشهر زي ما هو', d6.remaining, 7120);

var two = baseState();
two.debts = [
  { name: 'دين جوه الدورة', amount: 1000, due: '2026-12-24' },
  { name: 'دين بعدها', amount: 400, due: '2027-02-01' },
  { name: 'دين مدفوع', amount: 900, due: '2026-12-20', paid: true }
];
var d7 = C.summary(two, st(2026, 12, 22));
check('أكتر من دين: المستحق دلوقتي', d7.debtsDue, 1000);
check('أكتر من دين: الجاي', d7.debtsUpcoming.length, 1);
check('أكتر من دين: إجمالي اللي عليه', d7.debtsOpenTotal, 1400);

var withDebtCash = baseState();
withDebtCash.cash = 5400;
withDebtCash.debts = [{ name: 'دين جوه الدورة', amount: 1000, due: '2026-12-24' }];
var d8 = C.summary(withDebtCash, st(2026, 12, 22));
check('فيه فلوس + دين: الأساس بعد خصم الدين', d8.basis, 4400);
check('فيه فلوس + دين: اليومي', d8.dailyAllowance, 4400 / 3);
check('فيه فلوس + دين: الفلوس زي ما كتبها', d8.cash, 5400);
check('فيه فلوس + دين: المحسوب لسه فيه الدين', d8.remaining, 6120);

console.log(fails === 0 ? '\nكل الاختبارات نجحت' : '\nفيه ' + fails + ' اختبار فشل');
process.exit(fails === 0 ? 0 : 1);
