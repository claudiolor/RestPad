import { describe, expect, it, vi } from 'vitest';
import type { Collection, Environment, RequestDefinition } from '../../shared/models';
import { SecretProviderRegistry } from '../secrets/registry';
import { resolveRequest } from './resolveRequest';

const request: RequestDefinition = {
  id: 'request',
  name: 'Test',
  method: 'POST',
  url: 'https://{{host}}/items?keep=yes&disabled=wrong',
  query: [
    { id: '1', key: 'keep', value: 'yes', enabled: true },
    { id: '2', key: 'disabled', value: 'wrong', enabled: false },
    { id: '3', key: 'secret', value: '{{token}}', enabled: true },
  ],
  headers: [{ id: 'h', key: 'X-Space', value: 'a b', enabled: true }],
  auth: { type: 'basic', username: 'me', password: '{{token}}' },
  body: { kind: 'raw', content: '{"token":"{{token}}"}', language: 'json' },
};
const collection: Collection = {
  id: 'collection',
  name: 'Test',
  items: [{ ...request, kind: 'request' }],
};
const environment: Environment = {
  id: 'env',
  name: 'Test',
  variables: [
    { id: 'host', key: 'host', kind: 'text', value: 'example.test', enabled: true },
    {
      id: 'token',
      key: 'token',
      kind: 'secret',
      providerId: 'test',
      reference: 'ref://token',
      enabled: true,
    },
  ],
};

function registry(): SecretProviderRegistry {
  const result = new SecretProviderRegistry();
  result.register({
    id: 'test',
    label: 'Test',
    isAvailable: vi.fn(),
    resolve: vi.fn().mockResolvedValue('s3cr3t'),
  });
  return result;
}

describe('request resolution', () => {
  it('composes URL params, headers, basic auth and body without duplicate query values', async () => {
    const resolved = await resolveRequest(collection, request, environment, registry());
    expect(resolved.url.href).toBe('https://example.test/items?keep=yes&secret=s3cr3t');
    expect(resolved.headers['Content-Type']).toBe('application/json');
    expect(resolved.headers.Authorization).toBe(
      `Basic ${Buffer.from('me:s3cr3t').toString('base64')}`,
    );
    expect(resolved.body).toBe('{"token":"s3cr3t"}');
  });

  it('applies bearer, header/query API keys and inherited auth', async () => {
    const bearer = {
      ...request,
      auth: { type: 'bearer' as const, token: '{{token}}' },
      body: { kind: 'none' as const },
    };
    expect(
      (await resolveRequest(collection, bearer, environment, registry())).headers.Authorization,
    ).toBe('Bearer s3cr3t');
    const headerKey = {
      ...request,
      auth: { type: 'apiKey' as const, key: 'X-Key', value: '{{token}}', in: 'header' as const },
      body: { kind: 'none' as const },
    };
    expect(
      (await resolveRequest(collection, headerKey, environment, registry())).headers['X-Key'],
    ).toBe('s3cr3t');
    const queryKey = {
      ...request,
      auth: { type: 'apiKey' as const, key: 'api_key', value: '{{token}}', in: 'query' as const },
      body: { kind: 'none' as const },
    };
    expect(
      (await resolveRequest(collection, queryKey, environment, registry())).url.searchParams.get(
        'api_key',
      ),
    ).toBe('s3cr3t');
    const inheritedCollection = {
      ...collection,
      auth: { type: 'bearer' as const, token: '{{token}}' },
    };
    const inherited = {
      ...request,
      auth: { type: 'inherit' as const },
      body: { kind: 'none' as const },
    };
    expect(
      (await resolveRequest(inheritedCollection, inherited, environment, registry())).headers
        .Authorization,
    ).toBe('Bearer s3cr3t');
  });

  it('builds URL-encoded and multipart bodies', async () => {
    const base = {
      ...request,
      auth: { type: 'none' as const },
      body: {
        kind: 'urlencoded' as const,
        entries: [{ id: '1', key: 'token', value: '{{token}}', enabled: true }],
      },
    };
    expect((await resolveRequest(collection, base, environment, registry())).body?.toString()).toBe(
      'token=s3cr3t',
    );
    const multipart = {
      ...base,
      body: {
        kind: 'formData' as const,
        entries: [{ id: '1', key: 'token', value: '{{token}}', enabled: true }],
      },
    };
    const form = (await resolveRequest(collection, multipart, environment, registry()))
      .body as FormData;
    expect(form.get('token')).toBe('s3cr3t');
  });

  it('removes JSON comments before interpolation and sends strict JSON', async () => {
    const commented = {
      ...request,
      body: {
        kind: 'raw' as const,
        language: 'json' as const,
        content: '{"token":"{{token}}" /* {{missingSecret}} */}',
      },
    };
    const resolved = await resolveRequest(collection, commented, environment, registry());
    expect(JSON.parse(resolved.body as string)).toEqual({ token: 's3cr3t' });
    await expect(
      resolveRequest(
        collection,
        { ...request, body: { kind: 'raw', language: 'json', content: '{"broken": {{token}},}' } },
        environment,
        registry(),
      ),
    ).rejects.toThrow('invalid after removing comments');
  });

  it('rejects unsupported final protocols', async () => {
    const insecure = { ...request, url: 'file://{{host}}/secret' };
    await expect(resolveRequest(collection, insecure, environment, registry())).rejects.toThrow(
      'Only HTTP and HTTPS',
    );
  });
});
