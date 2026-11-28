import type { Environment } from '../../shared/models';
import { newId } from '../../shared/models';

export function cloneEnvironment(source: Environment): Environment {
  return {
    ...structuredClone(source),
    id: newId(),
    name: `${source.name} copy`,
    variables: source.variables.map((variable) => ({ ...structuredClone(variable), id: newId() })),
  };
}
