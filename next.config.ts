import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";
const contentSecurityPolicy = `default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://images.unsplash.com https://ahcvqxrlpiudpnjbvryp.supabase.co https://tile.openstreetmap.org; font-src 'self' data:; connect-src 'self' https://ahcvqxrlpiudpnjbvryp.supabase.co https://*.r2.cloudflarestorage.com; frame-src https://www.youtube.com https://www.youtube-nocookie.com https://www.openstreetmap.org https://my.matterport.com; media-src 'self' https://ahcvqxrlpiudpnjbvryp.supabase.co; upgrade-insecure-requests`;

const nextConfig: NextConfig = {
  poweredByHeader: false,
  expireTime: 900,
  async headers() {
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: contentSecurityPolicy },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Strict-Transport-Security", value: "max-age=31536000" },
    ] }];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      {
        protocol: "https",
        hostname: "ahcvqxrlpiudpnjbvryp.supabase.co",
        pathname: "/storage/v1/object/sign/**",
      },
      {
        protocol: "https",
        hostname: "ahcvqxrlpiudpnjbvryp.supabase.co",
        pathname: "/storage/v1/object/public/site-assets/**",
      },
    ],
  },
};

export default nextConfig;
