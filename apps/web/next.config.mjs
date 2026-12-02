/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.STATIC_EXPORT === 'true' ? { output: 'export' } : {}),
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  async rewrites() {
    const apiUrl = process.env.HUGINN_API_URL;
    if (!apiUrl || process.env.STATIC_EXPORT === 'true') return [];

    const parsedUrl = new URL(apiUrl);
    if (
      !['http:', 'https:'].includes(parsedUrl.protocol) ||
      parsedUrl.pathname !== '/' ||
      parsedUrl.search ||
      parsedUrl.hash ||
      parsedUrl.username ||
      parsedUrl.password
    ) {
      throw new Error('HUGINN_API_URL must be an HTTP(S) origin without a path.');
    }

    return [
      { source: '/api/chat', destination: `${parsedUrl.origin}/api/chat` },
      { source: '/api/live', destination: `${parsedUrl.origin}/api/live` },
      { source: '/api/push/:path*', destination: `${parsedUrl.origin}/api/push/:path*` },
    ];
  },
}

export default nextConfig
