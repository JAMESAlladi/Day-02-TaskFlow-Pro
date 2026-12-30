import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getNetworkErrorMessage,
  getHttpErrorMessage
} from '../src/utils/apiErrors.js';

test('handles bad request', () => {
  assert.match(getHttpErrorMessage(400), /Invalid request/);
});

test('handles expired session', () => {
  assert.match(getHttpErrorMessage(401), /session has expired/);
});

test('handles forbidden access', () => {
  assert.match(getHttpErrorMessage(403), /permission/);
});

test('handles missing resource', () => {
  assert.match(getHttpErrorMessage(404), /not found/);
});

test('handles rate limiting', () => {
  assert.match(getHttpErrorMessage(429), /Too many requests/);
});

test('handles internal server errors', () => {
  assert.match(getHttpErrorMessage(500), /server error/);
});

test('handles unavailable server', () => {
  assert.match(getHttpErrorMessage(503), /unavailable/);
});

test('handles unknown HTTP errors', () => {
  assert.match(getHttpErrorMessage(418), /unexpected error/);
});

test('handles network failure', () => {
  assert.match(
    getNetworkErrorMessage(new TypeError('Failed to fetch')),
    /Unable to connect/
  );
});

test('handles request timeout', () => {
  const error = new Error('Aborted');
  error.name = 'AbortError';

  assert.match(getNetworkErrorMessage(error), /timed out/);
});

test('handles unexpected errors', () => {
  assert.match(
    getNetworkErrorMessage(new Error('Unknown')),
    /Something went wrong/
  );
});
