const test = require('node:test');
const assert = require('node:assert/strict');
const { configStatus } = require('../src/services/cloudinary');

test('configStatus reports missing and placeholder variables by name only', () => {
  const s = configStatus({ CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'your_api_key' });
  assert.equal(s.configured, false);
  assert.deepEqual(s.missing, ['CLOUDINARY_API_SECRET']);
  assert.deepEqual(s.placeholders, ['CLOUDINARY_API_KEY']);
});
test('configStatus accepts three real-looking values', () => {
  assert.equal(configStatus({ CLOUDINARY_CLOUD_NAME: 'abc', CLOUDINARY_API_KEY: '123456789012345', CLOUDINARY_API_SECRET: 'k3J-x_9s' }).configured, true);
});
