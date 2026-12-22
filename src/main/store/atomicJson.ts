import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';

export class CorruptStoreError extends Error {
  constructor(filePath: string, cause: unknown) {
    super(`The local data file is invalid: ${path.basename(filePath)}. It was left unchanged.`, {
      cause,
    });
    this.name = 'CorruptStoreError';
  }
}

export class JsonDocument<T> {
  constructor(
    readonly filePath: string,
    private readonly fallback: () => T,
    private readonly validate: (value: unknown) => T,
  ) {}

  async read(): Promise<T> {
    let source: string;
    try {
      source = await readFile(this.filePath, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return this.fallback();
      throw error;
    }

    try {
      return this.validate(JSON.parse(source));
    } catch (error) {
      throw new CorruptStoreError(this.filePath, error);
    }
  }

  async write(value: T): Promise<void> {
    this.validate(value);
    await writeJsonAtomic(this.filePath, value);
  }

  async update(mutator: (current: T) => T | Promise<T>): Promise<T> {
    const next = await mutator(await this.read());
    await this.write(next);
    return next;
  }
}

export async function writeJsonAtomic(filePath: string, value: unknown): Promise<void> {
  const directory = path.dirname(filePath);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  let handle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    handle = await open(temporaryPath, 'wx', 0o600);
    await handle.writeFile(`${JSON.stringify(value, null, 2)}\n`, 'utf8');
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(temporaryPath, filePath);
  } finally {
    if (handle) await handle.close();
    await rm(temporaryPath, { force: true });
  }
}
