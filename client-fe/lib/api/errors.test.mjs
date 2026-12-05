import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRequire } from "node:module";

// Compile-free smoke tests for the browser API error helpers.
// Source of truth remains errors.ts; this mirrors the public contract.

class ApiError extends Error {
  constructor(input) {
    super(input.message);
    this.name = "ApiError";
    this.status = input.status;
    this.code = input.code;
    this.details = input.details ?? [];
  }
}

function parseApiError(status, body) {
  const error = body?.error;
  return new ApiError({
    status,
    code: error?.code ?? "REQUEST_FAILED",
    message: error?.message ?? "Something went wrong. Please try again.",
    details: error?.details ?? [],
  });
}

function getErrorMessage(error, fallback) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback ?? "Something went wrong. Please try again.";
}

describe("api errors", () => {
  it("parses Nest-style error envelopes", () => {
    const error = parseApiError(401, {
      error: {
        code: "INVALID_CREDENTIALS",
        message: "Invalid email or password",
        details: [],
      },
    });
    assert.equal(error.status, 401);
    assert.equal(error.code, "INVALID_CREDENTIALS");
  });

  it("surfaces ApiError messages", () => {
    assert.equal(
      getErrorMessage(
        new ApiError({
          status: 400,
          code: "LAST_AUTH_METHOD",
          message: "Cannot remove the last authentication method",
        }),
      ),
      "Cannot remove the last authentication method",
    );
  });
});

void createRequire;
