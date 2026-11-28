// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Environment } from '../../../shared/models';
import { EnvironmentManager } from './EnvironmentManager';

const source: Environment = { id: 'development', name: 'Development', variables: [{ id: 'host', key: 'host', kind: 'text', value: 'localhost:3000', enabled: true }] };
const duplicated: Environment = { id: 'development-copy', name: 'Development copy', variables: [{ id: 'new-host', key: 'host', kind: 'text', value: 'localhost:3000', enabled: true }] };

function props() {
  return {
    environments: [source], activeEnvironmentId: source.id,
    onSave: vi.fn().mockResolvedValue(undefined), onCreate: vi.fn().mockResolvedValue(source), onClone: vi.fn().mockResolvedValue(duplicated),
    onDelete: vi.fn().mockResolvedValue(undefined), onActivate: vi.fn().mockResolvedValue(undefined), onClose: vi.fn(), onError: vi.fn(),
  } satisfies Parameters<typeof EnvironmentManager>[0];
}

describe('EnvironmentManager cloning', () => {
  it('clones the current environment and selects it without changing the active environment', async () => {
    const input = props();
    render(<EnvironmentManager {...input} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clone' }));
    await waitFor(() => expect(input.onClone).toHaveBeenCalledWith('development'));
    expect(await screen.findByDisplayValue('Development copy')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Set active' })).toBeInTheDocument();
    expect(input.onActivate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Clone' }).querySelector('svg[data-icon="clone"]')).toBeInTheDocument();
  });

  it('reports clone failures without clearing the source draft', async () => {
    const input = props();
    input.onClone.mockRejectedValue(new Error('Read only workspace'));
    render(<EnvironmentManager {...input} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clone' }));
    await waitFor(() => expect(input.onError).toHaveBeenCalledWith('Read only workspace'));
    expect(screen.getByDisplayValue('Development')).toBeInTheDocument();
  });
});
