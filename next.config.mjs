/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  outputFileTracingIncludes: {
    '/api/wallet/apple': ['./lib/wallet/apple-images/*'],
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
