import assert from "node:assert/strict";
import test from "node:test";
import { JsonStringFieldExtractor } from "@/utils/json-stream";

test("분할된 JSON 문자열에서 replyDraft만 올바르게 추출한다", () => {
  let replyDraft = "";
  const extractor = new JsonStringFieldExtractor("replyDraft", (text) => {
    replyDraft += text;
  });

  const output = JSON.stringify({
    replyDraft: '안녕\n"고객님" 😀',
    recommendedAction: "ESCALATE",
  });
  for (const chunk of [output.slice(0, 10), output.slice(10, 22), output.slice(22, 35), output.slice(35)]) {
    extractor.push(chunk);
  }
  extractor.finish();

  assert.equal(replyDraft, '안녕\n"고객님" 😀');
});
