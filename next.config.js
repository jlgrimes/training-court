/** @type {import('next').NextConfig} */
const nextConfig = {
  async headers() {
    const noStore = [
      { key: "Cache-Control", value: "private, no-store, max-age=0" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "X-Robots-Tag", value: "noindex, nofollow" },
    ];

    // The confirm page embeds a single-use token in the form. Don't cache it
    // or leak it through the Referer header.
    return [
      { source: "/auth/confirm", headers: noStore },
      { source: "/auth/confirm/:path*", headers: noStore },
    ];
  },
  experimental: {
    // Hover prefetches (HoverPrefetchLink) would otherwise be reused for 5 minutes; edits don't
    // refresh the router cache, so keep them as fresh as visited pages (30s).
    staleTimes: { static: 30 },
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'limitlesstcg.s3.us-east-2.amazonaws.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

module.exports = nextConfig;
