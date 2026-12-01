const test = require('node:test');
const assert = require('node:assert/strict');
const { User } = require('../src/db');
const { requireTerms } = require('../src/middleware/requireTerms');

const originalFindByPk = User.findByPk;

test.afterEach(() => {
  User.findByPk = originalFindByPk;
});

function runMiddleware() {
  return new Promise((resolve) => {
    const req = { user: { id: 'terms-test-user' } };
    const res = {};
    requireTerms(req, res, (error) => resolve(error || null));
  });
}

test('requires acceptance before protected publishing and messaging actions', async () => {
  User.findByPk = async () => ({ id: 'terms-test-user', termsAcceptedAt: null });
  const error = await runMiddleware();
  assert.equal(error?.status, 428);
  assert.equal(error?.code, 'TERMS_ACCEPTANCE_REQUIRED');
});

test('allows protected actions after Terms acceptance', async () => {
  User.findByPk = async () => ({ id: 'terms-test-user', termsAcceptedAt: new Date() });
  const error = await runMiddleware();
  assert.equal(error, null);
});

test('rejects protected actions when the account no longer exists', async () => {
  User.findByPk = async () => null;
  const error = await runMiddleware();
  assert.equal(error?.status, 401);
});
