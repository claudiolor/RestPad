// @vitest-environment jsdom
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BodyVersion, RequestDefinition, RestClientApi, WorkspaceSnapshot } from './testTypes';
import { useWorkspace } from './useWorkspace';

const request: RequestDefinition = {
  id: 'request',
  name: 'Users',
  method: 'POST',
  url: 'https://{{host}}/users',
  query: [],
  headers: [],
  auth: { type: 'none' },
  body: { kind: 'raw', content: '{"one":1}', language: 'json' },
};
const snapshot: WorkspaceSnapshot = {
  collections: [{ id: 'collection', name: 'API', items: [{ ...request, kind: 'request' }] }],
  environments: [
    { id: 'env-one', name: 'One', variables: [] },
    { id: 'env-two', name: 'Two', variables: [] },
  ],
  settings: {
    activeEnvironmentId: 'env-one',
    automaticBodyVersionLimit: 5,
    onePasswordAccount: '',
  },
};

function apiMock() {
  return {
    getWorkspace: vi.fn().mockResolvedValue(structuredClone(snapshot)),
    listBodyVersions: vi.fn().mockResolvedValue([]),
    saveRequest: vi.fn().mockImplementation(
      async (_collection, data) =>
        ({
          id: 'version',
          requestId: data.id,
          body: data.body,
          createdAt: new Date().toISOString(),
          name: null,
        }) satisfies BodyVersion,
    ),
  } as unknown as RestClientApi;
}

afterEach(() => {
  delete (window as Partial<Window>).restClient;
});

describe('useWorkspace drafts', () => {
  it('keeps unsaved body changes across environment/workspace refresh and saves explicitly', async () => {
    const api = apiMock();
    window.restClient = api;
    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.workspace).not.toBeNull());
    act(() => result.current.selectRequest('request'));
    await waitFor(() => expect(result.current.request?.id).toBe('request'));
    expect(result.current.dirty).toBe(false);
    act(() =>
      result.current.updateRequest({
        ...request,
        body: { kind: 'raw', content: '{"draft":true}', language: 'json' },
      }),
    );
    expect(result.current.dirty).toBe(true);
    await act(async () => result.current.refresh());
    expect(result.current.request?.body).toEqual({
      kind: 'raw',
      content: '{"draft":true}',
      language: 'json',
    });
    expect(result.current.dirty).toBe(true);
    await act(async () => {
      await result.current.saveSelected();
    });
    expect(api.saveRequest).toHaveBeenCalledWith(
      'collection',
      expect.objectContaining({
        body: { kind: 'raw', content: '{"draft":true}', language: 'json' },
      }),
    );
    expect(result.current.dirty).toBe(false);
  });

  it('restores every request field from the original draft without saving', async () => {
    const api = apiMock();
    window.restClient = api;
    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.workspace).not.toBeNull());
    act(() => result.current.selectRequest('request'));
    await waitFor(() => expect(result.current.request?.id).toBe('request'));
    act(() =>
      result.current.updateRequest({
        ...request,
        method: 'PUT',
        url: 'https://changed.test',
        body: { kind: 'raw', content: '{"discarded":true}', language: 'json' },
      }),
    );
    expect(result.current.dirty).toBe(true);
    act(() => result.current.discardSelected());
    expect(result.current.request).toEqual(request);
    expect(result.current.dirty).toBe(false);
    expect(api.saveRequest).not.toHaveBeenCalled();
  });

  it('creates named versions from the supplied current body and refreshes history', async () => {
    const api = apiMock();
    api.createNamedBodyVersion = vi.fn().mockResolvedValue({
      id: 'named',
      requestId: 'request',
      body: request.body,
      createdAt: '',
      name: 'Baseline',
    });
    window.restClient = api;
    const { result } = renderHook(() => useWorkspace());
    await waitFor(() => expect(result.current.workspace).not.toBeNull());
    act(() => result.current.selectRequest('request'));
    await waitFor(() => expect(result.current.request).not.toBeNull());
    await act(async () => {
      await result.current.createNamedVersion('Baseline', request.body);
    });
    expect(api.createNamedBodyVersion).toHaveBeenCalledWith('request', 'Baseline', request.body);
    expect(api.listBodyVersions).toHaveBeenCalledWith('request');
  });
});
