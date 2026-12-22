export interface ImportWarning {
  item: string;
  message: string;
}

export const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

export const stringValue = (value: unknown, fallback = ''): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;

export const formatWarnings = (warnings: ImportWarning[]): string[] =>
  warnings.map(({ item, message }) => `${item}: ${message}`);
