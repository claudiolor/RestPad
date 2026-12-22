import { useEffect, useId, useRef, useState } from 'react';
import { Icon, type IconName } from './Icon';

export interface OptionsMenuItem {
  text: string;
  icon: IconName;
  label: string;
  danger?: boolean;
  onSelect(): void;
}

export function OptionsMenu({
  name,
  actions,
  className,
}: {
  name: string;
  actions: OptionsMenuItem[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);
  return (
    <span
      className={`tree-actions${open ? ' menu-open' : ''}${className ? ` ${className}` : ''}`}
      ref={container}
    >
      <button
        ref={trigger}
        className="tree-options-trigger"
        title="Options"
        aria-label={`Actions for ${name}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((current) => !current);
        }}
      >
        <Icon name="more" />
      </button>
      {open && (
        <span
          className="tree-options-popover"
          id={menuId}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
        >
          {actions.map((action) => (
            <button
              key={action.label}
              className={action.danger ? 'danger-ghost' : undefined}
              aria-label={action.label}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                setOpen(false);
                action.onSelect();
              }}
            >
              <Icon name={action.icon} className="tree-option-icon" />
              <span>{action.text}</span>
            </button>
          ))}
        </span>
      )}
    </span>
  );
}
