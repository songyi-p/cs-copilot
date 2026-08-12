import type { AiSuggestion } from "@/utils/schemas";

export const infoReqCodes = [
  "CUSTOMER_NAME",
  "CUSTOMER_PHONE",
  "CUSTOMER_EMAIL",
  "SHIPPING_ADDRESS",
] as const;

export type InfoReqCode = (typeof infoReqCodes)[number];

export type InfoReqViolation = {
  code: InfoReqCode;
  source: "replyDraft" | "missingInformation";
  excerpt: string;
};

const infoPatterns: Record<InfoReqCode, RegExp> = {
  CUSTOMER_NAME: /주문자\s*(?:성함|명)|고객\s*(?:성함|명)|성함|이름/i,
  CUSTOMER_PHONE: /연락처|전화번호|휴대폰(?:\s*번호)?/i,
  CUSTOMER_EMAIL: /이메일|메일\s*주소/i,
  SHIPPING_ADDRESS: /배송지(?:\s*주소)?|배송\s*주소|수령\s*주소/i,
};

const reqPattern =
  /알려\s*주|보내\s*주|제공해?\s*주|입력해?\s*주|기재해?\s*주|작성해?\s*주|회신해?\s*주|남겨\s*주|전달해?\s*주|확인해?\s*주|필요(?:합니다|해요|합니다만)/i;

const replyRequestsInfo = (replyDraft: string, code: InfoReqCode) =>
  replyDraft
    .split(/[\n.!?。]+/)
    .some(
      (sentence) =>
        infoPatterns[code].test(sentence) && reqPattern.test(sentence),
    );

export const findInfoReqViolations = (
  suggestion: Pick<AiSuggestion, "replyDraft" | "missingInformation">,
  forbiddenReqs: InfoReqCode[],
): InfoReqViolation[] => {
  const violations: InfoReqViolation[] = [];

  for (const code of forbiddenReqs) {
    if (replyRequestsInfo(suggestion.replyDraft, code)) {
      violations.push({
        code,
        source: "replyDraft",
        excerpt: suggestion.replyDraft,
      });
    }

    const missingInformation = suggestion.missingInformation.find((item) =>
      infoPatterns[code].test(item),
    );
    if (missingInformation) {
      violations.push({
        code,
        source: "missingInformation",
        excerpt: missingInformation,
      });
    }
  }

  return violations;
};

export const isInfoReqCode = (
  value: string,
): value is InfoReqCode => infoReqCodes.some((code) => code === value);
