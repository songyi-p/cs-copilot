import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getAiDiagnostics, getAiErrorStatus, streamAiSuggestion } from "../_server/ai-suggestion";
import { requireCurrentAgent } from "../_server/current-agent";
import { ServerError } from "../_server/errors";
import { buildAiRequest } from "../_server/ai-request";
import { JsonStringFieldExtractor } from "@/utils/json-stream";
import { z } from "zod";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const requestId = randomUUID();
  const startedAt = performance.now();
  let agent;
  try {
    agent = await requireCurrentAgent();
  } catch (error) {
    const message = error instanceof ServerError ? error.message : "로그인이 필요합니다.";
    const status = error instanceof ServerError ? error.status : 401;
    return NextResponse.json({ error: message }, { status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "요청 본문이 올바른 JSON이 아닙니다." }, { status: 400 });
  }

  let ticketId: string;
  try {
    ticketId = z
      .object({ ticketId: z.string().trim().min(1).max(100) })
      .strict()
      .parse(body).ticketId;
  } catch {
    return NextResponse.json({ error: "티켓 식별자가 올바르지 않습니다." }, { status: 400 });
  }

  try {
    const input = await buildAiRequest(ticketId, agent, requestId);
    const encoder = new TextEncoder();
    const abortController = new AbortController();
    let closed = false;
    const abortUpstream = () => abortController.abort();
    request.signal.addEventListener("abort", abortUpstream, { once: true });
    const send = (controller: ReadableStreamDefaultController<Uint8Array>, value: unknown) => {
      if (!closed) controller.enqueue(encoder.encode(`${JSON.stringify(value)}\n`));
    };
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const replyDraftExtractor = new JsonStringFieldExtractor("replyDraft", (draftDelta) => {
          send(controller, { type: "draft_delta", delta: draftDelta });
        });
        try {
          const suggestion = await streamAiSuggestion(
            input,
            (delta) => replyDraftExtractor.push(delta),
            requestId,
            abortController.signal,
          );
          replyDraftExtractor.finish();
          send(controller, { type: "result", suggestion });
          console.info("[ai-suggestion] request-completed", {
            requestId,
            totalMs: Math.round(performance.now() - startedAt),
          });
        } catch (error) {
          if (!abortController.signal.aborted) {
            console.error("[ai-suggestion] request failed", {
              requestId,
              totalMs: Math.round(performance.now() - startedAt),
              ...getAiDiagnostics(error),
            });
            send(controller, { type: "error", message: "AI 제안을 생성하지 못했습니다." });
          }
        } finally {
          request.signal.removeEventListener("abort", abortUpstream);
          if (!closed) {
            closed = true;
            controller.close();
          }
        }
      },
      cancel() {
        closed = true;
        abortUpstream();
      },
    });
    return new Response(stream, {
      headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" },
    });
  } catch (error) {
    const status = getAiErrorStatus(error);
    const diagnostics = getAiDiagnostics(error);
    console.error("[ai-suggestion] request failed", {
      requestId,
      totalMs: Math.round(performance.now() - startedAt),
      ...diagnostics,
    });
    const message =
      status === 503
        ? "AI 제안 기능이 아직 설정되지 않았습니다."
        : "AI 제안을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.";
    return NextResponse.json({ error: message }, { status });
  }
}
