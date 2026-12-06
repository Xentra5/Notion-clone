import { NextRequest, NextResponse } from "next/server";
import { stripe } from "@/lib/stripe";
import { connectToDatabase } from "@/lib/mongodb";
import User from "@/lib/models/user";

interface StripeSession {
  id?: string;
  customer_email?: string;
  payment_status?: string;
  metadata?: Record<string, string>;
  customer?: string;
  subscription?: string;
}

interface StripeSubscription {
  id: string;
  status?: string;
  current_period_end?: number;
  items?: {
    data?: Array<{
      price?: { id?: string };
    }>;
  };
}

interface StripeEvent {
  id?: string;
  type: string;
  data: { object: Record<string, unknown> };
}

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get("stripe-signature");

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret || !signature) {
    return NextResponse.json(
      { error: "Webhook secret or signature missing" },
      { status: 400 }
    );
  }

  let event: StripeEvent;
  try {
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret) as unknown as StripeEvent;
  } catch (err: unknown) {
    const error = err as { message?: string };
    console.error("Stripe Webhook Signature Error:", error?.message);
    return NextResponse.json({ error: `Webhook Error: ${error?.message}` }, { status: 400 });
  }

  await connectToDatabase();

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as StripeSession;
      if (session.payment_status && session.payment_status !== "paid") {
        break;
      }
      const userEmail = (session.metadata?.userEmail || session.customer_email)?.toLowerCase();
      const metaPlan = session.metadata?.plan;
      const plan = metaPlan === "pro" || metaPlan === "ultimate" ? metaPlan : "pro";

      if (userEmail) {
        await User.findOneAndUpdate(
          { email: userEmail },
          {
            plan,
            stripeCustomerId: typeof session.customer === "string" ? session.customer : null,
            stripeSubscriptionId: typeof session.subscription === "string" ? session.subscription : null,
          }
        );
      }
      break;
    }
    case "customer.subscription.updated": {
      const subscription = event.data.object as unknown as StripeSubscription;
      const isActive = subscription.status === "active" || subscription.status === "trialing";
      const updateFields: Record<string, unknown> = {};
      if (typeof subscription.current_period_end === "number") {
        updateFields.stripeCurrentPeriodEnd = new Date(subscription.current_period_end * 1000);
      }
      if (!isActive && subscription.status && subscription.status !== "incomplete") {
        updateFields.plan = "free";
      } else if (isActive) {
        const priceId = subscription.items?.data?.[0]?.price?.id;
        if (priceId) {
          updateFields.stripePriceId = priceId;
          if (priceId === process.env.STRIPE_ULTIMATE_PRICE_ID) {
            updateFields.plan = "ultimate";
          } else if (priceId === process.env.STRIPE_PRO_PRICE_ID) {
            updateFields.plan = "pro";
          }
        }
      }
      if (Object.keys(updateFields).length > 0) {
        await User.findOneAndUpdate(
          { stripeSubscriptionId: subscription.id },
          updateFields
        );
      }
      break;
    }
    case "customer.subscription.deleted": {
      const subscription = event.data.object as unknown as StripeSubscription;
      await User.findOneAndUpdate(
        { stripeSubscriptionId: subscription.id },
        {
          plan: "free",
          stripeSubscriptionId: null,
          stripePriceId: null,
          stripeCurrentPeriodEnd: null,
        }
      );
      break;
    }
  }

  return NextResponse.json({ received: true });
}
