import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@g9/shared"],
  // 에이전트 지침은 저장소 루트 CLAUDE.md·AGENTS.md로 관리. next dev가 apps/web/AGENTS.md를 만들지 않게 함
  agentRules: false,
  experimental: { agentUpgrade: false },
  cacheComponents: true,
  partialPrefetching: true,
  // dev 배지가 좌하단·좌상단 HUD를 가림
  devIndicators: false,
};

export default nextConfig;
