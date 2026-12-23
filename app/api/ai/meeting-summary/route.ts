import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/lib/models/user";
import { serverCache, hashQuery } from "@/lib/cache";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  buildWorkspaceSystemInstruction,
  checkInputGuardrails,
  GEMINI_SAFETY_SETTINGS,
  sanitizeUntrustedText,
  scanAndRedactOutput,
} from "@/lib/ai-guardrails";

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://localhost:8000";
/**
 * Shared internal secret — authenticates Next.js → Python RAG service calls.
 * SECURITY: The GEMINI_API_KEY is NOT forwarded to the Python service.
 * The Python service reads it directly from its own environment variables.
 */
const RAG_INTERNAL_SECRET = process.env.RAG_INTERNAL_SECRET || "";
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limit: 10 meeting summaries per minute per IP
  const rl = await checkRateLimit(request, "meeting_summary", { limit: 10, windowMs: 60_000 });
  if (!rl.success) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment." }, { status: 429 });
  }

  const userEmail = session.user.email.toLowerCase();
  const body = await request.json().catch(() => null);
  if (!body || typeof body.transcript !== "string" || !body.transcript.trim()) {
    return NextResponse.json({ error: "Missing transcript" }, { status: 400 });
  }

  const { title = "Meeting" } = body as { transcript: string; title?: string };
  // Cap transcript length to prevent prompt-flooding / cost attacks
  const MAX_TRANSCRIPT_LEN = 50_000;
  const transcript = (body.transcript as string).slice(0, MAX_TRANSCRIPT_LEN);
  const safeTitle = sanitizeUntrustedText(String(title || "Meeting"), 200);
  const safeTranscript = sanitizeUntrustedText(transcript, MAX_TRANSCRIPT_LEN);

  const guardCheck = checkInputGuardrails(`${safeTitle}\n${safeTranscript.slice(0, 2000)}`);
  if (!guardCheck.allowed) {
    return NextResponse.json({
      summary: guardCheck.safeRefusal || "Request blocked by workspace safety policy.",
      keyDecisions: [],
      actionItems: [],
      topics: [],
      blocked: true,
    });
  }
  const meetingCacheKey = `ai:meeting:${hashQuery(`${userEmail}:${title}:${transcript}`, true)}`;

  // 1. Check L1/L2 cache BEFORE charging free quota
  const cachedSummary = await serverCache.getDistributed(meetingCacheKey);
  if (cachedSummary) {
    return NextResponse.json(cachedSummary);
  }

  await connectToDatabase();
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
  }

  // ── Try FastAPI RAG service first — it reads GEMINI_API_KEY from its own env ──
  try {
    const ragRes = await fetch(`${RAG_SERVICE_URL}/meeting-summary`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Rag-Internal-Secret": RAG_INTERNAL_SECRET,
      },
      // SECURITY: geminiApiKey is intentionally NOT sent in the body.
      // The Python service reads GEMINI_API_KEY from its own environment.
      body: JSON.stringify({ transcript, title }),
      signal: AbortSignal.timeout(30_000),
    });
    if (ragRes.ok) {
      const data = await ragRes.json();
      serverCache.set(meetingCacheKey, data, 600); // 10 minutes
      return NextResponse.json(data);
    }
  } catch {
    // FastAPI not running — fall through to direct Gemini call
  }


  // ── Direct Gemini fallback ────────────────────────────────────────────────
  if (!GEMINI_API_KEY) {
    return NextResponse.json({
      summary: "AI summarization unavailable. Ensure the RAG service is running or set GEMINI_API_KEY in .env.",
      keyDecisions: [],
      actionItems: [],
      topics: [],
    });
  }

  try {
    const prompt = `Output EXACTLY this JSON schema (raw JSON only, no markdown fences):
{
  "summary": "<2-4 sentence plain-english summary of the full meeting>",
  "keyDecisions": ["<decision 1>", "<decision 2>"],
  "actionItems": ["<action item 1>", "<action item 2>"],
  "topics": ["<topic 1>", "<topic 2>", "<topic 3>"]
}
Rules: max 5 keyDecisions, max 6 actionItems, max 6 topics. Use ONLY facts from <meeting_transcript>.

Meeting Title: ${safeTitle}
<meeting_transcript>
${safeTranscript}
</meeting_transcript>`;
    const cleanKey = GEMINI_API_KEY.replace(/^["']|["']$/g, "").trim();
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: buildWorkspaceSystemInstruction("meeting") }] },
          contents: [{ parts: [{ text: prompt }] }],
          safetySettings: GEMINI_SAFETY_SETTINGS,
          generationConfig: { temperature: 0.2 },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("[meeting-summary direct-gemini error]", errText);
      throw new Error(`Gemini API failed with status ${response.status}`);
    }

    const data = await response.json();
    let raw = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

    // Strip markdown fences if model added them
    const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/.exec(raw);
    if (fenceMatch) {
      raw = fenceMatch[1].trim();
    }

    const parsed = JSON.parse(raw) as {
      summary?: string;
      keyDecisions?: string[];
      actionItems?: string[];
      topics?: string[];
    };
    const result = {
      summary: scanAndRedactOutput(parsed.summary ?? "").text,
      keyDecisions: (parsed.keyDecisions ?? []).map((item) => scanAndRedactOutput(item).text),
      actionItems: (parsed.actionItems ?? []).map((item) => scanAndRedactOutput(item).text),
      topics: (parsed.topics ?? []).map((item) => scanAndRedactOutput(item).text),
    };
    serverCache.set(meetingCacheKey, result, 600);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[meeting-summary direct-gemini error]", err);
    return NextResponse.json({
      summary: "Could not generate summary. Please try again.",
      keyDecisions: [],
      actionItems: [],
      topics: [],
    });
  }
}
