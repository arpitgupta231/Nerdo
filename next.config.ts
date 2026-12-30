import type { NextConfig } from "next";
const config: NextConfig = {
  // pg reads sslrootcert relative to the function root at connection time.
  outputFileTracingIncludes:
    process.env.VERCEL_ENV === "preview" ||
    process.env.VERCEL_ENV === "production"
      ? { "/*": ["./certs/prod-ca-2021.crt"] }
      : {},
  logging: { incomingRequests: { ignore: [/^\/spotify\/local/] } },
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default config;
