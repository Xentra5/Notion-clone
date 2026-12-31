import { hasVerifiedEmail } from "@/lib/verified-email";
import mongoose from "mongoose";
import Page from "@/lib/models/page";
import Collaboration from "@/lib/models/collaboration";
import { serverCache } from "@/lib/cache";

export type AccessRole = "view" | "comment" | "edit" | "full" | "owner";

const ROLE_RANK: Record<AccessRole, number> = {
  view: 1,
  comment: 2,
  edit: 3,
  full: 4,
  owner: 5,
};

export interface PageAccessResult {
  allowed: boolean;
  role: AccessRole | null;
  isOwner: boolean;
  page: {
    _id: mongoose.Types.ObjectId;
    userId: string;
    title: string;
    permission?: string;
    deletedAt?: Date | null;
  } | null;
}

/**
 * Checks whether `userEmail` has at least `requiredRole` access to `pageId`.
 * Grants owner access if `page.userId` matches (case-insensitive), or accepted
 * collaborator role from `Collaboration`. Never leaks cross-tenant documents.
 */
export async function checkPageAccess(
  pageId: string,
  userEmail: string,
  requiredRole: AccessRole = "view",
  options?: { allowPublicRead?: boolean; includeDeleted?: boolean }
): Promise<PageAccessResult> {
  if (!mongoose.Types.ObjectId.isValid(pageId)) {
    return { allowed: false, role: null, isOwner: false, page: null };
  }

  const normalizedEmail = userEmail.trim().toLowerCase();
  if (!normalizedEmail) {
    return { allowed: false, role: null, isOwner: false, page: null };
  }

  const pageQuery: Record<string, unknown> = { _id: pageId };
  if (!options?.includeDeleted) {
    pageQuery.$or = [{ deletedAt: { $exists: false } }, { deletedAt: null }];
  }

  const page = (await Page.findOne(pageQuery)
    .select("_id userId title permission deletedAt")
    .lean()) as PageAccessResult["page"];

  if (!page) {
    return { allowed: false, role: null, isOwner: false, page: null };
  }

  const isOwner = page.userId.trim().toLowerCase() === normalizedEmail;
  if (isOwner) {
    return { allowed: true, role: "owner", isOwner: true, page };
  }

  const collab = (await Collaboration.findOne({
    pageId,
    invitedEmail: normalizedEmail,
    status: "accepted",
  })
    .select("role")
    .lean()) as { role?: AccessRole } | null;

  let grantedRole: AccessRole | null = collab?.role && (await hasVerifiedEmail(normalizedEmail)) ? collab.role : null;

  if (!grantedRole && options?.allowPublicRead && page.permission === "Public") {
    grantedRole = "view";
  }

  if (!grantedRole) {
    return { allowed: false, role: null, isOwner: false, page: null };
  }

  const allowed = ROLE_RANK[grantedRole] >= ROLE_RANK[requiredRole];
  return {
    allowed,
    role: grantedRole,
    isOwner: false,
    page: allowed ? page : null,
  };
}

/**
 * Invalidate `pages:shared:<collaboratorEmail>` cache entries for accepted collaborators
 * of one or more pages after page updates, restores, deletions, or re-invites.
 */
export async function invalidateSharedPageCaches(pageIds: string | string[]): Promise<void> {
  const ids = (Array.isArray(pageIds) ? pageIds : [pageIds]).filter((id) =>
    mongoose.Types.ObjectId.isValid(id)
  );
  if (ids.length === 0) return;

  try {
    const collabs = (await Collaboration.find({
      pageId: { $in: ids },
      status: "accepted",
    })
      .select("invitedEmail")
      .lean()) as Array<{ invitedEmail?: string }>;

    const seen = new Set<string>();
    for (const c of collabs) {
      const email = c.invitedEmail?.trim().toLowerCase();
      if (email && !seen.has(email)) {
        seen.add(email);
        serverCache.invalidate(`pages:shared:${email}`);
      }
    }
  } catch {
    // Non-fatal cache invalidation failure
  }
}
