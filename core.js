// 운동 챌린지 계산 로직 (화면과 분리해 Node로 테스트)
const EXERCISES = [
  { id: 'squat', name: '스쿼트',
    tips: ['발은 어깨너비, 발끝은 살짝 바깥으로', '의자에 앉듯 엉덩이를 뒤로 빼며 허벅지가 바닥과 평행할 때까지', '무릎은 발끝 방향으로, 뒤꿈치는 바닥에 붙인 채 일어나기'],
    easier: '깊이 앉기 힘들면 의자에 엉덩이가 닿을 때까지만 앉았다 일어나세요.' },
  { id: 'pushup', name: '푸시업',
    tips: ['손은 어깨보다 조금 넓게, 머리부터 뒤꿈치까지 일직선', '팔꿈치는 몸통에서 45도쯤 벌리고 가슴이 바닥 가까이 갈 때까지', '엉덩이가 처지거나 들리지 않게 배에 힘 주기'],
    easier: '힘들면 무릎을 바닥에 대고 하세요. 개수는 그대로 기록하면 됩니다.' },
  { id: 'situp', name: '윗몸일으키기',
    tips: ['무릎을 세우고 발바닥은 바닥에', '손은 가슴 위에 엇갈려 얹기 (머리 뒤 깍지로 목을 당기지 않기)', '등을 바닥에서 한 마디씩 말아 올리고, 내려올 때는 천천히'],
    easier: '허리가 불편하면 어깨만 살짝 드는 크런치로 바꾸세요.' },
  // since: 이 날짜부터 하루 목표에 들어간다. 그 전 기록의 '완료'는 그대로 둔다.
  { id: 'kneedrive', name: '플랭크 무릎 당기기', since: '2026-12-02',
    tips: ['손은 어깨 바로 아래, 팔을 펴고 머리부터 발끝까지 일직선', '한쪽 무릎을 가슴 쪽으로 천천히 당겼다 제자리, 좌우 번갈아', '엉덩이가 들리거나 처지지 않게 배에 힘 주기 (한쪽 1번 = 1개)'],
    easier: '힘들면 손을 의자나 소파에 올리고 하세요.' },
  { id: 'twist', name: '플랭크 옆구리 틀기', since: '2026-12-02',
    tips: ['팔꿈치는 어깨 바로 아래, 아래팔로 바닥을 짚고 몸은 일직선', '골반을 한쪽으로 틀어 엉덩이 옆이 바닥 쪽으로 내려갔다가 가운데로, 다시 반대쪽', '어깨는 그대로 두고 골반만 천천히 돌리기 (한쪽 1번 = 1개)'],
    easier: '힘들면 무릎을 바닥에 대고 하세요.' },
];
const SETS = 3;
const START_REPS = 12;
const REST_SECONDS = 60;
// 3일 운동, 1일 휴식. plan.starts의 각 날짜가 1일차(다시 맞추면 날짜가 추가되고 지난 날은 그대로). 그 전 날짜는 예전처럼 매일 운동한 날로 본다.
const PLAN_ON = 3, PLAN_OFF = 1;
const PLAN_START = '2026-12-02';

function newState() {
  const start = {};
  EXERCISES.forEach(e => { start[e.id] = START_REPS; });
  return { version: 1, start, days: {}, body: [], plan: { starts: [PLAN_START] } };
}

// 예전 기록에 새 운동 시작값과 계획을 채운다
function migrate(s) {
  EXERCISES.forEach(e => { if (s.start[e.id] === undefined) s.start[e.id] = START_REPS; });
  if (!s.plan) s.plan = { starts: [PLAN_START] };
  return s;
}

function activeExercises(dateKey) {
  return EXERCISES.filter(e => !e.since || e.since <= dateKey);
}

function dayNum(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

// 계획 몇 일차인지 (1~4). 계획 시작 전이면 0.
function planDay(state, dateKey) {
  const starts = (state.plan && state.plan.starts || []).filter(k => k <= dateKey).sort();
  if (!starts.length) return 0;
  return (dayNum(dateKey) - dayNum(starts[starts.length - 1])) % (PLAN_ON + PLAN_OFF) + 1;
}

function isRestDay(state, dateKey) {
  return planDay(state, dateKey) > PLAN_ON;
}

// 오늘을 다시 1일차로
function restartPlan(state, todayKey) {
  const starts = (state.plan.starts || []).filter(k => k < todayKey);
  state.plan.starts = starts.concat(todayKey);
}

// dateKey 다음의 첫 운동일
function nextWorkDay(state, dateKey) {
  let k = addDays(dateKey, 1);
  while (isRestDay(state, k)) k = addDays(k, 1);
  return k;
}

// dateKey 다음의 첫 쉬는 날
function nextRestDay(state, dateKey) {
  let k = addDays(dateKey, 1);
  for (let i = 0; i < 366 && !isRestDay(state, k); i++) k = addDays(k, 1);
  return isRestDay(state, k) ? k : null;
}

// 현지 날짜. toISOString()은 UTC라 한국 오전 9시 전이 전날로 밀린다.
function localDateKey(d) {
  const p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function isDone(sets, target) {
  return Array.isArray(sets) && sets.length === SETS && sets.every(r => r >= target);
}

// 그날 목표 = 시작값 + 그 이전에 목표를 다 채운 날 수 (날짜순으로 그날 목표 기준 판정)
function targetFor(state, exId, dateKey) {
  let t = state.start[exId];
  Object.keys(state.days).filter(k => k < dateKey).sort().forEach(k => {
    if (isDone(state.days[k][exId], t)) t++;
  });
  return t;
}

// 'full' | 'partial' | 'rest'(쉬는 날, 운동 안 함) | 'none'
function dayStatus(state, dateKey) {
  const rec = state.days[dateKey];
  const idle = isRestDay(state, dateKey) ? 'rest' : 'none';
  if (!rec) return idle;
  if (activeExercises(dateKey).every(e => isDone(rec[e.id], targetFor(state, e.id, dateKey)))) return 'full';
  return EXERCISES.some(e => (rec[e.id] || []).some(r => r > 0)) ? 'partial' : idle;
}

function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return localDateKey(new Date(y, m - 1, d + n));
}

// 연속 완료한 운동일 수. 쉬는 날은 세지도 끊지도 않는다.
function streak(state, todayKey) {
  let k = dayStatus(state, todayKey) === 'full' ? todayKey : addDays(todayKey, -1);
  let n = 0;
  for (;;) {
    if (dayStatus(state, k) === 'full') n++;
    else if (!isRestDay(state, k)) break;
    k = addDays(k, -1);
  }
  return n;
}

// m: 1~12
function monthSummary(state, y, m) {
  const prefix = `${y}-${String(m).padStart(2, '0')}-`;
  const out = { full: 0, partial: 0 };
  Object.keys(state.days).filter(k => k.startsWith(prefix)).forEach(k => {
    const s = dayStatus(state, k);
    if (s === 'full' || s === 'partial') out[s]++;
  });
  return out;
}

// 지금까지 한 전체 개수
function totalReps(state) {
  let n = 0;
  Object.values(state.days).forEach(rec => Object.values(rec).forEach(sets => sets.forEach(r => { n += r; })));
  return n;
}

// 백업 파일 검사. 형식이 틀리면 throw → 기존 기록을 덮어쓰지 않는다.
function parseBackup(text) {
  const s = JSON.parse(text);
  const okSets = v => Array.isArray(v) && v.length <= SETS && v.every(r => Number.isInteger(r) && r >= 0);
  if (!s || typeof s !== 'object' || !s.start || !s.days || !Array.isArray(s.body)) throw new Error('운동 백업 파일이 아닙니다');
  migrate(s);
  if (!Array.isArray(s.plan.starts) || !s.plan.starts.every(k => /^\d{4}-\d{2}-\d{2}$/.test(k))) throw new Error('운동 계획 날짜가 잘못되었습니다');
  EXERCISES.forEach(e => {
    if (!Number.isInteger(s.start[e.id]) || s.start[e.id] < 1) throw new Error('시작 개수가 잘못되었습니다');
  });
  Object.entries(s.days).forEach(([k, rec]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || typeof rec !== 'object' || rec === null) throw new Error('날짜 기록이 잘못되었습니다');
    Object.values(rec).forEach(v => { if (!okSets(v)) throw new Error('세트 기록이 잘못되었습니다'); });
  });
  return s;
}

if (typeof module !== 'undefined') {
  module.exports = { EXERCISES, SETS, START_REPS, REST_SECONDS, PLAN_ON, PLAN_OFF, PLAN_START, newState, migrate, activeExercises, planDay, isRestDay, restartPlan, nextWorkDay, nextRestDay, localDateKey, isDone, targetFor, dayStatus, addDays, streak, monthSummary, totalReps, parseBackup };
}
