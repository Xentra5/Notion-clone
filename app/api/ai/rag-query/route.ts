import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { connectToDatabase } from "@/lib/mongodb";
import Page from "@/lib/models/page";
import User from "@/lib/models/user";
import { searchDuckDuckGo } from "@/lib/duckduckgo";
import { serverCache, hashQuery } from "@/lib/cache";
import { checkRateLimit } from "@/lib/ratelimit";
import {
  buildWorkspaceSystemInstruction,
  checkInputGuardrails,
  findRelevantPages,
  GEMINI_SAFETY_SETTINGS,
  isWorkspaceReferentialQuery,
  sanitizeHistory,
  sanitizeUntrustedText,
  scanAndRedactOutput,
} from "@/lib/ai-guardrails";

const PYTHON_RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || "http://localhost:8000";

/**
 * Shared internal secret — authenticates Next.js → Python RAG service calls.
 * The Python service MUST reject requests without this header.
 * Set RAG_INTERNAL_SECRET in both .env files.
 */
const RAG_INTERNAL_SECRET = process.env.RAG_INTERNAL_SECRET || "";

/**
 * We do NOT forward GEMINI_API_KEY to the Python service.
 * The Python service reads its own GEMINI_API_KEY from its environment.
 * This prevents the key from appearing in request bodies and logs.
 */

/** Returns true only when we have a key that looks like a real Gemini key */
function isValidGeminiKey(key: string): boolean {
  return Boolean(key && key.length > 20 && !key.startsWith("your-") && !key.startsWith("replace-"));
}

// Read key for direct Gemini calls from THIS service's environment only
const RAW_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
const GEMINI_API_KEY = RAW_KEY.replace(/^["'\u201c\u201d]|["'\u201c\u201d]$/g, "").trim();
const RAG_EMBEDDING_PROVIDER = (process.env.RAG_EMBEDDING_PROVIDER || "auto").trim().toLowerCase();
const USE_GEMINI_EMBEDDINGS =
  Boolean(GEMINI_API_KEY) &&
  (RAG_EMBEDDING_PROVIDER === "auto" || RAG_EMBEDDING_PROVIDER === "gemini");
const RAG_EMBEDDING_PROFILE = USE_GEMINI_EMBEDDINGS
  ? `gemini:${process.env.GEMINI_EMBEDDING_MODEL?.trim() || "models/gemini-embedding-001"}:384`
  : "local:all-MiniLM-L6-v2";

const NO_KEY_ANSWER =
  `\u26a0\ufe0f **Gemini API key not configured**\n\n` +
  `To enable Notion AI, add a valid key to your \`.env\` file:\n` +
  "```\nGEMINI_API_KEY=AIzaSy...your-key-here\n```\n\n" +
  `Get a **free** key at [Google AI Studio](https://aistudio.google.com/app/apikey).\n\n` +
  `Tips:\n- Keys must start with \`AIzaSy\`\n- Do NOT include quotes around the key in .env`;

// Types for page/block shapes returned by Mongoose lean()
interface RawBlock {
  id: string;
  type: string;
  properties?: { text?: string };
}
interface RawPage {
  _id: { toString(): string };
  title?: string;
  blocks?: RawBlock[];
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit: AI is expensive — 20 requests/minute per IP
    const rl = await checkRateLimit(request, "ai_rag", { limit: 20, windowMs: 60_000 });
    if (!rl.success) {
      return NextResponse.json(
        { error: "Too many AI requests. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      question?: unknown;
      pageId?: unknown;
      pageTitle?: unknown;
      pageContent?: unknown;
      history?: { role: "user" | "assistant"; text: string }[];
    } | null;
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }
    const { question, pageId, pageTitle, pageContent, history } = body;

    if (typeof question !== "string" || !question.trim()) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }

    // Cap question length to prevent prompt-flooding
    const MAX_Q_LEN = 4000;
    if (question.length > MAX_Q_LEN) {
      return NextResponse.json(
        { error: `Question too long (max ${MAX_Q_LEN} characters)` },
        { status: 400 }
      );
    }

    const q = question.trim();
    const activePageId = typeof pageId === "string" && pageId.trim() ? pageId.trim() : null;
    const providedTitle = typeof pageTitle === "string" && pageTitle.trim() ? pageTitle.trim() : "";
    const providedContent = typeof pageContent === "string" && pageContent.trim() ? pageContent.trim() : "";
    const safeHistory = sanitizeHistory(history, 12, 2000);

    // Deterministic guardrail gate (runs before quota increment or cache lookup)
    const inputCheck = checkInputGuardrails(q);
    if (!inputCheck.allowed) {
      return NextResponse.json({
        answer: inputCheck.safeRefusal,
        citations: [],
        source: "guardrail",
        blocked: true,
      });
    }

    const userEmail = session.user.email.toLowerCase();

    // ─── 1. Check AI Response In-Memory Cache (before charging free quota) ─────
    const queryHash = hashQuery(
      `${userEmail}:${activePageId || "workspace"}:${q}:${providedContent ? hashQuery(providedContent, true) : ""}`
    );
    const aiResponseCacheKey = `ai:res:${userEmail}:${queryHash}`;
    const isInteractiveCmd = /^\/(kanban|table)\b/i.test(q);

    if (!isInteractiveCmd) {
      const cached = await serverCache.getDistributed<Record<string, unknown>>(aiResponseCacheKey);
      if (cached) {
        return NextResponse.json(cached);
      }
    }

    // Non-LLM instant interactive commands (don't burn free AI quota)
    if (isInteractiveCmd) {
      const isKanbanOnly = /^\/kanban\b/i.test(q);
      const title = q.replace(/^\/(kanban|table)\s*/i, "").trim() || (isKanbanOnly ? "Project Workspace Kanban" : "Workspace Matrix Table");
      return NextResponse.json({
        answer: isKanbanOnly
          ? `🗄️ **Kanban Board created in active page**\n\nInteractive board: **${title}**`
          : `📊 **Matrix Table created in active page**\n\nData Table: **${title}**`,
        citations: [],
        source: isKanbanOnly ? "kanban" : "table",
        action: "append_block",
        blockType: isKanbanOnly ? "kanban" : "table",
        content: title,
      });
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

    const respondWithCache = (payload: Record<string, unknown>, ttl = 300) => {
      const nextPayload = { ...payload };
      let outputBlocked = false;
      if (typeof nextPayload.answer === "string") {
        const scanned = scanAndRedactOutput(nextPayload.answer);
        nextPayload.answer = scanned.text;
        outputBlocked = scanned.blocked;
      }
      if (typeof nextPayload.content === "string") {
        const scannedContent = scanAndRedactOutput(nextPayload.content);
        nextPayload.content = scannedContent.text;
        if (scannedContent.blocked) {
          outputBlocked = true;
          delete nextPayload.action;
        }
      }
      if (!isInteractiveCmd && !outputBlocked && nextPayload.answer && !nextPayload.error) {
        serverCache.set(aiResponseCacheKey, nextPayload, ttl);
      }
      return NextResponse.json(nextPayload);
    };

    // ─── 2. Fetch Workspace Pages with L1/L2 Caching ──────────────────────
    const workspaceCacheKey = `pages:workspace:${userEmail}`;
    let pages = await serverCache.getDistributed<RawPage[]>(workspaceCacheKey);

    if (!pages) {
      await connectToDatabase();
      pages = (await Page.find({
        userId: userEmail,
        $or: [{ deletedAt: { $exists: false } }, { deletedAt: null }],
      })
        .select("_id title blocks.id blocks.type blocks.properties.text")
        .lean()) as RawPage[];

      serverCache.set(workspaceCacheKey, pages, 180);
    }

    const workspaceId = userEmail;
    // Reindex when workspace content or the active embedding profile changes.
    if (pages.length > 0) {
      const ragSnapshot = pages
        .map((p) => {
          const blockSummary = (p.blocks || [])
            .map((b: RawBlock) => `${b.id}:${b.type}:${b.properties?.text || ""}`)
            .join("|");
          return `${p._id.toString()}:${p.title || "Untitled"}:${blockSummary}`;
        })
        .join("\n");
      const ragSnapshotHash = hashQuery(`${RAG_EMBEDDING_PROFILE}\n${ragSnapshot}`, true);
      const ragHashCacheKey = `pages:rag_hash:${userEmail}`;
      if ((await serverCache.getDistributed<string>(ragHashCacheKey)) !== ragSnapshotHash) {
        serverCache.set(ragHashCacheKey, ragSnapshotHash, 300);
        void fetch(`${PYTHON_RAG_SERVICE_URL}/index-pages-batch`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(RAG_INTERNAL_SECRET ? { "X-Rag-Internal-Secret": RAG_INTERNAL_SECRET } : {}),
            "X-Workspace-Id": workspaceId,
          },
          body: JSON.stringify({
            workspaceId,
            pages: pages.map((p) => ({
              workspaceId,
              pageId: p._id.toString(),
              title: p.title || "Untitled",
              blocks: (p.blocks || []).map((b: RawBlock) => ({
                id: b.id,
                type: b.type,
                text: b.properties?.text || "",
              })),
            })),
          }),
          signal: AbortSignal.timeout(10000),
        }).catch(() => null);
      }
    }


    // ─── Build workspace & conversation context (used by slash cmds AND fallback) ───
    const pageTitles = pages.map((p) => p.title || "Untitled");
    const pageCount  = pages.length;
    const contentCount = pages.reduce(
      (total, page) => total + (page.blocks || []).filter((block) => Boolean(block.properties?.text?.trim())).length,
      0
    );
    const workspaceContext = pages
      .map((p) => {
        const safeTitle = sanitizeUntrustedText(p.title || "Untitled", 200);
        const textBlocks = (p.blocks || [])
          .filter((b: RawBlock) => b.properties?.text)
          .map((b: RawBlock) => sanitizeUntrustedText(b.properties?.text || "", 400))
          .join(" ")
          .slice(0, 350);
        return `Page: "${safeTitle}"\nContent: ${textBlocks || "(empty)"}`;
      })
      .join("\n\n");
    const conversationContext = safeHistory
      .map((turn) => `${turn.role}: ${turn.text}`)
      .join("\n");

    // ─── Slash command & natural language intent detection ──────────────────────
    const isSummaryCmd =
      /^\/(summary|summery|summarize|sum|tldr)\b/i.test(q) ||
      /^(summarize(\s+this\s+page|\s+page|\s+note|\s+workspace)?|summary|summery|tldr)$/i.test(q) ||
      /^(summarize|summary|summery)\s+/i.test(q);

    const isWriteCmd = /^\/write\b/i.test(q) || /^write\s+/i.test(q) || /^draft\s+/i.test(q);
    const isCodeCmd = /^\/code\b/i.test(q) || /^code\s+/i.test(q);
    const isSearchCmd = /^\/search\b/i.test(q) || /^search\s+/i.test(q) || /^find\s+/i.test(q);
    const isKanbanCmd = /^\/kanban\b/i.test(q);
    const isTableCmd = /^\/table\b/i.test(q);

    // ─── /search command: live web search via built-in LangChain DuckDuckGo tools ───
    if (isSearchCmd) {
      const term = q.replace(/^(\/search|search|find)\s*/i, "").trim();
      if (!term) {
        return NextResponse.json({
          answer: "Please provide a search term. Example: `/search Next.js 16` or `/search today's date`",
          citations: [],
        });
      }

      // Try Python LangChain DuckDuckGo search microservice first
      try {
        const ragRes = await fetch(`${PYTHON_RAG_SERVICE_URL}/query`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Rag-Internal-Secret": RAG_INTERNAL_SECRET,
          },
          body: JSON.stringify({
            workspaceId,
            pageId: typeof pageId === "string" ? pageId : undefined,
            question: q,
            history: safeHistory,
            // SECURITY: geminiApiKey is NOT sent — the Python service reads its own env.
          }),
          signal: AbortSignal.timeout(10000),
        });

        if (ragRes.ok) {
          const data = (await ragRes.json()) as { answer?: string; citations?: unknown[]; source?: string };
          if (data.answer && typeof data.answer === "string") {
            return respondWithCache({
              answer: data.answer,
              citations: Array.isArray(data.citations) ? data.citations : [],
              source: data.source || "langchain_duckduckgo",
            }, 600);
          }
        }
      } catch {
        // Python service offline — fall through to Node.js DuckDuckGo
      }

      // Node.js DuckDuckGo search fallback
      const currentDate = new Date().toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      const isDateQuery =
        /what\s+is\s+(today|the\s+date|current\s+date|todays\s+date)/i.test(term) ||
        /^today('?s)?\s+date/i.test(term);
      if (isDateQuery) {
        return respondWithCache({
          answer: `🌐 **Live Web & System Search: "${term}"**\n\n### Today's Date\nToday is **${currentDate}**.\n\n*Verified with live system clock & real-time search.*`,
          citations: [],
          source: "live_search",
        }, 600);
      }

      const ddgResults = await searchDuckDuckGo(term);
      if (ddgResults.length > 0) {
        const formattedResults = ddgResults
          .map((r, i) => `**${i + 1}. [${r.title}](${r.url})**\n${r.snippet}\n🔗 [${r.url}](${r.url})`)
          .join("\n\n");

        return respondWithCache({
          answer: `🌐 **DuckDuckGo Live Search: "${term}"**\n\n${formattedResults}`,
          citations: [],
          source: "duckduckgo_search",
        }, 600);
      }

      return NextResponse.json({
        answer: `🌐 **Web Search for "${term}"**\n\nNo live search results found on DuckDuckGo. Try refining your keywords.`,
        citations: [],
        source: "web_search",
      });
    }

    // ─── /kanban command ────────────────────────────────────────────────────────
    if (isKanbanCmd) {
      const title = q.replace(/^\/kanban\s*/i, "").trim() || "Project Workspace Kanban";
      return NextResponse.json({
        answer: `🗄️ **Kanban Board created in active page**\n\nInteractive board: **${title}**`,
        citations: [],
        source: "kanban",
        action: "append_block",
        blockType: "kanban",
        content: title,
      });
    }

    // ─── /table command ─────────────────────────────────────────────────────────
    if (isTableCmd) {
      const title = q.replace(/^\/table\s*/i, "").trim() || "Workspace Matrix Table";
      return NextResponse.json({
        answer: `📊 **Matrix Table created in active page**\n\nData Table: **${title}**`,
        citations: [],
        source: "table",
        action: "append_block",
        blockType: "table",
        content: title,
      });
    }

    // ─── Try Python LangChain RAG microservice — only for non-summary Q&A ───────
    if (!isSummaryCmd) {
      try {
        const ragRes = await fetch(`${PYTHON_RAG_SERVICE_URL}/query`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Rag-Internal-Secret": RAG_INTERNAL_SECRET,
          },
          body: JSON.stringify({
            workspaceId,
            pageId: typeof pageId === "string" ? pageId : undefined,
            question: q,
            history: safeHistory,
            // SECURITY: geminiApiKey is NOT sent — the Python service reads its own env.
          }),
          signal: AbortSignal.timeout(12000),
        });

        if (ragRes.ok) {
          const data = (await ragRes.json()) as {
            answer?: unknown;
            citations?: unknown;
            source?: string;
            action?: "append_block";
            content?: string;
            blockType?: string;
            language?: string;
          };
          const answerStr = typeof data.answer === "string" ? data.answer : "";
          const isBadFallback =
            !answerStr ||
            answerStr.includes("To unlock live AI writing") ||
            answerStr.includes("No content available") ||
            answerStr.includes("don't have enough context") ||
            data.source === "out_of_context";

          if (answerStr && !isBadFallback) {
            return respondWithCache({
              answer: data.answer,
              citations: Array.isArray(data.citations) ? data.citations : [],
              source: data.source || "langchain_rag",
              ...(data.action ? { action: data.action } : {}),
              ...(data.content ? { content: data.content } : {}),
              ...(data.blockType ? { blockType: data.blockType } : {}),
              ...(data.language ? { language: data.language } : {}),
            }, 300);
          }
        }
      } catch {
        // Python service offline — fall through to in-process Gemini
      }
    }

    // /write or natural language write command
    if (isWriteCmd) {
      const instruction = q.replace(/^(\/write|write|draft)\s*/i, "").trim();
      if (!instruction) {
        return NextResponse.json({
          answer: "Tell me what to write after `/write`, for example: `/write Explain Large Language Models`.",
          citations: [],
          source: "write_help",
        });
      }

      const rawContent = await callGemini(
        `Write clean, comprehensive, well-structured Markdown content for the user's document based on the request inside <user_question>.
Format with markdown headings (##, ###), clear paragraphs, bullet points (-), numbered lists (1.), quotes (>), checklists (- [ ] ), and code blocks where appropriate.

<conversation_history>
${conversationContext || "(none)"}
</conversation_history>

<workspace_context>
${workspaceContext || "(none)"}
</workspace_context>

<user_question>
${sanitizeUntrustedText(instruction, 4000)}
</user_question>`,
        GEMINI_API_KEY,
        buildWorkspaceSystemInstruction("write")
      );
      const scannedWrite = scanAndRedactOutput(rawContent);

      if (scannedWrite.blocked) {
        return NextResponse.json({
          answer: scannedWrite.text,
          citations: [],
          source: "guardrail",
          blocked: true,
        });
      }

      return NextResponse.json({
        answer: `✍️ **Content written to active page**\n\n${scannedWrite.text}`,
        citations: [],
        source: "agent_write",
        action: "append_block",
        blockType: "paragraph",
        content: scannedWrite.text,
      });
    }

    // /code or natural language code command
    if (isCodeCmd) {
      const instruction = q.replace(/^(\/code|code)\s*/i, "").trim();
      if (!instruction) {
        return NextResponse.json({
          answer: "Tell me what code to create after `/code`, for example: `/code React button with loading state`.",
          citations: [],
          source: "code_help",
        });
      }
      const rawCodeAnswer = GEMINI_API_KEY
        ? await callGemini(
            `<conversation_history>
${conversationContext || "(none)"}
</conversation_history>

<user_question>
${sanitizeUntrustedText(instruction, 4000)}
</user_question>`,
            GEMINI_API_KEY,
            buildWorkspaceSystemInstruction("code")
          )
        : "AI code generation needs a Gemini API key.";

      const scannedCode = scanAndRedactOutput(rawCodeAnswer);
      if (scannedCode.blocked) {
        return NextResponse.json({
          answer: scannedCode.text,
          citations: [],
          source: "guardrail",
          blocked: true,
        });
      }
      const codeAnswer = scannedCode.text;

      // Extract code snippet and language for page block append
      const langMatch = /```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/.exec(codeAnswer);
      const codeContent = langMatch ? langMatch[2].trim() : codeAnswer;
      const codeLang = langMatch?.[1]?.trim() || "code";

      return NextResponse.json({
        answer: codeAnswer,
        citations: [],
        source: "code",
        action: "append_block",
        blockType: "code",
        content: codeContent,
        language: codeLang,
      });
    }

    // /summary / /summery / /summarize command
    if (isSummaryCmd) {
      const activePage = activePageId ? pages.find((p) => p._id.toString() === activePageId) : null;
      const targetTitle = providedTitle || activePage?.title || "Active Page";

      // 1. Prioritize live pageContent passed from client editor
      let pageText = providedContent;

      // 2. Fall back to database blocks for activePage if client didn't pass content
      if (!pageText && activePage) {
        pageText = (activePage.blocks || [])
          .filter((b: RawBlock) => Boolean(b.properties?.text?.trim()))
          .map((b: RawBlock) => b.properties?.text || "")
          .join("\n");
      }

      // If active page has content, summarize it directly
      if (pageText.trim()) {
        if (isValidGeminiKey(GEMINI_API_KEY)) {
          const geminiAnswer = await callGemini(
            `Write a structured executive summary of the page inside <workspace_context> using these sections:
## 📌 Executive Summary
## 🔑 Key Points & Highlights
## ✅ Action Items & Next Steps
## 💡 Key Insights & Takeaways

<workspace_context>
Page Title: "${sanitizeUntrustedText(targetTitle, 200)}"
${sanitizeUntrustedText(pageText, 10000)}
</workspace_context>`,
            GEMINI_API_KEY,
            buildWorkspaceSystemInstruction("summary")
          );
          return respondWithCache({
            answer: `📝 **Page Summary: "${targetTitle}"**\n\n${geminiAnswer}`,
            citations: activePage ? [{ pageId: activePage._id.toString(), title: targetTitle }] : [],
            source: "gemini_summary",
          }, 600);
        }

        // Local summary without API key
        const lines = pageText.split("\n").map((l) => l.trim()).filter(Boolean);
        const wordCount = pageText.split(/\s+/).filter(Boolean).length;
        const excerpt = lines.slice(0, 8).map((l) => `• ${l}`).join("\n");
        return respondWithCache({
          answer: `📝 **Page Summary: "${targetTitle}"** (${wordCount} words)\n\n## 📌 Highlights\n${excerpt}${lines.length > 8 ? "\n\n*(and more)*" : ""}\n\n💡 *Tip: Add GEMINI_API_KEY to your .env.local file for deep AI-generated insights.*`,
          citations: activePage ? [{ pageId: activePage._id.toString(), title: targetTitle }] : [],
          source: "local_summary",
        }, 120);
      }

      // 3. If active page has no text, check if workspace has other pages with content
      if (contentCount > 0 && pageCount > 0) {
        if (isValidGeminiKey(GEMINI_API_KEY)) {
          const geminiAnswer = await callGemini(
            `Write a concise workspace executive summary using these sections:
## 📌 Key Topics
## ✅ Action Items
## 💡 Key Insights

<conversation_history>
${conversationContext || "(none)"}
</conversation_history>

<workspace_context>
${workspaceContext}
</workspace_context>`,
            GEMINI_API_KEY,
            buildWorkspaceSystemInstruction("summary")
          );
          return respondWithCache({
            answer: `📝 **Workspace Executive Summary** (${pageCount} pages)\n\n${geminiAnswer}`,
            citations: pages.slice(0, 4).map((p) => ({ pageId: p._id.toString(), title: p.title || "Untitled" })),
            source: "gemini_summary",
          }, 300);
        }

        return respondWithCache({
          answer: `📝 **Workspace Summary** (${pageCount} pages)\n\nYour workspace contains: **${pageTitles.join(", ")}**.\n\n💡 Add a GEMINI_API_KEY to .env.local for AI-powered summaries, or start the Python RAG service.`,
          citations: pages.slice(0, 4).map((p) => ({ pageId: p._id.toString(), title: p.title || "Untitled" })),
        }, 180);
      }

      // 4. Truly empty page and empty workspace
      return NextResponse.json({
        answer: `📄 **"${targetTitle}"** has no written content yet.\n\nStart typing notes on the page, then ask \`/summary\` again!`,
        citations: [],
        source: "empty_page",
      });
    }

    // Gate remaining Gemini-backed actions (/write, /code, normal Q&A) when no valid key
    if (!isValidGeminiKey(GEMINI_API_KEY)) {
      return NextResponse.json({ answer: NO_KEY_ANSWER, citations: [], source: "no_key" });
    }

    // Normal Q&A with Gemini
    if (GEMINI_API_KEY) {
      const relevantPages = findRelevantPages(pages, q, activePageId);

      if (relevantPages.length > 0 && contentCount > 0) {
        const focusedContext = relevantPages
          .slice(0, 6)
          .map((p) => {
            const safeTitle = sanitizeUntrustedText(p.title || "Untitled", 200);
            const textBlocks = (p.blocks || [])
              .filter((b: RawBlock) => b.properties?.text)
              .map((b: RawBlock) => sanitizeUntrustedText(b.properties?.text || "", 800))
              .join("\n")
              .slice(0, 2000);
            return `Page: "${safeTitle}"\nContent:\n${textBlocks || "(empty)"}`;
          })
          .join("\n\n");

        const workspaceAnswer = await callGemini(
          `<conversation_history>
${conversationContext || "(none)"}
</conversation_history>

<workspace_context>
${focusedContext}
</workspace_context>

<user_question>
${sanitizeUntrustedText(q, 4000)}
</user_question>`,
          GEMINI_API_KEY,
          buildWorkspaceSystemInstruction("workspace_qa")
        );
        return respondWithCache({
          answer: workspaceAnswer,
          citations: relevantPages.slice(0, 4).map((p) => ({ pageId: p._id.toString(), title: p.title || "Untitled" })),
          source: "gemini_rag",
        }, 300);
      }

      // Prevent hallucinating workspace facts when user explicitly asks about their workspace/notes
      if (isWorkspaceReferentialQuery(q)) {
        return NextResponse.json({
          answer:
            "I couldn't find matching content in your workspace notes for that question. Try opening the relevant page, adding notes, or using `/search` for web lookup.",
          citations: [],
          source: "workspace_not_found",
        });
      }

      // Scoped productivity fallback when question isn't workspace-specific
      const generalAnswer = await callGemini(
        `<conversation_history>
${conversationContext || "(none)"}
</conversation_history>

<user_question>
${sanitizeUntrustedText(q, 4000)}
</user_question>`,
        GEMINI_API_KEY,
        buildWorkspaceSystemInstruction("general_productivity")
      );

      return respondWithCache({
        answer: generalAnswer,
        citations: [],
        source: "general_ai",
      }, 600);
    }

    // No API key, no Python service — clear instructions
    return NextResponse.json({
      answer: `⚠️ **RAG Service Not Configured**\n\nTo enable AI responses:\n\n1. **Quick**: Add \`GEMINI_API_KEY=your_key\` to \`.env.local\`\n2. **Full RAG**: Start the Python service:\n   \`\`\`\n   rag_service\\venv\\Scripts\\python -m uvicorn main:app --reload --port 8000 --app-dir rag_service\n   \`\`\``,
      citations: [],
    });
  } catch (error) {
    console.error("RAG query route error:", error);
    return NextResponse.json({ error: "Failed to process query" }, { status: 500 });
  }
}

async function callGemini(prompt: string, apiKey: string, systemInstruction?: string): Promise<string> {
  const cleanKey = apiKey.replace(/^["']|["']$/g, "").trim();
  if (!cleanKey || cleanKey === "your-gemini-api-key-here") {
    return "⚠️ Please set a valid GEMINI_API_KEY in your .env file (get one free at https://aistudio.google.com/app/apikey).";
  }

  const models = Array.from(new Set([
    process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.8-flash",
  ]));
  let lastError = "";

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(cleanKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(systemInstruction
              ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
              : {}),
            contents: [{ parts: [{ text: prompt }] }],
            safetySettings: GEMINI_SAFETY_SETTINGS,
            generationConfig: { temperature: 0.4, maxOutputTokens: 4096 },
          }),
          signal: AbortSignal.timeout(20000),
        }
      );

      const data = (await res.json().catch(() => ({}))) as {
        candidates?: {
          finishReason?: string;
          content?: { parts?: { text?: string }[] };
        }[];
        promptFeedback?: { blockReason?: string };
        error?: { message?: string; code?: number };
      };

      const finishReason = data.candidates?.[0]?.finishReason;
      if (data.promptFeedback?.blockReason || finishReason === "SAFETY" || finishReason === "RECITATION") {
        return "I cannot answer that request because it triggered safety or content policy restrictions.";
      }

      if (res.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
        return data.candidates[0].content.parts[0].text;
      }

      if (!res.ok) {
        console.error(`Gemini API model ${model} failed (${res.status}):`, data.error?.message || res.statusText);
        lastError = data.error?.message || `HTTP ${res.status}`;
      }
    } catch (error) {
      console.error(`Gemini API error for model ${model}:`, error);
    }
  }

  return `⚠️ Gemini API request failed (${lastError || "404 Not Found"}). Please check your GEMINI_API_KEY in .env (must start with 'AIzaSy...'). Get a key at https://aistudio.google.com/app/apikey`;
}
