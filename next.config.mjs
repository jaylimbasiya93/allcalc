import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  poweredByHeader: false,
  compress: true,
  webpack(config) {
    config.resolve.alias['@'] = path.resolve(__dirname, 'src');
    config.resolve.symlinks = false;
    return config;
  },
  async redirects() {
    return [
      {
        source: '/calculators',
        destination: '/categories/',
        permanent: true,
      },
      {
        source: '/calculators/:path*',
        destination: '/categories/',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
