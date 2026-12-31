import { headers } from "next/headers";
import type { Metadata } from "next";
import {
  Caveat,
  Inter,
  JetBrains_Mono,
  Lexend,
  Newsreader,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { Toaster } from "sonner";
import { AuthProvider } from "@/components/auth/auth-provider";
import { ThemeProvider } from "@/components/theme-provider";
import "katex/dist/katex.min.css";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-serif",
  display: "swap",
});

const lexend = Lexend({
  subsets: ["latin"],
  variable: "--font-readable",
  display: "swap",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-hand",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Notion Agent | Notion",
  description:
    "Notion Agent — intelligent workspace management, team workflows, and live web research.",

  icons: {
    icon: [
      { url: "/notion-svgrepo-com.svg", media: "(prefers-color-scheme: light)" },
      { url: "/notion-svgrepo-com.svg", media: "(prefers-color-scheme: dark)" },
    ],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${inter.variable} ${newsreader.variable} ${lexend.variable} ${caveat.variable} ${jetbrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col font-sans">
        <ThemeProvider
          nonce={nonce}
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            {children}
            <Toaster position="bottom-right" theme="system" closeButton />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
