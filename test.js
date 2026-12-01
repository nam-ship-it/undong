// 실행: node test.js
const assert = require('assert');
const c = require('./core.js');

const full = n => [n, n, n];
function st(days) { const s = c.newState(); s.days = days; return s; }
function all(n) { return { squat: full(n), pushup: full(n), situp: full(n) }; }

// 현지 날짜: 한국 새벽 1시도 그날
assert.strictEqual(c.localDateKey(new Date(2026, 10, 25, 1, 0)), '2026-11-25');

// 시작 12, 완료한 날마다 +1
let s = st({ '2026-11-01': all(12), '2026-11-02': all(13) });
assert.strictEqual(c.targetFor(s, 'squat', '2026-11-01'), 12);
assert.strictEqual(c.targetFor(s, 'squat', '2026-11-03'), 14);

// 빠진 날은 그대로, 못 채운 날도 그대로, 운동별로 따로
s = st({ '2026-11-01': { squat: full(12), pushup: [12, 12, 9], situp: full(12) }, '2026-11-05': all(13) });
assert.strictEqual(c.targetFor(s, 'pushup', '2026-11-02'), 12);
assert.strictEqual(c.targetFor(s, 'squat', '2026-11-05'), 13);
assert.strictEqual(c.dayStatus(s, '2026-11-01'), 'partial');
assert.strictEqual(c.dayStatus(s, '2026-11-03'), 'none');
// 11-05: 푸시업 목표는 12, 13개씩 했으니 완료 → full
assert.strictEqual(c.dayStatus(s, '2026-11-05'), 'full');

// 연속: 오늘 아직 안 했으면 어제부터
s = st({ '2026-11-23': all(12), '2026-11-24': all(13) });
assert.strictEqual(c.streak(s, '2026-11-25'), 2);
s.days['2026-11-25'] = all(14);
assert.strictEqual(c.streak(s, '2026-11-25'), 3);
assert.strictEqual(c.streak(st({}), '2026-11-25'), 0);
// 월말 넘어가는 연속
s = st({ '2026-10-31': all(12), '2026-11-01': all(13) });
assert.strictEqual(c.streak(s, '2026-11-01'), 2);

// 월 집계
// 10-30 완료 → 11-01 목표는 13
s = st({ '2026-11-01': all(13), '2026-11-02': { squat: [5] }, '2026-10-30': all(12) });
assert.deepStrictEqual(c.monthSummary(s, 2026, 11), { full: 1, partial: 1 });

// 전체 개수
assert.strictEqual(c.totalReps(st({ '2026-11-01': all(12), '2026-11-02': { squat: [5, 3] } })), 116);
assert.strictEqual(c.totalReps(st({})), 0);

// 백업: 정상은 통과, 잘못된 파일은 거절
const good = JSON.stringify(st({ '2026-11-01': all(12) }));
assert.ok(c.parseBackup(good).days['2026-11-01']);
assert.throws(() => c.parseBackup('{}'));
assert.throws(() => c.parseBackup('not json'));
assert.throws(() => c.parseBackup(JSON.stringify({ ...c.newState(), days: { 'x': {} } })));
assert.throws(() => c.parseBackup(JSON.stringify({ ...c.newState(), days: { '2026-11-01': { squat: ['a'] } } })));

// ---------- 3일 운동 1일 휴식 (12-02가 1일차) ----------
const five = n => ({ ...all(n), kneedrive: full(n), twist: full(n) });
s = st({});
assert.strictEqual(c.isRestDay(s, '2026-12-01'), false); // 계획 시작 전
assert.strictEqual(c.isRestDay(s, '2026-12-04'), false); // 3일차
assert.strictEqual(c.isRestDay(s, '2026-12-05'), true);  // 쉬는 날
assert.strictEqual(c.isRestDay(s, '2026-12-06'), false);
assert.strictEqual(c.isRestDay(s, '2026-12-09'), true);
assert.strictEqual(c.dayStatus(s, '2026-12-05'), 'rest');
assert.strictEqual(c.dayStatus(s, '2026-12-06'), 'none');
assert.strictEqual(c.nextWorkDay(s, '2026-12-04'), '2026-12-06');
assert.strictEqual(c.nextRestDay(s, '2026-12-02'), '2026-12-05');
assert.strictEqual(c.nextRestDay(s, '2026-11-20'), '2026-12-05');

// 쉬는 날은 연속을 끊지 않고 세지도 않는다
s = st({ '2026-12-02': five(12), '2026-12-03': five(13), '2026-12-04': five(14), '2026-12-06': five(15) });
assert.strictEqual(c.streak(s, '2026-12-06'), 4);
assert.strictEqual(c.streak(s, '2026-12-05'), 3);
// 쉬는 날에 해도 완료로 치고 개수도 오른다
s.days['2026-12-05'] = five(15); s.days['2026-12-06'] = five(16);
assert.strictEqual(c.streak(s, '2026-12-06'), 5);
assert.strictEqual(c.targetFor(s, 'squat', '2026-12-07'), 17);
// 운동일을 빠지면 끊긴다
s = st({ '2026-12-02': five(12), '2026-12-04': five(13) });
assert.strictEqual(c.streak(s, '2026-12-04'), 1);
assert.deepStrictEqual(c.monthSummary(st({}), 2026, 12), { full: 0, partial: 0 });

// 새 운동은 12-02부터 목표에 들어감. 그 전 '완료'는 그대로
s = st({ '2026-11-30': all(12), '2026-12-02': all(13) });
assert.strictEqual(c.dayStatus(s, '2026-11-30'), 'full');
assert.strictEqual(c.dayStatus(s, '2026-12-02'), 'partial');
assert.strictEqual(c.targetFor(s, 'kneedrive', '2026-12-03'), 12);
assert.strictEqual(c.activeExercises('2026-12-01').length, 3);
assert.strictEqual(c.activeExercises('2026-12-02').length, 5);

// 예전(운동 3개, 계획 없음) 저장 기록도 읽힌다
const old = { version: 1, start: { squat: 15, pushup: 13, situp: 14 }, days: { '2026-11-25': all(12) }, body: [] };
const m = c.parseBackup(JSON.stringify(old));
assert.strictEqual(m.start.kneedrive, 12);
assert.strictEqual(m.start.squat, 15);
assert.deepStrictEqual(m.plan.starts, ['2026-12-02']);
assert.throws(() => c.parseBackup(JSON.stringify({ ...old, plan: { starts: ['x'] } })));

// 다시 맞추기: 오늘이 1일차, 지난 쉬는 날은 그대로
s = st({});
assert.strictEqual(c.planDay(s, '2026-12-01'), 0);
assert.strictEqual(c.planDay(s, '2026-12-02'), 1);
c.restartPlan(s, '2026-12-08'); // 원래 3일차
assert.strictEqual(c.isRestDay(s, '2026-12-05'), true);
assert.strictEqual(c.planDay(s, '2026-12-08'), 1);
assert.strictEqual(c.isRestDay(s, '2026-12-09'), false);
assert.strictEqual(c.isRestDay(s, '2026-12-11'), true);
c.restartPlan(s, '2026-12-08'); // 같은 날 두 번 눌러도 하나
assert.deepStrictEqual(s.plan.starts, ['2026-12-02', '2026-12-08']);

console.log('ALL PASS');
