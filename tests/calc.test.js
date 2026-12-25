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

/* ================= سنة كاملة: شهور + بنود متكررة ================= */

/*
 * سنة حقيقية للتجربة (القبض 25، الراتب 12000):
 *   - دين استلفته في شهر 12 (6000) وبسدده 1000 في الشهر لحد شهر 5 اللي بعده
 *   - جمعية 500 في الشهر من يناير لحد ديسمبر، وبتقبض 6000 في مارس
 *   - كريديت 800 كل شهر من يناير ولسه شغال
 *   - مصاريف مدرسة 6000 في سبتمبر
 *   - استلاف 5000 في نوفمبر (فلوس داخلة)
 *   - مصاريف: دكتور 300 وعلاج 150 في ديسمبر، و500 في آخر نوفمبر
 */
function yearState() {
  return {
    salary: 12000,
    payday: 25,
    household: 'family',
    people: 4,
    children: [{ name: 'مالك', age: 12, cost: 600 }, { name: 'سفيان', age: 8, cost: 400 }],
    childTotal: '',
    fixed: [
      { id: 'f1', name: 'كهربا', amount: 400, kind: 'bill' },
      { id: 'f2', name: 'غاز', amount: 60, kind: 'bill' },
      { id: 'f3', name: 'نت', amount: 300, kind: 'bill' },
      { id: 'f4', name: 'موبايل', amount: 150, kind: 'bill' },
      { id: 'f5', name: 'قسط التلاجة', amount: 1200, kind: 'installment' },
      { id: 'f6', name: 'جمعية قديمة', amount: '', kind: 'gam3eya' },
      { id: 'f7', name: 'خروجات', amount: 500, kind: 'side' }
    ],
    annual: [
      { id: 'a1', name: 'رمضان', amount: 2000, month: 2 },
      { id: 'a2', name: 'العيد', amount: 1500, month: 3 }
    ],
    debts: [{ id: 'd1', name: 'دين لخالد', amount: 3000, due: '2027-02-10' }],
    plan: [
      { id: 'p1', name: 'دين المطبخ', kind: 'installment', amount: 1000, day: 25, start: '2026-12', end: '2027-05', inAmount: 6000, inMonth: '2026-12' },
      { id: 'p2', name: 'جمعية الشغل', kind: 'gam3eya', amount: 500, day: 1, start: '2026-01', end: '2026-12', inAmount: 6000, inMonth: '2026-03' },
      { id: 'p3', name: 'كريديت', kind: 'credit', amount: 800, day: 10, start: '2026-01', end: '' },
      { id: 'p4', name: 'مصاريف المدرسة', kind: 'custom', amount: 6000, day: 1, start: '2026-09', end: '2026-09' },
      { id: 'p5', name: 'استلفت من عمي', kind: 'in', amount: 5000, day: 20, start: '2026-11', end: '' }
    ],
    monthStart: {},
    expenses: [
      { id: 'e1', ts: st(2026, 12, 26, 10).toISOString(), amount: 300, cat: 'health', note: 'دكتور' },
      { id: 'e2', ts: st(2026, 12, 27, 10).toISOString(), amount: 150, cat: 'health', note: 'علاج' },
      { id: 'e3', ts: st(2026, 11, 28, 10).toISOString(), amount: 500, cat: 'home', note: 'تصليح' }
    ]
  };
}

var NOW = st(2026, 12, 25);

console.log('\n--- 12) مفاتيح الشهور ---');
check('مفتاح الشهر', C.keyOf(2026, 11), '2026-12');
check('الشهر اللي بعده', C.addKey('2026-12', 1), '2027-01');
check('الشهر اللي فات', C.addKey('2026-01', -1), '2025-12');
check('عدد شهور من ديسمبر لفبراير', C.keysBetween('2026-12', '2027-02'), 3);
check('شهر النهاردة (25 ديسمبر 2026)', C.cycleKeyFor(yearState(), C.stampOf(NOW)), '2026-12');
check('قبل يوم القبض بشهر: 24 ديسمبر', C.cycleKeyFor(yearState(), C.stampOf(st(2026, 12, 24))), '2026-11');
var win12 = C.monthWindow(yearState(), '2026-12');
check('بداية شهر 12', new Date(win12.start).toISOString().slice(0, 10), '2026-12-25');
check('آخر يوم في شهر 12', new Date(win12.lastDay).toISOString().slice(0, 10), '2027-01-24');
check('عدد أيام شهر 12', win12.days, 31);

console.log('\n--- 13) البنود المتكررة: التوزيع على الشهور ---');
var plan = C.planList(yearState());
check('عدد البنود المتكررة', plan.length, 5);
var dMonths = [];
['2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06'].forEach(function (k) {
  var has = C.planLinesInMonth(yearState(), k).out.filter(function (l) { return l.id === 'p1'; }).length;
  if (has) { dMonths.push(k); }
});
check('الدين بينزل في 6 شهور', dMonths.length, 6);
check('أول شهر للدين', dMonths[0], '2026-12');
check('آخر شهر للدين', dMonths[5], '2027-05');
var payMonths = [];
for (var mm = 0; mm < 12; mm++) {
  var kk = C.keyOf(2026, mm);
  var hasPay = C.planLinesInMonth(yearState(), kk).in.filter(function (l) { return l.id === 'p2'; }).length;
  if (hasPay) { payMonths.push(kk); }
}
check('الجمعية بتتقبض في شهر واحد', payMonths.length, 1);
check('شهر قبض الجمعية', payMonths[0], '2026-03');
check('الكريديت في كل شهور السنة', (function () {
  var n = 0;
  for (var i = 0; i < 12; i++) {
    n += C.planLinesInMonth(yearState(), C.keyOf(2026, i)).out.filter(function (l) { return l.id === 'p3'; }).length;
  }
  return n;
})(), 12);
check('مصاريف المدرسة في سبتمبر بس', (function () {
  var n = 0;
  for (var i = 0; i < 12; i++) {
    n += C.planLinesInMonth(yearState(), C.keyOf(2026, i)).out.filter(function (l) { return l.id === 'p4'; }).length;
  }
  return n;
})(), 1);

console.log('\n--- 14) أرقام شهر ديسمبر 2026 (25 ديسمبر → 24 يناير) ---');
var m12 = C.monthView(yearState(), '2026-12', NOW);
check('داخل الشهر (راتب + قرض)', m12.inTotal, 18000);
check('الثابت (فواتير + أقساط + جانبي + أطفال)', m12.fixedTotal, 2610 + 1000);
check('السنوي في الشهر ده', m12.annualTotal, 0);
check('الديون في الشهر ده', m12.debtsTotal, 0);
check('البنود المتكررة الخارجة', m12.planOut, 2300);
check('خارج الشهر', m12.outTotal, 5910);
check('المتاح للشهر', m12.available, 18000 - 5910);
check('اللي اتصرف فعلًا', m12.spent, 450);
check('فاضل', m12.left, 18000 - 5910 - 450);
check('الشهر الحالي', m12.isCurrent, true);
check('باقي أيام', m12.daysLeft, 31);

console.log('\n--- 15) شهر فات وشهر جاي ---');
var m11 = C.monthView(yearState(), '2026-11', NOW);
check('نوفمبر: داخل (راتب + استلاف)', m11.inTotal, 17000);
check('نوفمبر: خارج', m11.outTotal, 3610 + 500 + 800);
check('نوفمبر: اتصرف', m11.spent, 500);
check('نوفمبر: شهر فات', m11.isPast, true);
check('نوفمبر: مفيش أيام باقية', m11.daysLeft, 0);

var mJan27 = C.monthView(yearState(), '2027-01', NOW);
check('يناير 2027: شهر جاي', mJan27.isFuture, true);
check('يناير 2027: دين لخالد (10 فبراير جوه الشهر)', mJan27.debtsTotal, 3000);
check('يناير 2027: خارج (وفيه رمضان 2027)', mJan27.outTotal, 3610 + 1000 + 800 + 3000 + 2000);
check('يناير 2027: المتاح', mJan27.available, 12000 - 10410);
check('يناير 2027: اليومي على 31 يوم', mJan27.daily, (12000 - 10410) / 31);

var mFeb27 = C.monthView(yearState(), '2027-02', NOW);
check('فبراير 2027: مفيش ديون (اتحسبت في يناير)', mFeb27.debtsTotal, 0);

var mSep = C.monthView(yearState(), '2026-09', NOW);
check('سبتمبر: خارج فيه مصاريف المدرسة', mSep.outTotal, 3610 + 6000 + 500 + 800);
var mMar = C.monthView(yearState(), '2026-03', NOW);
check('مارس: داخل فيه قبض الجمعية', mMar.inTotal, 18000);
var mFeb = C.monthView(yearState(), '2026-02', NOW);
check('فبراير: العيد جوه الشهر ده', mFeb.annualTotal, 1500);
var mJan = C.monthView(yearState(), '2026-01', NOW);
check('يناير: رمضان جوه الشهر ده', mJan.annualTotal, 2000);

console.log('\n--- 16) جدول السنة كلها ---');
var y26 = C.yearView(yearState(), 2026, NOW);
check('داخل السنة (١٢ راتب + قبض جمعية + استلاف + قرض)', y26.inTotal, 144000 + 6000 + 5000 + 6000);
check('خارج السنة', y26.outTotal, 43320 + 3500 + 22600);
check('المتاح من السنة', y26.availableTotal, 161000 - 69420);
check('اللي اتصرف في السنة', y26.spentTotal, 950);
check('فاضل من السنة', y26.leftTotal, 161000 - 69420 - 950);
check('مجموع الشهور = إجمالي السنة (خارج)', y26.months.reduce(function (a, v) { return a + v.outTotal; }, 0), y26.outTotal);
check('مجموع الشهور = إجمالي السنة (داخل)', y26.months.reduce(function (a, v) { return a + v.inTotal; }, 0), y26.inTotal);
check('١٢ شهر', y26.months.length, 12);
check('الشهر الحالي في الجدول', y26.currentMonth, 12);
check('كل شهر متاحه = داخل - خارج', y26.months.every(function (v) { return Math.abs(v.available - (v.inTotal - v.outTotal)) < 1e-9; }), true);

var y27 = C.yearView(yearState(), 2027, NOW);
check('2027: داخل', y27.inTotal, 144000);
check('2027: خارج (ثابت 43320 + كريديت 9600 + دين 5000 + سنوي 3500 + دين خالد 3000)', y27.outTotal, 43320 + 9600 + 5000 + 3500 + 3000);

console.log('\n--- 17) الرئيسية بتشوف البنود المتكررة ---');
var sh = C.summary(yearState(), NOW);
check('المستحق في الدورة', sh.dueNow, 2300);
check('المتاح بعد الثابت والمستحق', sh.spendable, 12000 + 6000 - 3610 - 2300);
check('مصاريف الدورة', sh.spent, 450);
check('فاضل لحد آخر الشهر', sh.remaining, 12090 - 450);
check('مفيش تغيير على اليومي لو مفيش بنود', C.summary(baseState(), st(2026, 12, 22)).dailyAllowance, 7120 / 3);

console.log('\n--- 18) بداية الشهر بالإيد ---');
var ov = yearState();
ov.monthStart['2026-12'] = '2026-12-28';
var ow = C.monthWindow(ov, '2026-12');
check('بداية متظبطة', new Date(ow.start).toISOString().slice(0, 10), '2026-12-28');
check('عدد الأيام بعد التظبيط', ow.days, 28);
check('26 ديسمبر بقى في شهر 11', C.cycleKeyFor(ov, C.stampOf(st(2026, 12, 26))), '2026-11');
check('28 ديسمبر بقى في شهر 12', C.cycleKeyFor(ov, C.stampOf(st(2026, 12, 28))), '2026-12');
check('المتاح اتغيّر مع البداية الجديدة', C.monthView(ov, '2026-12', st(2026, 12, 28)).isCurrent, true);

console.log(fails === 0 ? '\nكل الاختبارات نجحت' : '\nفيه ' + fails + ' اختبار فشل');
process.exit(fails === 0 ? 0 : 1);
