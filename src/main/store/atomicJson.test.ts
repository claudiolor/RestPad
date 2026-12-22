import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CorruptStoreError, JsonDocument, writeJsonAtomic } from './atomicJson';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(tmpdir(), 'restclientui-atomic-'));
});
afterEach(async () => rm(directory, { recursive: true, force: true }));

describe('atomic JSON documents', () => {
  it('round trips values and leaves no temporary files', async () => {
    const filePath = path.join(directory, 'nested', 'value.json');
    await writeJsonAtomic(filePath, { hello: 'world', count: 2 });
    expect(JSON.parse(await readFile(filePath, 'utf8'))).toEqual({ hello: 'world', count: 2 });
    expect(await readdir(path.dirname(filePath))).toEqual(['value.json']);
  });

  it('uses defaults only for missing documents', async () => {
    const document = new JsonDocument(
      path.join(directory, 'items.json'),
      () => ['default'],
      (value) => value as string[],
    );
    expect(await document.read()).toEqual(['default']);
  });

  it('preserves a malformed document and reports it', async () => {
    const filePath = path.join(directory, 'broken.json');
    await writeFile(filePath, '{broken');
    const document = new JsonDocument(
      filePath,
      () => [],
      (value) => value,
    );
    await expect(document.read()).rejects.toBeInstanceOf(CorruptStoreError);
    expect(await readFile(filePath, 'utf8')).toBe('{broken');
  });
});
