const test = require('node:test');
const assert = require('node:assert/strict');
const { configStatus } = require('../src/services/cloudinary');

test('reports missing and placeholder Cloudinary settings without exposing values', () => {
  const status = configStatus({
    CLOUDINARY_CLOUD_NAME: 'example-cloud',
    CLOUDINARY_API_KEY: 'your_api_key',
    CLOUDINARY_API_SECRET: '',
  });
  assert.equal(status.configured, false);
  assert.deepEqual(status.missing, ['CLOUDINARY_API_SECRET']);
  assert.deepEqual(status.placeholders, ['CLOUDINARY_API_KEY']);
  assert.equal(JSON.stringify(status).includes('your_api_key'), false);
});

test('accepts complete non-placeholder Cloudinary settings', () => {
  const status = configStatus({
    CLOUDINARY_CLOUD_NAME: 'itribe-media',
    CLOUDINARY_API_KEY: '123456789012345',
    CLOUDINARY_API_SECRET: 'a-real-looking-secret-value',
  });
  assert.equal(status.configured, true);
  assert.deepEqual(status.missing, []);
  assert.deepEqual(status.placeholders, []);
});
