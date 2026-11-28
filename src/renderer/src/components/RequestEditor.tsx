import { useEffect, useRef, useState } from 'react';
import type { BodyConfig, BodyVersion, Environment, HttpMethod, RequestDefinition, SendRequestResult } from '../../../shared/models';
import { getClient } from '../api/client';
import { AuthEditor } from './AuthEditor';
import { BodyEditor } from './BodyEditor';
import { BodyVersionsPanel } from './BodyVersionsPanel';
import { KeyValueEditor } from './KeyValueEditor';
import { ResponsePanel } from './ResponsePanel';
import { Icon } from './Icon';
import { UrlInput } from './UrlInput';

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
type RequestTab = 'params' | 'headers' | 'body' | 'auth' | 'versions';
const defaultRequestTab = (method: HttpMethod): RequestTab => ['POST', 'PUT', 'PATCH'].includes(method) ? 'body' : 'params';

export function RequestEditor({ request, collectionId, environment, environmentId, dirty, saving, versions, automaticLimit, onChange, onSave, onDiscard, onSaveNamed, onRenameVersion, onDeleteVersion, onError, onSaveEnvironment, onManageEnvironments }: {
  request: RequestDefinition;
  collectionId: string;
  environment: Environment | null;
  environmentId: string | null;
  dirty: boolean;
  saving: boolean;
  versions: BodyVersion[];
  automaticLimit: number;
  onChange(request: RequestDefinition): void;
  onSave(): Promise<unknown>;
  onDiscard(): void;
  onSaveNamed(name: string): Promise<void>;
  onRenameVersion(versionId: string, name: string): Promise<void>;
  onDeleteVersion(versionId: string): Promise<void>;
  onError(message: string): void;
  onSaveEnvironment(environment: Environment): Promise<void>;
  onManageEnvironments(): void;
}) {
  const [tab, setTab] = useState<RequestTab>(() => defaultRequestTab(request.method));
  const [response, setResponse] = useState<SendRequestResult | null>(null);
  const [sending, setSending] = useState(false);
  const executionId = useRef<string | null>(null);
  const patch = (value: Partial<RequestDefinition>) => onChange({ ...request, ...value });
  const changeBody = (body: BodyConfig) => patch({ body });
  const guarded = (operation: () => Promise<unknown>) => operation().catch((error) => onError((error as Error).message));
  const confirmDiscard = () => {
    if (window.confirm(`Discard unsaved changes to “${request.name}”? Every request field will return to its last saved state.`)) onDiscard();
  };

  useEffect(() => {
    if (executionId.current) void getClient().cancelRequest(executionId.current);
    setResponse(null); setSending(false); executionId.current = null;
    setTab(defaultRequestTab(request.method));
  }, [request.id, request.method]);
  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const overlayOpen = document.querySelector('[role="dialog"], .tree-options-popover, .cm-tooltip, .cm-panels:not(:empty)');
        const nativeSelectOpen = event.target instanceof HTMLElement && event.target.closest('select');
        if (dirty && !saving && !overlayOpen && !nativeSelectOpen) {
          event.preventDefault();
          confirmDiscard();
        }
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); void guarded(onSave); }
    };
    document.addEventListener('keydown', keyboard);
    return () => document.removeEventListener('keydown', keyboard);
  });
  useEffect(() => () => { if (executionId.current) void getClient().cancelRequest(executionId.current); }, []);

  const send = async () => {
    const id = crypto.randomUUID();
    executionId.current = id; setSending(true); setResponse(null);
    try { setResponse(await getClient().sendRequest(id, { collectionId, request, environmentId })); }
    catch (error) { setResponse({ ok: false, code: 'NETWORK_ERROR', error: (error as Error).message }); }
    finally { if (executionId.current === id) { setSending(false); executionId.current = null; } }
  };

  return <main className="workspace-main">
    <section className="request-panel">
      <div className="request-title-row"><div><span className="eyebrow">REQUEST</span><h1>{request.name}</h1></div>{dirty && <div className="dirty-actions"><button className="discard-link" aria-label="Discard" title="Discard unsaved changes (Esc)" disabled={saving} onClick={confirmDiscard}>Discard</button></div>}<button className="secondary-button save-button" disabled={!dirty || saving} onClick={() => void guarded(onSave)}>{saving ? 'Saving…' : 'Save'} <kbd>⌘S</kbd></button></div>
      <div className="request-line"><select className={`method-select method-${request.method.toLowerCase()}`} aria-label="HTTP method" value={request.method} onChange={(event) => patch({ method: event.target.value as HttpMethod })}>{METHODS.map((method) => <option key={method}>{method}</option>)}</select><UrlInput value={request.url} environment={environment} onChange={(url) => patch({ url })} onSaveEnvironment={onSaveEnvironment} onManageEnvironments={onManageEnvironments} />{sending ? <button className="send-button cancel" onClick={() => { if (executionId.current) void getClient().cancelRequest(executionId.current); }}>Cancel</button> : <button className="send-button" onClick={() => void send()}>Send <Icon name="send" /></button>}</div>
      <nav className="tabs request-tabs" aria-label="Request sections">{(['params', 'headers', 'body', 'auth', 'versions'] as RequestTab[]).map((value) => <button key={value} className={tab === value ? 'active' : ''} onClick={() => setTab(value)}>{value === 'params' ? `Params${request.query.length ? ` (${request.query.length})` : ''}` : value === 'headers' ? `Headers${request.headers.length ? ` (${request.headers.length})` : ''}` : value === 'versions' ? `Versions${versions.length ? ` (${versions.length})` : ''}` : value[0]!.toUpperCase() + value.slice(1)}</button>)}</nav>
      <div className="request-tab-content">
        {tab === 'params' && <KeyValueEditor label="Query parameters" entries={request.query} onChange={(query) => patch({ query })} />}
        {tab === 'headers' && <KeyValueEditor label="Headers" entries={request.headers} onChange={(headers) => patch({ headers })} />}
        {tab === 'body' && <BodyEditor body={request.body} onChange={changeBody} />}
        {tab === 'auth' && <AuthEditor auth={request.auth} onChange={(auth) => patch({ auth })} />}
        {tab === 'versions' && <BodyVersionsPanel body={request.body} versions={versions} automaticLimit={automaticLimit} onSaveNamed={async (name) => { await guarded(() => onSaveNamed(name)); }} onRestore={(body) => { changeBody(body); setTab('body'); }} onRename={async (versionId, name) => { await guarded(() => onRenameVersion(versionId, name)); }} onDelete={async (versionId) => { await guarded(() => onDeleteVersion(versionId)); }} />}
      </div>
    </section>
    <ResponsePanel response={response} sending={sending} />
  </main>;
}
