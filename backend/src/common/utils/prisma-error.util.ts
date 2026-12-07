type PrismaKnownError = {
  code?: string;
  meta?: { target?: string[] | string };
};

function asKnownError(error: unknown): PrismaKnownError | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return error as PrismaKnownError;
  }
  return null;
}

export function isUniqueViolation(error: unknown): boolean {
  return asKnownError(error)?.code === 'P2002';
}

export function isForeignKeyViolation(error: unknown): boolean {
  return asKnownError(error)?.code === 'P2003';
}

export function uniqueTargets(error: unknown): string[] {
  const target = asKnownError(error)?.meta?.target;
  if (Array.isArray(target)) {
    return target.map(String);
  }
  if (typeof target === 'string') {
    return [target];
  }
  return [];
}
