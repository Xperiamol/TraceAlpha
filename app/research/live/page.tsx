"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import CounterfactualLab from "@/components/CounterfactualLab";
import ResearchCharts from "@/components/ResearchCharts";
import Markdown from "@/components/Markdown";
import ResearchJourney from "@/components/ResearchJourney";
import ResearchWorkspaceHeader from "@/components/ResearchWorkspaceHeader";
import type { ResearchPipelineStage } from "@/lib/api";
import { AGENT_ORDER, type AgentKey, type AgentState } from "@/lib/pipeline";
import {
  findMetric,
  formatSnapshotDate,
  readQuantitativeSnapshot,
  type QuantMetric,
  type QuantitativeSnapshot,
  withDerivedMetrics,
} from "@/lib/quantitative";
import { DEMO_DATASET } from "@/lib/demo";

type ReportSource = {
  source_id: string;
  tier: string;
  kind: string;
  published_at: string;
  source_url?: string;
};

type LiveReport = {
  response: string;
  instruction: string;
  dataset: string;
  createdAt: string;
  sample?: boolean;
  trace?: ResearchPipelineStage[];
  quantitative?: unknown;
  tacticalPlan?: unknown;
  sources?: ReportSource[];
};

type ReportSection = { heading?: string; body: string };

type TacticalPlan = {
  label: string;
  currentStance: string;
  entryTrigger: string;
  invalidation: string;
  eventGuard: string;
  paperSizing: string;
  sourceIds: string[];
};

const toneByHeading: Record<string, "support" | "counter" | "caution" | "neutral"> = {
  "支持依据": "support",
  "反方依据": "counter",
  "风险与不行动条件": "caution",
  "资料不足之处": "neutral",
};

function splitReport(response: string): ReportSection[] {
  return response
    .trim()
    .split(/\n(?=#{1,3}\s+)/)
    .map((block) => {
      const match = block.match(/^#{1,3}\s+(.+?)\n([\s\S]*)$/);
      return match ? { heading: match[1].trim(), body: match[2].trim() } : { body: block.trim() };
    })
    .filter((section) => section.heading || section.body);
}

function reportItems(body: string) {
  const chunks = body
    .split(/\n(?=\s*(?:\d+[.、]|[-*]))|\n{2,}/)
    .map((item) => item.replace(/^\s*(?:\d+[.、]|[-*])\s*/, "").trim())
    .filter(Boolean);
  return chunks.length > 0 ? chunks : [body];
}

function getSection(sections: ReportSection[], heading: string) {
  return sections.find((section) => section.heading?.includes(heading));
}

function planPrice(value: string, marker: RegExp) {
  const match = value.match(marker);
  return match ? Number(match[1]) : null;
}

/** Model-only labels such as “来源6” cannot be traced back to a supplied source_id. */
function hasPlaceholderSourceReference(value: string) {
  return /(?:来源|source|证据)\s*(?:编号)?\s*[#：:]?\s*\d+/i.test(value);
}

function readTacticalPlan(value: unknown): TacticalPlan | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const plan = value as Record<string, unknown>;
  const fields = ["label", "current_stance", "entry_trigger", "invalidation", "event_guard", "paper_sizing"];
  if (!fields.every((field) => typeof plan[field] === "string")) return null;
  return {
    label: String(plan.label),
    currentStance: String(plan.current_stance),
    entryTrigger: String(plan.entry_trigger),
    invalidation: String(plan.invalidation),
    eventGuard: String(plan.event_guard),
    paperSizing: String(plan.paper_sizing),
    sourceIds: Array.isArray(plan.source_ids) ? plan.source_ids.map(String) : [],
  };
}

function restorePublicSnapshotSources(): ReportSource[] {
  const materials = Array.isArray(DEMO_DATASET.manifest.source_materials) ? DEMO_DATASET.manifest.source_materials : [];
  return materials.map((source: any) => ({
    source_id: String(source.source_id ?? "unknown"),
    tier: String(source.tier ?? "Unclassified"),
    kind: String(source.kind ?? "资料来源"),
    published_at: String(source.published_at ?? ""),
    source_url: typeof source.source_url === "string" ? source.source_url : "",
  }));
}

function SourceReferences({ sourceIds, sources }: { sourceIds: string[]; sources: ReportSource[] }) {
  const matchedSources = sourceIds
    .map((sourceId) => sources.find((source) => source.source_id === sourceId))
    .filter((source): source is ReportSource => Boolean(source));
  if (matchedSources.length === 0) return null;

  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {matchedSources.map((source) => source.source_url ? (
        <a
          key={source.source_id}
          href={source.source_url}
          target="_blank"
          rel="noreferrer"
          className="rounded-full border border-white/10 bg-slate-950/35 px-2.5 py-1 font-mono text-[10px] text-cyan-100 transition hover:border-cyan-300/35 hover:text-cyan-50"
        >
          {source.source_id} ↗
        </a>
      ) : (
        <span key={source.source_id} className="rounded-full border border-white/10 bg-slate-950/35 px-2.5 py-1 font-mono text-[10px] text-slate-400">
          {source.source_id}
        </span>
      ))}
    </div>
  );
}

function researchGraphStates(trace?: ResearchPipelineStage[]): Record<AgentKey, AgentState> {
  const states = Object.fromEntries(AGENT_ORDER.map((agent) => [agent, "pending"])) as Record<AgentKey, AgentState>;
  if (!trace?.length) return states;

  const stage = (id: ResearchPipelineStage["id"]) => trace.find((item) => item.id === id)?.status;
  const isDone = (id: ResearchPipelineStage["id"]) => stage(id) === "done";
  const isRunning = (id: ResearchPipelineStage["id"]) => stage(id) === "running";

  if (isRunning("evidence")) states.Planner = "active";
  if (isDone("evidence")) {
    states.Planner = "done";
    states.FilingAgent = "done";
    states.MarketAgent = "done";
    states.NewsAgent = "done";
    states.CreatorAgent = "done";
  }
  if (isRunning("thesis") || isRunning("counter")) states.Verifier = "active";
  if (isDone("thesis") && isDone("counter")) states.Verifier = "done";
  if (isRunning("review")) states.PolicyGuard = "active";
  if (isDone("review")) {
    states.Verifier = "done";
    states.PolicyGuard = "done";
  }
  if (isRunning("synthesis")) states.Composer = "active";
  if (isDone("synthesis")) {
    states.PolicyGuard = "done";
    states.Composer = "done";
  }
  return states;
}

function statusFromConclusion(value: string) {
  if (/不建议|不具备|停止|不应/.test(value)) return { label: "不行动", className: "border-amber-200 bg-amber-50 text-amber-100" };
  if (/负面|减仓|回避/.test(value)) return { label: "谨慎", className: "border-rose-300/35 bg-rose-400/10 text-rose-100" };
  if (/支持|建仓|积极/.test(value)) return { label: "待人工复核", className: "border-emerald-300/35 bg-emerald-400/10 text-emerald-100" };
  return { label: "证据受限", className: "border-cyan-300/30 bg-cyan-300/10 text-cyan-100" };
}

function MetricCard({ metric }: { metric: QuantMetric }) {
  const isDerived = metric.kind === "derived";
  return (
    <article className={`rounded-2xl border p-4 ${isDerived ? "border-cyan-300/20 bg-cyan-300/[.045]" : "border-white/10 bg-slate-900/45"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-slate-300">{metric.label}</p>
        <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] ${isDerived ? "bg-cyan-300/10 text-cyan-100" : "bg-white/5 text-slate-400"}`}>
          {isDerived ? "浏览器计算" : "资料原值"}
        </span>
      </div>
      <p className="mt-4 font-mono text-2xl font-semibold tracking-tight text-slate-50">{metric.display}</p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <p className="text-[11px] text-slate-500">{metric.period}</p>
        {metric.change && <p className="font-mono text-xs text-cyan-200">{metric.change}</p>}
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-400">{metric.note}</p>
      <p className="mt-2 font-mono text-[10px] text-slate-500">{metric.sourceIds.join(" / ")}</p>
    </article>
  );
}

function EvidenceCard({ section }: { section: ReportSection }) {
  const tone = toneByHeading[section.heading ?? ""] ?? "neutral";
  const style = {
    support: "border-emerald-300/25 bg-emerald-400/[.045]",
    counter: "border-rose-300/25 bg-rose-400/[.045]",
    caution: "border-amber-200/25 bg-amber-50/[.045]",
    neutral: "border-white/10 bg-slate-900/45",
  }[tone];
  const label = {
    support: "支持证据",
    counter: "反方证据",
    caution: "行动边界",
    neutral: "待补资料",
  }[tone];

  return (
    <section className={`rounded-2xl border p-5 ${style}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-50">{section.heading}</h2>
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">{label}</span>
      </div>
      <div className="mt-5 grid gap-3">
        {reportItems(section.body).map((item, index) => (
          <article key={`${section.heading}-${index}`} className="rounded-xl border border-white/10 bg-slate-950/30 px-4 py-3.5">
            <Markdown>{item}</Markdown>
          </article>
        ))}
      </div>
    </section>
  );
}

function ExecutionPlanCard({ modelPlan, tacticalPlan, sources }: { modelPlan?: ReportSection; tacticalPlan: TacticalPlan | null; sources: ReportSource[] }) {
  if (!modelPlan && !tacticalPlan) return null;
  const rows = tacticalPlan ? [
    ["当前状态", tacticalPlan.currentStance],
    ["入场触发", tacticalPlan.entryTrigger],
    ["撤销条件", tacticalPlan.invalidation],
    ["事件窗口", tacticalPlan.eventGuard],
    ["模拟仓位", tacticalPlan.paperSizing],
  ] : [];

  return (
    <section className="rounded-2xl border border-emerald-300/25 bg-emerald-400/[.045] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-emerald-100">模拟执行计划</p>
        <span className="font-mono text-[10px] uppercase tracking-[.14em] text-emerald-200">PAPER ONLY</span>
      </div>
      <p className="text-xs font-medium text-emerald-100">模拟执行计划</p>
      <div className="mt-3">
        <Markdown>{modelPlan?.body || "当前模型输出没有展开执行计划。以下为演示资料包中固定的条件化模拟参数，不是实时交易指令。"}</Markdown>
      </div>
      {rows.length > 0 && (
        <dl className="mt-4 grid gap-2 border-t border-emerald-200/15 pt-4">
          {rows.map(([label, value]) => (
            <div key={label} className="grid gap-1 sm:grid-cols-[86px_1fr] sm:gap-3">
              <dt className="text-xs text-emerald-100/70">{label}</dt>
              <dd className="text-xs leading-5 text-slate-200">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {tacticalPlan?.sourceIds.length ? <SourceReferences sourceIds={tacticalPlan.sourceIds} sources={sources} /> : null}
    </section>
  );
}

function VerifiedSampleDecisionCard({ snapshot, tacticalPlan, sources }: {
  snapshot: QuantitativeSnapshot | null;
  tacticalPlan: TacticalPlan;
  sources: ReportSource[];
}) {
  const close = findMetric(snapshot, "market-close");
  const averageVolume = findMetric(snapshot, "twenty-day-average-volume");
  const earnings = findMetric(snapshot, "expected-earnings-date");
  const triggerMatch = tacticalPlan.entryTrigger.match(/高于\s*([0-9]+(?:\.[0-9]+)?)/);
  const trigger = triggerMatch ? Number(triggerMatch[1]) : null;
  const distance = close && trigger ? ((close.value / trigger) - 1) * 100 : null;
  const sourceIds = Array.from(new Set([
    ...tacticalPlan.sourceIds,
    ...(close?.sourceIds ?? []),
    ...(averageVolume?.sourceIds ?? []),
    ...(earnings?.sourceIds ?? []),
  ]));

  const checks = [
    {
      label: "当前判定",
      value: "等待确认",
      detail: "资料包快照尚未满足条件化计划，因此不建立 Paper-only 模拟仓位。",
      tone: "text-amber-100",
    },
    {
      label: "价格触发",
      value: close && trigger ? `${close.display} · 距触发 ${distance!.toFixed(1)}%` : "待核验",
      detail: trigger ? `仅在收盘价高于 $${trigger.toFixed(2)} 后进入人工复核；这里使用的是历史快照，不视为实时行情。` : "资料包没有可复算的触发价。",
      tone: "text-cyan-100",
    },
    {
      label: "成交量确认",
      value: averageVolume?.display ?? "待补充",
      detail: "需以当日成交量核验，不以 20 日平均成交量替代当日确认。",
      tone: "text-slate-100",
    },
    {
      label: "事件边界",
      value: earnings ? `预计业绩 ${earnings.period}` : "待补充",
      detail: "业绩日前两个交易日不提高模拟仓位；通过复核后最多 2%，后续核验通过才可提高至 5%，始终不超过 8%。",
      tone: "text-emerald-100",
    },
  ];

  return (
    <section className="rounded-2xl border border-cyan-300/25 bg-cyan-300/[.055] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-cyan-100">资料包判定</p>
        </div>
        <span className="rounded-full border border-amber-200/30 bg-amber-100/10 px-2.5 py-1 font-mono text-[10px] text-amber-100">NO POSITION</span>
      </div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {checks.map((check) => (
          <article key={check.label} className="rounded-xl border border-white/10 bg-slate-950/30 p-3.5">
            <p className="text-[11px] text-slate-500">{check.label}</p>
            <p className={`mt-1.5 font-mono text-sm font-semibold ${check.tone}`}>{check.value}</p>
            <p className="mt-2 text-xs leading-5 text-slate-300">{check.detail}</p>
          </article>
        ))}
      </div>
      <SourceReferences sourceIds={sourceIds} sources={sources} />
    </section>
  );
}

function QuantitativePanel({ snapshot }: { snapshot: QuantitativeSnapshot | null }) {
  if (!snapshot) {
    return (
      <section className="glass p-6">
        <h2 className="text-lg font-semibold text-slate-50">定量分析</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">这份资料包没有提供可核验的统一数值字段，因此不会显示模型臆测出的价格、RSI 或估值。</p>
      </section>
    );
  }

  const reported = snapshot.metrics.filter((metric) => metric.kind === "reported");
  const derived = snapshot.metrics.filter((metric) => metric.kind === "derived");
  const marketSnapshot = reported.find((metric) => metric.id === "market-close");
  const marketAgeDays = marketSnapshot
    ? Math.max(0, Math.floor((Date.parse(snapshot.asOf) - Date.parse(`${marketSnapshot.period}T00:00:00Z`)) / 86_400_000))
    : null;

  return (
    <section className="glass overflow-hidden">
      <div className="border-b border-white/10 px-6 py-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">定量分析</h2>
            <p className="mt-1 text-sm text-slate-400">{snapshot.label}</p>
          </div>
          <span className="chip border-cyan-300/25 bg-cyan-300/10 text-cyan-100">资料截止 {formatSnapshotDate(snapshot.asOf)}</span>
        </div>
        <p className="mt-4 rounded-xl border border-amber-200/25 bg-amber-50/[.045] px-3.5 py-2.5 text-xs leading-5 text-amber-100">{snapshot.notice}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3.5 py-3"><p className="text-xs text-slate-500">具名来源</p><p className="mt-1 font-mono text-lg font-semibold text-slate-100">{snapshot.sourceCount}</p></div>
          <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3.5 py-3"><p className="text-xs text-slate-500">量化字段</p><p className="mt-1 font-mono text-lg font-semibold text-slate-100">{reported.length + derived.length}</p></div>
          <div className="rounded-xl border border-white/10 bg-slate-950/30 px-3.5 py-3"><p className="text-xs text-slate-500">市场快照年龄</p><p className={`mt-1 font-mono text-lg font-semibold ${marketAgeDays !== null && marketAgeDays > 7 ? "text-amber-100" : "text-slate-100"}`}>{marketAgeDays === null ? "未提供" : `${marketAgeDays} 天`}</p></div>
        </div>
      </div>
      <div className="p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {reported.map((metric) => <MetricCard key={metric.id} metric={metric} />)}
        </div>
        {derived.length > 0 && (
          <div className="mt-5">
            <h3 className="text-sm font-semibold text-slate-200">透明计算</h3>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              {derived.map((metric) => <MetricCard key={metric.id} metric={metric} />)}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

type StepKey = "conclusion" | "plan" | "quant" | "evidence" | "counterfactual" | "journey" | "audit";

function StepNav({
  steps,
  active,
  onSelect,
}: {
  steps: { key: StepKey; num: string; title: string; hint?: string }[];
  active: StepKey;
  onSelect: (key: StepKey) => void;
}) {
  return (
    <nav aria-label="研究分支导航" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
      {steps.map((step) => {
        const isActive = step.key === active;
        return (
          <button
            key={step.key}
            type="button"
            onClick={() => onSelect(step.key)}
            aria-current={isActive ? "step" : undefined}
            className={`group flex shrink-0 items-center gap-3 rounded-xl border px-4 py-3 text-left transition lg:w-full ${
              isActive
                ? "border-cyan-300/35 bg-cyan-300/[.08]"
                : "border-white/10 bg-slate-950/35 hover:border-white/20 hover:bg-slate-950/60"
            }`}
          >
            <span className={`font-mono text-[11px] ${isActive ? "text-cyan-200" : "text-slate-500"}`}>{step.num}</span>
            <span className="min-w-0">
              <span className={`block whitespace-nowrap text-sm font-medium ${isActive ? "text-slate-50" : "text-slate-300 group-hover:text-slate-100"}`}>{step.title}</span>
              {step.hint && <span className="mt-0.5 block whitespace-nowrap font-mono text-[10px] text-slate-500">{step.hint}</span>}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

export default function LiveResearchPage() {
  const [report, setReport] = useState<LiveReport | null>(null);
  const [activeStep, setActiveStep] = useState<StepKey>("conclusion");
  const reduceMotion = useReducedMotion() ?? false;
  useEffect(() => {
    try {
      setReport(JSON.parse(localStorage.getItem("tracealpha.live-research") ?? "null"));
    } catch {
      setReport(null);
    }
    const fromHash = window.location.hash.replace("#", "") as StepKey;
    if (fromHash) setActiveStep(fromHash);
  }, []);

  const sections = useMemo(() => splitReport(report?.response ?? ""), [report?.response]);
  const isCurrentPublicSnapshot = Boolean(report?.sample && /salesforce-(?:q1-fy27-results|market-snapshot-20260729)/i.test(report?.response ?? ""));
  const sampleNeedsRerun = Boolean(report?.sample && !report?.sources?.some((source) => source.source_id === "zacks-crm-research-20260803"));
  const quantitativePayload = report?.quantitative ?? (isCurrentPublicSnapshot ? DEMO_DATASET.manifest.quantitative_snapshot : null);
  const resolvedSources = useMemo(
    () => report?.sources?.length ? report.sources : (isCurrentPublicSnapshot ? restorePublicSnapshotSources() : []),
    [isCurrentPublicSnapshot, report?.sources],
  );
  const snapshot = useMemo(() => withDerivedMetrics(readQuantitativeSnapshot(quantitativePayload)), [quantitativePayload]);
  const researchGraph = useMemo(() => researchGraphStates(report?.trace), [report?.trace]);
  const traceJourneyEvents = useMemo(
    () => (report?.trace ?? []).map((stage) => ({
      id: stage.id,
      title: stage.title,
      detail: stage.detail,
      at: stage.completedAt ?? stage.startedAt,
      status: stage.status,
    })),
    [report?.trace],
  );
  const intro = useMemo(() => sections.filter((section) => !section.heading).map((section) => section.body).join("\n\n"), [sections]);
  const conclusion = useMemo(() => getSection(sections, "研究结论"), [sections]);
  const executionPlan = useMemo(() => getSection(sections, "模拟执行计划"), [sections]);
  const modelCitationAuditFailed = useMemo(
    () => hasPlaceholderSourceReference(report?.response ?? ""),
    [report?.response],
  );
  const tacticalPlan = useMemo(() => (
    readTacticalPlan(report?.tacticalPlan)
    ?? (report?.sample ? readTacticalPlan(DEMO_DATASET.manifest.demo_tactical_plan) : null)
  ), [report?.sample, report?.tacticalPlan]);
  const evidenceSections = useMemo(
    () => ["支持依据", "反方依据", "风险与不行动条件", "资料不足之处"]
      .map((heading) => getSection(sections, heading))
      .filter((section): section is ReportSection => Boolean(section)),
    [sections],
  );
  const counterfactualSetup = useMemo(() => {
    if (!snapshot || !tacticalPlan) return null;
    const close = findMetric(snapshot, "market-close");
    const averageVolume = findMetric(snapshot, "twenty-day-average-volume");
    const earnings = findMetric(snapshot, "expected-earnings-date");
    const entryPrice = planPrice(tacticalPlan.entryTrigger, /高于\s*([0-9]+(?:\.[0-9]+)?)/);
    const invalidationPrice = planPrice(tacticalPlan.invalidation, /回到\s*([0-9]+(?:\.[0-9]+)?)/);
    if (!close || !averageVolume || !entryPrice || !invalidationPrice) return null;
    const sourceByTier = (needle: string) => resolvedSources.find((source) => source.tier.toLowerCase().includes(needle))?.source_id;
    const scenarioSources = [
      {
          key: "market" as const,
          label: "市场快照",
          sourceId: close.sourceIds[0] ?? "market-snapshot",
      },
      {
          key: "fundamental" as const,
          label: "基本面披露",
          sourceId: sourceByTier("sec") ?? sourceByTier("ir") ?? "未提供",
      },
      {
          key: "authorized" as const,
          label: "授权观点",
          sourceId: sourceByTier("authorized") ?? "未提供",
      },
    ].filter((source) => source.sourceId !== "未提供");
    return {
      baselinePrice: close.value,
      averageVolume: averageVolume.value,
      entryPrice,
      invalidationPrice,
      asOf: snapshot.asOf,
      earningsDate: earnings?.period,
      sources: scenarioSources,
    };
  }, [resolvedSources, snapshot, tacticalPlan]);
  const conclusionStatus = statusFromConclusion(tacticalPlan?.currentStance ?? conclusion?.body ?? report?.response ?? "");

  const steps = useMemo(() => {
    const list: { key: StepKey; num: string; title: string; hint?: string }[] = [
      { key: "conclusion", num: "01", title: "研究结论", hint: conclusionStatus.label },
      { key: "plan", num: "02", title: "执行计划", hint: "Paper only" },
      { key: "quant", num: "03", title: "定量分析", hint: snapshot ? `${snapshot.metrics.length} 项指标` : "待补充" },
      { key: "evidence", num: "04", title: "证据账本", hint: modelCitationAuditFailed ? "引用待核验" : `${evidenceSections.length} 组依据` },
    ];
    if (counterfactualSetup) list.push({ key: "counterfactual", num: "05", title: "反事实实验", hint: "条件推演" });
    list.push(
      { key: "journey", num: counterfactualSetup ? "06" : "05", title: "研究链路", hint: "五轮模型调用" },
      { key: "audit", num: counterfactualSetup ? "07" : "06", title: "审计与原文", hint: `${resolvedSources.length} 条来源` },
    );
    return list;
  }, [conclusionStatus.label, counterfactualSetup, evidenceSections.length, modelCitationAuditFailed, resolvedSources.length, snapshot]);

  const activeIndex = steps.findIndex((step) => step.key === activeStep);
  const goto = (key: StepKey) => {
    setActiveStep(key);
    window.history.replaceState(null, "", `#${key}`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const stepBy = (delta: number) => {
    const next = steps[Math.min(Math.max(activeIndex + delta, 0), steps.length - 1)];
    if (next && next.key !== activeStep) goto(next.key);
  };
  useEffect(() => {
    if (!report) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (event.key === "ArrowRight") stepBy(1);
      if (event.key === "ArrowLeft") stepBy(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!report) {
    return (
      <main className="workspace min-h-[100dvh]">
        <ResearchWorkspaceHeader mode="真实研究" active="live" />
        <div className="flex min-h-[calc(100dvh-64px)] items-center justify-center px-6">
          <div className="glass max-w-lg p-8 text-center">
            <p className="kicker">RESEARCH WORKSPACE</p>
            <h1 className="mt-3 text-xl font-semibold text-slate-50">还没有真实研究结果</h1>
            <p className="mt-3 text-sm leading-6 text-slate-400">上传资料包并完成五轮模型分析后，研究结论、执行计划、定量分析、证据账本和审计原文会按分支逐段展示。</p>
            <div className="mt-6 grid gap-2 text-left">
              {[
                ["01", "研究结论", "结论状态与资料包判定"],
                ["02", "执行计划", "条件化模拟参数"],
                ["03", "定量分析", "原值与透明计算分层"],
                ["04+", "证据 · 反事实 · 审计", "逐分支阅读"],
              ].map(([num, title, hint]) => (
                <div key={num} className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-950/35 px-3.5 py-2.5">
                  <span className="font-mono text-[10px] text-slate-500">{num}</span>
                  <span className="text-sm text-slate-200">{title}</span>
                  <span className="ml-auto text-xs text-slate-500">{hint}</span>
                </div>
              ))}
            </div>
            <div className="mt-6 flex justify-center gap-4">
              <Link href="/research/demo" className="btn-ghost">先看模拟演示</Link>
              <Link href="/studio" className="btn-primary">开始研究</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="workspace min-h-[100dvh]">
      <ResearchWorkspaceHeader mode="真实研究" active="live" />
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid gap-6 lg:grid-cols-[228px_1fr]">
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <p className="mb-3 hidden font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500 lg:block">研究分支 · 逐段阅读</p>
            <StepNav steps={steps} active={activeStep} onSelect={goto} />
            <div className="mt-4 hidden items-center justify-between gap-2 lg:flex">
              <button type="button" onClick={() => stepBy(-1)} disabled={activeIndex === 0} className="btn-ghost !px-3 !py-1.5 !text-xs disabled:opacity-35">← 上一分支</button>
              <button type="button" onClick={() => stepBy(1)} disabled={activeIndex === steps.length - 1} className="btn-primary !px-3 !py-1.5 !text-xs disabled:opacity-35">下一分支 →</button>
            </div>
          </aside>

          <div>
            <div className="mb-5 flex items-center justify-between gap-4 lg:hidden">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">{steps[activeIndex]?.num} / {steps[activeIndex]?.title}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => stepBy(-1)} disabled={activeIndex === 0} className="btn-ghost !px-3 !py-1.5 !text-xs disabled:opacity-35">←</button>
                <button type="button" onClick={() => stepBy(1)} disabled={activeIndex === steps.length - 1} className="btn-primary !px-3 !py-1.5 !text-xs disabled:opacity-35">→</button>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeStep}
                initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
              >
            {activeStep === "conclusion" && (
              <div className="space-y-5">
                {sampleNeedsRerun && (
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-cyan-300/25 bg-cyan-300/[.055] px-5 py-4">
                    <p className="max-w-3xl text-sm leading-6 text-slate-200">此报告由旧版示例资料生成。页面已展示更新后的条件化模拟计划，但需要重跑一次，模型文本才会使用新增的价格、成交量、估值和业绩事件资料。</p>
                    <Link href="/studio?sample=1" className="btn-primary !px-4 !py-2">载入更新资料重跑</Link>
                  </div>
                )}
                <section className="glass p-6 sm:p-8">
                  <p className="kicker">RESEARCH DECISION</p>
                  <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h1 className="text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">CRM 研究决策</h1>
                      <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-400">{report.instruction}</p>
                    </div>
                    <span className={`chip shrink-0 ${conclusionStatus.className}`}>{conclusionStatus.label}</span>
                  </div>
                  {intro && <div className="mt-5 rounded-xl border border-white/10 bg-slate-950/30 px-4 py-3"><Markdown>{intro}</Markdown></div>}
                  <div className="mt-6 grid gap-4">
                    {report.sample && tacticalPlan ? (
                      <VerifiedSampleDecisionCard snapshot={snapshot} tacticalPlan={tacticalPlan} sources={resolvedSources} />
                    ) : modelCitationAuditFailed ? (
                      <div className="rounded-2xl border border-amber-200/25 bg-amber-50/[.045] p-5">
                        <p className="text-xs font-medium text-amber-100">模型结论待引用核验</p>
                        <p className="mt-3 text-sm leading-6 text-slate-200">本次模型文稿使用了资料包中不存在的编号式引用，已从决策区隔离。请重新运行，或在资料包中提供具名 source_id；原始文稿仍保存在「审计与原文」分支中。</p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-cyan-300/25 bg-cyan-300/[.055] p-5">
                        <p className="text-xs font-medium text-cyan-100">模型综合结论</p>
                        <div className="mt-3 [&_p:first-child]:text-base [&_p:first-child]:leading-7">
                          <Markdown>{conclusion?.body || "模型未按预期返回研究结论。请在完整输出中查看原文。"}</Markdown>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {activeStep === "plan" && (
              executionPlan || tacticalPlan ? (
                <ExecutionPlanCard modelPlan={modelCitationAuditFailed ? undefined : executionPlan} tacticalPlan={tacticalPlan} sources={resolvedSources} />
              ) : (
                <section className="glass p-6"><p className="text-sm leading-6 text-slate-400">本次研究没有生成可执行的模拟计划。</p></section>
              )
            )}

            {activeStep === "quant" && (
              <div>
                <ResearchCharts snapshot={snapshot} tacticalPlan={tacticalPlan} />
                <QuantitativePanel snapshot={snapshot} />
              </div>
            )}

            {activeStep === "evidence" && (
              modelCitationAuditFailed ? (
                <section className="glass border-amber-200/20 p-5">
                  <p className="text-xs font-medium text-amber-100">引用完整性保护已启用</p>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">为避免把“来源6”这类无法回溯的文字包装成研究证据，本次模型生成的论据卡已被隔离。研究结论、模拟计划、定量分析和资料来源均可回到具名来源；完整模型原文在「审计与原文」分支留档。</p>
                </section>
              ) : evidenceSections.length ? (
                <section className="grid gap-5 xl:grid-cols-2">
                  {evidenceSections.map((section) => <EvidenceCard key={section.heading} section={section} />)}
                </section>
              ) : (
                <section className="glass p-6"><p className="text-sm leading-6 text-slate-400">本次研究没有结构化的证据分支。可在「审计与原文」中查看完整模型原文。</p></section>
              )
            )}

            {activeStep === "counterfactual" && counterfactualSetup && <CounterfactualLab {...counterfactualSetup} />}

            {activeStep === "journey" && (
              <ResearchJourney
                mode="实际调用"
                states={researchGraph}
                events={traceJourneyEvents}
                total={5}
                complete={Boolean(report.trace?.length && report.trace.every((stage) => stage.status === "done"))}
                emptyMessage="这是旧版研究记录，未保存五轮模型调用轨迹。重新运行研究后会在这里显示实际调用。"
              />
            )}

            {activeStep === "audit" && (
              <section className="space-y-5">
                <section className="glass p-6">
                  <h2 className="text-sm font-semibold text-slate-50">本次运行</h2>
                  <dl className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div><dt className="text-xs text-slate-500">资料包</dt><dd className="mt-1 text-sm text-slate-200">{report.dataset}</dd></div>
                    <div><dt className="text-xs text-slate-500">生成时间</dt><dd className="mt-1 font-mono text-sm text-slate-200">{report.createdAt.slice(0, 16).replace("T", " ")}</dd></div>
                    <div><dt className="text-xs text-slate-500">模型调用</dt><dd className="mt-1 font-mono text-sm text-cyan-200">{report.trace?.filter((stage) => stage.status === "done").length ?? 1} 次完成</dd></div>
                    <div><dt className="text-xs text-slate-500">可追溯来源</dt><dd className="mt-1 font-mono text-sm text-slate-200">{resolvedSources.length} 条</dd></div>
                  </dl>
                  {report.sample && <p className="mt-6 rounded-xl border border-amber-200/25 bg-amber-50/[.045] px-3.5 py-3 text-xs leading-5 text-amber-100">内置资料是公开快照，不是实时市场数据。本页不构成投资建议。</p>}
                </section>
                <section className="glass overflow-hidden">
                  <div className="border-b border-white/10 px-6 py-5">
                    <h2 className="text-lg font-semibold text-slate-50">可追溯记录</h2>
                    <p className="mt-1 text-sm text-slate-400">模型工作流、资料来源和完整原文保留在同一份研究记录中。</p>
                  </div>
                  <div className="p-6">
                    <h3 className="text-sm font-semibold text-slate-200">资料来源</h3>
                    <div className="mt-4 grid gap-3">
                      {resolvedSources.map((source) => (
                        <article key={source.source_id} className="rounded-xl border border-white/10 bg-slate-950/30 px-4 py-3">
                          <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm font-medium text-slate-100">{source.kind}</p><span className="font-mono text-[10px] text-cyan-200">{source.tier}</span></div>
                          <p className="mt-1 font-mono text-[10px] text-slate-500">{source.source_id} · {source.published_at.slice(0, 10)}</p>
                          {source.source_url && <a href={source.source_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex text-xs text-cyan-200 underline decoration-cyan-200/35 underline-offset-4 transition hover:text-cyan-100">查看公开来源</a>}
                        </article>
                      ))}
                      {resolvedSources.length === 0 && <p className="rounded-xl border border-white/10 bg-slate-950/30 px-4 py-3 text-sm leading-6 text-slate-400">此结果没有保留来源元数据。重新运行研究后会显示资料 ID、日期和公开链接。</p>}
                    </div>
                  </div>
                  <details className="border-t border-white/10 px-6 py-5">
                    <summary className="cursor-pointer text-sm font-medium text-slate-300 transition hover:text-slate-50">查看完整模型原文</summary>
                    <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/40 p-4">
                      <Markdown>{report.response}</Markdown>
                    </div>
                  </details>
                </section>
              </section>
            )}

              </motion.div>
            </AnimatePresence>

            <div className="mt-6 hidden items-center justify-between gap-4 border-t border-white/10 pt-5 lg:flex">
              <p className="font-mono text-[11px] text-slate-500">{steps[activeIndex]?.num} · {steps[activeIndex]?.title} · {activeIndex + 1} / {steps.length}</p>
              <button type="button" onClick={() => stepBy(1)} disabled={activeIndex === steps.length - 1} className="btn-primary !px-4 !py-2 !text-xs disabled:opacity-35">
                {activeIndex === steps.length - 1 ? "已到最后一个分支" : `下一分支：${steps[activeIndex + 1]?.title} →`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
