import { describe, expect, it } from 'vitest';
import type { Collection, FolderNode, RequestNode } from '../../shared/models';
import { effectiveAuth, findRequest, setParentAuth } from './collectionTree';

function fixture(): Collection {
  const request: RequestNode = {
    id: 'request',
    kind: 'request',
    name: 'Request',
    method: 'GET',
    url: '',
    query: [],
    headers: [],
    auth: { type: 'inherit' },
    body: { kind: 'none' },
  };
  return {
    id: 'collection',
    name: 'Collection',
    auth: { type: 'bearer', token: 'collection' },
    items: [
      {
        id: 'outer',
        kind: 'folder',
        name: 'Outer',
        auth: { type: 'basic', username: 'outer', password: 'parent' },
        items: [
          {
            id: 'inner',
            kind: 'folder',
            name: 'Inner',
            auth: { type: 'inherit' },
            items: [request],
          },
        ],
      },
      {
        id: 'sibling',
        kind: 'request',
        name: 'Sibling',
        method: 'POST',
        url: 'https://sibling.test',
        query: [],
        headers: [],
        auth: { type: 'none' },
        body: { kind: 'raw', content: 'unchanged', language: 'text' },
      },
    ],
  };
}

describe('parent auth persistence and resolution', () => {
  it('updates collection auth without changing requests or siblings', () => {
    const collection = fixture();
    const before = structuredClone(collection.items);
    setParentAuth(collection, null, { type: 'bearer', token: '{{token}}' });
    expect(collection.auth).toEqual({ type: 'bearer', token: '{{token}}' });
    expect(collection.items).toEqual(before);
    expect(() => setParentAuth(collection, null, { type: 'inherit' })).toThrow('cannot inherit');
  });

  it('updates a nested folder while preserving its sibling', () => {
    const collection = fixture();
    const sibling = structuredClone(collection.items[1]);
    setParentAuth(collection, 'inner', { type: 'bearer', token: 'inner' });
    expect(effectiveAuth(collection, findRequest(collection, 'request')!)).toEqual({
      type: 'bearer',
      token: 'inner',
    });
    expect(collection.items[1]).toEqual(sibling);
    expect(() => setParentAuth(collection, 'missing', { type: 'none' })).toThrow(
      'Folder not found',
    );
  });

  it('resolves request override, nearest folder, outer folder, collection, and no-auth defaults', () => {
    const collection = fixture();
    const request = (collection.items[0] as FolderNode).items[0] as FolderNode;
    const definition = findRequest(collection, 'request')!;
    expect(effectiveAuth(collection, definition)).toEqual({
      type: 'basic',
      username: 'outer',
      password: 'parent',
    });
    expect(effectiveAuth(collection, { ...definition, auth: { type: 'none' } })).toEqual({
      type: 'none',
    });
    request.auth = { type: 'none' };
    expect(effectiveAuth(collection, definition)).toEqual({ type: 'none' });
    request.auth = { type: 'inherit' };
    (collection.items[0] as Extract<Collection['items'][number], { kind: 'folder' }>).auth = {
      type: 'inherit',
    };
    expect(effectiveAuth(collection, definition)).toEqual({ type: 'bearer', token: 'collection' });
    collection.auth = { type: 'inherit' };
    expect(effectiveAuth(collection, definition)).toEqual({ type: 'none' });
  });
});
