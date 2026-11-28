import type { WorkspaceSnapshot } from '../../../shared/models';
import { CollectionTree, type CollectionTreeProps } from './CollectionTree';
import { Icon } from './Icon';
import { ImportButton } from './ImportButton';

interface SidebarProps {
  workspace: WorkspaceSnapshot;
  selectedRequestId: string | null;
  onSelect(requestId: string): void;
  onSelectEnvironment(id: string | null): Promise<void>;
  onManageEnvironments(): void;
  onOpenSettings(): void;
  onImport(kind: 'collection' | 'environment'): void;
  onCreateCollection(): void;
  treeProps: Omit<
    CollectionTreeProps,
    'collections' | 'selectedRequestId' | 'onSelect' | 'onCreateCollection'
  >;
}

export function Sidebar({
  workspace,
  selectedRequestId,
  onSelect,
  onSelectEnvironment,
  onManageEnvironments,
  onOpenSettings,
  onImport,
  onCreateCollection,
  treeProps,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">R/</span>
        <div>
          <strong>RestClient</strong>
          <span>LOCAL WORKSPACE</span>
        </div>
        <button
          className="icon-button settings-button"
          aria-label="Open settings"
          onClick={onOpenSettings}
        >
          <Icon name="settings" />
        </button>
      </div>

      <div className="environment-selector">
        <label htmlFor="active-environment">ENVIRONMENT</label>
        <div>
          <select
            id="active-environment"
            value={workspace.settings.activeEnvironmentId ?? ''}
            onChange={(event) => void onSelectEnvironment(event.target.value || null)}
          >
            <option value="">No environment</option>
            {workspace.environments.map((environment) => (
              <option key={environment.id} value={environment.id}>
                {environment.name}
              </option>
            ))}
          </select>
          <button
            className="icon-button"
            onClick={onManageEnvironments}
            aria-label="Manage environments"
          >
            <Icon name="environments" />
          </button>
        </div>
      </div>

      <div className="sidebar-actions">
        <button className="primary-subtle" onClick={onCreateCollection}>
          <Icon name="add" /> New collection
        </button>
        <ImportButton onImport={onImport} />
      </div>
      <CollectionTree
        {...treeProps}
        collections={workspace.collections}
        selectedRequestId={selectedRequestId}
        onSelect={onSelect}
        onCreateCollection={onCreateCollection}
      />
      <footer className="sidebar-footer">
        <span className="local-dot" /> Local only · No sync
      </footer>
    </aside>
  );
}
