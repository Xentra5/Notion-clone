export type AuthBannerTone = "error" | "success";

export interface AuthStatusBannerData {
  tone: AuthBannerTone;
  text: string;
}

/**
 * Validates callbackUrl so redirects only target local relative routes.
 * Rejects protocol-relative URLs (//evil.com) and external origins.
 */
export function getSafeCallbackUrl(rawCallbackUrl: string | null | undefined): string {
  if (rawCallbackUrl && rawCallbackUrl.startsWith("/") && !rawCallbackUrl.startsWith("//")) {
    return rawCallbackUrl;
  }
  return "/dashboard";
}

/**
 * Maps NextAuth / signup query params to user-facing status banners
 * with the correct visual tone (success vs error).
 */
export function getAuthStatusBanner(
  errorParam: string | null | undefined,
  signupParam: string | null | undefined
): AuthStatusBannerData | null {
  switch (errorParam) {
    case "AccountExists":
      return {
        tone: "error",
        text: "An account already exists with this email. Please sign in with your original method.",
      };
    case "OAuthAccountNotLinked":
    case "OAuthAccountAlreadyExists":
      return {
        tone: "error",
        text: "An account already exists with this email address. Please log in with your email and password.",
      };
    case "InvalidEmail":
      return {
        tone: "error",
        text: "Your sign-in provider did not share a valid email address. Please try another method or email & password.",
      };
    case "CredentialsSignin":
      return {
        tone: "error",
        text: "Invalid email or password. Please check your credentials and try again.",
      };
    case "AccessDenied":
      return {
        tone: "error",
        text: "Access was denied by the sign-in provider. Please try again.",
      };
    case "OAuthCallback":
    case "OAuthError":
      return {
        tone: "error",
        text: "Social sign-in could not be completed. Please try again or use your email and password.",
      };
    case "Default":
      return {
        tone: "error",
        text: "Unable to complete sign-in. Please try again.",
      };
    default:
      break;
  }

  if (signupParam === "success") {
    return {
      tone: "success",
      text: "Account created successfully! Please sign in below.",
    };
  }

  return null;
}

/**
 * Maps credential signIn errors from NextAuth into friendly user-facing copy.
 */
export function formatCredentialsError(rawError: string): string {
  if (rawError === "CredentialsSignin") {
    return "Invalid email or password. Please check your credentials and try again.";
  }
  return rawError || "Invalid email or password.";
}
