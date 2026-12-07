import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clampPercent,
  formatDate,
  formatDuration,
  formatPrice,
  isCourseEditable,
  isSafeHttpUrl,
  labelize,
  moveItem,
  toEmbedUrl,
  withQuery,
} from "./helpers.mjs";

describe("catalog display helpers", () => {
  it("builds query strings and skips empty values", () => {
    assert.equal(
      withQuery("/courses", {
        q: "react",
        page: 2,
        categoryId: "",
        difficulty: undefined,
        order: "asc",
      }),
      "/courses?q=react&page=2&order=asc",
    );
    assert.equal(withQuery("/courses", {}), "/courses");
  });

  it("formats free and paid prices", () => {
    assert.equal(formatPrice("0.00"), "Free");
    assert.equal(formatPrice("0"), "Free");
    assert.equal(formatPrice("not-a-number"), "Free");
    assert.equal(formatPrice("19.5"), "$19.50");
  });

  it("formats duration and dates", () => {
    assert.equal(formatDuration(null), null);
    assert.equal(formatDuration(20), "< 1 min");
    assert.equal(formatDuration(30), "1 min");
    assert.equal(formatDuration(90), "2 min");
    assert.equal(formatDuration(3600), "1h");
    assert.equal(formatDuration(5400), "1h 30m");
    assert.equal(formatDate(""), "—");
    assert.equal(formatDate("not-a-date"), "—");
    assert.match(formatDate("2024-06-15T12:00:00.000Z"), /2024/);
  });

  it("labelizes enums and clamps percents", () => {
    assert.equal(labelize("PENDING_REVIEW"), "Pending Review");
    assert.equal(clampPercent(100.4), 100);
    assert.equal(clampPercent(-4), 0);
    assert.equal(clampPercent(Number.NaN), 0);
  });

  it("moves items without mutating the source", () => {
    const source = ["a", "b", "c"];
    assert.deepEqual(moveItem(source, 0, -1), null);
    assert.deepEqual(moveItem(source, 1, 1), ["a", "c", "b"]);
    assert.deepEqual(source, ["a", "b", "c"]);
  });

  it("treats only draft and rejected courses as editable", () => {
    assert.equal(isCourseEditable("DRAFT"), true);
    assert.equal(isCourseEditable("REJECTED"), true);
    assert.equal(isCourseEditable("PUBLISHED"), false);
    assert.equal(isCourseEditable("PENDING_REVIEW"), false);
  });

  it("accepts http(s) urls and builds trusted embeds", () => {
    assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
    assert.equal(isSafeHttpUrl("https://cdn.example.com/a.mp4"), true);
    assert.equal(
      toEmbedUrl("https://www.youtube.com/watch?v=abc_123"),
      "https://www.youtube.com/embed/abc_123",
    );
    assert.equal(
      toEmbedUrl("https://youtu.be/abc123"),
      "https://www.youtube.com/embed/abc123",
    );
    assert.equal(
      toEmbedUrl("https://vimeo.com/12345"),
      "https://player.vimeo.com/video/12345",
    );
    assert.equal(toEmbedUrl("https://example.com/file.mp4"), null);
    assert.equal(toEmbedUrl("javascript:alert(1)"), null);
  });
});
