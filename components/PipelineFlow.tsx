"use client";

import { motion, useReducedMotion } from "framer-motion";
import { IconCheck } from "@/components/icons";
import { agentZh } from "@/lib/api";

import { type AgentKey, type AgentState } from "@/lib/pipeline";

/** Node layout: Planner -> 4 parallel sources -> Verifier -> PolicyGuard -> Composer. */
const LAYOUT: { key: AgentKey; x: number; y: number; sub: string; short: string }[] = [
  { key: "Planner", x: 10, y: 50, sub: "任务快照", short: "计划" },
  { key: "FilingAgent", x: 31, y: 16, sub: "SEC / IR", short: "披露" },
  { key: "MarketAgent", x: 31, y: 39, sub: "历史快照", short: "行情" },
  { key: "NewsAgent", x: 31, y: 61, sub: "新闻与缺口", short: "新闻" },
  { key: "CreatorAgent", x: 31, y: 84, sub: "授权研究", short: "观点" },
  { key: "Verifier", x: 52, y: 50, sub: "冲突检查", short: "验证" },
  { key: "PolicyGuard", x: 68, y: 50, sub: "风险规则", short: "风控" },
  { key: "Composer", x: 84, y: 50, sub: "决策包", short: "决策" },
];

const EDGES: [AgentKey, AgentKey][] = [
  ["Planner", "FilingAgent"],
  ["Planner", "MarketAgent"],
  ["Planner", "NewsAgent"],
  ["Planner", "CreatorAgent"],
  ["FilingAgent", "Verifier"],
  ["MarketAgent", "Verifier"],
  ["NewsAgent", "Verifier"],
  ["CreatorAgent", "Verifier"],
  ["Verifier", "PolicyGuard"],
  ["PolicyGuard", "Composer"],
];

export default function PipelineFlow({
  states,
}: {
  states: Record<AgentKey, AgentState>;
}) {
  const reduceMotion = useReducedMotion();
  const pos = Object.fromEntries(LAYOUT.map((n) => [n.key, n]));
  return (
    <div className="relative h-[360px] w-full min-w-0 select-none sm:h-[420px] md:h-[460px]">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        {EDGES.map(([a, b]) => {
          const A = pos[a];
          const B = pos[b];
          const live = states[a] !== "pending" && states[b] !== "pending";
          const flowing = states[a] === "done" && states[b] === "active";
          return (
            <line
              key={`${a}-${b}`}
              x1={A.x} y1={A.y} x2={B.x} y2={B.y}
              stroke={live ? "rgba(103,232,249,.58)" : "rgba(148,163,184,.28)"}
              strokeWidth={flowing ? 0.5 : 0.32}
              strokeDasharray={flowing ? "2 2" : undefined}
              className={flowing && !reduceMotion ? "animate-dashFlow" : undefined}
              style={{ transition: "stroke .4s" }}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      {LAYOUT.map((n, i) => {
        const st = states[n.key];
        return (
          <motion.div
            key={n.key}
            initial={false}
            animate={{ opacity: 1, scale: 1 }}
            transition={reduceMotion ? { duration: 0 } : { delay: i * 0.06, type: "spring", stiffness: 260, damping: 18 }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${n.x}%`, top: `${n.y}%` }}
          >
            <div
              className={`relative flex w-[58px] flex-col items-center rounded-lg border px-1 py-2 text-center backdrop-blur-md transition-all duration-500 sm:w-[96px] sm:rounded-xl sm:px-2 sm:py-2.5 ${
                st === "active"
                  ? `${reduceMotion ? "" : "animate-pulseRing"} border-cyan-200/80 bg-[#123a50] shadow-[0_0_28px_rgba(34,211,238,.22)]`
                  : st === "done"
                    ? "border-emerald-200/45 bg-[#10352f]"
                    : "border-[#34435c] bg-[#101a2e]"
              }`}
            >
              {st === "done" && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-[9px] font-bold text-slate-950 sm:-right-1.5 sm:-top-1.5 sm:h-5 sm:w-5 sm:text-[11px]"><IconCheck className="h-2.5 w-2.5 sm:h-3 sm:w-3" /></span>
              )}
              <span className={`text-[10px] font-semibold leading-4 sm:text-[13px] sm:leading-normal ${st === "pending" ? "text-slate-300" : "text-white"}`}>
                <span className="sm:hidden">{n.short}</span>
                <span className="hidden sm:inline">{agentZh(n.key)}</span>
              </span>
              <span className="mt-0.5 hidden font-mono text-[7px] leading-3 tracking-wide text-slate-400 sm:inline sm:text-[9.5px] sm:leading-normal">{n.sub}</span>
              {st === "active" && !reduceMotion && (
                <div className="mt-1.5 h-1 w-14 overflow-hidden rounded-full bg-white/10">
                  <motion.div
                    animate={{ x: ["-100%", "100%"] }}
                    transition={{ repeat: Infinity, duration: 0.9, ease: "linear" }}
                    className="h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-cyan-200 to-transparent"
                  />
                </div>
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}
