import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

if (typeof Range !== 'undefined' && !Range.prototype.getClientRects) {
  Range.prototype.getClientRects = function getClientRects(): DOMRectList {
    const rect = new DOMRect();
    return Object.assign([rect], {
      item: (index: number) => (index === 0 ? rect : null),
    }) as unknown as DOMRectList;
  };
}

afterEach(() => cleanup());
