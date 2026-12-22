// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ParentAuthDialog, type ParentAuthDialogProps } from './ParentAuthDialog';

function props(overrides: Partial<ParentAuthDialogProps> = {}): ParentAuthDialogProps {
  return {
    collectionId: 'collection',
    folderId: null,
    name: 'API',
    auth: undefined,
    onSave: vi.fn().mockResolvedValue(undefined),
    onClose: vi.fn(),
    onError: vi.fn(),
    ...overrides,
  };
}

describe('ParentAuthDialog', () => {
  it('defaults collections to no auth and does not offer invalid inheritance', () => {
    render(<ParentAuthDialog {...props()} />);
    expect(screen.getByLabelText('Auth type')).toHaveValue('none');
    expect(screen.queryByRole('option', { name: 'Inherit from parent' })).not.toBeInTheDocument();
    expect(screen.getByText(/unless a closer folder or request overrides/)).toBeInTheDocument();
  });

  it('defaults folders to inherit and permits inheritance', () => {
    render(<ParentAuthDialog {...props({ folderId: 'folder', name: 'Nested' })} />);
    expect(screen.getByLabelText('Auth type')).toHaveValue('inherit');
    expect(screen.getByRole('option', { name: 'Inherit from parent' })).toBeInTheDocument();
  });

  it('saves bearer config with the collection and folder IDs and then closes', async () => {
    const input = props({ folderId: 'nested' });
    render(<ParentAuthDialog {...input} />);
    fireEvent.change(screen.getByLabelText('Auth type'), { target: { value: 'bearer' } });
    fireEvent.change(screen.getByLabelText('Bearer token'), { target: { value: '{{apiToken}}' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save authentication' }));
    await waitFor(() =>
      expect(input.onSave).toHaveBeenCalledWith('collection', 'nested', {
        type: 'bearer',
        token: '{{apiToken}}',
      }),
    );
    expect(input.onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the dialog open and reports failure', async () => {
    const input = props({ onSave: vi.fn().mockRejectedValue(new Error('Disk unavailable')) });
    render(<ParentAuthDialog {...input} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save authentication' }));
    await waitFor(() => expect(input.onError).toHaveBeenCalledWith('Disk unavailable'));
    expect(input.onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('discards edits on cancel without saving', () => {
    const input = props();
    render(<ParentAuthDialog {...input} />);
    fireEvent.change(screen.getByLabelText('Auth type'), { target: { value: 'bearer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(input.onClose).toHaveBeenCalledTimes(1);
    expect(input.onSave).not.toHaveBeenCalled();
  });
});
