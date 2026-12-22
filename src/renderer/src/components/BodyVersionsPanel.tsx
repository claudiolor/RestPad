import { useState } from 'react';
import type { BodyConfig, BodyVersion } from '../../../shared/models';

export function BodyVersionsPanel({
  body,
  versions,
  automaticLimit,
  onSaveNamed,
  onRestore,
  onRename,
  onDelete,
}: {
  body: BodyConfig;
  versions: BodyVersion[];
  automaticLimit: number;
  onSaveNamed(name: string): Promise<void>;
  onRestore(body: BodyConfig): void;
  onRename(versionId: string, name: string): Promise<void>;
  onDelete(versionId: string): Promise<void>;
}) {
  const [name, setName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  return (
    <div className="versions-panel">
      <div className="version-explanation">
        <h3>Body versions</h3>
        <p>
          Every explicit save adds an automatic snapshot. The newest {automaticLimit} automatic{' '}
          {automaticLimit === 1 ? 'version is' : 'versions are'} kept; named versions stay until
          deleted.
        </p>
        <p>
          Current draft: <strong>{bodyKindLabel(body)}</strong>
        </p>
      </div>
      <form
        className="inline-form"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim()) return;
          await onSaveNamed(name);
          setName('');
        }}
      >
        <input
          aria-label="New version name"
          placeholder="e.g. Before schema migration"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <button className="secondary-button" type="submit" disabled={!name.trim()}>
          Save current body as named version
        </button>
      </form>
      <div className="version-list">
        {versions.length === 0 && (
          <div className="empty-state compact">
            No body versions yet. Save this request or create a named version.
          </div>
        )}
        {versions.map((version) => (
          <article className="version-row" key={version.id}>
            <div className="version-info">
              <strong>{version.name ?? 'Automatic save'}</strong>
              <span>
                {new Date(version.createdAt).toLocaleString()} · {bodyKindLabel(version.body)}
              </span>
            </div>
            <div className="version-actions">
              <button onClick={() => onRestore(structuredClone(version.body))}>
                Restore to draft
              </button>
              {version.name !== null && (
                <button
                  onClick={() => {
                    setRenaming(version.id);
                    setRenameValue(version.name ?? '');
                  }}
                >
                  Rename
                </button>
              )}
              <button className="danger-ghost" onClick={() => void onDelete(version.id)}>
                Delete
              </button>
            </div>
            {renaming === version.id && (
              <form
                className="rename-version-form"
                onSubmit={async (event) => {
                  event.preventDefault();
                  await onRename(version.id, renameValue);
                  setRenaming(null);
                }}
              >
                <input
                  aria-label="Rename version"
                  value={renameValue}
                  onChange={(event) => setRenameValue(event.target.value)}
                  autoFocus
                />
                <button type="submit">Save name</button>
                <button type="button" onClick={() => setRenaming(null)}>
                  Cancel
                </button>
              </form>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

function bodyKindLabel(body: BodyConfig): string {
  if (body.kind === 'raw') return `${body.language.toUpperCase()} raw body`;
  if (body.kind === 'urlencoded') return `${body.entries.length} URL-encoded fields`;
  if (body.kind === 'formData') return `${body.entries.length} form fields`;
  return 'No body';
}
