"use client";

import React from "react";
import { buildIconifySvgUrl, CURATED_LANGUAGE_LOGOS } from "@/lib/icon-api";
import {
  Code,
  Terminal,
  Database,
  Server,
  Cpu,
  Sparkles,
  Brain,
  Bot,
  Rocket,
  Flame,
  Shield,
  Globe,
  Compass,
  Bookmark,
  Layout,
  Kanban,
  Table,
  CheckSquare,
  Zap,
  Target,
  Award,
  Key,
  Lock,
  Palette,
  FileCode,
  GitBranch,
  GitPullRequest,
  Laptop,
  Smartphone,
  Cloud,
  Boxes,
  Layers,
  Package,
  Sliders,
  Activity,
  Flag,
  Bell,
  Lightbulb,
  Heart,
  Eye,
  Folder,
  FileText,
  Workflow,
  Radio,
  Wifi,
  Coffee,
  Briefcase,
  Search,
  BookOpen,
  Calendar,
  Clock,
  Send,
  Share2,
} from "lucide-react";

export interface LogoDefinition {
  id: string;
  name: string;
  category: "Logos & Tech" | "Modern Icons";
  group?: "brands" | "languages" | "frameworks";
  tags: string[];
  render: (props: { className?: string }) => React.ReactNode;
}

const BUILT_IN_LOGOS: LogoDefinition[] = [
  {
    id: "logo:react",
    name: "React",
    category: "Logos & Tech",
    tags: ["react", "javascript", "frontend", "ui", "framework", "meta"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#20232A" stroke="#52525B" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(50 50) scale(2.85)">
          <circle cx="0" cy="0" r="2.05" fill="#61DAFB" />
          <g stroke="#61DAFB" strokeWidth="1" fill="none">
            <ellipse rx="11" ry="4.2" />
            <ellipse rx="11" ry="4.2" transform="rotate(60)" />
            <ellipse rx="11" ry="4.2" transform="rotate(120)" />
          </g>
        </g>
      </svg>
    ),
  },
  {
    id: "logo:nextjs",
    name: "Next.js",
    category: "Logos & Tech",
    tags: ["next", "nextjs", "react", "vercel", "ssr", "fullstack"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <defs>
          <linearGradient id="brand_nextjs_leg" x1="58" y1="60" x2="77" y2="83" gradientUnits="userSpaceOnUse">
            <stop stopColor="#FFFFFF" />
            <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#09090B" stroke="#52525B" strokeOpacity="0.5" strokeWidth="2.5" />
        <path
          d="M74.4 81.8L37.4 28.5H29V71.5H36.2V38.4L68.4 84.8C70.6 84.1 72.6 83.1 74.4 81.8Z"
          fill="url(#brand_nextjs_leg)"
        />
        <rect x="63.5" y="28.5" width="7.2" height="43" fill="#FFFFFF" />
      </svg>
    ),
  },
  {
    id: "logo:typescript",
    name: "TypeScript",
    category: "Logos & Tech",
    tags: ["typescript", "ts", "javascript", "code", "lang"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#3178C6" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <g transform="translate(2 2) scale(3)">
          <path d="M6.9 15.0H17.6V17.4H13.7V27.65H10.8V17.4H6.9V15.0Z" fill="#FFFFFF" />
          <path
            d="M19 25.2879L21.0615 23.9237C21.2231 24.4313 22.2462 25.6368 23.5385 25.6368C24.8308 25.6368 25.4308 24.931 25.4308 24.463C25.4308 23.1878 24.1112 22.7382 23.4774 22.5223C23.374 22.4871 23.289 22.4581 23.2308 22.4328C23.2009 22.4198 23.1558 22.4025 23.0979 22.3804C22.393 22.1111 19.7923 21.1175 19.7923 18.2373C19.7923 15.065 22.8538 14.7002 23.5462 14.7002C23.9991 14.7002 26.1769 14.7557 27.2615 16.7939L25.2615 18.1898C24.8231 17.3015 24.0946 17.0081 23.6462 17.0081C22.5385 17.0081 22.3077 17.8201 22.3077 18.1898C22.3077 19.227 23.5112 19.6919 24.5273 20.0844C24.7932 20.1871 25.0462 20.2848 25.2615 20.3866C26.3692 20.91 28 21.7666 28 24.463C28 25.8136 26.8672 28.0002 24.0154 28.0002C20.1846 28.0002 19.1692 25.7003 19 25.2879Z"
            fill="#FFFFFF"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:javascript",
    name: "JavaScript",
    category: "Logos & Tech",
    tags: ["javascript", "js", "web", "code", "lang"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#F7DF1E" stroke="#000000" strokeOpacity="0.1" strokeWidth="2" />
        <g transform="translate(2 2) scale(3)">
          <path
            d="M19 25.2879L21.0615 23.9237C21.2231 24.4313 22.2462 25.6368 23.5385 25.6368C24.8308 25.6368 25.4308 24.931 25.4308 24.463C25.4308 23.1878 24.1112 22.7382 23.4774 22.5223C23.374 22.4871 23.289 22.4581 23.2308 22.4328C23.2009 22.4198 23.1558 22.4025 23.0979 22.3804C22.393 22.1111 19.7923 21.1175 19.7923 18.2373C19.7923 15.065 22.8538 14.7002 23.5462 14.7002C23.9991 14.7002 26.1769 14.7557 27.2615 16.7939L25.2615 18.1898C24.8231 17.3015 24.0946 17.0081 23.6462 17.0081C22.5385 17.0081 22.3077 17.8201 22.3077 18.1898C22.3077 19.227 23.5112 19.6919 24.5273 20.0844C24.7932 20.1871 25.0462 20.2848 25.2615 20.3866C26.3692 20.91 28 21.7666 28 24.463C28 25.8136 26.8672 28.0002 24.0154 28.0002C20.1846 28.0002 19.1692 25.7003 19 25.2879Z"
            fill="#111111"
          />
          <path
            d="M9 25.5587L11.1487 24.1953C11.317 24.7026 11.9713 25.638 12.9205 25.638C13.8698 25.638 14.3557 24.663 14.3557 24.1953V15.0002H16.9982V24.1953C17.041 25.4636 16.3376 28.0002 13.2332 28.0002C10.379 28.0002 9.19242 26.3039 9 25.5587Z"
            fill="#111111"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:python",
    name: "Python",
    category: "Logos & Tech",
    tags: ["python", "py", "backend", "ai", "machine learning", "data"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#F4F6F9" stroke="#A1A1AA" strokeOpacity="0.4" strokeWidth="2.5" />
        <g transform="translate(16.7 16.7) scale(0.52)">
          <path
            fill="#3776AB"
            d="M63.6 2.1c-13.6 0-22.7 1.5-26.8 3.3-6.2 2.8-10.9 8.2-10.9 19.3v14.2h37.7v5.3H26c-11.1 0-18.7 6.7-21.8 13.9-3.6 8.3-3.6 20.3 0 29.5 3 7.7 8.5 13.9 19.6 13.9h12.7V85.7c0-8.9 7.7-16.7 16.7-16.7h37.6c7.5 0 13.7-6.2 13.7-13.7V24.7c0-7.3-6.4-13.1-13.7-14.7-6.7-1.5-20.7-7.9-27.1-7.9zm-13.8 11.4c3.7 0 6.7 3 6.7 6.7s-3 6.7-6.7 6.7-6.7-3-6.7-6.7 3-6.7 6.7-6.7z"
          />
          <path
            fill="#FFD43B"
            d="M64.4 125.9c13.6 0 22.7-1.5 26.8-3.3 6.2-2.8 10.9-8.2 10.9-19.3V89.1H64.4v-5.3h37.7c11.1 0 18.7-6.7 21.8-13.9 3.6-8.3 3.6-20.3 0-29.5-3-7.7-8.5-13.9-19.6-13.9H91.6v15.8c0 8.9-7.7 16.7-16.7 16.7H37.3c-7.5 0-13.7 6.2-13.7 13.7v30.6c0 7.3 6.4 13.1 13.7 14.7 6.7 1.5 20.7 7.9 27.1 7.9zm13.8-11.4c-3.7 0-6.7-3-6.7-6.7s3-6.7 6.7-6.7 6.7 3 6.7 6.7-3 6.7-6.7 6.7z"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:github",
    name: "GitHub",
    category: "Logos & Tech",
    tags: ["github", "git", "repo", "opensource", "code"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#18181B" stroke="#52525B" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(17.7 18.3) scale(0.66)" fill="#FFFFFF">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M48.854 0C21.839 0 0 22 0 49.217c0 21.756 13.993 40.172 33.405 46.69 2.427.49 3.316-1.059 3.316-2.362 0-1.141-.08-5.052-.08-9.127-13.59 2.934-16.42-5.867-16.42-5.867-2.184-5.704-5.42-7.17-5.42-7.17-4.448-3.015.324-3.015.324-3.015 4.934.326 7.523 5.052 7.523 5.052 4.367 7.496 11.404 5.378 14.235 4.074.404-3.178 1.699-5.378 3.074-6.6-10.839-1.141-22.243-5.378-22.243-24.283 0-5.378 1.94-9.778 5.014-13.2-.485-1.222-2.184-6.275.486-13.038 0 0 4.125-1.304 13.426 5.052a46.97 46.97 0 0 1 12.214-1.63c4.125 0 8.33.571 12.213 1.63 9.302-6.356 13.427-5.052 13.427-5.052 2.67 6.763.97 11.816.485 13.038 3.155 3.422 5.015 7.822 5.015 13.2 0 18.905-11.404 23.06-22.324 24.283 1.78 1.548 3.316 4.481 3.316 9.126 0 6.6-.08 11.897-.08 13.526 0 1.304.89 2.853 3.316 2.364 19.412-6.52 33.405-24.935 33.405-46.691C97.707 22 75.788 0 48.854 0z"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:openai",
    name: "OpenAI",
    category: "Logos & Tech",
    tags: ["openai", "chatgpt", "ai", "llm", "gpt", "model"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#10A37F" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <g transform="translate(18.2 18.2) scale(2.65)" fill="#FFFFFF">
          <path d="M22.28 9.82a5.98 5.98 0 0 0-.51-4.91 6.05 6.05 0 0 0-6.51-2.9A6.06 6.06 0 0 0 4.98 4.18a5.98 5.98 0 0 0-4 2.9 6.05 6.05 0 0 0 .75 7.1 5.98 5.98 0 0 0 .51 4.91 6.05 6.05 0 0 0 6.51 2.9A5.98 5.98 0 0 0 13.26 24a6.05 6.05 0 0 0 5.77-4.2 5.99 5.99 0 0 0 4-2.9 6.05 6.05 0 0 0-.75-7.08zm-9.02 12.61a4.48 4.48 0 0 1-2.88-1.04l.14-.08 4.78-2.76a.8.8 0 0 0 .4-.68v-6.74l2.02 1.17a.07.07 0 0 1 .04.05v5.58a4.5 4.5 0 0 1-4.5 4.5zm-9.66-4.13a4.47 4.47 0 0 1-.54-3.01l.14.08 4.79 2.76a.77.77 0 0 0 .78 0l5.84-3.37v2.33a.08.08 0 0 1-.03.06L9.74 19.95a4.5 4.5 0 0 1-6.14-1.65zM2.34 7.9a4.48 4.48 0 0 1 2.37-1.98v5.68a.77.77 0 0 0 .39.68l5.81 3.35-2.02 1.17a.08.08 0 0 1-.07 0l-4.83-2.79A4.5 4.5 0 0 1 2.34 7.9zm16.1 3.85-5.84-3.37 2.02-1.16a.08.08 0 0 1 .07 0l4.83 2.79a4.5 4.5 0 0 1-.68 8.1v-5.68a.8.8 0 0 0-.4-.68zm2.01-3.02-.14-.09-4.77-2.78a.78.78 0 0 0-.79 0L9.41 9.23V6.9a.07.07 0 0 1 .03-.06l4.83-2.79a4.5 4.5 0 0 1 6.68 4.66zM8.31 12.86l-2.02-1.16a.08.08 0 0 1-.04-.06V6.07a4.5 4.5 0 0 1 7.38-3.45l-.14.08-4.79 2.76a.8.8 0 0 0-.39.68zm1.1-2.36 2.6-1.5 2.6 1.5v3l-2.6 1.5-2.6-1.5z" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:claude",
    name: "Claude",
    category: "Logos & Tech",
    tags: ["claude", "anthropic", "ai", "llm", "model"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#D97757" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        {/* Crisp organic 12-ray Anthropic/Claude spark */}
        <circle cx="50" cy="50" r="4.8" fill="#FFFFFF" />
        <path
          d="M50.7 45.8L51.8 16.5L45.8 16.7L49.0 45.8Z M52.6 46.6L65.4 25.6L60.8 23.2L51.2 45.9Z M54.0 48.4L79.0 34.7L75.9 29.8L53.1 47.0Z M54.2 50.5L76.8 51.2L76.5 46.1L54.2 49.0Z M53.4 52.5L79.2 67.0L81.8 61.7L54.2 51.0Z M51.8 53.9L64.3 75.0L68.6 72.0L53.1 53.0Z M49.5 54.3L50.0 82.6L55.7 82.1L51.2 54.1Z M47.4 53.4L35.0 74.6L39.7 76.9L48.9 54.1Z M46.0 51.6L20.4 66.3L23.7 71.2L47.0 53.1Z M45.8 49.6L22.1 49.9L22.5 54.9L45.9 51.1Z M46.6 47.4L21.9 33.1L19.4 38.2L45.9 48.9Z M48.4 46.0L36.7 24.4L32.1 27.3L47.0 46.9Z"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "logo:docker",
    name: "Docker",
    category: "Logos & Tech",
    tags: ["docker", "container", "devops", "cloud"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#2496ED" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <g transform="translate(14 14.5) scale(2.25)" fill="#FFFFFF">
          <path d="M30.679 13.367c-0.613-0.404-1.366-0.645-2.175-0.645-0.093 0-0.185 0.003-0.276 0.009l0.012-0.001c-0.446 0.001-0.882 0.041-1.306 0.115l0.046-0.007c-0.235-1.357-1.025-2.495-2.122-3.191l-0.019-0.011-0.429-0.248-0.282 0.408c-0.336 0.512-0.599 1.108-0.756 1.745l-0.008 0.039c-0.089 0.324-0.14 0.696-0.14 1.080 0 0.831 0.24 1.605 0.654 2.258l-0.010-0.017c-0.637 0.299-1.381 0.488-2.164 0.524l-0.013 0h-19.729c-0.516 0.001-0.934 0.418-0.936 0.933v0c-0.001 0.056-0.001 0.123-0.001 0.19 0 1.751 0.317 3.428 0.897 4.977l-0.032-0.098c0.558 1.633 1.612 2.975 2.98 3.881l0.028 0.017c1.744 0.903 3.808 1.432 5.995 1.432 0.207 0 0.412-0.005 0.617-0.014l-0.029 0.001c0.018 0 0.039 0 0.060 0 1.272 0 2.515-0.121 3.72-0.352l-0.123 0.020c1.795-0.336 3.395-0.939 4.845-1.773l-0.074 0.039c1.257-0.735 2.331-1.621 3.245-2.652l0.012-0.014c1.325-1.56 2.403-3.381 3.145-5.365l0.041-0.125h0.276c0.055 0.002 0.119 0.004 0.183 0.004 1.226 0 2.34-0.481 3.163-1.265l-0.002 0.002c0.377-0.358 0.676-0.793 0.873-1.281l0.009-0.024 0.122-0.359zM3.79 14.849h2.646c0.127-0.001 0.23-0.104 0.23-0.231 0 0 0 0 0 0v0-2.355c0-0 0-0.001 0-0.001 0-0.127-0.103-0.23-0.23-0.231h-2.646c-0.127 0.001-0.23 0.104-0.23 0.231v0 2.356c0 0 0 0 0 0.001 0 0.127 0.103 0.23 0.23 0.23 0 0 0 0 0.001 0h-0zM7.434 14.849h2.644c0.127 0 0.231-0.103 0.231-0.231 0 0 0 0 0-0v0-2.355c0-0 0-0.001 0-0.001 0-0.127-0.103-0.23-0.23-0.231h-2.646c-0 0-0 0-0 0-0.128 0-0.232 0.104-0.232 0.232 0 0 0 0 0 0v0 2.355c0.001 0.128 0.104 0.231 0.232 0.231v0zM11.132 14.849h2.646c0.127-0.001 0.23-0.104 0.23-0.231 0 0 0 0 0 0v0-2.355c0-0 0-0.001 0-0.001 0-0.127-0.103-0.23-0.23-0.231h-2.646c-0.127 0.001-0.23 0.104-0.23 0.231v0 2.356c0 0.127 0.103 0.231 0.231 0.231v0zM14.788 14.849h2.643c0 0 0 0 0 0 0.128 0 0.231-0.103 0.232-0.231v-2.355c0-0 0-0 0-0 0-0.128-0.104-0.232-0.232-0.232-0 0-0 0-0 0h-2.643c-0.127 0-0.231 0.103-0.231 0.231v0 2.356c0 0 0 0 0 0.001 0 0.127 0.103 0.23 0.23 0.23 0 0 0 0 0.001 0h-0zM7.434 11.461h2.644c0.128-0.001 0.231-0.104 0.231-0.232 0 0 0 0 0 0v0-2.355c0 0 0 0 0-0 0-0.127-0.103-0.231-0.231-0.231h-2.644c-0.128 0-0.231 0.103-0.232 0.231v2.355c0.001 0.128 0.104 0.231 0.232 0.232h0zM11.132 11.461h2.646c0.127-0.001 0.23-0.105 0.23-0.232v0-2.355c0 0 0 0 0-0 0-0.127-0.103-0.231-0.231-0.231h-2.643c-0.127 0-0.231 0.103-0.231 0.231 0 0 0 0 0 0v0 2.355c0.001 0.128 0.103 0.231 0.231 0.232h0zM14.788 11.461h2.643c0.128-0.001 0.231-0.104 0.232-0.232v-2.355c-0.001-0.128-0.104-0.231-0.232-0.231h-2.643c-0.127 0-0.231 0.103-0.231 0.231 0 0 0 0 0 0v0 2.355c0 0.128 0.103 0.231 0.231 0.232h0zM14.788 8.073h2.643c0 0 0 0 0 0 0.128 0 0.232-0.104 0.232-0.232 0-0 0-0 0-0v0-2.356c-0.001-0.128-0.104-0.231-0.232-0.231 0 0-0 0-0 0h-2.643c-0.127 0-0.231 0.103-0.231 0.231v0 2.356c0 0 0 0 0 0.001 0 0.127 0.103 0.23 0.23 0.23 0 0 0 0 0.001 0h-0zM18.475 14.849h2.644c0 0 0 0 0 0 0.128 0 0.231-0.103 0.232-0.231v-2.355c0-0 0-0 0-0 0-0.128-0.104-0.232-0.232-0.232-0 0-0 0-0 0h-2.644c0 0 0 0-0 0-0.128 0-0.231 0.103-0.231 0.231v2.356c0 0.127 0.103 0.231 0.231 0.231v0z" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:tailwind",
    name: "Tailwind CSS",
    category: "Logos & Tech",
    tags: ["tailwind", "css", "style", "design", "ui"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#0F172A" stroke="#475569" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(14.9 28.6) scale(1.3)">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M27 0c-7.2 0-11.7 3.6-13.5 10.8 2.7-3.6 5.85-4.95 9.45-4.05 2.054.513 3.522 2.004 5.147 3.653C30.744 13.09 33.808 16.2 40.5 16.2c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.513-3.522-2.004-5.147-3.653C36.756 3.11 33.692 0 27 0zM13.5 16.2C6.3 16.2 1.8 19.8 0 27c2.7-3.6 5.85-4.95 9.45-4.05 2.054.514 3.522 2.004 5.147 3.653C17.244 29.29 20.308 32.4 27 32.4c7.2 0 11.7-3.6 13.5-10.8-2.7 3.6-5.85 4.95-9.45 4.05-2.054-.513-3.522-2.004-5.147-3.653C23.256 19.31 20.192 16.2 13.5 16.2z"
            fill="#38BDF8"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:supabase",
    name: "Supabase",
    category: "Logos & Tech",
    tags: ["supabase", "database", "postgres", "auth", "backend"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#171717" stroke="#52525B" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(18.4 17.2) scale(0.58)">
          <path
            d="M63.7 110.3c-2.9 3.6-8.6 1.6-8.7-2.9l-1-60.4h45.1c8.2 0 12.7 9.5 7.6 15.9L63.7 110.3z"
            fill="#3ECF8E"
          />
          <path
            d="M45.3 2.1c2.9-3.6 8.6-1.6 8.7 2.9l.7 60.4H9.9c-8.2 0-12.7-9.5-7.6-15.9L45.3 2.1z"
            fill="#249361"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:vercel",
    name: "Vercel",
    category: "Logos & Tech",
    tags: ["vercel", "deploy", "cloud", "nextjs", "hosting"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#09090B" stroke="#52525B" strokeOpacity="0.5" strokeWidth="2.5" />
        <g transform="translate(20.4 22.0) scale(0.78)" fill="#FFFFFF">
          <path d="M37.5274 0L75.0548 65H0L37.5274 0Z" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:mongodb",
    name: "MongoDB",
    category: "Logos & Tech",
    tags: ["mongodb", "database", "nosql", "db"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#00684A" stroke="#000000" strokeOpacity="0.1" strokeWidth="2" />
        <g transform="translate(-7.1 -6.3) scale(0.11)">
          <path
            d="M648.86 449.44c-32.34-142.73-108.77-189.66-117-207.59-9-12.65-18.12-35.15-18.12-35.15-.15-.38-.39-1.05-.67-1.7-.93 12.65-1.41 17.53-13.37 30.29-18.52 14.48-113.54 94.21-121.27 256.37-7.21 151.24 109.25 241.36 125 252.85l1.79 1.27v-.11c.1.76 5 36 8.44 73.34H526a726.68 726.68 0 0 1 13-78.53l1-.65a204.48 204.48 0 0 0 20.11-16.45l.72-.65c33.48-30.93 93.67-102.47 93.08-216.53a347.07 347.07 0 0 0-5.05-56.76zM512.35 659.12s0-212.12 7-212.08c5.46 0 12.53 273.61 12.53 273.61-9.72-1.17-19.53-45.03-19.53-61.53z"
            fill="#00ED64"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:postgresql",
    name: "PostgreSQL",
    category: "Logos & Tech",
    tags: ["postgresql", "postgres", "sql", "database", "db"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#336791" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        {/* Clean filled PostgreSQL Slonik silhouette (ears, domed head, curved trunk & tusks) */}
        <path
          d="M27.5 23.5c-7.5 2-11.5 11.5-8.2 24.5 2.4 9.5 7.4 17.5 13 17.8 3.2 0.2 6.0-1.6 7.8-4.5 0.5 3.6 3.5 5.4 7.8 4.8v11.0c0 6.5 3.8 10.6 9.8 10.2 5.4-0.4 9.0-4.2 9.4-10.6 0.1-1.6 0.1-3.4 0.1-5.2 2.2 0.6 4.8 0.4 7.2-0.7 3.6-1.6 5.6-4.2 5.8-6.8 0.2-2.2-1.8-3.8-4.2-3.2-2.4 0.6-5.2 0.8-8.2-0.2 3.8-5.0 7.2-11.4 8.8-18.0 2.8-11.6-1.2-20.4-9.8-22.2-6.2-1.3-12.8 0.5-17.2 3.8-4.6-2.4-10.6-3.0-16.8-1.4-2.0 0.5-3.8 0.8-5.3 0.7z"
          fill="#FFFFFF"
        />
        {/* Inner ear folds & trunk definition in brand blue */}
        <path
          d="M40 28.5c-6.8 3.0-10.2 11.8-7.4 23.2 1.2 4.8 3.2 8.2 5.6 9.8"
          fill="none"
          stroke="#336791"
          strokeWidth="3.0"
          strokeLinecap="round"
        />
        <path
          d="M59.2 30.0c7.4 1.6 10.6 10.2 7.8 21.8-1.6 6.4-4.8 11.8-8.6 14.8"
          fill="none"
          stroke="#336791"
          strokeWidth="3.0"
          strokeLinecap="round"
        />
        {/* Trunk centerline curving down into the curl */}
        <path
          d="M48.5 55.5c2.2 1.2 4.8 1.5 7.4 0.8"
          fill="none"
          stroke="#336791"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M62.5 57.2v12.8c0 5.4-2.6 8.8-6.4 9.0-2.6 0.2-4.6-1.2-5.4-3.6"
          fill="none"
          stroke="#336791"
          strokeWidth="3.0"
          strokeLinecap="round"
        />
        {/* Classic Slonik white eyes with dark blue pupils */}
        <circle cx="44.8" cy="40.5" r="2.7" fill="#336791" />
        <circle cx="56.2" cy="40.5" r="2.7" fill="#336791" />
        {/* Crisp outer tusk contour */}
        <path
          d="M62.5 64.5c4.2 1.8 8.2 1.2 11.0-1.2"
          fill="none"
          stroke="#336791"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: "logo:rust",
    name: "Rust",
    category: "Logos & Tech",
    tags: ["rust", "rustlang", "systems", "cargo", "wasm"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#F4F1EC" stroke="#A8A29E" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(15 15) scale(0.7)" fill="#1C1917">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M88.0 50.0L95.9 53.6L95.3 57.9L86.8 59.5L86.1 61.7L92.5 67.6L90.7 71.5L82.1 70.4L80.7 72.3L85.0 79.9L82.0 83.0L74.2 79.3L72.3 80.7L74.0 89.2L70.2 91.3L64.0 85.3L61.7 86.1L60.7 94.7L56.5 95.5L52.4 87.9L50.0 88.0L46.4 95.9L42.1 95.3L40.5 86.8L38.3 86.1L32.4 92.5L28.5 90.7L29.6 82.1L27.7 80.7L20.1 85.0L17.0 82.0L20.7 74.2L19.3 72.3L10.8 74.0L8.7 70.2L14.7 64.0L13.9 61.7L5.3 60.7L4.5 56.5L12.1 52.4L12.0 50.0L4.1 46.4L4.7 42.1L13.2 40.5L13.9 38.3L7.5 32.4L9.3 28.5L17.9 29.6L19.3 27.7L15.0 20.1L18.0 17.0L25.8 20.7L27.7 19.3L26.0 10.8L29.8 8.7L36.0 14.7L38.3 13.9L39.3 5.3L43.5 4.5L47.6 12.1L50.0 12.0L53.6 4.1L57.9 4.7L59.5 13.2L61.7 13.9L67.6 7.5L71.5 9.3L70.4 17.9L72.3 19.3L79.9 15.0L83.0 18.0L79.3 25.8L80.7 27.7L89.2 26.0L91.3 29.8L85.3 36.0L86.1 38.3L94.7 39.3L95.5 43.5L87.9 47.6Z M50 24 A26 26 0 1 0 50 76 A26 26 0 1 0 50 24 Z"
          />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M35 35h18c7.5 0 12 4 12 9.5 0 4.5-3 7.5-7.5 8.5l6.5 7h4v5H57l-6.5-10.5H45V60h4v5H35v-5h4V40h-4v-5zm10 5v10h7c4 0 6.5-2 6.5-5s-2.5-5-6.5-5h-7z"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:golang",
    name: "Go (Golang)",
    category: "Logos & Tech",
    tags: ["go", "golang", "google", "backend", "concurrency"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#00ADD8" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <line x1="14" y1="42" x2="23" y2="42" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <line x1="11" y1="50" x2="22" y2="50" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <line x1="15" y1="58" x2="24" y2="58" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
        <g
          transform="translate(9 0) skewX(-10)"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="7.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M55 39A13 15 0 1 0 55 61L55 51H46" />
          <ellipse cx="74" cy="50" rx="11.5" ry="15" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:nodejs",
    name: "Node.js",
    category: "Logos & Tech",
    tags: ["node", "nodejs", "javascript", "backend", "server"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#18291B" stroke="#3F6B46" strokeOpacity="0.5" strokeWidth="2.5" />
        <g transform="translate(15 14) scale(0.7)">
          {/* Two-tone Node.js hexagon */}
          <path d="M50 6L88 28V72L50 94L12 72V28Z" fill="#5FA04E" />
          <path d="M50 6L88 28V72L50 94Z" fill="#46823A" fillOpacity="0.35" />
          {/* Crisp white N mark to avoid confusion with yellow JavaScript JS tile */}
          <path
            d="M35 67V33L65 67V33"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:graphql",
    name: "GraphQL",
    category: "Logos & Tech",
    tags: ["graphql", "api", "query", "backend"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#1B0F1F" stroke="#832366" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(13 13) scale(0.74)">
          <path
            d="M50 10l35 20v40L50 90 15 70V30L50 10z"
            stroke="#E535AB"
            strokeWidth="6"
          />
          <path
            d="M50 10L15 70h70L50 10zm0 80L15 30h70L50 90z"
            stroke="#E535AB"
            strokeWidth="4"
          />
          <circle cx="50" cy="10" r="7" fill="#E535AB" />
          <circle cx="85" cy="30" r="7" fill="#E535AB" />
          <circle cx="85" cy="70" r="7" fill="#E535AB" />
          <circle cx="50" cy="90" r="7" fill="#E535AB" />
          <circle cx="15" cy="70" r="7" fill="#E535AB" />
          <circle cx="15" cy="30" r="7" fill="#E535AB" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:figma",
    name: "Figma",
    category: "Logos & Tech",
    tags: ["figma", "design", "ui", "ux", "vector"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#1E1E1E" stroke="#52525B" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(28.3 17.5) scale(1.14)">
          <path d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z" fill="#1ABCFE" />
          <path d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z" fill="#0ACF83" />
          <path d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z" fill="#FF7262" />
          <path d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z" fill="#F24E1E" />
          <path d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z" fill="#A259FF" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:vscode",
    name: "VS Code",
    category: "Logos & Tech",
    tags: ["vscode", "editor", "code", "microsoft", "ide"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#111827" stroke="#475569" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(19.4 19.4) scale(2.55)">
          <path
            d="M23.15 2.587L18.21.21a1.494 1.494 0 0 0-1.705.29l-9.46 8.63-4.12-3.128a.999.999 0 0 0-1.276.057L.327 7.261A1 1 0 0 0 .326 8.74L3.899 12 .326 15.26a1 1 0 0 0 .001 1.479L1.65 17.94a.999.999 0 0 0 1.276.057l4.12-3.128 9.46 8.63a1.492 1.492 0 0 0 1.704.29l4.94-2.377A1.5 1.5 0 0 0 24 20.06V3.939a1.5 1.5 0 0 0-.85-1.352z"
            fill="#007ACC"
          />
          <path
            d="M18.004 6.552V17.448L10.826 12l7.178-5.448z"
            fill="#0065A9"
            fillOpacity="0.5"
          />
          <path
            d="M18.004 6.552L24 3.939v16.122l-5.996-2.613V6.552z"
            fill="#1F9CF0"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:apple",
    name: "Apple",
    category: "Logos & Tech",
    tags: ["apple", "mac", "ios", "macos", "iphone"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#F4F4F5" stroke="#A1A1AA" strokeOpacity="0.4" strokeWidth="2.5" />
        <g transform="translate(15.8 15.8) scale(2.85)" fill="#18181B">
          <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.62-.75 1.04-1.8 1.01-2.87-.96.04-2.11.64-2.79 1.44-.59.69-1.12 1.77-1.01 2.84 1.08.08 2.18-.58 2.79-1.41z" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:linux",
    name: "Linux",
    category: "Logos & Tech",
    tags: ["linux", "os", "ubuntu", "kernel", "server"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#F4F4F5" stroke="#A1A1AA" strokeOpacity="0.4" strokeWidth="2.5" />
        <g transform="translate(12 12) scale(0.76)">
          <path
            d="M50 10c-13 0-21 10-21 22 0 4 1 7 2 10-7 7-13 17-15 26-1 4 2 6 5 4 3-2 5-5 6-8 1 11 9 20 23 20s22-9 23-20c1 3 3 6 6 8 3 2 6 0 5-4-2-9-8-19-15-26 1-3 2-6 2-10 0-12-8-22-21-22z"
            fill="#18181B"
          />
          <ellipse cx="50" cy="60" rx="16" ry="20" fill="#FFFFFF" />
          <ellipse cx="43.5" cy="27" rx="4.5" ry="5.5" fill="#FFFFFF" />
          <ellipse cx="56.5" cy="27" rx="4.5" ry="5.5" fill="#FFFFFF" />
          <circle cx="44.5" cy="27.5" r="2.2" fill="#18181B" />
          <circle cx="55.5" cy="27.5" r="2.2" fill="#18181B" />
          <path d="M41 35c3-3 15-3 18 0 1 2-4 7-9 7s-10-5-9-7z" fill="#F59E0B" />
          <path d="M25 84c-2-3 2-6 8-5 5 1 9 4 9 7 0 2-6 3-11 2-4-1-5-2-6-4z" fill="#F59E0B" />
          <path d="M75 84c2-3-2-6-8-5-5 1-9 4-9 7 0 2 6 3 11 2 4-1 5-2 6-4z" fill="#F59E0B" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:windows",
    name: "Windows",
    category: "Logos & Tech",
    tags: ["windows", "microsoft", "os", "pc"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#0078D4" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <g transform="translate(22.7 22.7) scale(0.62)" fill="#FFFFFF">
          <rect x="0" y="0" width="41" height="41" rx="4" />
          <rect x="47" y="0" width="41" height="41" rx="4" />
          <rect x="0" y="47" width="41" height="41" rx="4" />
          <rect x="47" y="47" width="41" height="41" rx="4" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:notion",
    name: "Notion",
    category: "Logos & Tech",
    tags: ["notion", "docs", "notes", "workspace", "wiki"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#FFFFFF" stroke="#A1A1AA" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(16.4 16.4) scale(2.1)">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M5.716 29.2178L2.27664 24.9331C1.44913 23.9023 1 22.6346 1 21.3299V5.81499C1 3.86064 2.56359 2.23897 4.58071 2.10125L20.5321 1.01218C21.691 0.933062 22.8428 1.24109 23.7948 1.8847L29.3992 5.67391C30.4025 6.35219 31 7.46099 31 8.64426V26.2832C31 28.1958 29.4626 29.7793 27.4876 29.9009L9.78333 30.9907C8.20733 31.0877 6.68399 30.4237 5.716 29.2178Z"
            fill="#FFFFFF"
          />
          <path
            d="M11.2481 13.5787V13.3756C11.2481 12.8607 11.6605 12.4337 12.192 12.3982L16.0633 12.1397L21.417 20.0235V13.1041L20.039 12.9204V12.824C20.039 12.303 20.4608 11.8732 20.9991 11.8456L24.5216 11.6652V12.1721C24.5216 12.41 24.3446 12.6136 24.1021 12.6546L23.2544 12.798V24.0037L22.1906 24.3695C21.3018 24.6752 20.3124 24.348 19.8036 23.5803L14.6061 15.7372V23.223L16.2058 23.5291L16.1836 23.6775C16.1137 24.1423 15.7124 24.4939 15.227 24.5155L11.2481 24.6926C11.1955 24.1927 11.5701 23.7456 12.0869 23.6913L12.6103 23.6363V13.6552L11.2481 13.5787Z"
            fill="#18181B"
          />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M20.6749 2.96678L4.72347 4.05585C3.76799 4.12109 3.02734 4.88925 3.02734 5.81499V21.3299C3.02734 22.1997 3.32676 23.0448 3.87843 23.7321L7.3178 28.0167C7.87388 28.7094 8.74899 29.0909 9.65435 29.0352L27.3586 27.9454C28.266 27.8895 28.9724 27.1619 28.9724 26.2832V8.64426C28.9724 8.10059 28.6979 7.59115 28.2369 7.27951L22.6325 3.49029C22.0613 3.10413 21.3702 2.91931 20.6749 2.96678ZM5.51447 6.057C5.29261 5.89274 5.3982 5.55055 5.6769 5.53056L20.7822 4.44711C21.2635 4.41259 21.7417 4.54512 22.1309 4.82088L25.1617 6.96813C25.2767 7.04965 25.2228 7.22563 25.0803 7.23338L9.08387 8.10336C8.59977 8.12969 8.12193 7.98747 7.73701 7.7025L5.51447 6.057ZM8.33357 10.8307C8.33357 10.311 8.75341 9.88177 9.29027 9.85253L26.203 8.93145C26.7263 8.90296 27.1667 9.30534 27.1667 9.81182V25.0853C27.1667 25.604 26.7484 26.0328 26.2126 26.0633L9.40688 27.0195C8.8246 27.0527 8.33357 26.6052 8.33357 26.0415V10.8307Z"
            fill="#18181B"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:linear",
    name: "Linear",
    category: "Logos & Tech",
    tags: ["linear", "issues", "agile", "project", "tasks"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#5E6AD2" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <g transform="translate(8 8) scale(0.84)">
          <path
            d="M20.0 65.9L34.1 80.0A34 34 0 0 0 46.3 83.8L16.2 53.7A34 34 0 0 0 20.0 65.9ZM16.2 46.6L53.4 83.8A34 34 0 0 0 61.5 82.0L18.0 38.5A34 34 0 0 0 16.2 46.6ZM20.2 33.6L66.4 79.8A34 34 0 0 0 72.2 75.7L24.3 27.8A34 34 0 0 0 20.2 33.6ZM27.8 24.3L75.7 72.2A34 34 0 0 0 27.8 24.3Z"
            fill="#FFFFFF"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:slack",
    name: "Slack",
    category: "Logos & Tech",
    tags: ["slack", "chat", "team", "messaging", "work"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#FFFFFF" stroke="#A1A1AA" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(17 17) scale(0.55)">
          <path d="M26 74a12 12 0 1 1-12-12h12v12zm6 0a12 12 0 0 1 24 0v30a12 12 0 1 1-24 0V74z" fill="#E01E5A" />
          <path d="M46 26a12 12 0 1 1 12-12v12H46zm0 6a12 12 0 0 1 0 24H16a12 12 0 1 1 0-24h30z" fill="#36C5F0" />
          <path d="M94 46a12 12 0 1 1 12 12H94V46zm-6 0a12 12 0 0 1-24 0V16a12 12 0 1 1 24 0v30z" fill="#2EB67D" />
          <path d="M74 94a12 12 0 1 1-12 12V94h12zm0-6a12 12 0 0 1 0-24h30a12 12 0 1 1 0 24H74z" fill="#ECB22E" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:discord",
    name: "Discord",
    category: "Logos & Tech",
    tags: ["discord", "community", "chat", "voice", "gaming"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#5865F2" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M71.3 29.6a54.8 54.8 0 0 0-13.5-4.2l-1.7 3.5a50.5 50.5 0 0 0-12.2 0l-1.7-3.5a54.8 54.8 0 0 0-13.5 4.2C20.2 42.4 17.8 54.9 19.0 67.2a55.4 55.4 0 0 0 16.6 8.4l3.5-5.7a35.6 35.6 0 0 1-5.6-2.7l1.3-1.0a39.6 39.6 0 0 0 30.4 0l1.3 1.0a35.6 35.6 0 0 1-5.6 2.7l3.5 5.7a55.4 55.4 0 0 0 16.6-8.4c1.4-14.2-2.4-26.6-9.7-37.6zM39.5 59.8c-3.3 0-6.0-3.0-6.0-6.7s2.6-6.7 6.0-6.7 6.0 3.0 6.0 6.7-2.6 6.7-6.0 6.7zm21.0 0c-3.3 0-6.0-3.0-6.0-6.7s2.6-6.7 6.0-6.7 6.0 3.0 6.0 6.7-2.6 6.7-6.0 6.7z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  {
    id: "logo:youtube",
    name: "YouTube",
    category: "Logos & Tech",
    tags: ["youtube", "video", "media", "streaming", "google"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#FF0000" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        <path
          d="M41.5 34.2L66.5 48.2C67.8 48.9 67.8 50.8 66.5 51.5L41.5 65.5C40.2 66.2 38.6 65.3 38.6 63.8V35.9C38.6 34.4 40.2 33.5 41.5 34.2Z"
          fill="#FFFFFF"
        />
      </svg>
    ),
  },
  {
    id: "logo:twitter",
    name: "X (Twitter)",
    category: "Logos & Tech",
    tags: ["x", "twitter", "social", "feed", "posts"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#09090B" stroke="#52525B" strokeOpacity="0.5" strokeWidth="2.5" />
        <g transform="translate(13 12.6) scale(0.74)" fill="#FFFFFF">
          <path d="M78.8 12H92L63.2 45l33.8 44.7H69.6L48.2 61.8 23.6 89.7H10.4l30.8-35.3L9 12h27.9l19.4 25.6L78.8 12zm-4.6 70h7.3L32.2 19.4h-7.8l49.8 62.6z" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:vite",
    name: "Vite",
    category: "Logos & Tech",
    tags: ["vite", "bundler", "frontend", "vue", "react"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <defs>
          <linearGradient id="brand_vite_bg" x1="10" y1="10" x2="85" y2="85" gradientUnits="userSpaceOnUse">
            <stop stopColor="#41D1FF" />
            <stop offset="1" stopColor="#BD34FE" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#1B1932" stroke="#6D5CAE" strokeOpacity="0.45" strokeWidth="2.5" />
        <g transform="translate(13 14.5) scale(0.74)">
          <path
            d="M89 15L53 87c-1.5 3-5.5 3-7 0L10 15c-1.8-3.4 1-7.4 4.8-6.9l34 4.5c.8.1 1.6.1 2.4 0l33-4.5c3.8-.5 6.6 3.5 4.8 6.9z"
            fill="url(#brand_vite_bg)"
          />
          <path
            d="M57 18L35 50h14l-8 30 28-38H54l10-24h-7z"
            fill="#FFD859"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:bun",
    name: "Bun",
    category: "Logos & Tech",
    tags: ["bun", "javascript", "runtime", "package", "fast"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#281E1A" stroke="#5C4940" strokeOpacity="0.5" strokeWidth="2.5" />
        <g transform="translate(11 11) scale(0.78)">
          <path
            d="M50 14c-5 0-8 4-8 4s-4-2-9 0-15 8-19 17-8 21-4 33 15 25 39 25 35-13 39-25 0-24-4-33-14-15-19-17-7 0-9 0 0-4-9-4z"
            fill="#FFF6E9"
            stroke="#E5C7A2"
            strokeWidth="3"
          />
          <path
            d="M44 14c2-4 5-5 8-3s3 5 0 8M48 13c1 3 0 6-3 8"
            stroke="#D4B38C"
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="37" cy="52" r="4.5" fill="#2C1A0E" />
          <circle cx="38.5" cy="50.5" r="1.5" fill="#FFFFFF" />
          <circle cx="63" cy="52" r="4.5" fill="#2C1A0E" />
          <circle cx="64.5" cy="50.5" r="1.5" fill="#FFFFFF" />
          <path
            d="M45 61c2.5 3 7.5 3 10 0"
            stroke="#2C1A0E"
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
          />
          <ellipse cx="28" cy="58" rx="5.5" ry="3.5" fill="#FFAAA6" fillOpacity="0.85" />
          <ellipse cx="72" cy="58" rx="5.5" ry="3.5" fill="#FFAAA6" fillOpacity="0.85" />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:aws",
    name: "AWS",
    category: "Logos & Tech",
    tags: ["aws", "amazon", "cloud", "serverless", "devops"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className} fill="none">
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#232F3E" stroke="#475569" strokeOpacity="0.4" strokeWidth="2.5" />
        <g transform="translate(10 19.6) scale(0.8)">
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M23.5 23.8c-2.2 0-4 .6-5.2 1.7-1.2 1.1-1.8 2.6-1.8 4.4 0 1.8.6 3.3 1.8 4.4 1.2 1.1 2.9 1.7 5 1.7 1.9 0 3.5-.6 4.7-1.7 1.2-1.1 1.8-2.6 1.8-4.4v-2.2c-1.4-2.6-3.5-3.9-6.3-3.9zm6.3-2.9c-1.8-1.7-4.2-2.6-7.1-2.6-3.3 0-6.1 1.1-8.2 3.3-2.2 2.2-3.3 4.9-3.3 8.3 0 3.3 1.1 6.1 3.3 8.3 2.2 2.2 4.9 3.3 8.2 3.3 2.9 0 5.3-.9 7.1-2.6v2.2h5.4V18.8h-5.4v2.1z"
            fill="#FFFFFF"
          />
          <path
            d="M38 18.8h5.2l4.2 16.4 4.4-16.4h4.4l4.4 16.4 4.2-16.4H70L63.4 41h-4.6L54 24.8 49.4 41h-4.6L38 18.8z"
            fill="#FFFFFF"
          />
          <path
            d="M79.6 41.5c-3 0-5.8-.7-8.1-2l1.7-3.6c2 1.1 4.2 1.7 6.4 1.7 2.5 0 3.9-.8 3.9-2.1 0-.9-.4-1.5-1.2-1.9-.8-.4-2.2-.9-4.3-1.4-2.9-.7-5-1.6-6.2-2.7-1.2-1.1-1.8-2.5-1.8-4.3 0-2.2 1-4 3-5.3 2-1.3 4.6-2 7.8-2 2.6 0 5 .5 7.2 1.5l-1.7 3.4c-1.8-.9-3.6-1.3-5.4-1.3-2.3 0-3.6.7-3.6 2 0 .8.4 1.3 1.2 1.7.8.4 2.2.9 4.4 1.4 2.9.7 5 1.6 6.2 2.7 1.2 1.1 1.8 2.6 1.8 4.4 0 2.4-1 4.3-3.1 5.6-2 1.3-4.8 2-8.2 2z"
            fill="#FFFFFF"
          />
          <path
            d="M14 48c19 13 48 13 68 1"
            stroke="#FF9900"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
          <path
            d="M77 45.5l8 2.2-2.8 7.8"
            stroke="#FF9900"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    ),
  },
  {
    id: "logo:stripe",
    name: "Stripe",
    category: "Logos & Tech",
    tags: ["stripe", "payments", "checkout", "billing", "finance"],
    render: ({ className = "w-full h-full" }) => (
      <svg viewBox="0 0 100 100" className={className}>
        <rect x="2" y="2" width="96" height="96" rx="22" fill="#635BFF" stroke="#000000" strokeOpacity="0.08" strokeWidth="2" />
        {/* Clean slanted Stripe S mark */}
        <path
          d="M46.4 39.2c0-3.2 2.7-4.5 6.9-4.5 6.1 0 13.7 1.8 18.8 4.6V23.4c-6.3-2.5-12.5-3.4-18.8-3.4-15.4 0-25.6 8.0-25.6 21.4 0 20.9 28.8 17.5 28.8 26.5 0 3.8-3.3 5.0-7.9 5.0-6.8 0-15.5-2.8-21.3-6.2v16.1c7.2 3.1 14.5 4.4 21.3 4.4 15.8 0 26.7-7.8 26.7-21.3 0-22.6-28.9-18.6-28.9-26.7z"
          fill="#FFFFFF"
          transform="translate(50 50) skewX(-6) scale(0.88) translate(-51 -53)"
        />
      </svg>
    ),
  },
];

// Helper to make Lucide-based modern icons with standard signature
function makeLucideIcon(
  id: string,
  name: string,
  IconComp: React.ComponentType<{ className?: string }>,
  tags: string[],
  colorClass = "text-primary"
): LogoDefinition {
  return {
    id: `icon:${id}`,
    name,
    category: "Modern Icons",
    tags: [id, name.toLowerCase(), ...tags],
    render: ({ className = "w-full h-full" }) => (
      <div className={`w-full h-full flex items-center justify-center ${colorClass}`}>
        <IconComp className={className} />
      </div>
    ),
  };
}

const EXTERNAL_LANGUAGE_LOGOS: LogoDefinition[] = CURATED_LANGUAGE_LOGOS.flatMap((spec) => {
  const url = buildIconifySvgUrl(spec.prefix, spec.slug);
  if (!url) return [];
  return [
    {
      id: spec.id,
      name: spec.name,
      category: "Logos & Tech" as const,
      group: spec.group,
      tags: spec.tags,
      render: ({ className = "w-full h-full" }) => (
        <span
          className={`inline-flex items-center justify-center rounded-[22%] p-[14%] border border-black/10 dark:border-white/15 overflow-hidden ${className}`}
          style={{ backgroundColor: spec.tileBg }}
        >
          <img
            src={url}
            alt={spec.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-contain"
          />
        </span>
      ),
    },
  ];
});

export const MODERN_LOGOS: LogoDefinition[] = [...BUILT_IN_LOGOS, ...EXTERNAL_LANGUAGE_LOGOS];

export const MODERN_ICONS: LogoDefinition[] = [
  makeLucideIcon("terminal", "Terminal", Terminal, ["command", "cli", "bash", "code"], "text-emerald-500"),
  makeLucideIcon("code", "Code", Code, ["programming", "dev", "script"], "text-blue-500"),
  makeLucideIcon("filecode", "File Code", FileCode, ["source", "script", "file"], "text-indigo-500"),
  makeLucideIcon("gitbranch", "Git Branch", GitBranch, ["git", "version", "feature"], "text-amber-500"),
  makeLucideIcon("gitpr", "Pull Request", GitPullRequest, ["git", "review", "merge"], "text-purple-500"),
  makeLucideIcon("database", "Database", Database, ["sql", "data", "storage"], "text-cyan-500"),
  makeLucideIcon("server", "Server", Server, ["backend", "hosting", "cloud"], "text-sky-500"),
  makeLucideIcon("cpu", "Processor", Cpu, ["hardware", "compute", "chip"], "text-emerald-500"),
  makeLucideIcon("sparkles", "Sparkles", Sparkles, ["magic", "ai", "shine", "stars"], "text-amber-400"),
  makeLucideIcon("brain", "Brain / AI", Brain, ["neural", "mind", "intelligence", "llm"], "text-pink-500"),
  makeLucideIcon("bot", "AI Robot", Bot, ["agent", "assistant", "ai", "automation"], "text-violet-500"),
  makeLucideIcon("rocket", "Rocket", Rocket, ["launch", "speed", "startup", "growth"], "text-rose-500"),
  makeLucideIcon("flame", "Flame", Flame, ["hot", "fire", "trending", "streak"], "text-orange-500"),
  makeLucideIcon("shield", "Shield", Shield, ["security", "safe", "privacy", "protection"], "text-emerald-600"),
  makeLucideIcon("key", "Key", Key, ["auth", "access", "secret", "password"], "text-yellow-500"),
  makeLucideIcon("lock", "Lock", Lock, ["secure", "encryption", "private"], "text-amber-600"),
  makeLucideIcon("globe", "Globe", Globe, ["web", "world", "network", "internet"], "text-blue-500"),
  makeLucideIcon("compass", "Compass", Compass, ["explore", "direction", "navigation"], "text-teal-500"),
  makeLucideIcon("cloud", "Cloud", Cloud, ["server", "saas", "sync", "storage"], "text-sky-400"),
  makeLucideIcon("boxes", "Architecture", Boxes, ["modules", "packages", "system"], "text-indigo-500"),
  makeLucideIcon("layers", "Layers", Layers, ["stack", "design", "levels"], "text-violet-500"),
  makeLucideIcon("package", "Package", Package, ["npm", "dependency", "shipping"], "text-amber-600"),
  makeLucideIcon("kanban", "Kanban", Kanban, ["board", "agile", "workflow", "tasks"], "text-blue-500"),
  makeLucideIcon("table", "Table / Grid", Table, ["spreadsheet", "matrix", "rows"], "text-emerald-500"),
  makeLucideIcon("checksquare", "Checklist", CheckSquare, ["todo", "tasks", "done"], "text-green-500"),
  makeLucideIcon("layout", "Dashboard Layout", Layout, ["ui", "wireframe", "views"], "text-purple-500"),
  makeLucideIcon("palette", "Palette", Palette, ["design", "color", "theme", "art"], "text-pink-500"),
  makeLucideIcon("workflow", "Workflow", Workflow, ["automation", "pipeline", "process"], "text-cyan-500"),
  makeLucideIcon("target", "Target / Goals", Target, ["okr", "focus", "aim"], "text-red-500"),
  makeLucideIcon("award", "Award / Trophy", Award, ["win", "milestone", "badge"], "text-yellow-500"),
  makeLucideIcon("zap", "Zap / Fast", Zap, ["energy", "instant", "power"], "text-amber-400"),
  makeLucideIcon("bell", "Notification", Bell, ["alert", "reminder", "updates"], "text-yellow-500"),
  makeLucideIcon("heart", "Heart / Favorite", Heart, ["love", "bookmark", "star"], "text-rose-500"),
  makeLucideIcon("coffee", "Coffee", Coffee, ["break", "casual", "morning"], "text-amber-700"),
  makeLucideIcon("briefcase", "Work & Business", Briefcase, ["portfolio", "company", "career"], "text-slate-500"),
  makeLucideIcon("folder", "Folder", Folder, ["directory", "docs", "files"], "text-amber-500"),
  makeLucideIcon("filetext", "Document", FileText, ["page", "article", "draft"], "text-blue-500"),
];

export const ALL_CUSTOM_ICONS: LogoDefinition[] = [...MODERN_LOGOS, ...MODERN_ICONS];

export const ICON_MAP = new Map<string, LogoDefinition>(
  ALL_CUSTOM_ICONS.map((item) => [item.id, item])
);
