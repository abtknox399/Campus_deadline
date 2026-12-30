const test = require('node:test');
const assert = require('node:assert/strict');
const schedule = require('../schedule.js');

const today = '2027-01-04'; // a Monday
const raw = extra => ({title: 'Lab report', kind: 'single', category: 'Assignment', course: '', venue: '', startDate: '', endDate: '', startTime: '', endTime: '', yearStated: true, evidence: '', unclear: '', ...extra});
const recurring = (rule, extra) => schedule.candidate(raw({kind: 'recurring', recurrence: {interval: 1, weekdays: [], untilDate: '', count: 0, exceptDates: [], ...rule}, ...extra}), today, '');

test('single date with a time', () => {
  const c = schedule.candidate(raw({startDate: '2027-01-09', startTime: '17:00'}), today, '');
  assert.deepEqual([c.date, c.time, c.startDate, c.triage], ['2027-01-09', '17:00', '', 'ready']);
});

test('week-long range keeps both ends and is due on the last day', () => {
  const c = schedule.candidate(raw({kind: 'range', startDate: '2027-01-05', endDate: '2027-01-11', startTime: '09:00', endTime: '23:59'}), today, '');
  assert.deepEqual([c.startDate, c.startTime, c.date, c.time, c.triage], ['2027-01-05', '09:00', '2027-01-11', '23:59', 'ready']);
  assert.ok(schedule.covers(c, '2027-01-05') && schedule.covers(c, '2027-01-08') && schedule.covers(c, '2027-01-11'));
  assert.ok(!schedule.covers(c, '2027-01-04') && !schedule.covers(c, '2027-01-12'));
});

test('ranges that are reversed or missing an end need review', () => {
  assert.equal(schedule.candidate(raw({kind: 'range', startDate: '2027-01-11', endDate: '2027-01-05'}), today, '').triage, 'needs-review');
  assert.equal(schedule.candidate(raw({kind: 'range', startDate: '2027-01-11'}), today, '').triage, 'needs-review');
});

test('weekly until a date, skipping an exception', () => {
  const c = recurring({frequency: 'weekly', weekdays: ['FR'], untilDate: '2027-02-05', exceptDates: ['2027-01-22']});
  assert.deepEqual(c.dates, ['2027-01-08', '2027-01-15', '2027-01-29', '2027-02-05']);
  assert.equal(c.triage, 'ready');
});

test('alternate weeks on two days, limited by count', () => {
  assert.deepEqual(recurring({frequency: 'weekly', interval: 2, weekdays: ['MO', 'TH'], count: 4}, {startDate: '2027-01-07'}).dates, ['2027-01-07', '2027-01-18', '2027-01-21', '2027-02-01']);
});

test('daily until a date', () => {
  assert.equal(recurring({frequency: 'daily', untilDate: '2027-01-20'}).dates.length, 17);
});

test('monthly on the 31st uses the last day of short months', () => {
  assert.deepEqual(recurring({frequency: 'monthly', count: 3}, {startDate: '2027-01-31'}).dates, ['2027-01-31', '2027-02-28', '2027-03-31']);
});

test('open-ended series are capped and say so', () => {
  const c = recurring({frequency: 'weekly', weekdays: ['FR']});
  assert.equal(c.dates.length, 12);
  assert.match(c.assumptions.join(' '), /No end date/);
});

test('dates already past are dropped but still use up the count', () => {
  const c = recurring({frequency: 'weekly', weekdays: ['MO'], count: 4}, {startDate: '2026-12-21'});
  assert.deepEqual(c.dates, ['2027-01-04', '2027-01-11']);
  assert.match(c.assumptions.join(' '), /2 earlier dates/);
});

test('a finished series and an unreadable rule need review', () => {
  assert.equal(recurring({frequency: 'weekly', count: 2}, {startDate: '2026-11-02'}).triage, 'needs-review');
  assert.equal(recurring({frequency: 'hourly'}).triage, 'needs-review');
});

test('unusable model output never becomes ready', () => {
  for (const value of [null, {}, raw({startDate: '2027-02-30'}), raw({unclear: 'Smudged date', startDate: '2027-01-09'})]) assert.equal(schedule.candidate(value, today, '').triage, 'needs-review');
});

test('correcting the first date moves a weekly series', () => {
  const c = recurring({frequency: 'weekly', weekdays: ['FR'], count: 3});
  assert.deepEqual(schedule.reschedule(c.recurrence, '2027-01-06', '2027-01-20', today).dates, ['2027-01-06', '2027-01-13', '2027-01-20']);
});
