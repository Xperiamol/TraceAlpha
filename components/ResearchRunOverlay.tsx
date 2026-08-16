"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ResearchPipelineStage } from "@/lib/api";

export default function ResearchRunOverlay({ stages }: { stages: ResearchPipelineStage[] }) {
  const reduceMotion = useReducedMotion();
  const activeIndex = Math.max(0, stages.findIndex((stage) => stage.status === "running"));
  const current = stages[activeIndex] ?? { title: "正在准备分析", detail: "正在建立多轮研究任务", status: "pending" as const };

  return (
    <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/90 px-6 backdrop-blur-md" role="status" aria-live="polite" aria-busy="true">
      <motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
        className="relative grid w-full max-w-4xl overflow-hidden rounded-2xl border border-cyan-200/20 bg-slate-900/95 shadow-2xl shadow-cyan-950/40 md:grid-cols-[.9fr_1.1fr]"
      >
        <div className="relative overflow-hidden border-b border-white/10 p-7 md:border-b-0 md:border-r md:p-10">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_22%,rgba(34,211,238,.16),transparent_34%),radial-gradient(circle_at_85%_85%,rgba(14,116,144,.16),transparent_42%)]" />
          <div className="relative">
            <p className="kicker">MULTI-PASS ANALYSIS</p>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-50">正在进行多轮研究</h1>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-400">每一项完成状态都对应一次真实的模型调用，不使用定时器伪造进度。</p>

            <div className="mt-8 space-y-5">
              {stages.map((item, index) => {
                const done = item.status === "done";
                const active = item.status === "running";
                const failed = item.status === "failed";
                return (
                  <motion.div
                    key={item.id}
                    animate={{ opacity: item.status === "pending" ? 0.36 : 1, x: active && !reduceMotion ? [0, 3, 0] : 0 }}
                    transition={{ duration: active ? 0.8 : 0.25, repeat: active && !reduceMotion ? Infinity : 0, repeatDelay: 1.1 }}
                    className="flex items-start gap-3"
                  >
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[10px] font-semibold ${done ? "border-emerald-300/70 bg-emerald-400/15 text-emerald-200" : active ? "border-cyan-200 bg-cyan-300 text-slate-950" : failed ? "border-rose-300/70 bg-rose-400/15 text-rose-200" : "border-slate-600 text-slate-500"}`}>
                      {done ? "✓" : failed ? "!" : String(index + 1).padStart(2, "0")}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-100">{item.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{item.detail}</p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative grid min-h-[340px] place-items-center overflow-hidden p-8 md:min-h-[440px]">
          <div className="absolute inset-0 bg-grid-fade opacity-50" style={{ backgroundSize: "30px 30px" }} />
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: 360 }}
            transition={{ duration: 12, ease: "linear", repeat: Infinity }}
            className="absolute h-52 w-52 rounded-full border border-cyan-200/25"
          >
            <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-cyan-200 shadow-[0_0_20px_rgba(103,232,249,.9)]" />
          </motion.div>
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { rotate: -360 }}
            transition={{ duration: 8, ease: "linear", repeat: Infinity }}
            className="absolute h-36 w-36 rounded-full border border-cyan-300/30 border-dashed"
          />
          <motion.div
            aria-hidden="true"
            animate={reduceMotion ? undefined : { scale: [0.95, 1.08, 0.95], opacity: [0.55, 1, 0.55] }}
            transition={{ duration: 2.2, ease: "easeInOut", repeat: Infinity }}
            className="absolute h-24 w-24 rounded-full bg-cyan-300/10 blur-xl"
          />
          <motion.div
            animate={reduceMotion ? undefined : { y: [-42, 42, -42], opacity: [0, 1, 0] }}
            transition={{ duration: 1.9, ease: "easeInOut", repeat: Infinity }}
            className="absolute h-16 w-px bg-gradient-to-b from-transparent via-cyan-100 to-transparent"
          />
          <div className="relative flex h-24 w-24 flex-col items-center justify-center rounded-2xl border border-cyan-100/30 bg-slate-950/70 shadow-[inset_0_1px_0_rgba(255,255,255,.1),0_0_50px_rgba(34,211,238,.16)]">
            <span className="font-mono text-xs tracking-[0.25em] text-cyan-200">TRACE</span>
            <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500">ANALYZING</span>
          </div>
          <motion.div
            key={current.title}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute bottom-7 text-center"
          >
            <p className="font-mono text-xs text-cyan-100">{current.title}</p>
            <p className="mt-1 text-[11px] text-slate-500">{current.detail}</p>
          </motion.div>
        </div>
      </motion.section>
    </div>
  );
}
