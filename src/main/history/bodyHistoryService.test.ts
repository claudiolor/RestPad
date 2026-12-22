import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultSettings } from '../../shared/models';
import { WorkspaceStore } from '../store/workspaceStore';
import { BodyHistoryService } from './bodyHistoryService';

let directory: string;
let store: WorkspaceStore;
let history: BodyHistoryService;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'restclientui-history-'));
  store = new WorkspaceStore(directory);
  let tick = 0;
  history = new BodyHistoryService(store, () => new Date(Date.UTC(2026, 0, 1, 0, 0, tick++)));
});
afterEach(async () => rm(directory, { recursive: true, force: true }));

describe('BodyHistoryService', () => {
  it('keeps the newest five automatic complete-body snapshots', async () => {
    for (let index = 1; index <= 7; index++)
      await history.recordAutomatic('request', {
        kind: 'raw',
        content: String(index),
        language: 'json',
      });
    const versions = await history.list('request');
    expect(versions).toHaveLength(5);
    expect(
      versions.map((version) => (version.body.kind === 'raw' ? version.body.content : '')),
    ).toEqual(['7', '6', '5', '4', '3']);
    expect(versions[0]?.createdAt).toBe('2026-01-01T00:00:06.000Z');
  });

  it('retains named versions independently and applies custom limits on later automatic saves', async () => {
    await history.recordAutomatic('request', { kind: 'raw', content: 'one', language: 'text' });
    const named = await history.createNamed('request', 'Baseline', {
      kind: 'raw',
      content: 'named',
      language: 'json',
    });
    await history.recordAutomatic('request', { kind: 'none' });
    await store.settings.write({ ...defaultSettings(), automaticBodyVersionLimit: 1 });
    await history.recordAutomatic('request', { kind: 'urlencoded', entries: [] });
    const versions = await history.list('request');
    expect(versions).toHaveLength(2);
    expect(versions.find((version) => version.id === named.id)?.body).toEqual({
      kind: 'raw',
      content: 'named',
      language: 'json',
    });
    expect(versions.filter((version) => version.name === null)).toHaveLength(1);
    expect(named.name).toBe('Baseline');
  });

  it('supports a zero automatic limit without deleting named history', async () => {
    await store.settings.write({ ...defaultSettings(), automaticBodyVersionLimit: 0 });
    await history.createNamed('request', 'Keep', { kind: 'none' });
    await history.recordAutomatic('request', { kind: 'none' });
    expect(await history.list('request')).toHaveLength(1);
  });

  it('renames only named versions and restores body data without mutating snapshots', async () => {
    const named = await history.createNamed('request', 'Before', {
      kind: 'raw',
      content: 'original',
      language: 'json',
    });
    const restored = structuredClone(
      named.body.kind === 'raw'
        ? named.body
        : { kind: 'raw' as const, content: '', language: 'json' as const },
    );
    if (restored.kind === 'raw') restored.content = 'draft';
    await history.rename('request', named.id, 'After');
    const stored = (await history.list('request'))[0];
    expect(stored?.name).toBe('After');
    expect(stored?.body).toEqual({ kind: 'raw', content: 'original', language: 'json' });
    expect(restored).toEqual({ kind: 'raw', content: 'draft', language: 'json' });
    await expect(history.createNamed('request', ' ', { kind: 'none' })).rejects.toThrow('name');
  });

  it('deletes snapshots and cleans up request history', async () => {
    const version = await history.createNamed('request', 'Delete me', { kind: 'none' });
    await history.delete('request', version.id);
    expect(await history.list('request')).toEqual([]);
    await history.createNamed('request', 'Other', { kind: 'none' });
    await history.deleteRequestHistory('request');
    await expect(access(store.history('request').filePath)).rejects.toMatchObject({
      code: 'ENOENT',
    });
    await expect(history.delete('request', 'absent')).rejects.toThrow('not found');
  });

  it('serializes concurrent automatic saves and surfaces corrupt history without overwriting it', async () => {
    await Promise.all(
      Array.from({ length: 12 }, (_, index) =>
        history.recordAutomatic('request', {
          kind: 'raw',
          content: String(index),
          language: 'text',
        }),
      ),
    );
    expect(await history.list('request')).toHaveLength(5);
    const other = store.history('other');
    await writeFile(other.filePath, '{broken', { flag: 'wx' }).catch(
      async (error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
        await history.createNamed('other', 'temporary', { kind: 'none' });
        await writeFile(other.filePath, '{broken');
      },
    );
    await expect(history.list('other')).rejects.toThrow('left unchanged');
  });
});
