import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { WorkspaceStore } from '../store/workspaceStore';
import { importPostmanEnvironment } from './postmanEnvironment';

const fixture = JSON.parse(
  await readFile(
    new URL('../../../tests/fixtures/postman/environment.json', import.meta.url),
    'utf8',
  ),
) as unknown;

describe('Postman environment import', () => {
  it('maps text variables and references and never persists exported secret plaintext', async () => {
    const { environment, warnings } = importPostmanEnvironment(fixture);
    expect(environment.variables[0]).toMatchObject({
      key: 'baseUrl',
      kind: 'text',
      value: 'http://localhost:3000',
    });
    expect(environment.variables[1]).toMatchObject({
      key: 'token',
      kind: 'secret',
      providerId: 'onepassword',
      reference: 'op://Development/API/token',
    });
    expect(environment.variables[2]).toMatchObject({
      key: 'oldSecret',
      kind: 'secret',
      reference: '',
    });
    expect(environment.variables[3]?.enabled).toBe(false);
    expect(warnings.join('\n')).toContain('plaintext was discarded');
    expect(JSON.stringify(environment)).not.toContain('DO_NOT_PERSIST');
    const directory = await mkdtemp(path.join(tmpdir(), 'restclientui-import-'));
    try {
      const store = new WorkspaceStore(directory);
      await store.environments.write([environment]);
      expect(await readFile(store.environments.filePath, 'utf8')).not.toContain('DO_NOT_PERSIST');
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  it('rejects malformed environments', () => {
    expect(() => importPostmanEnvironment({ values: 'wrong' })).toThrow('Postman environment');
  });
});
