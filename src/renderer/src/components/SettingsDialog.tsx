import { useState } from 'react';
import type { AppSettings, ProviderAvailability } from '../../../shared/models';
import { getClient } from '../api/client';
import { Dialog } from './Dialog';

interface SettingsDialogProps {
  settings: AppSettings;
  onSave(settings: AppSettings): Promise<void>;
  onClose(): void;
  onError(message: string): void;
}

export function SettingsDialog({ settings, onSave, onClose, onError }: SettingsDialogProps) {
  const [draft, setDraft] = useState(structuredClone(settings));
  const [provider, setProvider] = useState<ProviderAvailability | null>(null);
  const validAutomaticLimit =
    Number.isInteger(draft.automaticBodyVersionLimit) &&
    draft.automaticBodyVersionLimit >= 0 &&
    draft.automaticBodyVersionLimit <= 100;

  const save = () => {
    void onSave(draft)
      .then(onClose)
      .catch((error) => onError((error as Error).message));
  };
  const checkProvider = () => {
    void getClient()
      .getProviderStatus('onepassword')
      .then(setProvider)
      .catch((error) => onError((error as Error).message));
  };

  return (
    <Dialog title="Settings" onClose={onClose}>
      <form
        className="form-stack"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <section>
          <h3>Body history</h3>
          <label>
            Automatic versions per request
            <input
              type="number"
              min={0}
              max={100}
              aria-label="Automatic version limit"
              value={draft.automaticBodyVersionLimit}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  automaticBodyVersionLimit: Number(event.target.value),
                })
              }
            />
          </label>
          <p className="field-help">
            Keep 0–100 automatic saves. Named versions are always retained.
          </p>
        </section>

        <section className="settings-divider">
          <h3>1Password provider</h3>
          <label>
            Account name or UUID
            <input
              aria-label="1Password account"
              autoComplete="off"
              value={draft.onePasswordAccount}
              placeholder="Personal or account UUID"
              onChange={(event) => {
                setDraft({ ...draft, onePasswordAccount: event.target.value });
                setProvider(null);
              }}
            />
          </label>
          <p className="field-help">
            Enable “Integrate with 1Password SDKs” in 1Password → Settings → Developer.
            Authorization is requested by your desktop app when needed.
          </p>
          <button type="button" className="secondary-button" onClick={checkProvider}>
            Check provider configuration
          </button>
          {provider && (
            <p className={provider.available ? 'provider-status available' : 'provider-status'}>
              {provider.message}
            </p>
          )}
        </section>

        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary-button" disabled={!validAutomaticLimit}>
            Save settings
          </button>
        </div>
      </form>
    </Dialog>
  );
}
