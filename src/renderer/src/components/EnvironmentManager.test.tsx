// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Environment } from '../../../shared/models';
import { EnvironmentManager } from './EnvironmentManager';

const source: Environment = {
  id: 'development',
  name: 'Development',
  variables: [{ id: 'host', key: 'host', kind: 'text', value: 'localhost:3000', enabled: true }],
};
const duplicated: Environment = {
  id: 'development-copy',
  name: 'Development copy',
  variables: [
    { id: 'new-host', key: 'host', kind: 'text', value: 'localhost:3000', enabled: true },
  ],
};

function props() {
  return {
    environments: [source],
    activeEnvironmentId: source.id,
    onSave: vi.fn().mockResolvedValue(undefined),
    onCreate: vi.fn().mockResolvedValue(source),
    onClone: vi.fn().mockResolvedValue(duplicated),
    onDelete: vi.fn().mockResolvedValue(undefined),
    onActivate: vi.fn().mockResolvedValue(undefined),
    onClose: vi.fn(),
    onError: vi.fn(),
  } satisfies Parameters<typeof EnvironmentManager>[0];
}

function openOptions(name: string) {
  fireEvent.click(screen.getByRole('button', { name: `Actions for ${name}` }));
}

describe('EnvironmentManager save feedback', () => {
  it('shows Saving while pending and hides Saved after 1500 ms', async () => {
    const input = props();
    let finishSave!: () => void;
    input.onSave.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    render(<EnvironmentManager {...input} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save environment' }));
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    finishSave();
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    expect(screen.getByRole('button', { name: 'Save environment' })).toBeEnabled();
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument(), {
      timeout: 2500,
    });
  });

  it('does not notify success after a failed save', async () => {
    const input = props();
    input.onSave.mockRejectedValue(new Error('Cannot save'));
    render(<EnvironmentManager {...input} />);
    fireEvent.click(screen.getByRole('button', { name: 'Save environment' }));
    await waitFor(() => expect(input.onError).toHaveBeenCalledWith('Cannot save'));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save environment' })).toBeEnabled();
  });
});

describe('EnvironmentManager options menu', () => {
  it('hides Set active for the active environment and clones through the options menu', async () => {
    const input = props();
    render(<EnvironmentManager {...input} />);
    openOptions('Development');
    expect(screen.queryByRole('button', { name: 'Set active' })).not.toBeInTheDocument();
    const cloneAction = screen.getByRole('button', { name: 'Clone' });
    expect(cloneAction.querySelector('svg[data-icon="clone"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    fireEvent.click(cloneAction);
    await waitFor(() => expect(input.onClone).toHaveBeenCalledWith('development'));
    expect(await screen.findByDisplayValue('Development copy')).toBeInTheDocument();
    expect(input.onActivate).not.toHaveBeenCalled();
    openOptions('Development copy');
    expect(screen.getByRole('button', { name: 'Set active' })).toBeInTheDocument();
  });

  it('reports clone failures without clearing the source draft', async () => {
    const input = props();
    input.onClone.mockRejectedValue(new Error('Read only workspace'));
    render(<EnvironmentManager {...input} />);
    openOptions('Development');
    fireEvent.click(screen.getByRole('button', { name: 'Clone' }));
    await waitFor(() => expect(input.onError).toHaveBeenCalledWith('Read only workspace'));
    expect(screen.getByDisplayValue('Development')).toBeInTheDocument();
  });

  it('deletes through the same options menu after confirmation', async () => {
    const input = props();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<EnvironmentManager {...input} />);
    openOptions('Development');
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(input.onDelete).toHaveBeenCalledWith('development'));
    expect(screen.getByText('Create or select an environment.')).toBeInTheDocument();
  });
});
