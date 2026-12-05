import assert from "node:assert/strict";
import { describe, it } from "node:test";

function canSubmitNewApplication(role, application) {
  if (role !== "STUDENT") return false;
  if (!application) return true;
  return application.status === "REJECTED";
}

function showReviewActions(status) {
  return status === "PENDING";
}

describe("instructor application UI rules", () => {
  it("only students without pending/approved apps can submit", () => {
    assert.equal(canSubmitNewApplication("STUDENT", null), true);
    assert.equal(
      canSubmitNewApplication("STUDENT", { status: "REJECTED" }),
      true,
    );
    assert.equal(
      canSubmitNewApplication("STUDENT", { status: "PENDING" }),
      false,
    );
    assert.equal(
      canSubmitNewApplication("STUDENT", { status: "APPROVED" }),
      false,
    );
    assert.equal(canSubmitNewApplication("INSTRUCTOR", null), false);
    assert.equal(canSubmitNewApplication("ADMIN", null), false);
  });

  it("shows review actions only for pending applications", () => {
    assert.equal(showReviewActions("PENDING"), true);
    assert.equal(showReviewActions("APPROVED"), false);
    assert.equal(showReviewActions("REJECTED"), false);
  });
});
