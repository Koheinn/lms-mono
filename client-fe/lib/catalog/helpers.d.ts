export function withQuery(
  path: string,
  params: Record<string, string | number | boolean | undefined | null>,
): string;

export function formatPrice(price: string): string;

export function formatDuration(seconds: number | null | undefined): string | null;

export function formatDate(value: string | null | undefined): string;

export function labelize(value: string): string;

export function clampPercent(value: number): number;

export function moveItem<T>(
  items: readonly T[],
  index: number,
  direction: -1 | 1,
): T[] | null;

export function isCourseEditable(status: string): boolean;

export function isSafeHttpUrl(value: string | null | undefined): value is string;

export function toEmbedUrl(raw: string): string | null;

export function isAbortError(error: unknown): boolean;
