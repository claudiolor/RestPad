import { afterEach, describe, expect, it, vi } from 'vitest';
import { startHttpTestServer } from '../../../tests/helpers/httpTestServer';
import { executeHttpRequest } from './httpClient';

const servers: Array<() => Promise<void>> = [];
afterEach(async () => {
  while (servers.length) await servers.pop()?.();
});

describe('HTTP execution', () => {
  it('sends bodies and headers and returns JSON metadata', async () => {
    const handler = vi.fn((request, response, body) => {
      response.writeHead(201, { 'content-type': 'application/json', 'x-test': 'yes' });
      response.end(
        JSON.stringify({
          method: request.method,
          body,
          authorization: request.headers.authorization,
        }),
      );
    });
    const server = await startHttpTestServer(handler);
    servers.push(server.close);
    const result = await executeHttpRequest(
      {
        method: 'POST',
        url: new URL(`${server.url}/items?q=one`),
        headers: { Authorization: 'Bearer test' },
        body: '{"ok":true}',
      },
      new AbortController().signal,
    );
    expect(result).toMatchObject({ ok: true, status: 201, isJson: true, byteCount: 70 });
    if (result.ok)
      expect(JSON.parse(result.body)).toEqual({
        method: 'POST',
        body: '{"ok":true}',
        authorization: 'Bearer test',
      });
    expect(result.ok && result.durationMs >= 0).toBe(true);
  });

  it('follows redirects and reports text size/final URL', async () => {
    const server = await startHttpTestServer((request, response) => {
      if (request.url === '/start') {
        response.writeHead(302, { location: '/final' });
        response.end();
      } else {
        response.writeHead(200, { 'content-type': 'text/plain' });
        response.end('hello');
      }
    });
    servers.push(server.close);
    const result = await executeHttpRequest(
      { method: 'GET', url: new URL(`${server.url}/start`), headers: {} },
      new AbortController().signal,
    );
    expect(result).toMatchObject({
      ok: true,
      status: 200,
      body: 'hello',
      byteCount: 5,
      isJson: false,
      finalUrl: `${server.url}/final`,
    });
  });

  it('supports cancellation', async () => {
    const server = await startHttpTestServer(async (_request, response) => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      response.end('late');
    });
    servers.push(server.close);
    const abort = new AbortController();
    const pending = executeHttpRequest(
      { method: 'GET', url: new URL(server.url), headers: {} },
      abort.signal,
    );
    abort.abort();
    await expect(pending).resolves.toMatchObject({ ok: false, code: 'CANCELLED' });
  });

  it('returns transport failures without throwing', async () => {
    const abort = new AbortController();
    await expect(
      executeHttpRequest(
        { method: 'GET', url: new URL('http://127.0.0.1:1/unreachable'), headers: {} },
        abort.signal,
      ),
    ).resolves.toMatchObject({ ok: false, code: 'NETWORK_ERROR' });
  });
});
