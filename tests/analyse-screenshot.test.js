const test = require('node:test');
const assert = require('node:assert/strict');
const handler = require('../api/analyse-screenshot.js');

const KEY = 'test-key-value';
const image = Buffer.from('image').toString('base64');
let user = 0;

async function call({key = KEY, gemini, signedIn = true, body = {}, method = 'POST', id = 'user-' + user++} = {}) {
  const calls = [], logs = [], realFetch = global.fetch, realError = console.error, realLoad = process.loadEnvFile;
  process.env.GEMINI_API_KEY = key;
  process.loadEnvFile = () => { throw Error('no file'); };
  console.error = (...parts) => logs.push(parts.join(' '));
  global.fetch = async (url, options) => {
    calls.push({url, options});
    return url.includes('/auth/v1/user') ? new Response(JSON.stringify({id}), {status: signedIn ? 200 : 401}) : gemini();
  };
  const res = {headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; }};
  try {
    await handler({method, headers: {authorization: 'Bearer abc.def.ghi'}, body: {image, mimeType: 'image/jpeg', ...body}}, res);
  } finally {
    global.fetch = realFetch; console.error = realError; process.loadEnvFile = realLoad; delete process.env.GEMINI_API_KEY;
  }
  return {res, calls, logs};
}
const reply = (deadlines, finishReason = 'STOP') => () => new Response(JSON.stringify({candidates: [{finishReason, content: {parts: [{text: JSON.stringify({deadlines})}]}}]}));

test('returns the deadlines and sends the key only in the Gemini header', async () => {
  const {res, calls} = await call({gemini: reply([{title: 'Quiz'}])});
  assert.equal(res.code, 200);
  assert.deepEqual(res.data, {deadlines: [{title: 'Quiz'}]});
  assert.equal(calls[1].options.headers['x-goog-api-key'], KEY);
  assert.ok(!calls[1].url.includes(KEY) && !calls[1].options.body.includes(KEY) && !JSON.stringify(calls[0]).includes(KEY));
});

test('signed-out callers never reach Gemini', async () => {
  const {res, calls} = await call({signedIn: false});
  assert.equal(res.code, 401);
  assert.equal(calls.length, 1);
});

test('reports a missing key, bad method and bad input', async () => {
  assert.equal((await call({key: ''})).res.code, 503);
  assert.equal((await call({method: 'GET'})).res.code, 405);
  for (const body of [{image: ''}, {image: '<svg>'}, {mimeType: 'image/svg+xml'}, {noticeDate: '2027-13-01'}]) assert.equal((await call({body})).res.code, 400);
});

test('a Gemini error does not leak the key to the browser or the log', async () => {
  const {res, logs} = await call({gemini: () => new Response(JSON.stringify({error: {status: 'INVALID_ARGUMENT', message: 'Bad key ' + KEY}}), {status: 400})});
  assert.equal(res.code, 502);
  assert.ok(!JSON.stringify(res.data).includes(KEY) && !logs.join().includes(KEY));
});

test('a cut-off reply is an error, not a partial list', async () => {
  assert.equal((await call({gemini: reply([{title: 'Quiz'}], 'MAX_TOKENS')})).res.code, 502);
});

test('limits how fast one user can send screenshots', async () => {
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push((await call({id: 'busy', gemini: reply([])})).res.code);
  assert.deepEqual(codes, [...Array(10).fill(200), 429]);
});
