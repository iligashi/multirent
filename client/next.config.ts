import type { NextConfig } from "next";

/**
 * API routing.
 *
 * When API_URL is set (the .NET API, https://github.com/iligashi/nexorarent-api),
 * the browser calls the API on this site's own origin (NEXT_PUBLIC_API_URL=/api/v1)
 * and Next.js forwards /api/v1 and /uploads to it. That keeps the refresh-token
 * cookie first-party.
 *
 * DOTNET_API_URL, its name while routes moved from Express one group at a time,
 * is still read so a deployment keeps working until its settings are renamed.
 *
 * When neither is set, no rewrites are added and the client calls
 * NEXT_PUBLIC_API_URL directly.
 */
const apiUrl = (process.env.API_URL || process.env.DOTNET_API_URL)?.replace(/\/+$/, "");

function apiRewrites() {
  if (!apiUrl) return [];

  return [
    { source: "/api/v1/:path*", destination: `${apiUrl}/api/v1/:path*` },
    // Uploaded car images, when the API stores them locally (outside production).
    { source: "/uploads/:path*", destination: `${apiUrl}/uploads/:path*` },
  ];
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.unsplash.com' },
      { protocol: 'https', hostname: '**.unsplash.com' },
      { protocol: 'http', hostname: 'localhost' },
      { protocol: 'https', hostname: 'nexora-rent-production.up.railway.app' },
    ],
  },
  async rewrites() {
    return apiRewrites();
  },
};

export default nextConfig;
