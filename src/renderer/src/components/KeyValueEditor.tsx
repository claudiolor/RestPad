import type { KeyValueEntry } from '../../../shared/models';
import { createKeyValue } from '../../../shared/models';
import { Icon } from './Icon';

interface KeyValueEditorProps {
  label: string;
  entries: KeyValueEntry[];
  onChange(entries: KeyValueEntry[]): void;
}

export function KeyValueEditor({ label, entries, onChange }: KeyValueEditorProps) {
  const update = (id: string, patch: Partial<KeyValueEntry>) => {
    onChange(entries.map((entry) => entry.id === id ? { ...entry, ...patch } : entry));
  };
  const remove = (id: string) => {
    onChange(entries.filter((entry) => entry.id !== id));
  };

  return (
    <div className="key-value-editor">
      <div className="editor-section-heading">
        <h3>{label}</h3>
        <button
          className="secondary-button"
          onClick={() => onChange([...entries, createKeyValue()])}
        >
          <Icon name="add" /> Add
        </button>
      </div>
      {entries.length === 0 && (
        <p className="muted empty-hint">No {label.toLowerCase()} yet.</p>
      )}
      {entries.map((entry, index) => (
        <div className="key-value-row" key={entry.id}>
          <input
            className="enabled-check"
            type="checkbox"
            checked={entry.enabled}
            aria-label={`${label} ${index + 1} enabled`}
            onChange={(event) => update(entry.id, { enabled: event.target.checked })}
          />
          <input
            value={entry.key}
            aria-label={`${label} ${index + 1} key`}
            placeholder="Key"
            onChange={(event) => update(entry.id, { key: event.target.value })}
          />
          <input
            value={entry.value}
            aria-label={`${label} ${index + 1} value`}
            placeholder="Value or {{variable}}"
            onChange={(event) => update(entry.id, { value: event.target.value })}
          />
          <button
            className="icon-button danger-ghost"
            onClick={() => remove(entry.id)}
            aria-label={`Remove ${label} ${index + 1}`}
          >
            <Icon name="delete" />
          </button>
        </div>
      ))}
    </div>
  );
}
