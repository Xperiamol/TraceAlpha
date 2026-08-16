"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ResearchJourney from "@/components/ResearchJourney";
import ResearchWorkspaceHeader from "@/components/ResearchWorkspaceHeader";
import { DEMO_DATASET, DEMO_PACK, DEMO_TASK_ID, DEMO_TIMELINE } from "@/lib/demo";
import { deriveAgentStates } from "@/lib/pipeline";
import { readQuantitativeSnapshot, withDerivedMetrics } from "@/lib/quantitative";

export default function DemoResearchPage() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const reduceMotion = useReducedMotion();
  const complete = index >= DEMO_TIMELINE.length;
  const states = useMemo(() => deriveAgentStates(DEMO_TIMELINE, index), [index]);
  const events = useMemo(
    () => DEMO_TIMELINE.slice(0, complete ? DEMO_TIMELINE.length : index + 1).map((event, eventIndex) => ({
      id: event.event_id,
      agent: event.agent,
      title: event.title,
      detail: event.detail,
      at: event.ts,
      status: complete || eventIndex < index ? "done" as const : "running" as const,
    })),
    [complete, index],
  );
  const snapshot = useMemo(
    () => withDerivedMetrics(readQuantitativeSnapshot(DEMO_DATASET.manifest.quantitative_snapshot)),
    [],
  );
  const featuredMetrics = snapshot?.metrics.filter((metric) => metric.kind === "reported").slice(0, 3) ?? [];
  const tacticalPlan = DEMO_DATASET.manifest.demo_tactical_plan as {
    current_stance: string;
    entry_trigger: string;
    invalidation: string;
    event_guard: string;
    paper_sizing: string;
    source_ids: string[];
  };

  useEffect(() => {
    if (!playing || complete) return;
    const timer = window.setTimeout(() => setIndex((value) => value + 1), index === 0 ? 560 : 980);
    return () => window.clearTimeout(timer);
  }, [index, playing, complete]);

  const replay = () => {
    setIndex(0);
    setPlaying(true);
  };

  return (
    <main className="workspace min-h-[100dvh]">
      <ResearchWorkspaceHeader mode="模拟演示" active="demo" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <section className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="kicker">GUIDED RESEARCH DEMO</p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">一条研究链，看懂输入、处理与输出</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">
              这是完整的模拟回放。它使用内置公开资料快照和固定结论，不调用你的模型 API，也不会被当作实时市场分析。
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`chip ${complete ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-100" : "border-cyan-300/30 bg-cyan-300/10 text-cyan-100"}`}>
              {complete ? "已完成" : `回放中 ${Math.min(index + 1, DEMO_TIMELINE.length)} / ${DEMO_TIMELINE.length}`}
            </span>
            <button type="button" onClick={replay} className="btn-ghost">重新播放</button>
          </div>
        </section>

        <div className="mt-8">
          <ResearchJourney
            mode="模拟回放"
            states={states}
            events={events}
            total={DEMO_TIMELINE.length}
            complete={complete}
            emptyMessage="正在载入演示研究任务。"
          />
        </div>

        <AnimatePresence>
          {complete && <motion.section
            initial={reduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: reduceMotion ? 0 : 0.32 }}
            className="mt-5"
          >
            <div className="glass overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 px-5 py-5 sm:px-6">
              <div>
                <p className="kicker">SIMULATED DECISION</p>
                <h2 className="mt-2 text-xl font-semibold text-slate-50">演示决策包</h2>
              </div>
              <span className="chip border-amber-200/30 bg-amber-50/[.06] text-amber-100">需要人工复核</span>
            </div>
            <div className="grid gap-5 p-5 sm:p-6 xl:grid-cols-[1.2fr_.8fr]">
              <article className="rounded-2xl border border-cyan-300/20 bg-cyan-300/[.045] p-5">
                <p className="text-xs font-medium text-cyan-100">当前判断</p>
                <p className="mt-3 text-lg font-semibold leading-8 text-slate-50">{DEMO_PACK.thesis}</p>
                <p className="mt-4 border-t border-white/10 pt-4 text-sm leading-6 text-slate-300">反方依据：{DEMO_PACK.counter_thesis}</p>
                <dl className="mt-5 grid gap-2 border-t border-cyan-200/15 pt-4">
                  {[
                    ["入场触发", tacticalPlan.entry_trigger],
                    ["撤销条件", tacticalPlan.invalidation],
                    ["事件窗口", tacticalPlan.event_guard],
                    ["模拟仓位", tacticalPlan.paper_sizing],
                  ].map(([label, value]) => (
                    <div key={label} className="grid gap-1 text-xs sm:grid-cols-[80px_1fr] sm:gap-3">
                      <dt className="text-cyan-100/70">{label}</dt>
                      <dd className="leading-5 text-slate-200">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-4 font-mono text-[10px] text-slate-500">{tacticalPlan.source_ids.join(" / ")}</p>
              </article>
              <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                <article className="rounded-2xl border border-white/10 bg-slate-950/35 p-4"><p className="text-xs text-slate-500">建议模拟仓位</p><p className="mt-2 font-mono text-2xl font-semibold text-cyan-100">{DEMO_PACK.suggested_position_pct}%</p></article>
                <article className="rounded-2xl border border-white/10 bg-slate-950/35 p-4"><p className="text-xs text-slate-500">结论置信度</p><p className="mt-2 font-mono text-2xl font-semibold text-slate-100">{DEMO_PACK.confidence}</p></article>
                <article className="rounded-2xl border border-white/10 bg-slate-950/35 p-4"><p className="text-xs text-slate-500">资料快照</p><p className="mt-2 font-mono text-sm font-semibold text-slate-100">{DEMO_PACK.snapshot_hash}</p></article>
              </div>
            </div>
            </div>
          </motion.section>}
        </AnimatePresence>

        {complete && <section className="mt-5 grid gap-3 md:grid-cols-3">
          {featuredMetrics.map((metric) => (
            <article key={metric.id} className="rounded-2xl border border-white/10 bg-slate-900/45 p-5">
              <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium text-slate-200">{metric.label}</p><span className="font-mono text-[10px] text-slate-500">资料原值</span></div>
              <p className="mt-5 font-mono text-3xl font-semibold tracking-tight text-slate-50">{metric.display}</p>
              <p className="mt-3 text-xs text-slate-500">{metric.period}</p>
              <p className="mt-2 text-xs leading-5 text-slate-400">{metric.note}</p>
            </article>
          ))}
        </section>}

        <p className="mt-5 font-mono text-xs text-slate-500">任务 {DEMO_TASK_ID} · 内置公开资料快照 · {DEMO_PACK.disclaimer}</p>
      </div>
    </main>
  );
}
