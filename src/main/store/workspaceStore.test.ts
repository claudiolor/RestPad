import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDefaultEnvironment, defaultSettings } from '../../shared/models';
import { WorkspaceStore } from './workspaceStore';

let directory: string;
let store: WorkspaceStore;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'restclientui-store-'));
  store = new WorkspaceStore(directory);
});
afterEach(async () => rm(directory, { recursive: true, force: true }));

describe('WorkspaceStore', () => {
  it('loads independent defaults and round trips settings and environments', async () => {
    expect(await store.load()).toEqual({
      collections: [],
      environments: [],
      settings: defaultSettings(),
    });
    const environment = {
      ...createDefaultEnvironment('Development'),
      variables: [
        { id: 'one', key: 'host', kind: 'text' as const, value: 'localhost', enabled: true },
        {
          id: 'two',
          key: 'token',
          kind: 'secret' as const,
          providerId: 'onepassword',
          reference: 'op://Dev/API/token',
          enabled: true,
        },
      ],
    };
    await store.environments.write([environment]);
    await store.settings.write({
      ...defaultSettings(),
      activeEnvironmentId: environment.id,
      automaticBodyVersionLimit: 9,
      onePasswordAccount: 'Personal',
    });
    const workspace = await store.load();
    expect(workspace.environments).toEqual([environment]);
    expect(workspace.settings.automaticBodyVersionLimit).toBe(9);
    expect(workspace.settings.onePasswordAccount).toBe('Personal');
  });

  it('rejects a secret variable containing a plaintext value', async () => {
    await expect(
      store.environments.write([
        {
          id: 'bad',
          name: 'Bad',
          variables: [
            {
              id: 'secret',
              key: 'token',
              kind: 'secret',
              value: 'do-not-store',
              providerId: 'onepassword',
              reference: '',
              enabled: true,
            } as never,
          ],
        },
      ]),
    ).rejects.toThrow('plaintext');
    await expect(store.environments.read()).resolves.toEqual([]);
  });

  it('keeps a corrupt settings document recoverable and unchanged', async () => {
    await store.settings.write({ ...defaultSettings(), automaticBodyVersionLimit: 7 });
    await writeFile(store.settings.filePath, 'null');
    await expect(store.load()).rejects.toThrow('left unchanged');
    expect(await readFile(store.settings.filePath, 'utf8')).toBe('null');
  });

  it('serializes concurrent history updates', async () => {
    await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        store.locked('history:req', async () => {
          await store.history('req').update((versions) => [
            ...versions,
            {
              id: String(index),
              requestId: 'req',
              body: { kind: 'none' },
              createdAt: new Date(index).toISOString(),
              name: null,
            },
          ]);
        }),
      ),
    );
    expect(await store.history('req').read()).toHaveLength(20);
  });
});
