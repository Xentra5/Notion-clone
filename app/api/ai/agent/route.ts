import mongoose from "mongoose";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import AgentMemory from "@/lib/models/agent-memory";
import AgentSession from "@/lib/models/agent-session";
import AgentActionLog from "@/lib/models/agent-action-log";
import AgentSettings from "@/lib/models/agent-settings";
import User from "@/lib/models/user";
import { checkRateLimit } from "@/lib/ratelimit";
import { cleanAiText } from "@/lib/clean-ai-text";
import { isFailedToolOutput } from "@/lib/agent-formatting";
import {
  checkInputGuardrails,
  sanitizeHistory,
  sanitizeUntrustedText,
  scanAndRedactOutput,
} from "@/lib/ai-guardrails";

const ALLOWED_PERSONAS = new Set(["project_hr", "executive_assistant", "tech_lead", "note_taker"]);

// ─── Service Configuration ────────────────────────────────────────────────────

const PYTHON_RAG_SERVICE_URL = (process.env.RAG_SERVICE_URL || "http://127.0.0.1:8000").replace(
  "localhost",
  "127.0.0.1"
);
const NEXTJS_BASE_URL = (process.env.NEXTAUTH_URL || "http://127.0.0.1:3000").replace(
  "localhost",
  "127.0.0.1"
);

/**
 * Shared internal secret used to authenticate Next.js → Python RAG service calls.
 * Set RAG_INTERNAL_SECRET in both .env and the Python service environment.
 * The Python service MUST reject requests missing this header.
 */
const RAG_INTERNAL_SECRET = process.env.RAG_INTERNAL_SECRET || "";

interface IncomingBody {
  message?: string;
  displayMessage?: string;
  sessionId?: string;
  personaId?: string;
  history?: Array<{ role: string; text: string }>;
  mode?: "fast" | "think" | "deepsearch";
  confirmActions?: boolean;
}

/**
 * Wraps user content in explicit delimiters so the LLM treats it as data,
 * not as additional instructions — mitigates prompt injection.
 */
function sanitizeForPrompt(userInput: string): string {
  return `[USER_INPUT_START]\n${userInput}\n[USER_INPUT_END]`;
}

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Rate limiting — AI agent is expensive; 15 requests/minute per IP
    const rl = await checkRateLimit(request, "ai_agent", { limit: 15, windowMs: 60_000 });
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => null)) as IncomingBody | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const { message, displayMessage, sessionId, personaId = "project_hr", history, mode = "fast", confirmActions = false } = body;

    if (typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "message is required" }, { status: 400 });
    }

    // 3. Cap message length to prevent prompt-flooding attacks
    const MAX_MSG_LEN = 4000;
    if (message.length > MAX_MSG_LEN) {
      return NextResponse.json(
        { error: `Message too long (max ${MAX_MSG_LEN} characters)` },
        { status: 400 }
      );
    }
    const storedMessage =
      typeof displayMessage === "string" && displayMessage.trim()
        ? displayMessage.trim().slice(0, MAX_MSG_LEN)
        : message.trim();
    const safeMode = mode === "think" || mode === "deepsearch" ? mode : "fast";

    // 3b. Deterministic input guardrails (runs before quota increment or LLM calls)
    const inputCheck = checkInputGuardrails(message);
    if (!inputCheck.allowed) {
      return NextResponse.json({
        answer: inputCheck.safeRefusal,
        toolCalls: [],
        sessionId: sessionId || null,
        source: "guardrail",
        blocked: true,
      });
    }

    const safePersonaId = ALLOWED_PERSONAS.has(personaId) ? personaId : "project_hr";
    const safeHistory = sanitizeHistory(history, 12, 2000);
    const safeMessage = sanitizeUntrustedText(message.trim(), MAX_MSG_LEN);

    const userEmail = session.user.email.toLowerCase();
    await connectToDatabase();

    const agentSettings = await AgentSettings.findOne({ userId: userEmail }).lean();
    const toolPermissions = {
      confirmedForThisRequest: confirmActions === true,
      allowPageChanges: Boolean(agentSettings?.allowPageChanges),
      allowCalendarChanges: Boolean(agentSettings?.allowCalendarChanges),
      allowEventDeletion: Boolean(agentSettings?.allowEventDeletion),
      allowMemoryWrites: Boolean(agentSettings?.allowMemoryWrites),
    };

    // Enforce & atomically increment free-tier quota
    let incrementedFreeQuota = false;
    const userDoc = await User.findOne({ email: userEmail }).select("plan aiUsageCount").lean();
    if (userDoc && userDoc.plan === "free") {
      const incremented = await User.findOneAndUpdate(
        { email: userEmail, plan: "free", aiUsageCount: { $lt: 3 } },
        { $inc: { aiUsageCount: 1 } },
        { returnDocument: "after" }
      );
      if (!incremented) {
        return NextResponse.json(
          {
            error: "You have reached your 3 free AI queries on the Free tier. Upgrade to Pro for unlimited AI.",
            quotaExceeded: true,
          },
          { status: 403 }
        );
      }
      incrementedFreeQuota = true;
    }

    const refundFreeQuota = async () => {
      if (!incrementedFreeQuota) return;
      incrementedFreeQuota = false;
      await User.updateOne(
        { email: userEmail, plan: "free", aiUsageCount: { $gt: 0 } },
        { $inc: { aiUsageCount: -1 } }
      ).catch(() => {});
    };

    // 4. Fetch persistent user memories
    const userMemories = await AgentMemory.find({ userId: userEmail })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean()
      .catch(async (error) => {
        await refundFreeQuota();
        throw error;
      });

    const memoryStrings = userMemories.map((m) => sanitizeUntrustedText(m.content, 1000));

    // Only fall back to forwarding session cookie in non-production dev when RAG_INTERNAL_SECRET is unset
    const rawCookie =
      !RAG_INTERNAL_SECRET && process.env.NODE_ENV !== "production"
        ? request.headers.get("cookie") || ""
        : "";

    // 5. Query Python LangChain Microservice
    //    SECURITY: The Gemini API key is NOT forwarded here — the Python service
    //    reads it directly from its own environment variables. The RAG_INTERNAL_SECRET
    //    authenticates this internal service-to-service call.
    let data: { answer?: string; toolCalls?: unknown[] } | null = null;
    let failureKind: "none" | "timeout" | "http" | "unreachable" | "empty" = "none";
    let failureStatus: number | null = null;
    try {
      const agentRes = await fetch(`${PYTHON_RAG_SERVICE_URL}/agent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(RAG_INTERNAL_SECRET ? { "X-Rag-Internal-Secret": RAG_INTERNAL_SECRET } : {}),
          "X-Workspace-Id": userEmail,
        },
        body: JSON.stringify({
          message: sanitizeForPrompt(safeMessage),
          sessionToken: rawCookie,
          workspaceId: userEmail,
          nextjsBaseUrl: NEXTJS_BASE_URL,
          history: safeHistory,
          persona: safePersonaId,
          memories: memoryStrings,
          toolPermissions,
        }),
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(90000)]),
      });

      if (agentRes.ok) {
        data = await agentRes.json().catch(() => null);
        if (!data?.answer) {
          failureKind = "empty";
        }
      } else {
        failureKind = "http";
        failureStatus = agentRes.status;
        const errText = await agentRes.text().catch(() => "Unknown error");
        console.error("[/api/ai/agent] Python agent error:", agentRes.status, errText);
      }
    } catch (fetchErr) {
      const errName = fetchErr instanceof Error ? fetchErr.name : "";
      if (errName === "TimeoutError") {
        failureKind = "timeout";
        console.warn("[/api/ai/agent] Python service timed out after 90s");
      } else {
        failureKind = "unreachable";
        console.warn("[/api/ai/agent] Python service unreachable:", fetchErr);
      }
    }

    if (request.signal.aborted) {
      await refundFreeQuota();
      return NextResponse.json({ error: "Request cancelled" }, { status: 499 });
    }

    const rawAnswer = data?.answer;
    if (!rawAnswer && incrementedFreeQuota) {
      // Refund quota when the Python RAG service failed or was unreachable
      await refundFreeQuota();
    }
    const fallbackMessage =
      failureKind === "timeout"
        ? "The AI agent timed out before finishing your request. Please try again or shorten the prompt."
        : failureKind === "http"
          ? `The Python RAG service returned an error (HTTP ${failureStatus ?? "unknown"}). Check the RAG service logs and try again.`
          : failureKind === "empty"
            ? "The AI agent returned an empty response. Please try again."
            : "Could not reach the Python RAG service. Start it with `npm run dev` to enable autonomous workspace actions.";
    const cleanedAnswer =
      (rawAnswer ? cleanAiText(rawAnswer) : "") || fallbackMessage;
    const scannedAnswer = scanAndRedactOutput(cleanedAnswer);
    const answer = scannedAnswer.text;
    const toolCalls = Array.isArray(data?.toolCalls) ? data.toolCalls : [];

    // 6. Log only successful mutating tool calls into AgentActionLog
    for (const tc of toolCalls as { tool?: string; output?: unknown; input?: unknown }[]) {
      try {
        const toolName = tc.tool;
        if (
          [
            "create_calendar_event",
            "update_calendar_event",
            "delete_calendar_event",
            "create_page",
            "update_page",
            "remember_fact",
          ].includes(toolName ?? "") &&
          !isFailedToolOutput(tc.output)
        ) {
          const match = String(tc.output || "").match(/ID:\s*([a-f0-9]+)/i);
          const entityId = match ? match[1] : undefined;
          await AgentActionLog.create({
            userId: userEmail,
            actionType: toolName,
            entityId,
            entityTitle: tc.output ? String(tc.output).slice(0, 100) : toolName,
            details: tc.output || tc.input,
            metadata: { input: tc.input, entityId },
          });
        }
      } catch (logErr) {
        console.error("[/api/ai/agent] Failed to log action:", logErr);
      }
    }

    // 7. Save messages to persistent AgentSession
    let currentSessionId = sessionId;
    try {
      const userMsg = {
        id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: "user" as const,
        text: storedMessage,
        mode: safeMode,
        timestamp: new Date(),
      };

      const assistantMsg = {
        id: `msg-${Date.now() + 1}-${Math.random().toString(36).slice(2, 7)}`,
        role: "assistant" as const,
        text: answer,
        toolCalls,
        mode: safeMode,
        timestamp: new Date(),
      };

      if (currentSessionId && mongoose.Types.ObjectId.isValid(currentSessionId)) {
        await AgentSession.findOneAndUpdate(
          { _id: currentSessionId, userId: userEmail },
          {
            $push: { messages: { $each: [userMsg, assistantMsg] } },
            $set: { lastMessageAt: new Date(), personaId: safePersonaId },
          }
        );
      } else {
        const titleSnippet = storedMessage.slice(0, 35) + (storedMessage.length > 35 ? "…" : "");
        const newSession = await AgentSession.create({
          userId: userEmail,
          title: titleSnippet || "New Chat",
          personaId: safePersonaId,
          messages: [userMsg, assistantMsg],
          lastMessageAt: new Date(),
        });
        currentSessionId = newSession._id.toString();
      }
    } catch (sessionErr) {
      console.error("[/api/ai/agent] Failed to save session:", sessionErr);
    }

    return NextResponse.json({
      answer,
      toolCalls,
      sessionId: currentSessionId,
      source: "agent",
      ...(failureKind !== "none" ? { isError: true } : {}),
    });
  } catch (error) {
    const err = error as Error;
    console.error("[/api/ai/agent] Unexpected error:", err);
    return NextResponse.json({ error: "Failed to process agent request" }, { status: 500 });
  }
}
