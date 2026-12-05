import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async rewrites() {
    const apiUrl = process.env.KEBDEE_API_URL?.trim();
    if (!apiUrl) return { beforeFiles: [], afterFiles: [], fallback: [] };

    const origin = apiUrl.replace(/\/$/, "");
    return {
      beforeFiles: [
        {
          source: "/api/:path*",
          destination: `${origin}/api/:path*`,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
