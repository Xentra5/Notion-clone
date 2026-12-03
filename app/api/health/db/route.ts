import { NextResponse } from "next/server";
import { pingDatabase } from "@/lib/db-health";

export async function GET() {
  const result = await pingDatabase();
  const httpStatus = result.status === "error" ? 503 : 200;

  // Do not leak internal database connection URIs, error strings, or failover topology publicly
  return NextResponse.json(
    {
      status: result.status,
      latencyMs: result.latencyMs,
      checkedAt: result.checkedAt,
    },
    { status: httpStatus }
  );
}
