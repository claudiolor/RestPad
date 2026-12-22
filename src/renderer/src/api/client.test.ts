// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RestClientApi } from '../../../shared/ipc';
import type { Environment } from '../../../shared/models';
import { cloneEnvironment } from './client';

const cloned: Environment = { id: 'copy', name: 'Local copy', variables: [] };

afterEach(() => {
  delete (window as Partial<Window>).restClient;
});

describe('cloneEnvironment bridge guard', () => {
  it('invokes an available environment clone API', async () => {
    const clone = vi.fn().mockResolvedValue(cloned);
    window.restClient = { cloneEnvironment: clone } as unknown as RestClientApi;
    await expect(cloneEnvironment('original')).resolves.toEqual(cloned);
    expect(clone).toHaveBeenCalledWith('original');
  });

  it('explains how to reload a stale preload bridge instead of invoking an undefined method', async () => {
    window.restClient = {} as RestClientApi;
    await expect(cloneEnvironment('original')).rejects.toThrow('Close and relaunch RestClientUI');
  });
});
