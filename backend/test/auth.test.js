const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const redis = require('../src/redis');
const { requireAuth } = require('../src/middleware/auth');

const originalSecret = config.jwtSecret;
const originalGet = redis.get;
const originalSet = redis.set;

test.afterEach(() => {
  config.jwtSecret = originalSecret;
  redis.get = originalGet;
  redis.set = originalSet;
});

function requestFor(userId = 'deleted-account-test') {
  config.jwtSecret = 'auth-middleware-test-secret';
  return {
    headers: { authorization: 'Bearer ' + jwt.sign({ id: userId }, config.jwtSecret) },
  };
}

function runAuth(req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      body: null,
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; resolve({ res: this, nextCalled: false }); return this; },
    };
    requireAuth(req, res, () => resolve({ res, nextCalled: true }));
  });
}

test('deleted-account marker blocks an otherwise valid token', async () => {
  redis.get = async () => '1';
  const { res, nextCalled } = await runAuth(requestFor());
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.error, 'This account was deleted');
  assert.equal(nextCalled, false);
});

test('Redis lookup failure fails closed instead of authorizing a token', async () => {
  redis.get = async () => { throw new Error('Redis unavailable'); };
  const { res, nextCalled } = await runAuth(requestFor());
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.error, 'Authentication temporarily unavailable');
  assert.equal(nextCalled, false);
});

test('valid account proceeds when deletion marker is absent', async () => {
  redis.get = async () => null;
  let presence;
  redis.set = async (...args) => { presence = args; };
  const { nextCalled } = await runAuth(requestFor('active-account-test'));
  assert.equal(nextCalled, true);
  assert.deepEqual(presence, ['presence:active-account-test', '1', 'EX', 300]);
});
