import { useMemo, useState } from 'react';
import type { Environment, EnvironmentVariable } from '../../../shared/models';
import { newId } from '../../../shared/models';
import { Dialog } from './Dialog';
import { SecretVariableEditor } from './SecretVariableEditor';
import { Icon } from './Icon';

export function EnvironmentManager({ environments, activeEnvironmentId, onSave, onCreate, onClone, onDelete, onActivate, onClose, onError }: {
  environments: Environment[];
  activeEnvironmentId: string | null;
  onSave(environment: Environment): Promise<void>;
  onCreate(name: string): Promise<Environment>;
  onClone(id: string): Promise<Environment>;
  onDelete(id: string): Promise<void>;
  onActivate(id: string | null): Promise<void>;
  onClose(): void;
  onError(message: string): void;
}) {
  const [selectedId, setSelectedId] = useState(activeEnvironmentId ?? environments[0]?.id ?? null);
  const selected = useMemo(() => environments.find((environment) => environment.id === selectedId) ?? null, [environments, selectedId]);
  const [draft, setDraft] = useState<Environment | null>(selected ? structuredClone(selected) : null);
  const choose = (id: string) => { setSelectedId(id); setDraft(structuredClone(environments.find((environment) => environment.id === id) ?? null)); };
  const guard = (operation: () => Promise<void>) => operation().catch((error) => onError((error as Error).message));
  const updateVariable = (variable: EnvironmentVariable) => setDraft((current) => current ? { ...current, variables: current.variables.map((candidate) => candidate.id === variable.id ? variable : candidate) } : current);
  return <Dialog title="Environments" onClose={onClose} wide><div className="environment-layout"><aside className="environment-list"><div className="editor-section-heading"><h3>Environments</h3><button className="secondary-button" onClick={() => {
    const name = `Environment ${environments.length + 1}`;
    void onCreate(name).then((created) => { setSelectedId(created.id); setDraft(structuredClone(created)); }).catch((error) => onError((error as Error).message));
  }}><Icon name="add" /> New</button></div>{environments.map((environment) => <button key={environment.id} className={environment.id === selectedId ? 'selected' : ''} onClick={() => choose(environment.id)}>{environment.name}{environment.id === activeEnvironmentId && <span>Active</span>}</button>)}</aside>
    <section className="environment-editor">{draft ? <><div className="environment-name-row"><label>Name<input aria-label="Environment name" value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></label><button className="secondary-button" onClick={() => void guard(async () => { const cloned = await onClone(draft.id); setSelectedId(cloned.id); setDraft(structuredClone(cloned)); })}><Icon name="clone" /> Clone</button><button className="secondary-button" onClick={() => void guard(async () => { await onActivate(draft.id); })}>Set active</button></div><div className="editor-section-heading"><h3>Variables</h3><button className="secondary-button" onClick={() => setDraft({ ...draft, variables: [...draft.variables, { id: newId(), key: '', kind: 'text', value: '', enabled: true }] })}><Icon name="add" /> Add variable</button></div><div className="variable-list">{draft.variables.map((variable, index) => <SecretVariableEditor key={variable.id} variable={variable} index={index} onChange={updateVariable} onRemove={() => setDraft({ ...draft, variables: draft.variables.filter((candidate) => candidate.id !== variable.id) })} />)}</div><div className="dialog-actions spread"><button className="danger-button" onClick={() => { if (window.confirm(`Delete environment “${draft.name}”?`)) void guard(async () => { await onDelete(draft.id); setDraft(null); setSelectedId(null); }); }}>Delete environment</button><button className="primary-button" disabled={!draft.name.trim()} onClick={() => void guard(async () => { await onSave(draft); })}>Save environment</button></div></> : <div className="empty-state">Create or select an environment.</div>}</section></div></Dialog>;
}
