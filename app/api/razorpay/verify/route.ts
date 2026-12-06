import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/server-session";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/lib/models/user";
import { checkRateLimit } from "@/lib/ratelimit";

export async function POST(request: NextRequest) {
  try {
    // 1. Auth
    const session = await getSession(request);
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Rate limit — prevent replay-loop attacks
    const rl = await checkRateLimit(request, "razorpay_verify", { limit: 10, windowMs: 60_000 });
    if (!rl.success) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const body = await request.json().catch(() => null);
    const { orderId, paymentId, signature } = (body && typeof body === "object" ? body : {}) as {
      orderId?: unknown;
      paymentId?: unknown;
      signature?: unknown;
    };
    const secret = process.env.RAZORPAY_KEY_SECRET;
    const keyId = process.env.RAZORPAY_KEY_ID;

    if (!secret || !keyId) {
      return NextResponse.json(
        { error: "Payment gateway is not configured." },
        { status: 500 }
      );
    }

    // 3. Validate inputs
    if (
      typeof orderId !== "string" ||
      typeof paymentId !== "string" ||
      typeof signature !== "string" ||
      !orderId.trim() ||
      !paymentId.trim() ||
      !signature.trim()
    ) {
      return NextResponse.json({ error: "orderId, paymentId and signature are required" }, { status: 400 });
    }

    // 4. Verify HMAC signature — this proves Razorpay generated this payment
    const isValid = verifyRazorpaySignature({ orderId, paymentId, signature, secret });
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid payment signature" },
        { status: 400 }
      );
    }

    const userEmail = session.user.email.toLowerCase();
    await connectToDatabase();

    // 5. Idempotency check — reject replayed or cross-user paymentIds
    const existingUser = await User.findOne({ razorpayPaymentId: paymentId }).select("email plan").lean() as {
      email?: string;
      plan?: string;
    } | null;
    if (existingUser) {
      if (existingUser.email?.toLowerCase() !== userEmail) {
        return NextResponse.json({ error: "Payment ID already claimed." }, { status: 409 });
      }
      return NextResponse.json({ success: true, plan: existingUser.plan, alreadyProcessed: true });
    }

    // 6. Fail-closed authoritative Razorpay order verification
    const authHeader = Buffer.from(`${keyId}:${secret}`).toString("base64");
    const orderRes = await fetch(`https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`, {
      headers: { Authorization: `Basic ${authHeader}` },
      signal: AbortSignal.timeout(8000),
    });

    if (!orderRes.ok) {
      return NextResponse.json(
        { error: "Could not verify payment order with gateway." },
        { status: 502 }
      );
    }

    const orderData = (await orderRes.json()) as {
      amount?: number;
      status?: string;
      notes?: { plan?: string; userEmail?: string };
    };

    const orderOwner = orderData?.notes?.userEmail?.trim().toLowerCase();
    if (!orderOwner || orderOwner !== userEmail) {
      return NextResponse.json({ error: "Order does not belong to the authenticated user." }, { status: 403 });
    }

    if (orderData.status !== "paid") {
      return NextResponse.json({ error: "Payment order has not been paid." }, { status: 400 });
    }

    const notePlan = orderData?.notes?.plan;
    if (notePlan !== "pro" && notePlan !== "ultimate") {
      return NextResponse.json({ error: "Invalid plan on payment order." }, { status: 400 });
    }

    const expectedAmount = notePlan === "ultimate" ? 99900 : 49900;
    if (typeof orderData.amount !== "number" || orderData.amount < expectedAmount) {
      return NextResponse.json({ error: "Paid amount does not match plan price." }, { status: 400 });
    }

    // 7. Upgrade the user in DB atomically
    await User.findOneAndUpdate(
      { email: userEmail },
      {
        plan: notePlan,
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
      }
    );

    return NextResponse.json({ success: true, plan: notePlan });
  } catch (error: unknown) {
    console.error("Razorpay Verification Error:", error);
    return NextResponse.json(
      { error: "Payment verification failed." },
      { status: 500 }
    );
  }
}
