import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { createRazorpayOrder } from "@/lib/razorpay";
import { checkRateLimit } from "@/lib/ratelimit";

export async function POST(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Rate limit — prevent payment endpoint flooding
    const rl = await checkRateLimit(request, "razorpay_order", { limit: 10, windowMs: 60_000 });
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const plan = body?.plan;

    // SECURITY: Reject invalid plan values explicitly instead of defaulting silently
    if (plan !== "pro" && plan !== "ultimate") {
      return NextResponse.json({ error: "Invalid subscription plan." }, { status: 400 });
    }

    // Prices in paise (₹499 = 49900, ₹999 = 99900)
    const amount = plan === "ultimate" ? 99900 : 49900;

    const order = await createRazorpayOrder({
      amount,
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
      notes: {
        userEmail: session.user.email.toLowerCase(),
        plan,
      },
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error: unknown) {
    console.error("Razorpay Order Error:", error);
    return NextResponse.json(
      { error: "Failed to create payment order." },
      { status: 500 }
    );
  }
}
