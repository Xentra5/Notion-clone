import { decode, encode } from "next-auth/jwt";

const salt = "workspace-agent-v1";
type Permissions = {
  confirmedForThisRequest: boolean;
  allowPageChanges: boolean;
  allowCalendarChanges: boolean;
  allowEventDeletion: boolean;
  allowMemoryWrites: boolean;
};

export function issueAgentGrant(email: string, permissions: Permissions) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("Missing NEXTAUTH_SECRET");
  return encode({ secret, salt, maxAge: 90, token: { email, permissions } });
}

export async function readAgentGrant(request: Request) {
  const secret = process.env.NEXTAUTH_SECRET;
  const token = request.headers.get("x-agent-grant");
  if (!secret || !token) return null;
  const grant = await decode({ secret, salt, token }).catch(() => null);
  if (!grant?.email || typeof grant.exp !== "number" || grant.exp <= Date.now() / 1000) return null;
  const permissions = grant.permissions as Permissions;
  const { pathname } = new URL(request.url);
  const pages = pathname === "/api/pages";
  const page = /^\/api\/pages\/[a-f\d]{24}$/.test(pathname);
  const calendar = pathname === "/api/calendar";
  const event = /^\/api\/calendar\/[a-f\d-]+$/.test(pathname);
  const { method } = request;
  if (method === "GET" && (pages || page || calendar)) return grant.email;
  if (!permissions?.confirmedForThisRequest) return null;

  if ((pages && method === "POST") || (page && method === "PATCH")) {
    return permissions.allowPageChanges ? grant.email : null;
  }
  if ((calendar && method === "POST") || (event && method === "PATCH")) {
    return permissions.allowCalendarChanges ? grant.email : null;
  }
  if (event && method === "DELETE" && permissions.allowEventDeletion) return grant.email;
  if (pathname === "/api/ai/agent/memory" && method === "POST" && permissions.allowMemoryWrites) {
    return grant.email;
  }
  return null;
}
