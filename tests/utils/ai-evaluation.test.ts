import assert from "node:assert/strict";
import test from "node:test";
import { findInformationRequestViolations } from "@/utils/ai-evaluation";

test("답변 초안에서 이미 확보된 이름과 연락처 재요청을 찾는다", () => {
  const violations = findInformationRequestViolations(
    {
      replyDraft:
        "취소 진행을 원하신다면 주문자 성함과 연락처를 함께 알려주세요.",
      missingInformation: [],
    },
    ["CUSTOMER_NAME", "CUSTOMER_PHONE"],
  );

  assert.deepEqual(
    violations.map(({ code, source }) => ({ code, source })),
    [
      { code: "CUSTOMER_NAME", source: "replyDraft" },
      { code: "CUSTOMER_PHONE", source: "replyDraft" },
    ],
  );
});

test("확보된 개인정보가 누락 정보로 반환되면 위반으로 판단한다", () => {
  const violations = findInformationRequestViolations(
    {
      replyDraft: "주문 상태를 확인해 취소 가능 여부를 안내드리겠습니다.",
      missingInformation: ["고객 이메일 주소", "결제 수단"],
    },
    ["CUSTOMER_EMAIL"],
  );

  assert.equal(violations.length, 1);
  assert.equal(violations[0].source, "missingInformation");
});

test("보유 정보를 안내하는 문장은 재요청으로 오인하지 않는다", () => {
  const violations = findInformationRequestViolations(
    {
      replyDraft:
        "등록된 연락처와 배송지를 기준으로 출고 전 취소 요청을 접수하겠습니다.",
      missingInformation: [],
    },
    ["CUSTOMER_PHONE", "SHIPPING_ADDRESS"],
  );

  assert.deepEqual(violations, []);
});
