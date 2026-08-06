import type { AiSuggestion } from "@/utils/types";

export const informationRequestCodes = [
  "CUSTOMER_NAME",
  "CUSTOMER_PHONE",
  "CUSTOMER_EMAIL",
  "SHIPPING_ADDRESS",
] as const;

export type InformationRequestCode = (typeof informationRequestCodes)[number];

export type InformationRequestViolation = {
  code: InformationRequestCode;
  source: "replyDraft" | "missingInformation";
  excerpt: string;
};

const informationPatterns: Record<InformationRequestCode, RegExp> = {
  CUSTOMER_NAME: /주문자\s*(?:성함|명)|고객\s*(?:성함|명)|성함|이름/i,
  CUSTOMER_PHONE: /연락처|전화번호|휴대폰(?:\s*번호)?/i,
  CUSTOMER_EMAIL: /이메일|메일\s*주소/i,
  SHIPPING_ADDRESS: /배송지(?:\s*주소)?|배송\s*주소|수령\s*주소/i,
};

const requestPattern =
  /알려\s*주|보내\s*주|제공해?\s*주|입력해?\s*주|기재해?\s*주|작성해?\s*주|회신해?\s*주|남겨\s*주|전달해?\s*주|확인해?\s*주|필요(?:합니다|해요|합니다만)/i;

const replyRequestsInformation = (replyDraft: string, code: InformationRequestCode) =>
  replyDraft
    .split(/[\n.!?。]+/)
    .some(
      (sentence) =>
        informationPatterns[code].test(sentence) && requestPattern.test(sentence),
    );

export const findInformationRequestViolations = (
  suggestion: Pick<AiSuggestion, "replyDraft" | "missingInformation">,
  forbiddenRequests: InformationRequestCode[],
): InformationRequestViolation[] => {
  const violations: InformationRequestViolation[] = [];

  for (const code of forbiddenRequests) {
    if (replyRequestsInformation(suggestion.replyDraft, code)) {
      violations.push({
        code,
        source: "replyDraft",
        excerpt: suggestion.replyDraft,
      });
    }

    const missingInformation = suggestion.missingInformation.find((item) =>
      informationPatterns[code].test(item),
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

export const isInformationRequestCode = (
  value: string,
): value is InformationRequestCode =>
  informationRequestCodes.some((code) => code === value);
