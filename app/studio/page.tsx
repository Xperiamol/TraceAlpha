"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import ParticleField from "@/components/ParticleField";
import ResearchRunOverlay from "@/components/ResearchRunOverlay";
import { IconCheck, IconArrow } from "@/components/icons";
import { getApiConfig, runResearchPipeline, type ResearchPipelineStage } from "@/lib/api";
import { DEMO_DATASET } from "@/lib/demo";
import { validatePublicDemoQuery as validateQuery, DEFAULT_INSTRUCTION } from "@/lib/research";
import type { Dataset } from "@/lib/types";

const AUTHORIZED_SOURCE_IDS = ["dbs-public-research-20260519"] as const;

export default function StudioPage() {
  const router = useRouter();

  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [datasetError, setDatasetError] = useState("");
  const [validating, setValidating] = useState(false);
  const [instruction, setInstruction] = useState(DEFAULT_INSTRUCTION);
  const [queryError, setQueryError] = useState("");
  const [horizon, setHorizon] = useState("2-4");
  const [maxpos, setMaxpos] = useState(8);
  const [maxind, setMaxind] = useState(25);
  const [maxtot, setMaxtot] = useState(80);
  const [creators, setCreators] = useState<Record<string, boolean>>({
    "dbs-public-research-20260519": true,
  });
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pipelineStages, setPipelineStages] = useState<ResearchPipelineStage[]>([]);
  const [modelConfigured, setModelConfigured] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const config = getApiConfig();
    setModelConfigured(Boolean(config.baseUrl && config.apiKey && config.model));
  }, []);

  const applyManifest = useCallback((m: any) => {
    const t = m.research_task || {};
    if (t.instruction) setInstruction(t.instruction);
    if (Array.isArray(t.horizon_weeks)) setHorizon(t.horizon_weeks.join("-"));
    if (t.max_position_pct != null) setMaxpos(t.max_position_pct);
    if (t.max_industry_pct != null) setMaxind(t.max_industry_pct);
    if (t.max_total_exposure_pct != null) setMaxtot(t.max_total_exposure_pct);
    if (Array.isArray(t.creator_source_ids)) {
      setCreators(Object.fromEntries(
        AUTHORIZED_SOURCE_IDS.map((k) => [k, t.creator_source_ids.includes(k)])
      ));
    }
  }, []);

  const loadOfficialSample = useCallback(() => {
    const sample = JSON.parse(JSON.stringify(DEMO_DATASET)) as Dataset;
    setDatasetError("");
    setQueryError("");
    setDataset(sample);
    applyManifest(sample.manifest);
  }, [applyManifest]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("sample") === "1") loadOfficialSample();
  }, [loadOfficialSample]);

  // Upload -> local structural validation -> only then unlock the research form.
  const handleFiles = useCallback(async (files: FileList | null) => {
    const sel = Array.from(files ?? []);
    if (sel.length !== 1) return setDatasetError("每次只能上传一个 JSON 研究资料包");
    const f = sel[0];
    if (!f.name.toLowerCase().endsWith(".json")) return setDatasetError("研究资料包必须是 JSON 文件");
    if (f.size > 2 * 1024 * 1024) return setDatasetError(`${f.name} 超过 2 MB`);
    setValidating(true);
    setDatasetError("");
    try {
      const manifest = JSON.parse(await f.text());
      if (!manifest || typeof manifest !== "object" || !manifest.research_task) throw new Error("研究资料包缺少 research_task 对象");
      const hash = Array.from(new TextEncoder().encode(JSON.stringify(manifest))).reduce((a, b) => ((a * 31 + b) >>> 0), 7).toString(16);
      setDataset({ dataset_id: `local_${hash}`, dataset_hash: hash, title: String(manifest.title ?? f.name), source_count: Array.isArray(manifest.sources) ? manifest.sources.length : 0, manifest, filename: f.name });
      applyManifest(manifest);
    } catch (e: any) {
      setDataset(null);
      setDatasetError(e.message);
    } finally {
      setValidating(false);
    }
  }, [applyManifest]);

  const submit = useCallback(async () => {
    if (submitting) return;
    const qErr = validateQuery(instruction.trim()) || (dataset ? "" : "请先上传并通过本地校验的 JSON 研究资料包");
    setQueryError(qErr);
    if (qErr) return;

    setSubmitting(true);
    setPipelineStages([]);
    const [h1, h2] = horizon.split("-").map(Number);
    try {
      const enabledCreatorIds = Object.entries(creators).filter(([, enabled]) => enabled).map(([id]) => id);
      const result = await runResearchPipeline({
        instruction,
        instrument: "CRM",
        horizon: `${h1 || 2}-${h2 || 4}`,
        maxPositionPct: maxpos,
        maxIndustryPct: maxind,
        maxTotalExposurePct: maxtot,
        enabledCreatorIds,
        material: dataset!.manifest,
        sampleMode: Boolean(dataset!.manifest?.sample_mode),
      }, setPipelineStages);
      localStorage.setItem("tracealpha.live-research", JSON.stringify({
        response: result.report,
        instruction,
        dataset: dataset!.title,
        sample: Boolean(dataset!.manifest?.sample_mode),
        trace: result.stages,
        quantitative: dataset!.manifest?.quantitative_snapshot ?? null,
        tacticalPlan: dataset!.manifest?.counterfactual_plan ?? dataset!.manifest?.demo_tactical_plan ?? null,
        sources: Array.isArray(dataset!.manifest?.source_materials)
          ? dataset!.manifest.source_materials.map((source: any) => ({
              source_id: String(source.source_id ?? "unknown"),
              tier: String(source.tier ?? "Unclassified"),
              kind: String(source.kind ?? "资料来源"),
              published_at: String(source.published_at ?? ""),
              source_url: typeof source.source_url === "string" ? source.source_url : "",
            }))
          : [],
        createdAt: new Date().toISOString(),
      }));
      router.push("/research/live");
    } catch (e: any) {
      setQueryError(`失败：${e.message}`);
      setSubmitting(false);
    }
  }, [instruction, dataset, horizon, maxpos, maxind, maxtot, creators, submitting, router]);

  const dataReady = Boolean(dataset) && !datasetError && !validating;
  const ready = dataReady && modelConfigured;

  return (
    <main className="workspace relative min-h-[100dvh] overflow-hidden">
      <ParticleField density={0.00005} interactive={false} className="opacity-30" />
      <div className="relative mx-auto max-w-6xl px-6 py-10">
        {/* Top bar */}
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">Tα</span>
            <span className="text-[15px] font-semibold text-slate-50">Trace<span className="text-cyan-300">Alpha</span></span>
          </Link>
          <div className="flex items-center gap-4">
            <Link href="/research/demo" className="hidden text-sm text-slate-400 transition hover:text-slate-100 sm:inline">模拟演示</Link>
            <Link href="/settings/api" className="text-sm text-slate-300 transition hover:text-cyan-200">模型 API</Link>
            <Link href="/" className="text-sm text-slate-400 transition hover:text-slate-100">首页</Link>
          </div>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1fr_360px]">
          {/* Main flow */}
          <div className="space-y-6">
            <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5 }}>
              <p className="kicker">RESEARCH WORKSPACE</p>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">开始一项可追溯研究</h1>
              <p className="mt-2 text-sm text-slate-500">
                上传资料包，确认研究问题与风险边界，再由你配置的模型生成研究报告。
              </p>
            </motion.div>

            {!modelConfigured && (
              <div className="rounded-xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3 text-sm text-slate-200">
                <span>尚未配置模型。可以先填写研究内容，生成前请完成模型 API 配置。</span>
                <Link href="/settings/api" className="ml-3 font-medium text-cyan-200 underline underline-offset-4">配置模型 API</Link>
              </div>
            )}

            {/* Step 1: upload the test set */}
            <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .08 }} className="glass p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-600">STEP 1 · UPLOAD</p>
                  <h2 className="mt-1 text-lg font-semibold text-slate-50">上传研究资料包</h2>
                </div>
                <button type="button" onClick={loadOfficialSample} className="btn-ghost !px-3.5 !py-2 !text-xs">一键载入官方示例资料</button>
              </div>
              <div
                role="button" tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => { e.preventDefault(); setDragging(false); handleFiles(e.dataTransfer.files); }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
                  dragging ? "border-cyan-300 bg-cyan-300/10" : "border-slate-500 hover:border-cyan-300 hover:bg-white/5"
                }`}
              >
                <input ref={fileRef} type="file" accept=".json,application/json" className="hidden"
                  onChange={(e) => { handleFiles(e.target.files); e.target.value = ""; }} />
                <AnimatePresence mode="wait">
                  <motion.span
                    key={dataset ? "ok" : validating ? "busy" : "empty"}
                    initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .6, opacity: 0 }}
                    className={`flex h-12 w-12 items-center justify-center rounded-full ${
                      dataset ? "bg-emerald-50 text-emerald-600"
                      : validating ? "bg-blue-50 text-blue-600"
                      : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {dataset ? <IconCheck className="h-6 w-6" />
                      : validating ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />
                      : <svg viewBox="0 0 16 16" fill="none" className="h-6 w-6"><path d="M8 11V3.5M5 6l3-3 3 3M3 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                  </motion.span>
                </AnimatePresence>
                <p className="mt-3 text-sm font-medium text-slate-700">
                  {dataset ? "资料包已通过本地校验" : validating ? "正在校验文件…" : "拖入或点击上传研究资料包"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  JSON · 最大 2 MB · 本地检查任务结构、来源清单与内容哈希
                </p>
                {!dataset && !validating && (
                  <p className="mt-3 text-xs text-slate-400">
                    可上传自己的 JSON，或一键载入含公司披露、历史市场快照与公开研究观点的资料快照。
                  </p>
                )}
              </div>
              <AnimatePresence>
                {dataset && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[11px] text-emerald-700">JSON</span>
                        <div>
                          <p className="text-sm font-medium text-slate-900">{dataset.filename ?? dataset.dataset_id}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                            {dataset.title} · {dataset.source_count} 类来源 · hash {dataset.dataset_hash?.slice(0, 12)}…
                          </p>
                        </div>
                      </div>
                      <span className="chip border-emerald-200 bg-emerald-50 text-emerald-700">已校验</span>
                    </div>
                  </motion.div>
                )}
                {datasetError && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 text-sm text-red-600">
                    {datasetError}
                  </motion.p>
                )}
              </AnimatePresence>
            </motion.section>

            {/* Steps 2/3: configuration (locked until upload passes) */}
            <fieldset disabled={!dataReady} className={`space-y-6 transition ${dataReady ? "" : "pointer-events-none opacity-40"}`}>
              {/* Research instruction */}
              <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .16 }} className="glass p-6">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-600">STEP 2 · INSTRUCTION</p>
                <h2 className="mb-4 mt-1 text-lg font-semibold text-slate-900">研究问题与目标</h2>
                <textarea
                  rows={5} value={instruction} onChange={(e) => { setInstruction(e.target.value); setQueryError(""); }}
                  aria-invalid={Boolean(queryError)}
                  className="field resize-none leading-relaxed"
                />
                {queryError && <p className="mt-2 text-sm text-red-600">{queryError}</p>}
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-slate-500">研究标的</span>
                    <input value="CRM" readOnly className="field font-mono opacity-70" />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-slate-500">研究周期</span>
                    <select value={horizon} onChange={(e) => setHorizon(e.target.value)} className="field">
                      <option value="2-4">2-4 周</option>
                      <option value="1-2">1-2 周</option>
                      <option value="4-8">4-8 周</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-slate-500">资料截止</span>
                    <input value="运行时点" readOnly className="field font-mono opacity-70" />
                  </label>
                </div>
              </motion.section>

              {/* Sources and risk boundaries */}
              <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .5, delay: .24 }} className="glass grid gap-8 p-6 md:grid-cols-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-600">SOURCES</p>
                  <h2 className="mb-4 mt-1 text-lg font-semibold text-slate-900">允许使用的来源</h2>
                  <div className="space-y-3">
                    {[
                      ["监管与公司披露", "SEC / IR · 权威来源优先", null],
                      ["历史市场快照", "官方 IR · 新鲜度单独检查", null],
                      ["量化指标", "仅读取资料包显式提供的数值", null],
                      ["DBS 公开研究", "第三方观点 · 与公司披露独立加权", "dbs-public-research-20260519"],
                    ].map(([t, d, key]) => (
                      <label key={t as string} className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 transition hover:border-slate-300">
                        <input
                          type="checkbox"
                          checked={key ? creators[key as string] : true}
                          disabled={!key}
                          onChange={(e) => key && setCreators((c) => ({ ...c, [key]: e.target.checked }))}
                          className="mt-0.5 h-4 w-4 rounded accent-blue-600"
                        />
                        <span>
                          <span className="block text-sm font-medium text-slate-900">{t}</span>
                          <span className="mt-0.5 block text-xs text-slate-500">{d}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-blue-600">STEP 3 · RISK BOUNDARIES</p>
                  <h2 className="mb-4 mt-1 text-lg font-semibold text-slate-900">风险与输出边界</h2>
                  <div className="space-y-4">
                    {([
                      { label: "单标的模拟仓位上限", val: maxpos, set: setMaxpos, max: 8 },
                      { label: "行业仓位上限", val: maxind, set: setMaxind, max: 25 },
                      { label: "组合总仓位上限", val: maxtot, set: setMaxtot, max: 80 },
                    ] as const).map(({ label, val, set, max }) => (
                      <div key={label}>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-xs text-slate-500">{label}</span>
                          <span className="font-mono text-sm text-blue-700">{val}%</span>
                        </div>
                        <input
                          type="range" min={1} max={max} value={val}
                          onChange={(e) => set(Number(e.target.value))}
                          className="w-full accent-blue-600"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {["研究结论与反方依据", "Bull / Base / Bear 情景", "风险卡与不行动条件", "可导出审计记录"].map((t) => (
                      <span key={t} className="chip border-slate-200 bg-slate-50 text-slate-600">{t}</span>
                    ))}
                  </div>
                </div>
              </motion.section>
            </fieldset>
          </div>

          {/* Sticky summary aside */}
          <motion.aside initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: .6, delay: .2 }} className="lg:sticky lg:top-8 lg:self-start">
            <div className="glass overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <span className="font-mono text-[11px] text-slate-500">PRE-FLIGHT REVIEW</span>
                <span className={`chip ${ready ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-500"}`}>
                  {ready ? "READY" : !modelConfigured ? "CONFIGURE MODEL" : validating ? "VALIDATING" : "AWAITING UPLOAD"}
                </span>
              </div>
              <div className="space-y-4 p-5">
                <h3 className="font-semibold text-slate-900">研究任务摘要</h3>
                {[
                  ["标的 / 周期", `CRM · ${horizon} 周`],
                  ["研究资料", dataset ? `${dataset.dataset_id} · 已校验` : "未上传"],
                  ["关键输出", "决策包 + 证据账本"],
                  ["执行边界", "Paper-only"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between border-b border-slate-100 pb-3 text-sm last:border-0">
                    <span className="text-slate-500">{k}</span>
                    <span className="font-medium text-slate-700">{v}</span>
                  </div>
                ))}
                <div className="space-y-2.5 pt-1">
                  {["资料包完整性已校验", "点时边界已启用", "反方证据为必选项", "人工复核门已启用"].map((t, i) => (
                    <div key={t} className="flex items-center gap-2.5 text-[13px] text-slate-600">
                      <span className={`flex h-5 w-5 items-center justify-center rounded font-mono text-[10px] ${
                        ready ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-400"
                      }`}>
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {t}
                    </div>
                  ))}
                </div>
                <button onClick={submit} disabled={submitting || !ready} className="btn-primary w-full justify-center">
                  {submitting ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      正在生成研究决策包…
                    </>
                  ) : (
                    <>运行五轮研究分析 <IconArrow /></>
                  )}
                </button>
                {!ready && (
                  <p className="text-center text-xs text-slate-400">{!modelConfigured ? "请先配置模型 API" : "上传研究资料包后可继续"}</p>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      </div>
      <AnimatePresence>{submitting && <ResearchRunOverlay stages={pipelineStages} />}</AnimatePresence>
    </main>
  );
}
