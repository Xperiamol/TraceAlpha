/** Browser-side configuration for a user-provided OpenAI-compatible model API. */

export type Role = "researcher" | "reviewer" | "admin";

export type ApiConfig = { baseUrl: string; apiKey: string; model: string };
const API_CONFIG_KEY = "tracealpha.api-config";

export function getApiConfig(): ApiConfig {
  if (typeof window === "undefined") return { baseUrl: "", apiKey: "", model: "step-3.5-flash" };
  try { return { baseUrl: "", apiKey: "", model: "step-3.5-flash", ...JSON.parse(localStorage.getItem(API_CONFIG_KEY) ?? "{}") }; }
  catch { return { baseUrl: "", apiKey: "", model: "step-3.5-flash" }; }
}
export function saveApiConfig(config: ApiConfig) { localStorage.setItem(API_CONFIG_KEY, JSON.stringify(config)); }
export function clearApiConfig() { localStorage.removeItem(API_CONFIG_KEY); }
export function apiUrl(path: string) {
  const base = getApiConfig().baseUrl.trim().replace(/\/$/, "");
  return base ? `${base}${path}` : path;
}

type ModelCallOptions = { system: string; temperature?: number };

const BASE_RESEARCH_GUARDRAIL = "你是审慎的金融研究助手。仅基于用户提供的资料分析。不得编造数据、来源、价格或实时新闻。信息不足时必须明确停止建议。";

async function callModel(prompt: string, { system, temperature = 0.2 }: ModelCallOptions) {
  const config = getApiConfig();
  if (!config.baseUrl || !config.apiKey || !config.model) throw new Error("请先在 API 配置页填写大模型端点、模型名称和 API Key。");
  const response = await fetch(config.baseUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({ model: config.model, temperature, messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ] }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.error?.message || payload?.message || `HTTP ${response.status}`);
  const content = payload?.choices?.[0]?.message?.content;
  if (!content) throw new Error("模型没有返回可用内容。");
  return String(content);
}

export async function runModelAnalysis(prompt: string) {
  return callModel(prompt, {
    system: `${BASE_RESEARCH_GUARDRAIL}请用中文输出结构化研究报告，依次包含：研究结论、支持依据、反方依据、风险与不行动条件、资料不足之处。不要输出 JSON 或 Markdown 表格。`,
  });
}

export type ResearchPipelineStageStatus = "pending" | "running" | "done" | "failed";

export type ResearchPipelineStage = {
  id: "evidence" | "thesis" | "counter" | "review" | "synthesis";
  title: string;
  detail: string;
  status: ResearchPipelineStageStatus;
  startedAt?: string;
  completedAt?: string;
};

export type ResearchPipelineInput = {
  instruction: string;
  instrument: string;
  horizon: string;
  maxPositionPct: number;
  maxIndustryPct: number;
  maxTotalExposurePct: number;
  enabledCreatorIds: string[];
  material: unknown;
  sampleMode: boolean;
};

const PIPELINE_TEMPLATE: Omit<ResearchPipelineStage, "status" | "startedAt" | "completedAt">[] = [
  { id: "evidence", title: "证据提取", detail: "第 1 次模型调用：把原始资料压缩为可追溯证据账本" },
  { id: "thesis", title: "支持论证", detail: "第 2 次模型调用：只基于证据构建支持与情景依据" },
  { id: "counter", title: "反方审阅", detail: "第 3 次模型调用：独立寻找反例、冲突和不行动条件" },
  { id: "review", title: "质量检查", detail: "第 4 次模型调用：检查来源、时效、授权范围与夸大结论" },
  { id: "synthesis", title: "结论整合", detail: "第 5 次模型调用：整合已审阅的材料，生成最终报告" },
];

const shorten = (value: string, limit: number) =>
  value.length <= limit ? value : `${value.slice(0, limit)}\n[内容已按字符上限截断]`;

function extractSourceIds(material: unknown): string[] {
  if (!material || typeof material !== "object" || Array.isArray(material)) return [];
  const sources = (material as { source_materials?: unknown }).source_materials;
  if (!Array.isArray(sources)) return [];
  return sources
    .map((source) => source && typeof source === "object" ? (source as { source_id?: unknown }).source_id : undefined)
    .filter((sourceId): sourceId is string => typeof sourceId === "string" && sourceId.trim().length > 0);
}

const FINAL_REPORT_CONTRACT = `若资料中存在 demo_tactical_plan 或其他显式执行参数，必须把它视为预设的模拟执行约束，而不是缺失信息。最终报告不得只写“资料不足”而结束，必须清楚区分“当前是否行动”和“满足哪些可核验条件后可以行动”。
“模拟执行计划”必须按以下顺序写成短条目：当前模拟仓位、入场触发、撤销条件、事件窗口、最高模拟仓位。所有数值必须逐项引用资料中的 source_id，不能新造价格、指标、日期或目标价。
不要引用内部缺口编号；只能引用真实的 source_id。资料不足之处只列会改变结论的缺口，并说明补充什么数据可以解除限制。`;

export async function runResearchPipeline(
  input: ResearchPipelineInput,
  onProgress?: (stages: ResearchPipelineStage[]) => void,
) {
  let stages: ResearchPipelineStage[] = PIPELINE_TEMPLATE.map((stage) => ({ ...stage, status: "pending" }));
  const emit = () => onProgress?.(stages.map((stage) => ({ ...stage })));
  const update = (id: ResearchPipelineStage["id"], status: ResearchPipelineStageStatus) => {
    const now = new Date().toISOString();
    stages = stages.map((stage) => stage.id !== id ? stage : {
      ...stage,
      status,
      ...(status === "running" ? { startedAt: now } : {}),
      ...(status === "done" || status === "failed" ? { completedAt: now } : {}),
    });
    emit();
  };

  const runStage = async (id: ResearchPipelineStage["id"], prompt: string, system: string) => {
    update(id, "running");
    try {
      const result = await callModel(prompt, { system, temperature: id === "synthesis" ? 0.15 : 0.1 });
      update(id, "done");
      return result;
    } catch (error) {
      update(id, "failed");
      throw error;
    }
  };

  const material = JSON.stringify(input.material);
  if (material.length > 70_000) {
    throw new Error("资料包过大，无法在浏览器直连模型时稳定完成多轮分析。请拆分为不超过约 70,000 字符的资料包。");
  }

  const allowedSourceIds = extractSourceIds(input.material);
  const citationRule = allowedSourceIds.length
    ? `允许引用的 source_id 仅有：${allowedSourceIds.join("、")}。严禁使用“来源1”“来源6”“证据12”等内部编号；若资料未提供相应事实，直接写“资料包未提供”，不要伪造引用。`
    : "资料包没有可用 source_id；不要使用“来源1”“来源6”“证据12”等内部编号，也不要伪造引用。";

  emit();
  const context = `研究问题：${input.instruction}\n标的：${input.instrument}\n周期：${input.horizon} 周\n风险上限：单标的 ${input.maxPositionPct}%，行业 ${input.maxIndustryPct}%，总敞口 ${input.maxTotalExposurePct}%\n允许的授权观点：${input.enabledCreatorIds.length ? input.enabledCreatorIds.join("、") : "无"}\n资料性质：${input.sampleMode ? "内置公开资料快照，不代表实时市场事实" : "用户上传资料"}\n引用规则：${citationRule}`;

  const evidence = await runStage(
    "evidence",
    `${context}\n\n原始资料：\n${material}\n\n请提取紧凑的证据账本：每条需写明来源 ID、来源层级、发布时间、支持/反对/中性立场与可引用事实。必须列出资料缺口与来源冲突。若资料含 demo_tactical_plan，逐项保留其触发价、成交量、撤销线、事件窗口和模拟仓位，并标明它们是条件化模拟参数而非当前市场信号。最多 14 条，不写投资结论。`,
    `${BASE_RESEARCH_GUARDRAIL}你是资料取证员。你的职责是压缩与标注用户资料，绝不推测或补充缺失事实。使用简洁中文项目符号。`,
  );

  const thesis = await runStage(
    "thesis",
    `${context}\n\n证据账本：\n${shorten(evidence, 16_000)}\n\n请只从支持与中性证据出发，说明什么事实支持研究命题、成立依赖的条件、以及 Bull/Base/Bear 的触发条件。逐项引用来源 ID。最多 500 字，不给最终仓位。`,
    `${BASE_RESEARCH_GUARDRAIL}你是支持论证分析师。不要忽略不确定性，也不要把中性证据包装成支持证据。`,
  );

  const counter = await runStage(
    "counter",
    `${context}\n\n证据账本：\n${shorten(evidence, 16_000)}\n\n请作为独立反方审阅者，专门寻找冲突、反例、资料过期风险、授权范围问题与不行动条件。逐项引用来源 ID；若没有足够反方证据，必须明确指出。最多 500 字。`,
    `${BASE_RESEARCH_GUARDRAIL}你是独立反方研究员。你的职责是挑战结论，不是附和支持论证。`,
  );

  const review = await runStage(
    "review",
    `${context}\n\n证据账本：\n${shorten(evidence, 12_000)}\n\n支持论证：\n${shorten(thesis, 8_000)}\n\n反方审阅：\n${shorten(counter, 8_000)}\n\n请作为质量门审查：检查是否出现资料外事实、未获授权来源、把相关性写成因果、忽略反方证据或超出资料时效。输出“可保留内容”“必须降级或删除的内容”“是否应停止建议”。最多 450 字。`,
    `${BASE_RESEARCH_GUARDRAIL}你是研究质量门。宁可要求停止或降级结论，也不能放行无来源或过度确定的判断。`,
  );

  const report = await runStage(
    "synthesis",
    `${context}\n\n证据账本：\n${shorten(evidence, 12_000)}\n\n支持论证：\n${shorten(thesis, 8_000)}\n\n反方审阅：\n${shorten(counter, 8_000)}\n\n质量门：\n${shorten(review, 8_000)}\n\n请只整合通过质量门的内容，输出最终中文研究报告，严格使用以下六个 Markdown 三级标题：\n### 研究结论\n### 模拟执行计划\n### 支持依据\n### 反方依据\n### 风险与不行动条件\n### 资料不足之处\n每项必须引用相关来源 ID。若质量门要求停止建议，研究结论必须明确不建议采取行动。${input.sampleMode ? "开头必须说明这是内置公开资料快照上的推演，不代表实时市场事实。" : ""}\n\n${FINAL_REPORT_CONTRACT}`,
    `${BASE_RESEARCH_GUARDRAIL}你是研究主笔。你只能整合审阅后内容，不能重新引入已被质量门否决的断言。不要输出 Markdown 表格。`,
  );

  return { report, stages };
}

/** Fetch wrapper that unwraps FastAPI error envelopes into Error instances. */
export async function api<T = any>(path: string, opts: RequestInit & { role?: Role } = {}): Promise<T> {
  const { role, ...init } = opts;
  const config = getApiConfig();
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "X-Demo-Role": role ?? "reviewer",
      ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
      ...(init.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail ?? data));
  }
  return data as T;
}

/** Format an ISO timestamp as a compact `YYYY-MM-DD HH:mm` string. */
export const fmtDateTime = (iso?: string) => (iso ? iso.slice(0, 16).replace("T", " ") : "—");

/** Build a lookup helper from a fixed zh-CN mapping. */
export const zhMap =
  <T extends Record<string, string>>(m: T) =>
  (k: string) =>
    (m as Record<string, string>)[k] ?? k;

/** Chinese labels for claim stances. */
export const stanceZh = zhMap({ support: "支持", oppose: "反对", neutral: "中性" });
/** Chinese labels for creator-signal directions. */
export const directionZh = zhMap({ long: "偏多", short: "偏空", flat: "中性" });
/** Chinese labels for skill drift statuses. */
export const driftZh = zhMap({ ok: "正常", watch: "观察", stale: "过期" });
/** Chinese labels for risk severities. */
export const severityZh = zhMap({ high: "高", medium: "中", low: "低" });

/** Chinese labels for pipeline agents (accepts both casing conventions). */
export const agentZh = (k: string) =>
  (
    {
      Planner: "研究计划", planner: "研究计划",
      FilingAgent: "披露材料", filing_agent: "披露材料",
      MarketAgent: "行情核对", market_agent: "行情核对",
      NewsAgent: "新闻核对", news_agent: "新闻核对",
      CreatorAgent: "授权观点", creator_agent: "授权观点",
      Verifier: "证据检查", verifier: "证据检查",
      Composer: "决策包生成", decision_composer: "决策包生成",
      PolicyGuard: "风险校验", policy_guard: "风险校验",
    } as Record<string, string>
  )[k] ?? k;

/**
 * Rewrite internal jargon in backend-generated text into reader-friendly
 * Chinese wording for the decision pack UI.
 */
export const humanize = (v: unknown) =>
  String(v ?? "")
    .replaceAll("MomentumWeekly Skill", "MomentumWeekly 授权观点")
    .replaceAll("Policy Guard", "确定性风险规则")
    .replaceAll("Creator Skill", "已授权观点来源")
    .replaceAll("CreatorSkill", "已授权观点来源")
    .replaceAll("in_zone=True, breakout=False", "位于关注区间，尚未确认突破")
    .replaceAll("fail closed", "停止并等待复核");

/** Short display name for an authorized creator source id. */
export const creatorName = (id: string) =>
  ({ "creator-alpha-notes": "AlphaNotes", "creator-momentum-weekly": "MomentumWeekly" } as Record<string, string>)[id] ?? id;
