export interface RazorpayOrderPayload {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  planTitle: string;
  userEmail?: string | null;
  userName?: string | null;
}

interface RazorpayHandlerResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
}

type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;

function getWindowRazorpay(): RazorpayConstructor | undefined {
  return (window as unknown as { Razorpay?: RazorpayConstructor }).Razorpay;
}

export function loadRazorpaySdk(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (getWindowRazorpay()) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(getWindowRazorpay())), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(getWindowRazorpay()));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function launchRazorpayCheckout(
  order: RazorpayOrderPayload
): Promise<{ status: "verified" | "dismissed" | "error"; error?: string }> {
  const sdkLoaded = await loadRazorpaySdk();
  const RazorpayCtor = getWindowRazorpay();
  if (!sdkLoaded || !RazorpayCtor) {
    return {
      status: "error",
      error: "Unable to load Razorpay Checkout SDK.",
    };
  }

  return new Promise((resolve) => {
    let settled = false;
    const rzp = new RazorpayCtor({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "Notion Clone",
      description: `${order.planTitle} Subscription`,
      order_id: order.orderId,
      prefill: {
        name: order.userName || undefined,
        email: order.userEmail || undefined,
      },
      theme: { color: "#7c3aed" },
      handler: async (response: RazorpayHandlerResponse) => {
        if (settled) return;
        settled = true;
        try {
          const verifyRes = await fetch("/api/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: response.razorpay_order_id,
              paymentId: response.razorpay_payment_id,
              signature: response.razorpay_signature,
            }),
          });
          const verifyData = (await verifyRes.json().catch(() => ({}))) as { error?: string };
          if (!verifyRes.ok) {
            resolve({
              status: "error",
              error: verifyData.error || "Payment signature verification failed.",
            });
            return;
          }
          resolve({ status: "verified" });
        } catch {
          resolve({
            status: "error",
            error: "Failed to verify payment with server.",
          });
        }
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          resolve({ status: "dismissed" });
        },
      },
    });
    rzp.open();
  });
}
