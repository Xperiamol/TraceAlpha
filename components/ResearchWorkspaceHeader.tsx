import Link from "next/link";

type ResearchWorkspaceHeaderProps = {
  mode: "模拟演示" | "真实研究";
  active: "demo" | "live";
};

export default function ResearchWorkspaceHeader({ mode, active }: ResearchWorkspaceHeaderProps) {
  const demoActive = active === "demo";

  return (
    <header className="border-b border-white/10 bg-slate-950/75 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="shrink-0 text-base font-semibold tracking-tight text-slate-50">
          Trace<span className="text-cyan-300">Alpha</span>
        </Link>
        <div className="hidden min-w-0 items-center gap-3 lg:flex">
          <span className={`chip ${demoActive ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-100" : "border-emerald-300/30 bg-emerald-300/10 text-emerald-100"}`}>{mode}</span>
          <span className="truncate text-xs text-slate-500">
            {demoActive ? "内置公开资料快照与固定决策回放" : "五轮模型调用与资料溯源"}
          </span>
        </div>
        <nav className="flex items-center gap-1.5 sm:gap-3" aria-label="研究导航">
          <Link
            href="/research/demo"
            aria-current={demoActive ? "page" : undefined}
            className={`rounded-lg px-2.5 py-2 text-sm transition sm:px-3 ${demoActive ? "bg-cyan-300/10 text-cyan-100" : "text-slate-400 hover:bg-white/5 hover:text-slate-100"}`}
          >
            演示
          </Link>
          <Link href="/settings/api" className="rounded-lg px-2.5 py-2 text-sm text-slate-300 transition hover:bg-white/5 hover:text-cyan-100 sm:px-3">
            模型 API
          </Link>
          <Link href="/studio" className="btn-primary !px-3 !py-2 sm:!px-4">
            新建研究
          </Link>
        </nav>
      </div>
    </header>
  );
}
