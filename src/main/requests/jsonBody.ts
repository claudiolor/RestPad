import { stripComments } from 'jsonc-parser';

export class InvalidJsonBodyError extends Error {
  constructor() {
    super(
      'The JSON body is invalid after removing comments. Fix its syntax or remove trailing commas before sending.',
    );
    this.name = 'InvalidJsonBodyError';
  }
}

export function withoutJsonComments(document: string): string {
  return stripComments(document);
}

export function strictJsonForRequest(document: string): string {
  const withoutComments = withoutJsonComments(document);
  if (!withoutComments.trim()) return withoutComments;
  try {
    JSON.parse(withoutComments);
  } catch {
    throw new InvalidJsonBodyError();
  }
  return withoutComments;
}
