// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EnvironmentVariable } from '../../../shared/models';
import { SecretVariableEditor } from './SecretVariableEditor';

const secret: EnvironmentVariable = {
  id: 'secret',
  key: 'TOKEN',
  kind: 'secret',
  enabled: true,
  providerId: 'onepassword',
  reference: 'op://Vault/Item/token',
};

describe('SecretVariableEditor', () => {
  it('renders only provider metadata and an op reference, never a plaintext secret value field', () => {
    render(
      <SecretVariableEditor variable={secret} index={0} onChange={vi.fn()} onRemove={vi.fn()} />,
    );
    expect(screen.getByLabelText('Variable 1 provider')).toHaveValue('onepassword');
    expect(screen.getByLabelText('Variable 1 secret reference')).toHaveValue(
      'op://Vault/Item/token',
    );
    expect(screen.getByLabelText('Variable 1 secret reference').parentElement).toHaveClass(
      'environment-secret-fields',
    );
    expect(screen.queryByLabelText('Variable 1 value')).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/resolved value never enters this window/)).not.toBeInTheDocument();
  });

  it('switches between text and 1Password secret representations without retaining a plaintext value', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <SecretVariableEditor
        variable={{ ...secret, kind: 'text', value: '' }}
        index={0}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('Variable 1 kind'), { target: { value: 'secret' } });
    expect(onChange).toHaveBeenLastCalledWith({
      id: 'secret',
      key: 'TOKEN',
      enabled: true,
      kind: 'secret',
      providerId: 'onepassword',
      reference: '',
    });
    rerender(
      <SecretVariableEditor variable={secret} index={0} onChange={onChange} onRemove={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText('Variable 1 secret reference'), {
      target: { value: 'op://New/Item/field' },
    });
    expect(onChange).toHaveBeenLastCalledWith({ ...secret, reference: 'op://New/Item/field' });
  });
});
