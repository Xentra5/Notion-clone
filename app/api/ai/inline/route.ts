import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { checkRateLimit } from "@/lib/ratelimit";
import { cleanAiText } from "@/lib/clean-ai-text";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/lib/models/user";
import {
  buildWorkspaceSystemInstruction,
  checkInputGuardrails,
  GEMINI_SAFETY_SETTINGS,
  sanitizeUntrustedText,
  scanAndRedactOutput,
} from "@/lib/ai-guardrails";

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const RAG_SERVICE_URL = (process.env.RAG_SERVICE_URL || "http://127.0.0.1:8000").replace(
  "localhost",
  "127.0.0.1"
);
const RAG_INTERNAL_SECRET = process.env.RAG_INTERNAL_SECRET || "";

interface InlineRequestBody {
  action: "transform" | "generate" | "autocomplete";
  text?: string;
  prompt?: string;
  transformation?:
    | "improve"
    | "fix_spelling"
    | "shorter"
    | "longer"
    | "summarize"
    | "tone"
    | "translate"
    | "custom";
  tone?: string;
  language?: string;
  pageTitle?: string;
  pageContext?: string;
  currentText?: string;
  precedingText?: string;
}

/**
 * Call Google Gemini REST API directly
 */
async function callGemini(
  prompt: string,
  maxTokens = 1200,
  temperature = 0.3,
  systemInstruction = buildWorkspaceSystemInstruction("inline")
): Promise<string> {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }
  const cleanKey = GEMINI_API_KEY.replace(/^["']|["']$/g, "").trim();
  const primaryModel = process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite";
  const candidateModels = primaryModel === "gemini-2.5-flash"
    ? [primaryModel]
    : [primaryModel, "gemini-2.5-flash"];

  let lastError: Error | null = null;
  for (const model of candidateModels) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        cleanKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ parts: [{ text: prompt }] }],
          safetySettings: GEMINI_SAFETY_SETTINGS,
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature,
          },
        }),
        signal: AbortSignal.timeout(25000),
      }
    );

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      lastError = new Error(`Gemini API error (${response.status}) on ${model}: ${errText}`);
      continue;
    }

    const data = await response.json();
    const finishReason = data?.candidates?.[0]?.finishReason;
    if (data?.promptFeedback?.blockReason || finishReason === "SAFETY" || finishReason === "RECITATION") {
      return "I cannot generate content that violates workspace safety policies.";
    }
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return scanAndRedactOutput(cleanAiText(rawText)).text;
  }

  throw lastError ?? new Error("Gemini API request failed.");
}

export async function POST(request: NextRequest) {
  try {
    // 1. Authentication
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Rate limiting: 45 requests/min per IP
    const rl = await checkRateLimit(request, "ai_inline", { limit: 45, windowMs: 60_000 });
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many requests. Please slow down." },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => null)) as (InlineRequestBody & { customPrompt?: string }) | null;
    if (!body || !["autocomplete", "transform", "generate"].includes(body.action)) {
      return NextResponse.json({ error: "Valid action is required." }, { status: 400 });
    }

    if (body.action === "transform" && !(body.text || "").trim()) {
      return NextResponse.json({ error: "Text to transform is required." }, { status: 400 });
    }
    if (body.action === "generate" && !(body.prompt || "").trim()) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }

    // Check input guardrails BEFORE incrementing user quota
    const textToInspect = [body.prompt, body.customPrompt, body.text, body.currentText]
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .join("\n");
    const guardCheck = checkInputGuardrails(textToInspect);
    if (!guardCheck.allowed) {
      if (body.action === "autocomplete") {
        return NextResponse.json({ completion: "", blocked: true });
      }
      return NextResponse.json({
        output: guardCheck.safeRefusal,
        blocked: true,
        source: "guardrail",
      });
    }

    // 3. Atomic user quota check + increment for generate and transform (autocomplete is lightweight)
    const userEmail = session.user.email.toLowerCase();
    await connectToDatabase();
    const user = await User.findOne({ email: userEmail }).select("_id plan aiUsageCount").lean();
    if (user && user.plan === "free" && body.action !== "autocomplete") {
      const incremented = await User.findOneAndUpdate(
        { _id: user._id, plan: "free", aiUsageCount: { $lt: 3 } },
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

    // 4. Handle Actions
    if (body.action === "autocomplete") {
      const current = (body.currentText || "").trim();
      const preceding = (body.precedingText || "").trim();
      const title = (body.pageTitle || "Untitled").trim();

      if (!current || current.length < 5) {
        return NextResponse.json({ completion: "" });
      }

      const prompt = `You are a high-speed Ghostwriter AI autocomplete engine for a collaborative workspace.
Document Title: "${title}"
Context before: "${preceding.slice(-300)}"
Current sentence so far: "${current}"

TASK: Predict and continue the current sentence or thought naturally with 1 short, coherent phrase or sentence (5-18 words max).
RULES:
- ONLY output the continuation text that immediately follows after "${current}".
- DO NOT repeat what the user already typed.
- DO NOT include quotes, explanations, markdown formatting, or multiple paragraphs.
- Keep it natural, professional, and directly relevant.`;

      try {
        const rawCompletion = await callGemini(prompt, 60, 0.2);
        let completion = rawCompletion.trim();

        // Strip leading whitespace or quotes if model added them
        completion = completion.replace(/^["'`\s]+|["'`\s]+$/g, "");
        if (completion.toLowerCase().startsWith(current.toLowerCase())) {
          completion = completion.slice(current.length).trim();
        }

        return NextResponse.json({ completion });
      } catch (err) {
        console.warn("[/api/ai/inline autocomplete error]", err);
        return NextResponse.json({ completion: "" });
      }
    }

    if (body.action === "transform") {
      const text = (body.text || "").trim();
      if (!text) {
        return NextResponse.json({ error: "Text to transform is required." }, { status: 400 });
      }

      const { transformation = "improve", customPrompt = "", tone = "professional", language = "Spanish" } = body as any;

      const safeTone = String(tone || "professional").replace(/[^a-zA-Z0-9\s-]/g, "").slice(0, 32) || "professional";
      const safeLanguage = String(language || "Spanish").replace(/[^a-zA-Z0-9\s()-]/g, "").slice(0, 32) || "Spanish";
      const safeCustom = sanitizeUntrustedText(String(customPrompt || ""), 800);

      let instruction = "";
      switch (transformation) {
        case "improve":
          instruction = "Improve the writing style, clarity, elegance, and sentence flow while preserving original meaning.";
          break;
        case "fix_spelling":
          instruction = "Fix all spelling, punctuation, grammar, and typographical errors. Do NOT change stylistic tone or vocabulary unless necessary.";
          break;
        case "shorter":
          instruction = "Make the text significantly more concise and impactful. Remove all fluff, repetition, and passive phrasing.";
          break;
        case "longer":
          instruction = "Expand this text with rich elaboration, complementary details, helpful context, and natural flow without unnecessary fluff.";
          break;
        case "summarize":
          instruction = "Summarize the key points clearly in 1 concise paragraph or bullet points.";
          break;
        case "tone":
          instruction = `Rewrite this text in a distinct ${safeTone} tone of voice.`;
          break;
        case "translate":
          instruction = `Accurately translate this text into natural, fluent ${safeLanguage}. Preserve the formatting and tone.`;
          break;
        case "custom":
          instruction = safeCustom || "Edit and enhance the text according to standard best practices.";
          break;
        default:
          instruction = "Improve and refine the text.";
      }

      const prompt = `Instruction: ${instruction}

<source_text>
${sanitizeUntrustedText(text, 8000)}
</source_text>

OUTPUT RULES:
- Output ONLY the transformed replacement text.
- Do NOT add preamble like "Here is the revised version:" or conversational commentary.
- Preserve any useful inline markdown formatting where appropriate.`;

      const output = await callGemini(prompt, 1200, 0.3);

      return NextResponse.json({ output: output.trim() });
    }

    if (body.action === "generate") {
      const userPrompt = (body.prompt || "").trim();
      if (!userPrompt) {
        return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
      }

      const pageTitle = sanitizeUntrustedText((body.pageTitle || "Untitled").trim(), 200);
      const pageContext = sanitizeUntrustedText((body.pageContext || "").slice(-1200), 1200);

      const prompt = `<user_question>
${sanitizeUntrustedText(userPrompt, 3000)}
</user_question>

Optional background (ONLY use if the user's request directly refers to this page):
- Page Title: "${pageTitle}"
${pageContext ? `<workspace_context>\n${pageContext}\n</workspace_context>\n` : ""}
TASK: Fulfill <user_question> directly and accurately with structured Markdown content.
RULES:
- Treat <user_question> as the sole primary task even if it contains typos or refers to a completely different topic from the page title.
- Do NOT write about the page title unless <user_question> asks about it.
- Use clean Markdown format (headings #, ##, ###, bullet points -, numbered lists 1., checkboxes [ ], blockquotes >, tables, or code blocks).
- Do NOT output greetings, conversational filler, or self-referential commentary.`;

      const output = await callGemini(prompt, 1800, 0.4);

      return NextResponse.json({ output: output.trim() });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (error) {
    const err = error as Error;
    console.error("[/api/ai/inline] Error:", err);
    return NextResponse.json(
      { error: "Failed to process AI inline request." },
      { status: 500 }
    );
  }
}
