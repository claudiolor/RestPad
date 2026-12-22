import { useEffect, useRef, useState } from 'react';
import type {
  BodyConfig,
  BodyVersion,
  Environment,
  HttpMethod,
  RequestDefinition,
  SendRequestResult,
} from '../../../shared/models';
import { getClient } from '../api/client';
import { AuthEditor } from './AuthEditor';
import { BodyEditor } from './BodyEditor';
import { BodyVersionsPanel } from './BodyVersionsPanel';
import { Icon } from './Icon';
import { KeyValueEditor } from './KeyValueEditor';
import { ResponsePanel } from './ResponsePanel';
import { UrlInput } from './UrlInput';

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const REQUEST_TABS: RequestTab[] = ['params', 'headers', 'body', 'auth', 'versions'];

type RequestTab = 'params' | 'headers' | 'body' | 'auth' | 'versions';

interface RequestEditorProps {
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
}

function defaultRequestTab(method: HttpMethod): RequestTab {
  return ['POST', 'PUT', 'PATCH'].includes(method) ? 'body' : 'params';
}

export function RequestEditor({
  request,
  collectionId,
  environment,
  environmentId,
  dirty,
  saving,
  versions,
  automaticLimit,
  onChange,
  onSave,
  onDiscard,
  onSaveNamed,
  onRenameVersion,
  onDeleteVersion,
  onError,
  onSaveEnvironment,
  onManageEnvironments,
}: RequestEditorProps) {
  const [tab, setTab] = useState<RequestTab>(() => defaultRequestTab(request.method));
  const [response, setResponse] = useState<SendRequestResult | null>(null);
  const [sending, setSending] = useState(false);
  const executionId = useRef<string | null>(null);

  const patch = (value: Partial<RequestDefinition>) => onChange({ ...request, ...value });
  const changeBody = (body: BodyConfig) => patch({ body });
  const guarded = async (operation: () => Promise<unknown>) => {
    try {
      await operation();
    } catch (error) {
      onError((error as Error).message);
    }
  };
  const confirmDiscard = () => {
    const message = `Discard unsaved changes to “${request.name}”? Every request field will return to its last saved state.`;
    if (window.confirm(message)) onDiscard();
  };
  const cancelRequest = () => {
    if (executionId.current) void getClient().cancelRequest(executionId.current);
  };

  useEffect(() => {
    cancelRequest();
    setResponse(null);
    setSending(false);
    executionId.current = null;
    setTab(defaultRequestTab(request.method));
  }, [request.id, request.method]);

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        const overlayOpen = document.querySelector(
          '[role="dialog"], .tree-options-popover, .cm-tooltip, .cm-panels:not(:empty)',
        );
        const nativeSelectOpen =
          event.target instanceof HTMLElement && event.target.closest('select');
        if (dirty && !saving && !overlayOpen && !nativeSelectOpen) {
          event.preventDefault();
          confirmDiscard();
        }
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void guarded(onSave);
      }
    };
    document.addEventListener('keydown', keyboard);
    return () => document.removeEventListener('keydown', keyboard);
  });

  useEffect(() => () => cancelRequest(), []);

  const send = async () => {
    const id = crypto.randomUUID();
    executionId.current = id;
    setSending(true);
    setResponse(null);

    try {
      setResponse(await getClient().sendRequest(id, { collectionId, request, environmentId }));
    } catch (error) {
      setResponse({
        ok: false,
        code: 'NETWORK_ERROR',
        error: (error as Error).message,
      });
    } finally {
      if (executionId.current === id) {
        setSending(false);
        executionId.current = null;
      }
    }
  };

  return (
    <main className="workspace-main">
      <section className="request-panel">
        <div className="request-title-row">
          <div>
            <span className="eyebrow">REQUEST</span>
            <h1>{request.name}</h1>
          </div>
          {dirty && (
            <div className="dirty-actions">
              <button
                className="discard-link"
                aria-label="Discard"
                title="Discard unsaved changes (Esc)"
                disabled={saving}
                onClick={confirmDiscard}
              >
                Discard
              </button>
            </div>
          )}
          <button
            className="secondary-button save-button"
            disabled={!dirty || saving}
            onClick={() => void guarded(onSave)}
          >
            {saving ? 'Saving…' : 'Save'} <kbd>⌘S</kbd>
          </button>
        </div>

        <div className="request-line">
          <select
            className={`method-select method-${request.method.toLowerCase()}`}
            aria-label="HTTP method"
            value={request.method}
            onChange={(event) => patch({ method: event.target.value as HttpMethod })}
          >
            {METHODS.map((method) => (
              <option key={method}>{method}</option>
            ))}
          </select>
          <UrlInput
            value={request.url}
            environment={environment}
            onChange={(url) => patch({ url })}
            onSaveEnvironment={onSaveEnvironment}
            onManageEnvironments={onManageEnvironments}
          />
          {sending ? (
            <button className="send-button cancel" onClick={cancelRequest}>
              Cancel
            </button>
          ) : (
            <button className="send-button" onClick={() => void send()}>
              Send <Icon name="send" />
            </button>
          )}
        </div>

        <nav className="tabs request-tabs" aria-label="Request sections">
          {REQUEST_TABS.map((value) => (
            <button
              key={value}
              className={tab === value ? 'active' : ''}
              onClick={() => setTab(value)}
            >
              {requestTabLabel(value, request, versions)}
            </button>
          ))}
        </nav>

        <div className="request-tab-content">
          {tab === 'params' && (
            <KeyValueEditor
              label="Query parameters"
              entries={request.query}
              onChange={(query) => patch({ query })}
            />
          )}
          {tab === 'headers' && (
            <KeyValueEditor
              label="Headers"
              entries={request.headers}
              onChange={(headers) => patch({ headers })}
            />
          )}
          {tab === 'body' && <BodyEditor body={request.body} onChange={changeBody} />}
          {tab === 'auth' && (
            <AuthEditor auth={request.auth} onChange={(auth) => patch({ auth })} />
          )}
          {tab === 'versions' && (
            <BodyVersionsPanel
              body={request.body}
              versions={versions}
              automaticLimit={automaticLimit}
              onSaveNamed={(name) => guarded(() => onSaveNamed(name))}
              onRestore={(body) => {
                changeBody(body);
                setTab('body');
              }}
              onRename={(versionId, name) => guarded(() => onRenameVersion(versionId, name))}
              onDelete={(versionId) => guarded(() => onDeleteVersion(versionId))}
            />
          )}
        </div>
      </section>
      <ResponsePanel response={response} sending={sending} />
    </main>
  );
}

function requestTabLabel(
  tab: RequestTab,
  request: RequestDefinition,
  versions: BodyVersion[],
): string {
  switch (tab) {
    case 'params':
      return `Params${request.query.length ? ` (${request.query.length})` : ''}`;
    case 'headers':
      return `Headers${request.headers.length ? ` (${request.headers.length})` : ''}`;
    case 'versions':
      return `Versions${versions.length ? ` (${versions.length})` : ''}`;
    case 'body':
      return 'Body';
    case 'auth':
      return 'Auth';
  }
}
