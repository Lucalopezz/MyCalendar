import assert from 'node:assert/strict';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, it } from 'node:test';
import { Router } from '../../http/router.js';

describe('Integration — HTTP Router', () => {
  it('matches HTTP methods, extracts URL-decoded route params and returns false on miss', async () => {
    const router = new Router();
    let capturedParams: Record<string, string> = {};
    let capturedMethod = '';

    router.get('/api/items/:id', ({ params, req }) => {
      capturedParams = params;
      capturedMethod = req.method || '';
    });
    router.patch('/api/folders/:folderId/items/:itemId', ({ params, req }) => {
      capturedParams = params;
      capturedMethod = req.method || '';
    });

    const dummyRes = {} as ServerResponse;

    const matchedGet = await router.dispatch(
      { method: 'GET' } as IncomingMessage,
      dummyRes,
      new URL('http://localhost/api/items/abc%20123')
    );
    assert.equal(matchedGet, true);
    assert.equal(capturedMethod, 'GET');
    assert.deepEqual(capturedParams, { id: 'abc 123' });

    const matchedPatch = await router.dispatch(
      { method: 'PATCH' } as IncomingMessage,
      dummyRes,
      new URL('http://localhost/api/folders/wf_1/items/wp_2')
    );
    assert.equal(matchedPatch, true);
    assert.equal(capturedMethod, 'PATCH');
    assert.deepEqual(capturedParams, { folderId: 'wf_1', itemId: 'wp_2' });

    const wrongMethod = await router.dispatch(
      { method: 'DELETE' } as IncomingMessage,
      dummyRes,
      new URL('http://localhost/api/items/abc')
    );
    assert.equal(wrongMethod, false);

    const unknownPath = await router.dispatch(
      { method: 'GET' } as IncomingMessage,
      dummyRes,
      new URL('http://localhost/api/nao-existe')
    );
    assert.equal(unknownPath, false);
  });
});
