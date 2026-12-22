import type { ImportKind } from '../../../shared/models';
import { Icon } from './Icon';

export function ImportButton({ onImport }: { onImport(kind: ImportKind): void }) {
  return (
    <details className="import-menu">
      <summary className="secondary-button">
        Import <Icon name="chevronDown" />
      </summary>
      <div className="menu-popover">
        <button onClick={() => onImport('collection')}>Postman collection…</button>
        <button onClick={() => onImport('environment')}>Postman environment…</button>
      </div>
    </details>
  );
}
