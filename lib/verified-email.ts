import User from "@/lib/models/user";

export async function hasVerifiedEmail(email: string) {
  return Boolean(await User.exists({ email, emailVerifiedAt: { $ne: null } }));
}
