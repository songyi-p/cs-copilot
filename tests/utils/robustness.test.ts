import assert from "node:assert/strict";
import test from "node:test";
import { formatDate, formatDateTime } from "@/utils/formatters";

test("잘못되거나 범위를 벗어난 날짜는 안전한 대체값으로 표시한다", () => {
  assert.equal(formatDate(null), "-");
  assert.equal(formatDate(""), "-");
  assert.equal(formatDate("2026-13-01"), "-");
  assert.equal(formatDate("2026-02-30"), "-");
  assert.equal(formatDateTime(undefined), "-");
  assert.equal(formatDateTime("2026-08-04T24:00:00Z"), "-");
  assert.equal(formatDateTime("invalid"), "-");
});

test("정상 날짜의 기존 표시 형식을 유지한다", () => {
  assert.equal(formatDate("2026-08-04"), "8월 4일");
  assert.equal(formatDateTime("2026-08-04T14:05:00Z"), "2026. 8. 4. 14:05");
});
