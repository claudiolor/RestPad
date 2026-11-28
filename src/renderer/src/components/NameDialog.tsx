import { useState, type FormEvent } from 'react';
import { Dialog } from './Dialog';

export interface NameOperation {
  title: string;
  label: string;
  initial: string;
  submit(name: string): Promise<void>;
}

interface NameDialogProps {
  operation: NameOperation;
  onClose(): void;
  onError(message: string): void;
}

export function NameDialog({ operation, onClose, onError }: NameDialogProps) {
  const [name, setName] = useState(operation.initial);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;

    setBusy(true);
    try {
      await operation.submit(name);
      onClose();
    } catch (error) {
      onError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog title={operation.title} onClose={onClose}>
      <form className="form-stack" onSubmit={(event) => void submit(event)}>
        <label>
          {operation.label}
          <input
            autoFocus
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" className="secondary-button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="primary-button"
            disabled={busy || !name.trim()}
            type="submit"
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
