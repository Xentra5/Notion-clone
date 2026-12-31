import { createHash } from "node:crypto"
import { checkKeyLimit } from "@/lib/ratelimit"
import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GithubProvider from 'next-auth/providers/github'
import GoogleProvider from 'next-auth/providers/google'
import bcryptjs from 'bcryptjs'

import { connectToDatabase } from '@/lib/mongodb'
import User from '@/lib/models/user'

export const authOptions: NextAuthOptions = {
  providers: [
    // --- Google OAuth Provider ---
    GoogleProvider({
      clientId: process.env.GOOGLE_ID || process.env.GOOGLE_CLIENT_ID || '',
      clientSecret: process.env.GOOGLE_SECRET || process.env.GOOGLE_CLIENT_SECRET || '',
      // NOTE: allowDangerousEmailAccountLinking REMOVED — it allowed account takeover via email matching.
      // The signIn() callback below handles existing-email conflicts explicitly and safely.
    }),

    // --- GitHub OAuth Provider ---
    GithubProvider({
      clientId: process.env.GITHUB_ID || process.env.GITHUB_CLIENT_ID || '',
      clientSecret: process.env.GITHUB_SECRET || process.env.GITHUB_CLIENT_SECRET || '',
      // NOTE: allowDangerousEmailAccountLinking REMOVED — same reason as Google above.
    }),

    // --- Credentials Provider (Email & Password) ---
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        email: { label: 'Email', type: 'email', placeholder: 'email@example.com' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Please enter an email and password');
        }

        const email = credentials.email.trim().toLowerCase();
        const account = createHash("sha256").update(email).digest("hex");
        const limit = await checkKeyLimit("login-account:" + account, { limit: 10, windowMs: 300_000 });
        if (!limit.success) throw new Error("TooManyRequests");
        await connectToDatabase();

        const user = await User.findOne({ email })
          .select("_id name email image password plan aiUsageCount")
          .lean();
        if (!user || !user.password) {
          throw new Error('Invalid email or password');
        }

        const isPasswordCorrect = await bcryptjs.compare(
          credentials.password,
          user.password
        );
        if (!isPasswordCorrect) {
          throw new Error('Invalid email or password');
        }

        return {
          id: user._id.toString(),
          name: user.name || user.email.split('@')[0],
          email: user.email,
          image: user.image || '',
          plan: user.plan || 'free',
          aiUsageCount: typeof user.aiUsageCount === "number" ? user.aiUsageCount : 0,
        };
      },
    }),
  ],

  secret: process.env.NEXTAUTH_SECRET,

  session: {
    strategy: 'jwt',
  },

  callbacks: {
    async signIn({ user, account, profile }) {
      if (account && account.provider !== 'credentials') {
        try {
          await connectToDatabase();
          const email = user.email?.trim().toLowerCase();
          if (!email) return '/login?error=InvalidEmail';

          // Require verified email when the OAuth provider supplies an email_verified claim
          const emailVerified = (profile as { email_verified?: boolean } | undefined)?.email_verified;
          if (account.provider === 'google' && emailVerified === false) {
            return '/login?error=OAuthError';
          }

          const existingUser = await User.findOne({ email });
          if (existingUser) {
            // If the user already registered with credentials (email/password)
            if (existingUser.password && (!existingUser.provider || existingUser.provider === 'credentials')) {
              return '/login?error=AccountExists';
            }
            // Prevent silent cross-provider OAuth linking (e.g. GitHub -> Google)
            if (existingUser.provider && existingUser.provider !== account.provider) {
              return '/login?error=AccountExists';
            }

            // Update image if missing
            let hasUpdate = false;
            if (!existingUser.image && user.image) {
              existingUser.image = user.image;
              hasUpdate = true;
            }
            if (hasUpdate) {
              await existingUser.save();
            }
          } else {
            await User.create({
              name: user.name || email.split('@')[0],
              email: email,
              image: user.image || '',
              provider: account.provider,
              plan: 'free',
            });
          }
        } catch (error) {
          console.error('[OAuth SignIn Error]:', error);
          return '/login?error=OAuthError';
        }
      }
      return true;
    },
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.email = typeof user.email === "string" ? user.email.trim().toLowerCase() : user.email;
        if (user.image) token.picture = user.image;
        token.plan = (user as { plan?: string }).plan || "free";
        token.aiUsageCount = typeof (user as { aiUsageCount?: number }).aiUsageCount === "number"
          ? (user as { aiUsageCount?: number }).aiUsageCount
          : 0;
      }

      // OAuth provider users do not include the app's plan in their profile.
      // Always hydrate from MongoDB when a user signs in so Pro is not reset to free.
      if (user || trigger === "update" || !token.plan || token.aiUsageCount === undefined) {
        if (session?.name) token.name = session.name;
        if (token.email) {
          try {
            await connectToDatabase();
            const dbUser = await User.findOne({ email: (token.email as string).toLowerCase() })
              .select("_id plan image name aiUsageCount")
              .lean();
            if (dbUser) {
              token.id = dbUser._id.toString();
              token.plan = dbUser.plan || "free";
              token.aiUsageCount = typeof dbUser.aiUsageCount === "number" ? dbUser.aiUsageCount : 0;
              if (dbUser.name) token.name = dbUser.name;
              if (dbUser.image) token.picture = dbUser.image;
            }
          } catch (err) {
            console.error("[JWT Fetch User Error]:", err);
          }
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = (token.id as string) || (token.sub as string);
        if (token.name) {
          session.user.name = token.name as string;
        }
        if (token.email) {
          session.user.email = token.email as string;
        }
        if (token.picture) {
          session.user.image = token.picture as string;
        }
        if (token.plan) {
          session.user.plan = token.plan as string;
        }
        session.user.aiUsageCount = typeof token.aiUsageCount === "number" ? token.aiUsageCount : 0;
      }
      return session;
    },
  },

  pages: {
    signIn: '/login',
  },
}
