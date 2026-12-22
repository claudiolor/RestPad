import { useState } from 'react';
import type { AuthConfig } from '../../../shared/models';
import { AuthEditor } from './AuthEditor';
import { Dialog } from './Dialog';

export interface ParentAuthDialogProps {
  collectionId: string;
  folderId: string | null;
  name: string;
  auth: AuthConfig | undefined;
  onSave(collectionId: string, folderId: string | null, auth: AuthConfig): Promise<void>;
  onClose(): void;
  onError(message: string): void;
}

export function ParentAuthDialog(props: ParentAuthDialogProps) {
  const isCollection = props.folderId === null;
  const initial: AuthConfig = isCollection
    ? props.auth && props.auth.type !== 'inherit'
      ? props.auth
      : { type: 'none' }
    : (props.auth ?? { type: 'inherit' });
  const [draft, setDraft] = useState<AuthConfig>(() => structuredClone(initial));
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await props.onSave(props.collectionId, props.folderId, draft);
      props.onClose();
    } catch (error) {
      props.onError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={`${isCollection ? 'Collection' : 'Folder'} authentication · ${props.name}`}
      onClose={props.onClose}
    >
      <div className="form-stack">
        <p className="field-help">
          {isCollection
            ? 'Folders and requests set to Inherit from parent use this collection’s authentication unless a closer folder or request overrides it.'
            : 'Requests inheriting authentication use the nearest configured folder, then the collection. An explicit request setting overrides all parents.'}
        </p>
        <AuthEditor auth={draft} onChange={setDraft} allowInherit={!isCollection} />
        <p className="field-help">
          Values are stored in collections.json. Use {'{{secretVariable}}'} for provider-backed
          secrets; resolved values are never stored here.
        </p>
        <div className="dialog-actions">
          <button className="secondary-button" disabled={busy} onClick={props.onClose}>
            Cancel
          </button>
          <button className="primary-button" disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save authentication'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
