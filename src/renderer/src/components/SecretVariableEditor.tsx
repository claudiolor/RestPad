import type { EnvironmentVariable } from '../../../shared/models';
import { ONE_PASSWORD_PROVIDER_ID } from '../../../shared/models';
import { Icon } from './Icon';

export function SecretVariableEditor({
  variable,
  index,
  onChange,
  onRemove,
}: {
  variable: EnvironmentVariable;
  index: number;
  onChange(variable: EnvironmentVariable): void;
  onRemove(): void;
}) {
  const common = { id: variable.id, key: variable.key, enabled: variable.enabled };
  return (
    <div className="environment-variable-row">
      <input
        type="checkbox"
        aria-label={`Variable ${index + 1} enabled`}
        checked={variable.enabled}
        onChange={(event) => onChange({ ...variable, enabled: event.target.checked })}
      />
      <input
        aria-label={`Variable ${index + 1} key`}
        placeholder="VARIABLE_NAME"
        value={variable.key}
        onChange={(event) => onChange({ ...variable, key: event.target.value })}
      />
      <select
        aria-label={`Variable ${index + 1} kind`}
        value={variable.kind}
        onChange={(event) => {
          if (event.target.value === 'text') onChange({ ...common, kind: 'text', value: '' });
          else
            onChange({
              ...common,
              kind: 'secret',
              providerId: ONE_PASSWORD_PROVIDER_ID,
              reference: '',
            });
        }}
      >
        <option value="text">Text</option>
        <option value="secret">Secret</option>
      </select>
      {variable.kind === 'text' ? (
        <input
          aria-label={`Variable ${index + 1} value`}
          placeholder="Text value"
          value={variable.value}
          onChange={(event) => onChange({ ...variable, value: event.target.value })}
        />
      ) : (
        <div className="environment-secret-fields">
          <select
            aria-label={`Variable ${index + 1} provider`}
            value={variable.providerId}
            onChange={(event) => onChange({ ...variable, providerId: event.target.value })}
          >
            <option value={ONE_PASSWORD_PROVIDER_ID}>1Password</option>
          </select>
          <input
            aria-label={`Variable ${index + 1} secret reference`}
            placeholder="op://vault/item/field"
            value={variable.reference}
            onChange={(event) => onChange({ ...variable, reference: event.target.value })}
          />
        </div>
      )}
      <button
        className="icon-button danger-ghost"
        aria-label={`Remove variable ${index + 1}`}
        onClick={onRemove}
      >
        <Icon name="delete" />
      </button>
    </div>
  );
}
