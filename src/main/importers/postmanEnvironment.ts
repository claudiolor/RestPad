import type { Environment, EnvironmentVariable } from '../../shared/models';
import { newId, ONE_PASSWORD_PROVIDER_ID } from '../../shared/models';
import { formatWarnings, record, stringValue, type ImportWarning } from './importTypes';

export function importPostmanEnvironment(source: unknown): {
  environment: Environment;
  warnings: string[];
} {
  const root = record(source);
  if (!root || typeof root.name !== 'string' || !Array.isArray(root.values)) {
    throw new Error('Expected a Postman environment JSON document.');
  }
  const warnings: ImportWarning[] = [];
  const variables = root.variables ?? root.values;
  if (!Array.isArray(variables)) throw new Error('Environment values must be an array.');
  const imported = variables.flatMap<EnvironmentVariable>((candidate) => {
    const value = record(candidate);
    if (!value || typeof value.key !== 'string') {
      warnings.push({ item: root.name as string, message: 'An unnamed variable was skipped.' });
      return [];
    }
    const common = { id: newId(), key: value.key, enabled: value.enabled !== false };
    const content = stringValue(value.value);
    if (value.type === 'secret') {
      const reference = content.startsWith('op://') ? content : '';
      if (!reference)
        warnings.push({
          item: value.key,
          message:
            'Secret plaintext was discarded; configure a 1Password op:// reference before sending.',
        });
      return [{ ...common, kind: 'secret', providerId: ONE_PASSWORD_PROVIDER_ID, reference }];
    }
    return [{ ...common, kind: 'text', value: content }];
  });
  return {
    environment: { id: newId(), name: root.name, variables: imported },
    warnings: formatWarnings(warnings),
  };
}
