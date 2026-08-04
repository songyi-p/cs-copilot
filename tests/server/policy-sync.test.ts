import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { parsePolicyMarkdown } from "@/app/api/_server/policy-sync";

test("정책 Markdown의 각 섹션 본문을 비어 있지 않게 파싱한다", async () => {
  const sourcePath = "src/data/policies/POL-DELIVERY-001.md";
  const source = await readFile(sourcePath, "utf8");
  const policy = parsePolicyMarkdown(source, sourcePath);

  assert.deepEqual(
    policy.sections.map(({ section }) => section),
    ["배송 예정일", "배송 지연", "배송지 변경", "배송 완료 미수령"],
  );
  assert.ok(policy.sections.every(({ content }) => content.length > 0));
  assert.match(policy.sections[1].content, /3,000원 쿠폰/);
});
