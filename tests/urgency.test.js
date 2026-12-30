const test = require('node:test');
const assert = require('node:assert/strict');
const {describe} = require('../urgency.js');

const today = '2026-12-30';
const words = (t, overdue = false) => describe(t, today, overdue).text;

test('upcoming deadlines say how long is left, across the year end', () => {
  assert.equal(words({date: '2026-12-30'}), 'Due today');
  assert.equal(words({date: '2026-12-31'}), 'Due tomorrow');
  assert.equal(words({date: '2027-01-04'}), 'Due in 5 days');
});

test('missed deadlines say how late they are', () => {
  assert.equal(words({date: '2026-12-29'}, true), '1 day overdue');
  assert.equal(words({date: '2026-12-20'}, true), '10 days overdue');
  assert.equal(words({date: '2026-12-30', time: '09:00'}, true), 'Overdue since 09:00');
});

test('a range that has not opened counts to its start, then to its end', () => {
  assert.equal(words({startDate: '2026-12-31', date: '2027-01-06'}), 'Opens tomorrow');
  assert.equal(words({startDate: '2026-12-28', date: '2027-01-06'}), 'Due in 7 days');
});

test('finished and undated items', () => {
  assert.equal(words({date: '2026-12-01', completed: true}), 'Completed');
  assert.equal(words({date: ''}), 'Needs a date');
});
