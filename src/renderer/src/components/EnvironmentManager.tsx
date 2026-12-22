import { useEffect, useRef, useState } from 'react';
import type { Environment, EnvironmentVariable } from '../../../shared/models';
import { newId } from '../../../shared/models';
import { Dialog } from './Dialog';
import { Icon } from './Icon';
import { OptionsMenu, type OptionsMenuItem } from './OptionsMenu';
import { SecretVariableEditor } from './SecretVariableEditor';

interface EnvironmentManagerProps {
  environments: Environment[];
  activeEnvironmentId: string | null;
  onSave(environment: Environment): Promise<void>;
  onCreate(name: string): Promise<Environment>;
  onClone(id: string): Promise<Environment>;
  onDelete(id: string): Promise<void>;
  onActivate(id: string | null): Promise<void>;
  onClose(): void;
  onError(message: string): void;
}

export function EnvironmentManager({
  environments,
  activeEnvironmentId,
  onSave,
  onCreate,
  onClone,
  onDelete,
  onActivate,
  onClose,
  onError,
}: EnvironmentManagerProps) {
  const [selectedId, setSelectedId] = useState(activeEnvironmentId ?? environments[0]?.id ?? null);
  const [draft, setDraft] = useState<Environment | null>(() => {
    const selected = environments.find((environment) => environment.id === selectedId);
    return selected ? structuredClone(selected) : null;
  });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSavedFeedback = () => {
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = null;
    setSaved(false);
  };

  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    },
    [],
  );

  const selectDraft = (environment: Environment | null) => {
    clearSavedFeedback();
    setDraft(structuredClone(environment));
  };
  const selectEnvironment = (environment: Environment | null) => {
    setSelectedId(environment?.id ?? null);
    selectDraft(environment);
  };
  const choose = (id: string) => {
    selectEnvironment(environments.find((environment) => environment.id === id) ?? null);
  };
  const guard = (operation: () => Promise<void>) => {
    return operation().catch((error) => onError((error as Error).message));
  };
  const createEnvironment = () =>
    guard(async () => {
      const created = await onCreate(`Environment ${environments.length + 1}`);
      selectEnvironment(created);
    });

  const saveEnvironment = async () => {
    if (!draft) return;

    clearSavedFeedback();
    setSaving(true);
    try {
      await onSave(draft);
      setSaved(true);
      savedTimer.current = setTimeout(() => {
        setSaved(false);
        savedTimer.current = null;
      }, 1500);
    } catch (error) {
      onError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const updateVariable = (variable: EnvironmentVariable) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            variables: current.variables.map((candidate) =>
              candidate.id === variable.id ? variable : candidate,
            ),
          }
        : current,
    );
  };
  const addVariable = () => {
    if (!draft) return;
    setDraft({
      ...draft,
      variables: [
        ...draft.variables,
        { id: newId(), key: '', kind: 'text', value: '', enabled: true },
      ],
    });
  };
  const removeVariable = (id: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      variables: draft.variables.filter((variable) => variable.id !== id),
    });
  };

  const actions: OptionsMenuItem[] = [];
  if (draft) {
    if (draft.id !== activeEnvironmentId) {
      actions.push({
        text: 'Set active',
        icon: 'environments',
        label: 'Set active',
        onSelect: () => {
          void guard(() => onActivate(draft.id));
        },
      });
    }
    actions.push(
      {
        text: 'Clone',
        icon: 'clone',
        label: 'Clone',
        onSelect: () => {
          void guard(async () => {
            const cloned = await onClone(draft.id);
            selectEnvironment(cloned);
          });
        },
      },
      {
        text: 'Delete',
        icon: 'delete',
        label: 'Delete',
        danger: true,
        onSelect: () => {
          if (!window.confirm(`Delete environment “${draft.name}”?`)) return;
          void guard(async () => {
            await onDelete(draft.id);
            setDraft(null);
            setSelectedId(null);
          });
        },
      },
    );
  }

  return (
    <Dialog title="Environments" onClose={onClose} wide>
      <div className="environment-layout">
        <aside className="environment-list">
          <div className="editor-section-heading">
            <h3>Environments</h3>
            <button className="secondary-button" onClick={() => void createEnvironment()}>
              <Icon name="add" /> New
            </button>
          </div>
          {environments.map((environment) => (
            <button
              key={environment.id}
              className={environment.id === selectedId ? 'selected' : ''}
              onClick={() => choose(environment.id)}
            >
              {environment.name}
              {environment.id === activeEnvironmentId && <span>Active</span>}
            </button>
          ))}
        </aside>

        <section className="environment-editor">
          {draft ? (
            <>
              <div className="environment-name-row">
                <label>
                  Name
                  <input
                    aria-label="Environment name"
                    value={draft.name}
                    onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                  />
                </label>
                <OptionsMenu name={draft.name} className="environment-options" actions={actions} />
              </div>

              <div className="editor-section-heading">
                <h3>Variables</h3>
                <button className="secondary-button" onClick={addVariable}>
                  <Icon name="add" /> Add variable
                </button>
              </div>
              <div className="variable-list">
                {draft.variables.map((variable, index) => (
                  <SecretVariableEditor
                    key={variable.id}
                    variable={variable}
                    index={index}
                    onChange={updateVariable}
                    onRemove={() => removeVariable(variable.id)}
                  />
                ))}
              </div>

              <div className="dialog-actions environment-save-actions">
                {saved && (
                  <span className="save-feedback" role="status" aria-live="polite">
                    Saved
                  </span>
                )}
                <button
                  className="primary-button"
                  disabled={saving || !draft.name.trim()}
                  onClick={() => void saveEnvironment()}
                >
                  {saving ? 'Saving…' : 'Save environment'}
                </button>
              </div>
            </>
          ) : (
            <div className="empty-state">Create or select an environment.</div>
          )}
        </section>
      </div>
    </Dialog>
  );
}
