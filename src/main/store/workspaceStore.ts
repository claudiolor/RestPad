import path from 'node:path';
import type {
  AppSettings,
  BodyVersion,
  Collection,
  Environment,
  WorkspaceSnapshot,
} from '../../shared/models';
import { defaultSettings } from '../../shared/models';
import { JsonDocument } from './atomicJson';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function requireArray<T>(value: unknown, label: string): T[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array.`);
  return value as T[];
}

function validateCollections(value: unknown): Collection[] {
  return requireArray<Collection>(value, 'Collections').map((collection) => {
    if (
      !isRecord(collection) ||
      typeof collection.id !== 'string' ||
      typeof collection.name !== 'string' ||
      !Array.isArray(collection.items)
    ) {
      throw new Error('Invalid collection.');
    }
    return collection;
  });
}

function validateEnvironments(value: unknown): Environment[] {
  return requireArray<Environment>(value, 'Environments').map((environment) => {
    if (
      !isRecord(environment) ||
      typeof environment.id !== 'string' ||
      typeof environment.name !== 'string' ||
      !Array.isArray(environment.variables)
    ) {
      throw new Error('Invalid environment.');
    }
    for (const variable of environment.variables as unknown[]) {
      if (
        !isRecord(variable) ||
        typeof variable.key !== 'string' ||
        (variable.kind !== 'text' && variable.kind !== 'secret')
      ) {
        throw new Error('Invalid environment variable.');
      }
      if (variable.kind === 'secret' && 'value' in variable)
        throw new Error('Secret variables cannot contain plaintext values.');
    }
    return environment;
  });
}

function validateSettings(value: unknown): AppSettings {
  if (!isRecord(value) || !Number.isInteger(value.automaticBodyVersionLimit))
    throw new Error('Invalid settings.');
  const limit = value.automaticBodyVersionLimit as number;
  if (limit < 0 || limit > 100) throw new Error('Invalid body version limit.');
  if (value.activeEnvironmentId !== null && typeof value.activeEnvironmentId !== 'string')
    throw new Error('Invalid active environment.');
  if (typeof value.onePasswordAccount !== 'string') throw new Error('Invalid 1Password account.');
  return {
    activeEnvironmentId: value.activeEnvironmentId as string | null,
    automaticBodyVersionLimit: limit,
    onePasswordAccount: value.onePasswordAccount,
  };
}

function validateVersions(value: unknown): BodyVersion[] {
  return requireArray<BodyVersion>(value, 'Body versions').map((version) => {
    if (
      !isRecord(version) ||
      typeof version.id !== 'string' ||
      typeof version.requestId !== 'string' ||
      typeof version.createdAt !== 'string' ||
      !isRecord(version.body)
    ) {
      throw new Error('Invalid body version.');
    }
    if (version.name !== null && typeof version.name !== 'string')
      throw new Error('Invalid version name.');
    return version;
  });
}

export class WorkspaceStore {
  readonly collections: JsonDocument<Collection[]>;
  readonly environments: JsonDocument<Environment[]>;
  readonly settings: JsonDocument<AppSettings>;
  private readonly locks = new Map<string, Promise<void>>();

  constructor(readonly dataDirectory: string) {
    this.collections = new JsonDocument(
      path.join(dataDirectory, 'collections.json'),
      () => [],
      validateCollections,
    );
    this.environments = new JsonDocument(
      path.join(dataDirectory, 'environments.json'),
      () => [],
      validateEnvironments,
    );
    this.settings = new JsonDocument(
      path.join(dataDirectory, 'settings.json'),
      defaultSettings,
      validateSettings,
    );
  }

  history(requestId: string): JsonDocument<BodyVersion[]> {
    if (!/^[\w-]+$/.test(requestId)) throw new Error('Invalid request ID.');
    return new JsonDocument(
      path.join(this.dataDirectory, 'history', `${requestId}.json`),
      () => [],
      validateVersions,
    );
  }

  async load(): Promise<WorkspaceSnapshot> {
    const [collections, environments, settings] = await Promise.all([
      this.collections.read(),
      this.environments.read(),
      this.settings.read(),
    ]);
    return { collections, environments, settings };
  }

  async locked<T>(key: string, operation: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    const run = previous.catch(() => undefined).then(operation);
    const tail = run.then(
      () => undefined,
      () => undefined,
    );
    this.locks.set(key, tail);
    try {
      return await run;
    } finally {
      if (this.locks.get(key) === tail) this.locks.delete(key);
    }
  }
}
