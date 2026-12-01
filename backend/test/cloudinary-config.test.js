const test = require('node:test');
const assert = require('node:assert');
const cloudinary = require('../src/services/cloudinary');

const KEYS = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
function withEnv(env, fn) {
  const saved = {};
  for (const k of [...KEYS, 'NODE_ENV']) { saved[k] = process.env[k]; delete process.env[k]; }
  Object.assign(process.env, env);
  return Promise.resolve(fn()).finally(() => {
    for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
  });
}

test('reports which variables are missing without leaking values', () => withEnv({ CLOUDINARY_API_SECRET: 'topsecret' }, () => {
  assert.equal(cloudinary.isConfigured(), false);
  assert.deepEqual(cloudinary.missingVariables(), ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY']);
}));

test('production upload without credentials fails with 503 naming variables only', () => withEnv({ NODE_ENV: 'production', CLOUDINARY_API_SECRET: 'topsecret' }, async () => {
  await assert.rejects(
    () => cloudinary.uploadFile({ originalname: 'a.png', mimetype: 'image/png', buffer: Buffer.from('x') }),
    (e) => e.status === 503 && /CLOUDINARY_CLOUD_NAME/.test(e.message) && !/topsecret/.test(e.message),
  );
}));

test('all three variables set means configured', () => withEnv({ CLOUDINARY_CLOUD_NAME: 'c', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' }, () => {
  assert.equal(cloudinary.isConfigured(), true);
}));
