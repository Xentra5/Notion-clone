export type IconifyPrefix = "devicon" | "logos" | "simple-icons";

export interface CuratedLogoSpec {
  id: string;
  name: string;
  prefix: IconifyPrefix;
  slug: string;
  group: "languages" | "frameworks";
  tags: string[];
  tileBg: string;
  tileBorder?: string;
}

export interface RemoteLogoItem {
  id: string;
  name: string;
  prefix: IconifyPrefix;
  slug: string;
  url: string;
}

const ALLOWED_PREFIXES = new Set<IconifyPrefix>(["devicon", "logos", "simple-icons"]);
const SAFE_SLUG_REGEX = /^[a-z0-9-]+$/i;

const DISPLAY_NAME_OVERRIDES: Record<string, string> = {
  c: "C",
  cplusplus: "C++",
  csharp: "C#",
  fsharp: "F#",
  r: "R",
  php: "PHP",
  html5: "HTML5",
  css3: "CSS3",
  vuejs: "Vue.js",
  "vue-icon": "Vue.js",
  dotnetcore: ".NET",
  azuresqldatabase: "SQL",
  mysql: "MySQL",
  sqlite: "SQLite",
  gitlab: "GitLab",
  fastapi: "FastAPI",
  tensorflow: "TensorFlow",
  pytorch: "PyTorch",
  wasm: "WebAssembly",
  matlab: "MATLAB",
  ocaml: "OCaml",
  powershell: "PowerShell",
  javascript: "JavaScript",
  typescript: "TypeScript",
  nextjs: "Next.js",
  nodejs: "Node.js",
  mongodb: "MongoDB",
  postgresql: "PostgreSQL",
  graphql: "GraphQL",
};

/**
 * Verified Iconify SVG URLs (all checked HTTP 200) for famous coding languages,
 * frameworks, databases, and developer tools.
 */
export const CURATED_LANGUAGE_LOGOS: CuratedLogoSpec[] = [
  // Famous Programming Languages
  { id: "logo:c", name: "C", prefix: "devicon", slug: "c", group: "languages", tags: ["c", "lang", "systems", "coding"], tileBg: "#1E293B" },
  { id: "logo:cpp", name: "C++", prefix: "devicon", slug: "cplusplus", group: "languages", tags: ["c++", "cpp", "cplusplus", "lang", "systems"], tileBg: "#1E293B" },
  { id: "logo:csharp", name: "C#", prefix: "devicon", slug: "csharp", group: "languages", tags: ["c#", "csharp", "dotnet", "unity", "lang"], tileBg: "#1E1B2E" },
  { id: "logo:java", name: "Java", prefix: "devicon", slug: "java", group: "languages", tags: ["java", "jvm", "spring", "backend", "lang"], tileBg: "#F4F6F9" },
  { id: "logo:kotlin", name: "Kotlin", prefix: "devicon", slug: "kotlin", group: "languages", tags: ["kotlin", "android", "jvm", "mobile", "lang"], tileBg: "#18181B" },
  { id: "logo:swift", name: "Swift", prefix: "devicon", slug: "swift", group: "languages", tags: ["swift", "ios", "apple", "mobile", "lang"], tileBg: "#18181B" },
  { id: "logo:php", name: "PHP", prefix: "devicon", slug: "php", group: "languages", tags: ["php", "laravel", "web", "backend", "lang"], tileBg: "#1E2436" },
  { id: "logo:ruby", name: "Ruby", prefix: "devicon", slug: "ruby", group: "languages", tags: ["ruby", "rails", "backend", "lang"], tileBg: "#27151A" },
  { id: "logo:dart", name: "Dart", prefix: "devicon", slug: "dart", group: "languages", tags: ["dart", "flutter", "mobile", "lang"], tileBg: "#0F172A" },
  { id: "logo:r", name: "R", prefix: "devicon", slug: "r", group: "languages", tags: ["r", "stats", "data science", "lang"], tileBg: "#F4F6F9" },
  { id: "logo:scala", name: "Scala", prefix: "devicon", slug: "scala", group: "languages", tags: ["scala", "jvm", "functional", "lang"], tileBg: "#231417" },
  { id: "logo:haskell", name: "Haskell", prefix: "devicon", slug: "haskell", group: "languages", tags: ["haskell", "functional", "lang"], tileBg: "#1F1B2E" },
  { id: "logo:elixir", name: "Elixir", prefix: "devicon", slug: "elixir", group: "languages", tags: ["elixir", "phoenix", "erlang", "lang"], tileBg: "#1D1629" },
  { id: "logo:clojure", name: "Clojure", prefix: "devicon", slug: "clojure", group: "languages", tags: ["clojure", "lisp", "jvm", "lang"], tileBg: "#F4F6F9" },
  { id: "logo:erlang", name: "Erlang", prefix: "devicon", slug: "erlang", group: "languages", tags: ["erlang", "otp", "beam", "lang"], tileBg: "#F4F6F9" },
  { id: "logo:lua", name: "Lua", prefix: "devicon", slug: "lua", group: "languages", tags: ["lua", "neovim", "roblox", "scripting", "lang"], tileBg: "#171A30" },
  { id: "logo:perl", name: "Perl", prefix: "devicon", slug: "perl", group: "languages", tags: ["perl", "regex", "scripting", "lang"], tileBg: "#182230" },
  { id: "logo:zig", name: "Zig", prefix: "devicon", slug: "zig", group: "languages", tags: ["zig", "systems", "lang"], tileBg: "#1C1917" },
  { id: "logo:julia", name: "Julia", prefix: "devicon", slug: "julia", group: "languages", tags: ["julia", "math", "scientific", "lang"], tileBg: "#F4F6F9" },
  { id: "logo:matlab", name: "MATLAB", prefix: "devicon", slug: "matlab", group: "languages", tags: ["matlab", "math", "engineering", "lang"], tileBg: "#141D26" },
  { id: "logo:solidity", name: "Solidity", prefix: "devicon", slug: "solidity", group: "languages", tags: ["solidity", "web3", "ethereum", "blockchain", "lang"], tileBg: "#F4F6F9" },
  { id: "logo:bash", name: "Bash / Shell", prefix: "devicon", slug: "bash", group: "languages", tags: ["bash", "shell", "sh", "zsh", "cli", "terminal"], tileBg: "#F4F6F9" },
  { id: "logo:powershell", name: "PowerShell", prefix: "devicon", slug: "powershell", group: "languages", tags: ["powershell", "ps1", "windows", "shell"], tileBg: "#0F1B2E" },
  { id: "logo:groovy", name: "Groovy", prefix: "devicon", slug: "groovy", group: "languages", tags: ["groovy", "gradle", "jvm", "lang"], tileBg: "#16242C" },
  { id: "logo:fortran", name: "Fortran", prefix: "devicon", slug: "fortran", group: "languages", tags: ["fortran", "scientific", "hpc", "lang"], tileBg: "#1E1A2E" },
  { id: "logo:ocaml", name: "OCaml", prefix: "devicon", slug: "ocaml", group: "languages", tags: ["ocaml", "functional", "ml", "lang"], tileBg: "#1E1B18" },
  { id: "logo:fsharp", name: "F#", prefix: "devicon", slug: "fsharp", group: "languages", tags: ["f#", "fsharp", "dotnet", "functional", "lang"], tileBg: "#0F1F2E" },
  { id: "logo:wasm", name: "WebAssembly", prefix: "devicon", slug: "wasm", group: "languages", tags: ["wasm", "webassembly", "web", "lang"], tileBg: "#1B1633" },
  { id: "logo:html5", name: "HTML5", prefix: "devicon", slug: "html5", group: "languages", tags: ["html", "html5", "web", "frontend", "markup"], tileBg: "#261611" },
  { id: "logo:css3", name: "CSS3", prefix: "devicon", slug: "css3", group: "languages", tags: ["css", "css3", "style", "web", "frontend"], tileBg: "#101E2E" },
  { id: "logo:sql", name: "SQL", prefix: "devicon", slug: "azuresqldatabase", group: "languages", tags: ["sql", "database", "query", "db"], tileBg: "#0F1C2E" },

  // Frameworks, Databases & DevOps
  { id: "logo:vue", name: "Vue.js", prefix: "devicon", slug: "vuejs", group: "frameworks", tags: ["vue", "vuejs", "frontend", "framework"], tileBg: "#14241E" },
  { id: "logo:angular", name: "Angular", prefix: "devicon", slug: "angular", group: "frameworks", tags: ["angular", "frontend", "typescript", "framework"], tileBg: "#241319" },
  { id: "logo:svelte", name: "Svelte", prefix: "devicon", slug: "svelte", group: "frameworks", tags: ["svelte", "sveltekit", "frontend", "framework"], tileBg: "#261612" },
  { id: "logo:flutter", name: "Flutter", prefix: "devicon", slug: "flutter", group: "frameworks", tags: ["flutter", "dart", "mobile", "ios", "android"], tileBg: "#0F1C2E" },
  { id: "logo:django", name: "Django", prefix: "logos", slug: "django-icon", group: "frameworks", tags: ["django", "python", "backend", "web"], tileBg: "#F4F6F9" },
  { id: "logo:flask", name: "Flask", prefix: "devicon", slug: "flask", group: "frameworks", tags: ["flask", "python", "api", "backend"], tileBg: "#F4F6F9" },
  { id: "logo:fastapi", name: "FastAPI", prefix: "devicon", slug: "fastapi", group: "frameworks", tags: ["fastapi", "python", "api", "backend"], tileBg: "#0D2421" },
  { id: "logo:spring", name: "Spring Boot", prefix: "devicon", slug: "spring", group: "frameworks", tags: ["spring", "springboot", "java", "backend"], tileBg: "#142416" },
  { id: "logo:laravel", name: "Laravel", prefix: "devicon", slug: "laravel", group: "frameworks", tags: ["laravel", "php", "backend", "web"], tileBg: "#261414" },
  { id: "logo:dotnet", name: ".NET", prefix: "devicon", slug: "dotnetcore", group: "frameworks", tags: ["dotnet", ".net", "csharp", "backend"], tileBg: "#1B1630" },
  { id: "logo:mysql", name: "MySQL", prefix: "devicon", slug: "mysql", group: "frameworks", tags: ["mysql", "sql", "database", "db"], tileBg: "#F4F6F9" },
  { id: "logo:sqlite", name: "SQLite", prefix: "devicon", slug: "sqlite", group: "frameworks", tags: ["sqlite", "sql", "database", "db"], tileBg: "#F4F6F9" },
  { id: "logo:redis", name: "Redis", prefix: "devicon", slug: "redis", group: "frameworks", tags: ["redis", "cache", "database", "nosql"], tileBg: "#261414" },
  { id: "logo:tensorflow", name: "TensorFlow", prefix: "devicon", slug: "tensorflow", group: "frameworks", tags: ["tensorflow", "ml", "ai", "python", "deep learning"], tileBg: "#241B11" },
  { id: "logo:pytorch", name: "PyTorch", prefix: "devicon", slug: "pytorch", group: "frameworks", tags: ["pytorch", "ml", "ai", "python", "deep learning"], tileBg: "#261614" },
  { id: "logo:kubernetes", name: "Kubernetes", prefix: "devicon", slug: "kubernetes", group: "frameworks", tags: ["kubernetes", "k8s", "devops", "cloud", "docker"], tileBg: "#121E33" },
  { id: "logo:terraform", name: "Terraform", prefix: "devicon", slug: "terraform", group: "frameworks", tags: ["terraform", "iac", "devops", "cloud"], tileBg: "#1D1730" },
  { id: "logo:git", name: "Git", prefix: "devicon", slug: "git", group: "frameworks", tags: ["git", "vcs", "version control", "code"], tileBg: "#241714" },
  { id: "logo:gitlab", name: "GitLab", prefix: "devicon", slug: "gitlab", group: "frameworks", tags: ["gitlab", "git", "ci", "devops"], tileBg: "#21181C" },
  { id: "logo:firebase", name: "Firebase", prefix: "devicon", slug: "firebase", group: "frameworks", tags: ["firebase", "google", "backend", "auth", "db"], tileBg: "#1F1D14" },
  { id: "logo:prisma", name: "Prisma", prefix: "devicon", slug: "prisma", group: "frameworks", tags: ["prisma", "orm", "database", "typescript"], tileBg: "#F4F6F9" },
  { id: "logo:astro", name: "Astro", prefix: "devicon", slug: "astro", group: "frameworks", tags: ["astro", "web", "frontend", "ssg"], tileBg: "#F4F6F9" },
  { id: "logo:nginx", name: "Nginx", prefix: "devicon", slug: "nginx", group: "frameworks", tags: ["nginx", "proxy", "server", "devops"], tileBg: "#112418" },
];

/**
 * Safely constructs an Iconify SVG URL only for allowlisted prefixes and clean slugs.
 */
export function buildIconifySvgUrl(prefix: string, slug: string): string | null {
  if (!ALLOWED_PREFIXES.has(prefix as IconifyPrefix)) return null;
  if (!SAFE_SLUG_REGEX.test(slug)) return null;
  return `https://api.iconify.design/${prefix}/${slug}.svg`;
}

export function formatIconDisplayName(slug: string): string {
  const lower = slug.toLowerCase();
  if (DISPLAY_NAME_OVERRIDES[lower]) return DISPLAY_NAME_OVERRIDES[lower];
  return slug
    .replace(/-?(?:original|plain|icon|wordmark|line)$/i, "")
    .split("-")
    .filter(Boolean)
    .map((part) => (DISPLAY_NAME_OVERRIDES[part.toLowerCase()] ?? (part.charAt(0).toUpperCase() + part.slice(1))))
    .join(" ");
}

/**
 * Maps raw Iconify search response icon ids (`prefix:slug`) into deduplicated,
 * validated RemoteLogoItem entries.
 */
export function mapIconifySearchResults(rawIcons: unknown, limit = 28): RemoteLogoItem[] {
  if (!Array.isArray(rawIcons)) return [];
  const seen = new Set<string>();
  const results: RemoteLogoItem[] = [];

  for (const entry of rawIcons) {
    if (typeof entry !== "string") continue;
    const colonIdx = entry.indexOf(":");
    if (colonIdx <= 0) continue;
    const prefix = entry.slice(0, colonIdx) as IconifyPrefix;
    const slug = entry.slice(colonIdx + 1);

    // Skip verbose wordmark variants in small square icon pickers.
    if (/-wordmark$/i.test(slug)) continue;

    const url = buildIconifySvgUrl(prefix, slug);
    if (!url || seen.has(url)) continue;

    seen.add(url);
    results.push({
      id: `${prefix}:${slug}`,
      name: formatIconDisplayName(slug) || slug,
      prefix,
      slug,
      url,
    });

    if (results.length >= limit) break;
  }

  return results;
}
