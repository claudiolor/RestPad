import { useState } from 'react';
import type {
  AppSettings,
  AuthConfig,
  CollectionNode,
  Environment,
  ImportKind,
} from '../../shared/models';
import { cloneEnvironment, getClient } from './api/client';
import { EnvironmentManager } from './components/EnvironmentManager';
import { Icon } from './components/Icon';
import { NameDialog, type NameOperation } from './components/NameDialog';
import { ParentAuthDialog } from './components/ParentAuthDialog';
import { RequestEditor } from './components/RequestEditor';
import { SettingsDialog } from './components/SettingsDialog';
import { Sidebar } from './components/Sidebar';
import { useWorkspace } from './state/useWorkspace';

interface ParentAuthState {
  collectionId: string;
  folderId: string | null;
  name: string;
  auth: AuthConfig | undefined;
}

interface AppNotice {
  title: string;
  messages: string[];
}

export default function App() {
  const app = useWorkspace();
  const [nameOperation, setNameOperation] = useState<NameOperation | null>(null);
  const [environmentsOpen, setEnvironmentsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [parentAuth, setParentAuth] = useState<ParentAuthState | null>(null);
  const [notice, setNotice] = useState<AppNotice | null>(null);

  const showError = (message: string) => {
    setNotice({ title: 'Something went wrong', messages: [message] });
  };
  const runAndRefresh = async (operation: () => Promise<unknown>) => {
    await operation();
    await app.refresh();
  };
  const openName = (operation: NameOperation) => setNameOperation(operation);

  const createRequest = (collectionId: string, parentFolderId: string | null) => {
    openName({
      title: 'New request',
      label: 'Request name',
      initial: 'New request',
      submit: async (name) => {
        const request = await getClient().createRequest(collectionId, parentFolderId, name);
        await app.refresh();
        app.selectRequest(request.id);
      },
    });
  };

  const createFolder = (collectionId: string, parentFolderId: string | null) => {
    openName({
      title: 'New folder',
      label: 'Folder name',
      initial: 'New folder',
      submit: async (name) => {
        await runAndRefresh(() => getClient().createFolder(collectionId, parentFolderId, name));
      },
    });
  };

  const renameNode = (collectionId: string, node: CollectionNode) => {
    openName({
      title: `Rename ${node.kind}`,
      label: 'Name',
      initial: node.name,
      submit: async (name) => {
        await runAndRefresh(() => getClient().renameNode(collectionId, node.id, name));
      },
    });
  };

  const deleteNode = async (collectionId: string, node: CollectionNode) => {
    const contentsWarning =
      node.kind === 'folder' ? ' Its contents and body history will also be deleted.' : '';
    if (!window.confirm(`Delete ${node.kind} “${node.name}”?${contentsWarning}`)) return;

    try {
      await getClient().deleteNode(collectionId, node.id);
      const selectedRequestDeleted =
        node.id === app.selectedRequestId ||
        (node.kind === 'folder' && containsRequest(node, app.selectedRequestId));
      if (selectedRequestDeleted) app.selectRequest(null);
      await app.refresh();
    } catch (error) {
      showError((error as Error).message);
    }
  };

  const selectEnvironment = async (id: string | null) => {
    if (!app.workspace) return;

    try {
      await getClient().updateSettings({
        ...app.workspace.settings,
        activeEnvironmentId: id,
      });
      await app.refresh();
      if (!id) {
        setNotice({
          title: 'No environment selected',
          messages: ['Requests using {{variables}} will stop before sending.'],
        });
      }
    } catch (error) {
      showError((error as Error).message);
    }
  };

  const saveSettings = async (settings: AppSettings) => {
    await runAndRefresh(() => getClient().updateSettings(settings));
  };
  const saveEnvironment = async (environment: Environment) => {
    await runAndRefresh(() => getClient().updateEnvironment(environment));
  };

  const importPostman = async (kind: ImportKind) => {
    try {
      const result = await getClient().importPostman(kind);
      if (!result) return;

      await app.refresh();
      const id = result.collectionIds[0] ?? result.environmentIds[0];
      setNotice({
        title: 'Import complete',
        messages: [
          `Imported ${id ? '1 item' : 'no items'} into your local workspace.`,
          ...result.warnings,
        ],
      });
    } catch (error) {
      showError((error as Error).message);
    }
  };

  if (!app.workspace) {
    return <LoadingScreen error={app.loadError} onRetry={app.refresh} />;
  }

  const { workspace } = app;
  const activeEnvironment =
    workspace.environments.find(
      (environment) => environment.id === workspace.settings.activeEnvironmentId,
    ) ?? null;
  const selectedRequest = app.request;

  const createCollection = () => {
    openName({
      title: 'New collection',
      label: 'Collection name',
      initial: 'New collection',
      submit: async (name) => {
        await runAndRefresh(() => getClient().createCollection(name));
      },
    });
  };

  const renameCollection = (collectionId: string, currentName: string) => {
    openName({
      title: 'Rename collection',
      label: 'Collection name',
      initial: currentName,
      submit: async (name) => {
        await runAndRefresh(() => getClient().renameCollection(collectionId, name));
      },
    });
  };

  const deleteCollection = (collectionId: string) => {
    const collection = workspace.collections.find((candidate) => candidate.id === collectionId);
    if (!collection) return;
    if (!window.confirm(`Delete collection “${collection.name}” and all request body history?`))
      return;

    void runAndRefresh(() => getClient().deleteCollection(collectionId))
      .then(() => {
        if (app.collectionId === collectionId) app.selectRequest(null);
      })
      .catch((error) => showError((error as Error).message));
  };

  return (
    <div className="app-shell">
      <Sidebar
        workspace={workspace}
        selectedRequestId={app.selectedRequestId}
        onSelect={app.selectRequest}
        onSelectEnvironment={selectEnvironment}
        onManageEnvironments={() => setEnvironmentsOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onImport={(kind) => void importPostman(kind)}
        onCreateCollection={createCollection}
        treeProps={{
          onRenameCollection: renameCollection,
          onDeleteCollection: deleteCollection,
          onEditAuth: (collectionId, parent) =>
            setParentAuth({
              collectionId,
              folderId: 'kind' in parent ? parent.id : null,
              name: parent.name,
              auth: parent.auth,
            }),
          onCreateRequest: createRequest,
          onCreateFolder: createFolder,
          onRenameNode: renameNode,
          onDeleteNode: (collectionId, node) => void deleteNode(collectionId, node),
        }}
      />

      {selectedRequest && app.collectionId ? (
        <RequestEditor
          request={selectedRequest}
          collectionId={app.collectionId}
          environment={activeEnvironment}
          environmentId={workspace.settings.activeEnvironmentId}
          dirty={app.dirty}
          saving={app.saving}
          versions={app.versions}
          automaticLimit={workspace.settings.automaticBodyVersionLimit}
          onChange={app.updateRequest}
          onSave={app.saveSelected}
          onDiscard={app.discardSelected}
          onSaveNamed={(name) => app.createNamedVersion(name, selectedRequest.body)}
          onRenameVersion={app.renameVersion}
          onDeleteVersion={app.deleteVersion}
          onError={showError}
          onSaveEnvironment={saveEnvironment}
          onManageEnvironments={() => setEnvironmentsOpen(true)}
        />
      ) : (
        <WelcomeScreen />
      )}

      {notice && <Notice notice={notice} onDismiss={() => setNotice(null)} />}
      {nameOperation && (
        <NameDialog
          operation={nameOperation}
          onClose={() => setNameOperation(null)}
          onError={showError}
        />
      )}
      {environmentsOpen && (
        <EnvironmentManager
          environments={workspace.environments}
          activeEnvironmentId={workspace.settings.activeEnvironmentId}
          onSave={saveEnvironment}
          onCreate={async (name) => {
            const created = await getClient().createEnvironment(name);
            await app.refresh();
            return created;
          }}
          onClone={async (id) => {
            const cloned = await cloneEnvironment(id);
            await app.refresh();
            return cloned;
          }}
          onDelete={async (id) => {
            await runAndRefresh(() => getClient().deleteEnvironment(id));
          }}
          onActivate={selectEnvironment}
          onClose={() => setEnvironmentsOpen(false)}
          onError={showError}
        />
      )}
      {settingsOpen && (
        <SettingsDialog
          settings={workspace.settings}
          onSave={saveSettings}
          onClose={() => setSettingsOpen(false)}
          onError={showError}
        />
      )}
      {parentAuth && (
        <ParentAuthDialog
          key={`${parentAuth.collectionId}:${parentAuth.folderId ?? 'collection'}`}
          {...parentAuth}
          onClose={() => setParentAuth(null)}
          onError={showError}
          onSave={async (collectionId, folderId, auth) => {
            await runAndRefresh(() => getClient().updateParentAuth(collectionId, folderId, auth));
          }}
        />
      )}
    </div>
  );
}

function LoadingScreen({ error, onRetry }: { error: string; onRetry(): Promise<void> }) {
  return (
    <main className="loading-screen">
      <span className="brand-mark large">R/</span>
      <h1>RestClientUI</h1>
      {error ? (
        <>
          <p className="error-text">{error}</p>
          <button className="primary-button" onClick={() => void onRetry()}>
            Retry
          </button>
        </>
      ) : (
        <p>Loading your local workspace…</p>
      )}
    </main>
  );
}

function WelcomeScreen() {
  return (
    <main className="welcome-screen">
      <div>
        <span className="brand-mark large">R/</span>
        <h1>A quieter way to call APIs.</h1>
        <p>Local collections, explicit environments, and no account required.</p>
        <div className="feature-list">
          <span>01</span>
          <p>Select a request from the sidebar, or create a collection to get started.</p>
        </div>
        <div className="feature-list">
          <span>02</span>
          <p>
            Use <code>{'{{variable}}'}</code> in URLs, headers, bodies, and auth.
          </p>
        </div>
        <div className="feature-list">
          <span>03</span>
          <p>Save often. Your body history stays on this machine.</p>
        </div>
      </div>
    </main>
  );
}

function Notice({ notice, onDismiss }: { notice: AppNotice; onDismiss(): void }) {
  return (
    <div className="notice" role={notice.title === 'Something went wrong' ? 'alert' : 'status'}>
      <div>
        <strong>{notice.title}</strong>
        {notice.messages.map((message, index) => (
          <p key={index}>{message}</p>
        ))}
      </div>
      <button aria-label="Dismiss notification" onClick={onDismiss}>
        <Icon name="close" />
      </button>
    </div>
  );
}

function containsRequest(node: CollectionNode, requestId: string | null): boolean {
  if (!requestId) return false;
  if (node.kind === 'request') return node.id === requestId;
  return node.items.some((child) => containsRequest(child, requestId));
}
