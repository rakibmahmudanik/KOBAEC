import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["@prisma/client", "bcryptjs"],
  experimental: {
    // Server Actions default to a 1 MB request body. The membership
    // application posts a trade licence, an owner NID and a payment receipt in
    // one submission, and a phone photo of a licence alone clears 1 MB, so the
    // default silently rejected real applications. Vercel caps a serverless
    // request at 4.5 MB regardless, which is the real ceiling here.
    serverActions: { bodySizeLimit: "4mb" },
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.r2.cloudflarestorage.com" },
      { protocol: "https", hostname: "**.amazonaws.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          // SAMEORIGIN rather than DENY: browsers apply this to <object> and
          // <embed> too, so DENY stopped the site rendering its own policy
          // PDFs in the in-page reader. Framing by other origins is still
          // blocked, which is what the header is for.
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
