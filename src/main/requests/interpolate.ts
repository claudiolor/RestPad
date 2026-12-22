import type { Environment } from '../../shared/models';
import type { SecretProviderRegistry } from '../secrets/registry';
import { SecretResolutionError } from '../secrets/types';

export class MissingVariableError extends Error {
  constructor(readonly variableName: string) {
    super(`Environment variable “${variableName}” is missing or disabled.`);
    this.name = 'MissingVariableError';
  }
}

export type VariableResolver = (name: string) => Promise<string>;

export async function interpolate(template: string, resolve: VariableResolver): Promise<string> {
  const pattern = /\{\{\s*([^{}]+?)\s*\}\}/g;
  const matches = [...template.matchAll(pattern)];
  const values = new Map<string, string>();
  for (const match of matches) {
    const name = match[1]?.trim() ?? '';
    if (!name || values.has(name)) continue;
    values.set(name, await resolve(name));
  }
  return template.replace(pattern, (_placeholder, name: string) => values.get(name.trim()) ?? '');
}

export function environmentResolver(
  environment: Environment | null,
  registry: SecretProviderRegistry,
): VariableResolver {
  const cache = new Map<string, Promise<string>>();
  return (name) => {
    const existing = cache.get(name);
    if (existing) return existing;
    const resolution = (async () => {
      const variable = environment?.variables.find(
        (candidate) => candidate.key === name && candidate.enabled,
      );
      if (!variable) throw new MissingVariableError(name);
      if (variable.kind === 'text') return variable.value;
      if (!variable.reference)
        throw new SecretResolutionError(`Secret variable “${name}” needs an op:// reference.`);
      return registry.get(variable.providerId).resolve(variable.reference);
    })();
    cache.set(name, resolution);
    return resolution;
  };
}
