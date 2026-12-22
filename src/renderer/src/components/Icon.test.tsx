// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';

describe('Icon', () => {
  it('renders a decorative SVG from the shared registry with typed size and class', () => {
    const { container, rerender } = render(
      <Icon name="settings" size={20} className="settings-icon" />,
    );
    const icon = container.querySelector('svg');
    expect(icon).toHaveAttribute('data-icon', 'settings');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveAttribute('width', '20');
    expect(icon).toHaveAttribute('height', '20');
    expect(icon).toHaveClass('settings-icon');
    expect(icon).toContainHTML('<circle');
    rerender(<Icon name="rename" />);
    expect(container.querySelector('svg')).toHaveAttribute('data-icon', 'rename');
  });
});
