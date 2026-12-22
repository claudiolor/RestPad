import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Environment, EnvironmentVariable } from '../../../shared/models';
import { newId } from '../../../shared/models';
import { Icon } from './Icon';

interface UrlInputProps {
  value: string;
  environment: Environment | null;
  onChange(value: string): void;
  onSaveEnvironment(environment: Environment): Promise<void>;
  onManageEnvironments(): void;
}

interface Segment {
  text: string;
  variable: string | null;
}

function tokenize(value: string): Segment[] {
  const segments: Segment[] = [];
  const pattern = /\{\{\s*([^{}]+?)\s*\}\}/g;
  let last = 0;
  for (const match of value.matchAll(pattern)) {
    const index = match.index;
    if (index > last) segments.push({ text: value.slice(last, index), variable: null });
    segments.push({ text: match[0], variable: match[1]!.trim() });
    last = index + match[0].length;
  }
  if (last < value.length) segments.push({ text: value.slice(last), variable: null });
  return segments;
}

export function UrlInput({
  value,
  environment,
  onChange,
  onSaveEnvironment,
  onManageEnvironments,
}: UrlInputProps) {
  const root = useRef<HTMLDivElement>(null);
  const highlighted = useRef<HTMLSpanElement>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const segments = useMemo(() => tokenize(value), [value]);
  const findVariable = (name: string) => {
    return environment?.variables.find((candidate) => candidate.key === name);
  };
  const editingVariable = editing ? findVariable(editing) : undefined;

  useEffect(() => {
    if (!editing) return;

    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setEditing(null);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setEditing(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [editing]);

  const openEditor = (name: string) => {
    setDraft(variableDraft(findVariable(name)));
    setError('');
    setEditing(name);
  };

  const save = async () => {
    if (!editing || !environment) return;

    const existing = editingVariable;
    const variable: EnvironmentVariable =
      existing?.kind === 'secret'
        ? { ...existing, reference: draft.trim() }
        : {
            id: existing?.id ?? newId(),
            key: editing,
            enabled: existing?.enabled ?? true,
            kind: 'text',
            value: draft,
          };
    const variables = existing
      ? environment.variables.map((candidate) =>
          candidate.id === existing.id ? variable : candidate,
        )
      : [...environment.variables, variable];

    setSaving(true);
    setError('');
    try {
      await onSaveEnvironment({ ...environment, variables });
      setEditing(null);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="url-editor" ref={root}>
      <input
        className="url-input url-native-input"
        aria-label="Request URL"
        spellCheck={false}
        placeholder="https://{{host}}/api/v1/resource"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onScroll={(event) => {
          if (highlighted.current) {
            highlighted.current.style.transform = `translateX(${-event.currentTarget.scrollLeft}px)`;
          }
        }}
      />
      <div className="url-highlight" aria-hidden={false}>
        <span className="url-highlight-content" ref={highlighted}>
          {segments.map((segment, index) => {
            if (segment.variable === null) {
              return <span key={`${index}-${segment.text}`}>{segment.text}</span>;
            }
            const name = segment.variable;
            return (
              <UrlVariableToken
                key={`${index}-${name}`}
                name={name}
                text={segment.text}
                variable={findVariable(name)}
                environmentName={environment?.name ?? null}
                editing={editing !== null}
                onEdit={() => openEditor(name)}
              />
            );
          })}
        </span>
      </div>

      {editing && (
        <section
          className="url-variable-popover"
          role="dialog"
          aria-label={`Edit variable ${editing}`}
        >
          {environment ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                void save();
              }}
            >
              <div className="url-variable-popover-heading">
                <strong>{editing}</strong>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setEditing(null)}
                  aria-label="Close variable editor"
                >
                  <Icon name="close" />
                </button>
              </div>
              <VariablePreview
                name={editing}
                variable={editingVariable}
                environmentName={environment.name}
              />
              <label>
                {editingVariable?.kind === 'secret' ? '1Password reference' : 'Value'}
                <input
                  aria-label={`Value for {{${editing}}}`}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder={
                    editingVariable?.kind === 'secret' ? 'op://vault/item/field' : 'Variable value'
                  }
                  autoFocus
                />
              </label>
              {error && (
                <p className="editor-format-error" role="alert">
                  {error}
                </p>
              )}
              <div className="dialog-actions">
                <button type="button" className="secondary-button" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button className="primary-button" type="submit" disabled={saving}>
                  {saving ? 'Saving…' : 'Save variable'}
                </button>
              </div>
            </form>
          ) : (
            <div className="url-variable-empty">
              <strong>{editing}</strong>
              <p>Select or create an environment to edit this variable.</p>
              <button
                className="primary-button"
                onClick={() => {
                  setEditing(null);
                  onManageEnvironments();
                }}
              >
                Manage environments
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

interface UrlVariableTokenProps {
  name: string;
  text: string;
  variable: EnvironmentVariable | undefined;
  environmentName: string | null;
  editing: boolean;
  onEdit(): void;
}

function UrlVariableToken({
  name,
  text,
  variable,
  environmentName,
  editing,
  onEdit,
}: UrlVariableTokenProps) {
  const button = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);

  const showPreview = () => {
    const bounds = button.current?.getBoundingClientRect();
    if (!bounds) return;

    const width = Math.min(370, window.innerWidth - 24);
    setPosition({
      left: Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12)),
      top: bounds.bottom + 6,
    });
  };
  const hidePreview = () => setPosition(null);

  return (
    <button
      ref={button}
      type="button"
      className={`url-variable-token${variable?.kind === 'secret' ? ' secret' : ''}`}
      tabIndex={-1}
      aria-label={`Edit ${name} in URL`}
      onMouseEnter={showPreview}
      onMouseLeave={hidePreview}
      onFocus={showPreview}
      onBlur={hidePreview}
      onMouseDown={(event) => event.preventDefault()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        hidePreview();
        onEdit();
      }}
    >
      <span>{text}</span>
      {!editing &&
        position &&
        createPortal(
          <span
            className="url-variable-tooltip"
            role="tooltip"
            style={{ left: position.left, top: position.top }}
          >
            <VariablePreview name={name} variable={variable} environmentName={environmentName} />
          </span>,
          document.body,
        )}
    </button>
  );
}

function variableDraft(variable: EnvironmentVariable | undefined): string {
  if (variable?.kind === 'secret') return variable.reference;
  if (variable?.kind === 'text') return variable.value;
  return '';
}

function VariablePreview({
  name,
  variable,
  environmentName,
}: {
  name: string;
  variable: EnvironmentVariable | undefined;
  environmentName: string | null;
}) {
  return (
    <span className="url-variable-preview">
      <strong>{`{{${name}}}`}</strong>
      <span>{variablePreviewValue(variable)}</span>
      <small>
        {variable?.kind === 'secret'
          ? 'Secret value is resolved only when sending.'
          : (environmentName ?? 'No environment selected')}
      </small>
    </span>
  );
}

function variablePreviewValue(variable: EnvironmentVariable | undefined): string {
  if (!variable) return 'Not defined';
  if (!variable.enabled) return 'Disabled';
  if (variable.kind === 'secret') return variable.reference || 'No reference configured';
  return variable.value || '(empty string)';
}
