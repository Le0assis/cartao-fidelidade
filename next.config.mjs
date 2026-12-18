/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["google-auth-library", "jsonwebtoken", "@electric-sql/pglite", "postgres"],
  // Permite abrir o modo de teste por túnel (cloudflared) ou pelo IP da rede
  allowedDevOrigins: ["*.trycloudflare.com", "192.168.*.*", "10.*.*.*"],
  experimental: {
    serverActions: { allowedOrigins: ["*.trycloudflare.com", "localhost:3000"], bodySizeLimit: "1mb" },
  },
  // Endereços da versão 1, pra quem já tinha salvo
  async redirects() {
    return [
      { source: "/atendente/:slug", destination: "/caixa/:slug", permanent: false },
      { source: "/painel/:slug", destination: "/portal/:slug", permanent: false },
    ];
  },
};
export default nextConfig;
