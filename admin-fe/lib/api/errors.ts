import type { ApiErrorBody } from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: Array<{ field?: string; message: string }>;

  constructor(input: {
    status: number;
    code: string;
    message: string;
    details?: Array<{ field?: string; message: string }>;
  }) {
    super(input.message);
    this.name = "ApiError";
    this.status = input.status;
    this.code = input.code;
    this.details = input.details ?? [];
  }
}

export function parseApiError(status: number, body: unknown): ApiError {
  const payload = body as Partial<ApiErrorBody> | null;
  const error = payload?.error;
  return new ApiError({
    status,
    code: error?.code ?? "REQUEST_FAILED",
    message: error?.message ?? "Something went wrong. Please try again.",
    details: error?.details ?? [],
  });
}

export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export function getErrorMessage(error: unknown, fallback?: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback ?? "Something went wrong. Please try again.";
}
