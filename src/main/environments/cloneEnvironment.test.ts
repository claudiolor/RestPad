import { describe, expect, it } from 'vitest';
import type { Environment } from '../../shared/models';
import { cloneEnvironment } from './cloneEnvironment';

describe('cloneEnvironment', () => {
  it('copies an environment with new collection and variable IDs without resolving secrets', () => {
    const original: Environment = {
      id: 'original',
      name: 'Development',
      variables: [
        { id: 'host', key: 'host', kind: 'text', value: 'localhost:3000', enabled: true },
        {
          id: 'token',
          key: 'token',
          kind: 'secret',
          providerId: 'onepassword',
          reference: 'op://Dev/API/token',
          enabled: false,
        },
      ],
    };
    const before = structuredClone(original);
    const clone = cloneEnvironment(original);
    expect(original).toEqual(before);
    expect(clone.id).not.toBe(original.id);
    expect(clone.name).toBe('Development copy');
    expect(clone.variables).toHaveLength(2);
    original.variables.forEach((variable, index) => {
      const duplicated = clone.variables[index]!;
      expect(duplicated.id).not.toBe(variable.id);
      expect(duplicated).toMatchObject({
        key: variable.key,
        kind: variable.kind,
        enabled: variable.enabled,
      });
      if (variable.kind === 'text') expect(duplicated).toMatchObject({ value: variable.value });
      if (variable.kind === 'secret') {
        expect(duplicated).toMatchObject({
          providerId: variable.providerId,
          reference: variable.reference,
        });
        expect(duplicated).not.toHaveProperty('value');
      }
    });
    expect(new Set(clone.variables.map((variable) => variable.id)).size).toBe(2);
  });
});
