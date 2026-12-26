import { Suspense } from "react";
import LoginForm from "@/components/auth/login-form";
import { AuthSkeleton } from "@/components/ui/skeleton";

export const metadata = {
  title: "Log in | Notion",
  description: "Log in to your Notion workspace.",
};

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
