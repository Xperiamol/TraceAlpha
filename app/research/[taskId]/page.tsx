"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LegacyResearchRoute() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/research/live");
  }, [router]);

  return (
    <main className="workspace flex min-h-[100dvh] items-center justify-center px-6">
      <div className="glass max-w-lg p-8 text-center">
        <p className="kicker">REAL RESEARCH</p>
        <h1 className="mt-3 text-xl font-semibold text-slate-50">正在打开真实研究结果</h1>
        <p className="mt-3 text-sm text-slate-400">旧任务链接已迁移到浏览器直连模型的研究流程。</p>
        <Link href="/studio" className="btn-primary mt-6">新建研究</Link>
      </div>
    </main>
  );
}
