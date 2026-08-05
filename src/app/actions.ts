"use server";

import { AuthError } from "next-auth";
import { signIn, signOut } from "@/utils/auth";

export type DemoLoginState = {
  error: string;
};

export async function startDemoSession(
  _state: DemoLoginState,
  formData: FormData
): Promise<DemoLoginState> {
  const agentId = formData.get("agentId");

  if (typeof agentId !== "string" || !agentId.trim()) {
    return { error: "로그인할 계정을 선택해 주세요." };
  }

  try {
    await signIn("demo", { agentId, redirectTo: "/" });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        error:
          "데모 계정으로 로그인하지 못했습니다. DB 설정과 초기 데이터를 확인해 주세요.",
      };
    }
    throw error;
  }

  return { error: "" };
}

export async function endDemoSession() {
  await signOut({ redirectTo: "/" });
}

export async function switchDemoSession(formData: FormData) {
  const agentId = formData.get("agentId");

  if (typeof agentId !== "string" || !agentId.trim()) return;

  await signIn("demo", {
    agentId,
    redirectTo: "/",
  });
}
