import { performance } from 'node:perf_hooks';
import type { HttpFailure, HttpSuccess } from '../../shared/models';
import type { ResolvedRequest } from './resolveRequest';

export type HttpClientResult = HttpSuccess | HttpFailure;

export async function executeHttpRequest(
  request: ResolvedRequest,
  signal: AbortSignal,
): Promise<HttpClientResult> {
  const startedAt = performance.now();
  try {
    const response = await fetch(request.url, {
      method: request.method,
      headers: request.headers,
      ...(request.body === undefined ? {} : { body: request.body }),
      redirect: 'follow',
      signal,
    });
    const buffer = await response.arrayBuffer();
    const bytes = Buffer.from(buffer);
    const contentType = response.headers.get('content-type') ?? '';
    const body = bytes.toString('utf8');
    const headers = [...response.headers.entries()].map(([key, value]) => ({ key, value }));
    for (const cookie of response.headers.getSetCookie()) {
      if (
        !headers.some(
          (header) => header.key.toLowerCase() === 'set-cookie' && header.value === cookie,
        )
      )
        headers.push({ key: 'set-cookie', value: cookie });
    }
    return {
      ok: true,
      status: response.status,
      statusText: response.statusText,
      headers,
      body,
      isJson:
        /(?:application|text)\/(?:[\w.-]+\+)?json\b/i.test(contentType) ||
        /^[\s]*(?:\{|\[)/.test(body),
      durationMs: Math.round(performance.now() - startedAt),
      byteCount: bytes.byteLength,
      finalUrl: response.url,
    };
  } catch (error) {
    if (signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
      return { ok: false, code: 'CANCELLED', error: 'Request cancelled.' };
    }
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error: 'Network request failed. Check the destination and your connection.',
    };
  }
}
