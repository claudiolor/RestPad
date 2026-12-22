import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import type { RequestNode } from '../../shared/models';
import { importPostmanCollection } from './postmanCollection';

const fixture = JSON.parse(
  await readFile(
    new URL('../../../tests/fixtures/postman/collection-v2.1.json', import.meta.url),
    'utf8',
  ),
) as unknown;

describe('Postman collection import', () => {
  it('maps v2.1 folders, URL fields, auth and bodies without executing scripts', () => {
    const { collection, warnings } = importPostmanCollection(fixture);
    expect(collection.name).toBe('Example API');
    expect(collection.auth).toEqual({ type: 'bearer', token: '{{token}}' });
    const folder = collection.items[0];
    expect(folder?.kind).toBe('folder');
    if (folder?.kind !== 'folder') throw new Error('Missing folder');
    const [create, login, upload, unsupported] = folder.items as RequestNode[];
    expect(create?.query).toHaveLength(2);
    expect(create?.query[1]?.enabled).toBe(false);
    expect(create?.headers[1]?.enabled).toBe(false);
    expect(create?.body).toEqual({ kind: 'raw', content: '{"name":"{{name}}"}', language: 'json' });
    expect(login?.auth).toEqual({ type: 'basic', username: 'me', password: '{{password}}' });
    expect(login?.body.kind).toBe('urlencoded');
    expect(upload?.auth).toEqual({ type: 'apiKey', key: 'X-Key', value: '{{key}}', in: 'header' });
    expect(upload?.body.kind).toBe('formData');
    expect(unsupported?.method).toBe('GET');
    expect(unsupported?.auth).toEqual({ type: 'none' });
    expect(JSON.stringify(create)).not.toContain('must not execute');
    expect(warnings.join('\n')).toMatch(/scripts were ignored/);
    expect(warnings.join('\n')).toMatch(/Unsupported auth/);
    expect(warnings.join('\n')).toMatch(/File form field/);
  });

  it('supports v2.0 and string URLs while assigning fresh stable IDs', () => {
    const source = {
      info: {
        name: 'V2',
        schema: 'https://schema.getpostman.com/json/collection/v2.0.0/collection.json',
      },
      item: [
        { id: 'duplicate', name: 'One', request: { url: 'https://example.test' } },
        { id: 'duplicate', name: 'Two', request: { url: 'https://example.test' } },
      ],
    };
    const { collection } = importPostmanCollection(source);
    const ids = collection.items.map((item) => item.id);
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids).not.toContain('duplicate');
  });

  it('rejects unrelated JSON without producing a partial import', () => {
    expect(() => importPostmanCollection({ name: 'not a collection' })).toThrow(
      'Postman Collection',
    );
  });
});
