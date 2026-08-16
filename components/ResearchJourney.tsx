"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import PipelineFlow from "@/components/PipelineFlow";
import { agentZh, fmtDateTime } from "@/lib/api";
import type { AgentKey, AgentState } from "@/lib/pipeline";

export type ResearchJourneyEvent = {
  id: string;
  agent?: string;
  title: string;
  detail?: string;
  at?: string;
  status?: "pending" | "running" | "done" | "failed";
};

type ResearchJourneyProps = {
  mode: "模拟回放" | "实际调用";
  states: Record<AgentKey, AgentState>;
  events: ResearchJourneyEvent[];
  total: number;
  complete?: boolean;
  emptyMessage?: string;
};

function statusText(status?: ResearchJourneyEvent["status"]) {
  if (status === "running") return "进行中";
  if (status === "failed") return "失败";
  if (status === "done") return "已完成";
  return "已落账";
}

export default function ResearchJourney({
  mode,
  states,
  events,
  total,
  complete = false,
  emptyMessage = "正在准备第一项研究工作。",
}: ResearchJourneyProps) {
  const reduceMotion = useReducedMotion();
  const activeEvent = events.find((event) => event.status === "running");
  const label = activeEvent ? activeEvent.title : complete ? "研究链已闭环" : "等待下一项工作";

  return (
    <section className="glass overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
        <div>
          <p className="kicker">RESEARCH JOURNEY</p>
          <h2 className="mt-1 text-lg font-semibold text-slate-50">输入、处理、输出均可追溯</h2>
        </div>
        <div className="flex items-center gap-3">
          <span className={`chip ${mode === "实际调用" ? "border-emerald-300/30 bg-emerald-300/10 text-emerald-100" : "border-cyan-300/30 bg-cyan-300/10 text-cyan-100"}`}>{mode}</span>
          <span className="font-mono text-xs text-slate-400">{Math.min(events.length, total)} / {total}</span>
        </div>
      </div>

      <div className="grid min-w-0 lg:grid-cols-[1.18fr_.82fr]">
        <div className="min-w-0 border-b border-white/10 p-4 sm:p-5 lg:border-b-0 lg:border-r">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-300">研究代理协作图</p>
            <span className={`text-xs ${activeEvent ? "text-cyan-100" : complete ? "text-emerald-100" : "text-slate-500"}`}>{label}</span>
          </div>
          <div className="overflow-hidden rounded-xl border border-white/10 bg-slate-950/35 px-2">
            <PipelineFlow states={states} />
          </div>
        </div>

        <div className="min-w-0 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs font-medium text-slate-300">研究账本</p>
            <span className="font-mono text-[10px] uppercase tracking-[.14em] text-slate-500">{mode === "实际调用" ? "MODEL TRACE" : "DEMO TRACE"}</span>
          </div>
          <div className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {events.map((event, index) => {
                const isActive = event.status === "running";
                const failed = event.status === "failed";
                return (
                  <motion.article
                    key={event.id}
                    initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={{ duration: reduceMotion ? 0 : 0.22, delay: reduceMotion ? 0 : Math.min(index, 5) * 0.025 }}
                    className={`rounded-xl border px-3.5 py-3 ${isActive ? "border-cyan-300/35 bg-cyan-300/[.07]" : failed ? "border-rose-300/30 bg-rose-400/[.055]" : "border-white/10 bg-slate-950/35"}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100">{event.title}</p>
                        <p className="mt-1 text-xs leading-5 text-slate-400">{event.detail || (event.agent ? agentZh(event.agent) : "研究处理节点")}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={`font-mono text-[10px] ${isActive ? "text-cyan-100" : failed ? "text-rose-100" : "text-emerald-100"}`}>{statusText(event.status)}</p>
                        {event.at && <p className="mt-1 font-mono text-[10px] text-slate-500">{fmtDateTime(event.at)}</p>}
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </AnimatePresence>
            {events.length === 0 && <p className="rounded-xl border border-white/10 bg-slate-950/35 px-3.5 py-4 text-sm leading-6 text-slate-400">{emptyMessage}</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
