"use client";

import { motion } from "framer-motion";
import type { QuantitativeSnapshot, QuantMetric } from "@/lib/quantitative";

type PlanLike = { entryTrigger: string; invalidation: string; paperSizing: string };

function findMetric(snapshot: QuantitativeSnapshot, id: string): QuantMetric | undefined {
  return snapshot.metrics.find((metric) => metric.id === id);
}

function planPrice(value: string, marker: RegExp): number | null {
  const match = value.match(marker);
  return match ? Number(match[1]) : null;
}

/** 价格轴只覆盖计划价位聚集区，避免三个相近价位在整条 52 周区间上挤成一团。 */
function PriceStructureChart({ snapshot, plan }: { snapshot: QuantitativeSnapshot; plan: PlanLike | null }) {
  const low = findMetric(snapshot, "fifty-two-week-low")?.value;
  const high = findMetric(snapshot, "fifty-two-week-high")?.value;
  const close = findMetric(snapshot, "market-close");
  if (low == null || high == null || high <= low || !close) return null;

  const trigger = plan ? planPrice(plan.entryTrigger, /高于\s*([0-9]+(?:\.[0-9]+)?)/) : null;
  const invalidation = plan ? planPrice(plan.invalidation, /回到\s*([0-9]+(?:\.[0-9]+)?)/) : null;
  const prices = [close.value, trigger, invalidation].filter((value): value is number => value != null);
  const span = Math.max(...prices) - Math.min(...prices);
  const pad = Math.max(span * 0.6, Math.abs(high - low) * 0.02, 1);
  const axisLow = Math.min(...prices) - pad;
  const axisHigh = Math.max(...prices) + pad;
  const pos = (value: number) => Math.min(100, Math.max(0, ((value - axisLow) / (axisHigh - axisLow)) * 100));

  const markers = [
    invalidation != null && { label: "撤销观察", value: invalidation, color: "#fda4af", text: "text-rose-200" },
    { label: "历史收盘", value: close.value, color: "#67e8f9", text: "text-cyan-100", strong: true },
    trigger != null && { label: "入场触发", value: trigger, color: "#6ee7b7", text: "text-emerald-200" },
  ].filter(Boolean) as { label: string; value: number; color: string; text: string; strong?: boolean }[];

  // 交错两层：位置相邻的标签分到上/下两行，避免文字重叠。
  const lanes = markers.map((marker, index) => ({ ...marker, lane: index % 2 === 0 ? 0 : 1 }));

  return (
    <article className="rounded-2xl border border-white/10 bg-slate-900/45 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-50">价格结构 · 计划价位放大视图</h3>
          <p className="mt-1 text-xs text-slate-500">轴范围围绕撤销 / 收盘 / 触发价位缩放；52 周边界在图外时以箭头注明</p>
        </div>
        <span className="font-mono text-[10px] text-slate-500">{findMetric(snapshot, "fifty-two-week-high")?.period ?? ""}</span>
      </div>
      <div className="mt-6">
        <div className="relative h-[60px]">
          {lanes.map((marker) => (
            <div
              key={marker.label}
              className="absolute w-24 text-center"
              style={{ left: `${Math.min(88, Math.max(12, pos(marker.value)))}%`, top: marker.lane === 0 ? 0 : 30, transform: "translateX(-50%)" }}
            >
              <p className={`text-[10px] leading-4 ${marker.text}`}>{marker.label}{marker.lane === 0 ? " ▾" : " ▴"}</p>
              <p className="font-mono text-xs font-semibold text-slate-100">${marker.value.toFixed(2)}</p>
            </div>
          ))}
        </div>
        <div className="relative h-1 rounded-full bg-gradient-to-r from-slate-700 via-slate-600 to-slate-700">
          {lanes.map((marker) => (
            <motion.div
              key={marker.label}
              initial={{ opacity: 0, scale: .6 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: .5, delay: .15 }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${pos(marker.value)}%` }}
            >
              <span
                className={`block rounded-full ${marker.strong ? "h-3.5 w-3.5 ring-4 ring-cyan-300/15" : "h-2.5 w-2.5 ring-2 ring-slate-950"}`}
                style={{ backgroundColor: marker.color }}
              />
            </motion.div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
        <span className="truncate">
          {low < axisLow ? `« 52 周低点 $${low.toFixed(2)}（图外）` : `52 周低点 $${low.toFixed(2)}`}
        </span>
        <span className="truncate">
          {high > axisHigh ? `52 周高点 $${high.toFixed(2)}（图外）»` : `52 周高点 $${high.toFixed(2)}`}
        </span>
      </div>
    </article>
  );
}

/** 把带同比变化的披露指标画成条形图，比逐张卡片更容易横向比较。 */
function GrowthBarsChart({ snapshot }: { snapshot: QuantitativeSnapshot }) {
  const items = snapshot.metrics
    .filter((metric) => metric.kind === "reported" && metric.change && /[+-]\d+(\.\d+)?%/.test(metric.change))
    .map((metric) => ({
      label: metric.label,
      change: metric.change ?? "",
      value: Number(metric.change?.match(/([+-]\d+(?:\.\d+)?)/)?.[1] ?? 0),
    }));
  if (items.length === 0) return null;

  const max = Math.max(...items.map((item) => Math.abs(item.value)), 1);
  return (
    <article className="rounded-2xl border border-white/10 bg-slate-900/45 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-50">披露口径同比变化</h3>
          <p className="mt-1 text-xs text-slate-500">仅使用公司披露的百分比，未做外推</p>
        </div>
        <span className="font-mono text-[10px] text-slate-500">FY27 Q1</span>
      </div>
      <div className="mt-5 space-y-3">
        {items.map((item, index) => (
          <div key={item.label} className="grid grid-cols-[104px_1fr_88px] items-center gap-3">
            <p className="truncate text-xs text-slate-300" title={item.label}>{item.label}</p>
            <div className="h-2 overflow-hidden rounded-full bg-slate-800">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(Math.abs(item.value) / max) * 100}%` }}
                transition={{ duration: .7, delay: .1 * index }}
                className={`h-full rounded-full ${item.value >= 0 ? "bg-cyan-300/80" : "bg-rose-300/70"}`}
              />
            </div>
            <p className={`truncate text-right font-mono text-xs ${item.value >= 0 ? "text-cyan-200" : "text-rose-200"}`}>{item.change}</p>
          </div>
        ))}
      </div>
    </article>
  );
}

/** 仓位从 0% 到上限的阶梯，把文字里的仓位规则变成一眼可读的进度结构。 */
function PositionLadderChart({ snapshot, plan }: { snapshot: QuantitativeSnapshot; plan: PlanLike | null }) {
  if (!plan) return null;
  const capMatch = plan.paperSizing.match(/不超过\s*(?:任务设定的\s*)?(\d+)%/);
  const stepMatch = plan.paperSizing.match(/最多建立\s*(\d)%/);
  const raiseMatch = plan.paperSizing.match(/提高至\s*(\d+)%/);
  const cap = capMatch ? Number(capMatch[1]) : null;
  if (cap == null) return null;
  const steps = [
    { label: "当前", value: 0, active: true, note: "等待触发" },
    stepMatch && { label: "触发复核后", value: Number(stepMatch[1]), note: "Paper-only 观察仓" },
    raiseMatch && { label: "再次核验后", value: Number(raiseMatch[1]), note: "条件仍满足才可提高" },
  ].filter(Boolean) as { label: string; value: number; active?: boolean; note: string }[];

  return (
    <article className="rounded-2xl border border-white/10 bg-slate-900/45 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-50">模拟仓位阶梯</h3>
          <p className="mt-1 text-xs text-slate-500">每一级都需要人工复核与再次核验，不是自动加仓</p>
        </div>
        <span className="rounded-full border border-amber-200/30 bg-amber-50/10 px-2.5 py-1 font-mono text-[10px] text-amber-100">PAPER ONLY</span>
      </div>
      <div className="mt-6 space-y-4">
        {steps.map((step, index) => (
          <div key={step.label} className="grid grid-cols-[104px_1fr_44px] items-center gap-3">
            <div>
              <p className="text-xs text-slate-300">{step.label}</p>
              <p className="text-[10px] text-slate-500">{step.note}</p>
            </div>
            <div className="relative h-6 overflow-hidden rounded-lg bg-slate-800">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(step.value / cap) * 100}%` }}
                transition={{ duration: .6, delay: .15 * index }}
                className={`h-full rounded-lg ${step.active ? "border border-amber-200/40 bg-amber-200/15" : "bg-gradient-to-r from-cyan-400/70 to-emerald-300/70"}`}
              />
              <span className="absolute inset-y-0 right-2 flex items-center font-mono text-[9px] text-slate-500">上限 {cap}%</span>
            </div>
            <p className={`text-right font-mono text-sm font-semibold ${step.active ? "text-amber-100" : "text-emerald-200"}`}>{step.value}%</p>
          </div>
        ))}
      </div>
      <p className="mt-4 font-mono text-[10px] text-slate-500">{snapshot.metrics.length} 项指标 · 来源见下方资料原值</p>
    </article>
  );
}

export default function ResearchCharts({ snapshot, tacticalPlan }: { snapshot: QuantitativeSnapshot | null; tacticalPlan: PlanLike | null }) {
  if (!snapshot) return null;
  const charts = [
    <PriceStructureChart key="price" snapshot={snapshot} plan={tacticalPlan} />,
    <GrowthBarsChart key="growth" snapshot={snapshot} />,
    <PositionLadderChart key="ladder" snapshot={snapshot} plan={tacticalPlan} />,
  ].filter(Boolean);
  if (charts.length === 0) return null;
  return (
    <section className="glass mb-5 p-5 sm:p-6">
      <p className="kicker">CHART VIEW</p>
      <h2 className="mt-2 text-lg font-semibold text-slate-50">图示速览</h2>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {charts[0]}
        <div className="grid gap-5">{charts.slice(1)}</div>
      </div>
    </section>
  );
}
