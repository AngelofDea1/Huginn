/** @type {import('next').NextConfig} */
const nextConfig = {
  ...(process.env.STATIC_EXPORT === 'true' ? { output: 'export' } : {}),
  poweredByHeader: false,
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  ...(process.env.STATIC_EXPORT !== 'true'
    ? {
        async headers() {
          return [
            {
              source: '/(.*)',
              headers: [
                { key: 'X-Frame-Options', value: 'DENY' },
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
                { key: 'X-DNS-Prefetch-Control', value: 'on' },
              ],
            },
          ];
        },
      }
    : {}),
}

export default nextConfig
