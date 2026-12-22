import type { AuthConfig } from '../../../shared/models';

interface AuthEditorProps {
  auth: AuthConfig;
  onChange(auth: AuthConfig): void;
  allowInherit?: boolean;
}

export function AuthEditor({ auth, onChange, allowInherit = true }: AuthEditorProps) {
  const changeType = (type: AuthConfig['type']) => {
    switch (type) {
      case 'inherit':
        onChange({ type: 'inherit' });
        break;
      case 'none':
        onChange({ type: 'none' });
        break;
      case 'basic':
        onChange({ type: 'basic', username: '', password: '' });
        break;
      case 'bearer':
        onChange({ type: 'bearer', token: '' });
        break;
      case 'apiKey':
        onChange({ type: 'apiKey', key: '', value: '', in: 'header' });
        break;
    }
  };

  return (
    <div className="form-stack auth-editor">
      <label>
        Type
        <select
          aria-label="Auth type"
          value={auth.type}
          onChange={(event) => changeType(event.target.value as AuthConfig['type'])}
        >
          {allowInherit && <option value="inherit">Inherit from parent</option>}
          <option value="none">No auth</option>
          <option value="basic">Basic auth</option>
          <option value="bearer">Bearer token</option>
          <option value="apiKey">API key</option>
        </select>
      </label>

      {auth.type === 'basic' && (
        <div className="two-column-fields">
          <label>
            Username
            <input
              aria-label="Basic username"
              value={auth.username}
              onChange={(event) => onChange({ ...auth, username: event.target.value })}
            />
          </label>
          <label>
            Password
            <input
              aria-label="Basic password"
              type="text"
              value={auth.password}
              placeholder="Value or {{secretVariable}}"
              onChange={(event) => onChange({ ...auth, password: event.target.value })}
            />
          </label>
        </div>
      )}

      {auth.type === 'bearer' && (
        <label>
          Token
          <input
            aria-label="Bearer token"
            value={auth.token}
            placeholder="Value or {{secretVariable}}"
            onChange={(event) => onChange({ ...auth, token: event.target.value })}
          />
        </label>
      )}

      {auth.type === 'apiKey' && (
        <>
          <div className="two-column-fields">
            <label>
              Key
              <input
                aria-label="API key name"
                value={auth.key}
                onChange={(event) => onChange({ ...auth, key: event.target.value })}
              />
            </label>
            <label>
              Value
              <input
                aria-label="API key value"
                value={auth.value}
                placeholder="Value or {{secretVariable}}"
                onChange={(event) => onChange({ ...auth, value: event.target.value })}
              />
            </label>
          </div>
          <label>
            Add to
            <select
              aria-label="API key location"
              value={auth.in}
              onChange={(event) =>
                onChange({
                  ...auth,
                  in: event.target.value as 'header' | 'query',
                })
              }
            >
              <option value="header">Header</option>
              <option value="query">Query parameter</option>
            </select>
          </label>
        </>
      )}

      {auth.type === 'inherit' && (
        <p className="muted">
          Uses the nearest folder or collection authentication. Text values support {'{{variable}}'}{' '}
          interpolation.
        </p>
      )}
    </div>
  );
}
