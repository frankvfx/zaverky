import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";

// CSP: Next.js vkládá inline skripty a Ant Design inline styly, proto 'unsafe-inline'.
// Hlavní přínos je zákaz cizích skriptů, rámců (clickjacking) a odesílání formulářů jinam.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  // Prohlížeč nahrává PDF přímo do Supabase Storage (podepsaná URL).
  `connect-src 'self' https://*.supabase.co${isDev ? " ws:" : ""}`,
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Prompty se čtou za běhu z disku – musí být v balíčku serverless funkce.
  outputFileTracingIncludes: {
    "/api/extrakce/[id]/krok": ["./src/extract/prompts/**/*"],
  },
  serverExternalPackages: ["@anthropic-ai/sdk"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
