import test from 'node:test';
import assert from 'node:assert/strict';

import {
  fetchWithTimeout
} from '../src/utils/apiRequest.js';

test('returns a successful response', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    return new Response('Success', { status: 200 });
  });

  const response = await fetchWithTimeout('/api/test/');

  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'Success');
});

test('cancels a request when timeout is reached', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    return new Promise((resolve, reject) => {
      options.signal.addEventListener('abort', () => {
        reject(options.signal.reason);
      }, { once: true });
    });
  });

  await assert.rejects(
    fetchWithTimeout('/api/test/', {}, 50),
    { name: 'AbortError' }
  );
});

test('propagates network errors', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Failed to fetch');
  });

  await assert.rejects(
    fetchWithTimeout('/api/test/'),
    TypeError
  );
});
