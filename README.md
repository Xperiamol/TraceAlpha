# TraceAlpha

可追溯的金融研究工作台。TraceAlpha 将研究资料、量化字段、模型推理链、反方审阅和 Paper-only 决策边界保留在同一份研究记录中。

> 内置 CRM 示例使用带日期的公开资料快照，只用于产品演示，不代表实时市场事实，也不构成投资建议。

## 核心能力

- **双入口**：`/research/demo` 用固定公开资料演示完整研究链；`/studio` 运行用户配置模型的真实多轮研究。
- **五轮研究流程**：证据提取、支持论证、反方审阅、质量检查、最终整合。每一步都会保存完成状态。
- **引用完整性保护**：最终报告只能引用资料包中具名的 `source_id`。“来源6”一类编号式伪引用会从决策区隔离，原文仅保留作审计记录。
- **量化与推理分层**：公司披露、第三方快照和浏览器可复算指标分别标注来源与时间，不把模型文字当作数据。
- **条件化 Paper-only 计划**：展示当前状态、入场触发、撤销条件、事件窗口与仓位上限，而非直接生成实盘指令。
- **反事实实验室**：调整假设收盘价、成交量、周期、风险上限或排除一项证据，实时观察决策如何变化。

## 快速开始

```bash
cd tracealpha-web-handoff/tracealpha/web
npm install
npm run dev
```

启动成功后按终端显示的地址访问（通常是 [http://localhost:3000](http://localhost:3000)）。不指定端口时，若 3000 已被占用，Next.js 会自动选择下一个可用端口。

若终端提示 `EADDRINUSE`，说明该端口已经有服务在运行；先尝试访问 `http://localhost:3000`。只有需要重启该服务时，再在 PowerShell 中查找并结束对应进程：

```powershell
netstat -ano | Select-String ':3000'
Stop-Process -Id <PID>
```

将 `<PID>` 替换为 `LISTENING` 行最后一列的进程号，然后重新运行 `npm run dev`。

常用检查命令：

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## 使用路径

| 路径 | 用途 |
| --- | --- |
| `/` | 选择演示或真实研究 |
| `/research/demo` | 固定资料与固定结论的完整流程演示，不调用模型 API |
| `/settings/api` | 配置 OpenAI 兼容 Chat Completions API |
| `/studio` | 上传资料包或载入官方示例，配置研究条件并运行五轮分析 |
| `/research/live` | 查看真实研究结果、量化分析、来源、审计原文和反事实实验 |

## 配置模型 API

在 `/settings/api` 填写：

1. Chat Completions 端点，例如 `https://provider.example/v1/chat/completions`
2. 模型名称
3. API Key

真实研究由浏览器直接向你配置的 OpenAI 兼容端点发起请求，不依赖 TraceAlpha 后端。配置保存在当前浏览器的 `localStorage` 中。

### 部署注意事项

- 你的模型服务必须允许该网站域名发起 CORS 请求。
- 浏览器直连意味着 API Key 会存于当前浏览器。不要在不可信或共享设备上保存高权限生产密钥。
- 如果需要团队共享、密钥托管、速率限制或服务端数据连接，应部署自己的后端代理，再将该代理配置为模型端点。

## 研究资料包格式

上传文件必须是单个 JSON 文件，最大 2 MB，并至少包含 `research_task`。以下是支持量化分析与反事实实验的最小完整结构：

```json
{
  "sample_mode": false,
  "research_task": {
    "instruction": "分析 CRM 未来 2-4 周的 Paper-only 风险收益。",
    "horizon_weeks": [2, 4],
    "max_position_pct": 8,
    "max_industry_pct": 25,
    "max_total_exposure_pct": 80,
    "creator_source_ids": []
  },
  "source_materials": [
    {
      "source_id": "market-snapshot-20260816",
      "tier": "Market",
      "published_at": "2026-08-16T00:00:00Z",
      "kind": "市场快照",
      "source_url": "https://example.com/source",
      "content": "带日期、来源和数值的原始材料"
    }
  ],
  "quantitative_snapshot": {
    "as_of": "2026-08-16T00:00:00Z",
    "label": "资料包量化快照",
    "notice": "数值仅代表该资料时点。",
    "source_count": 1,
    "metrics": [
      {
        "id": "market-close",
        "label": "历史收盘价",
        "value": 184.02,
        "display": "$184.02",
        "period": "2026-08-16",
        "note": "带来源的市场快照",
        "sourceIds": ["market-snapshot-20260816"],
        "kind": "reported"
      },
      {
        "id": "twenty-day-average-volume",
        "label": "20 日平均成交量",
        "value": 12.77,
        "display": "12.77M",
        "period": "2026-08-16",
        "note": "带来源的市场快照",
        "sourceIds": ["market-snapshot-20260816"],
        "kind": "reported"
      }
    ]
  },
  "counterfactual_plan": {
    "label": "条件化模拟计划",
    "current_stance": "当前不建立模拟仓位。",
    "entry_trigger": "仅在收盘价高于 189.44 美元时进入人工复核。",
    "invalidation": "若收盘价回到 181.50 美元下方，撤销观察。",
    "event_guard": "业绩日前两个交易日不提高模拟仓位。",
    "paper_sizing": "复核后最多 2%，后续核验通过才可提高至 5%，不超过 8%。",
    "source_ids": ["market-snapshot-20260816"]
  }
}
```

`counterfactual_plan` 是可选字段。它与 `quantitative_snapshot` 同时存在时，真实研究结果页会显示反事实实验室。

反事实实验要求下列量化字段：

- `market-close`
- `twenty-day-average-volume`
- 可选的 `expected-earnings-date`

计划中的 `entry_trigger` 需包含“高于 <价格>”，`invalidation` 需包含“回到 <价格>”，以便实验室读取价格边界。内置示例兼容旧字段名 `demo_tactical_plan`。

## 反事实实验室

实验室位于 `/research/live` 的量化分析之后。它使用资料包已有的规则计算四种状态：

| 状态 | 条件 |
| --- | --- |
| 无法判定 | 市场快照被排除，价格、成交量与事件无法核验 |
| 撤销观察 | 假设收盘价低于撤销线 |
| 等待确认 | 价格、成交量或基本面披露尚未满足条件 |
| 进入人工复核 | 价格和成交量满足触发，且基本面披露仍在证据集中 |

页面包含三种决策图：价格条件图、事件窗口图、价格与成交量敏感性矩阵。它们不会请求新的市场数据，也不会再次调用模型。

## 内置 CRM 示例资料

示例资料包位于 [`lib/demo.ts`](./lib/demo.ts)，其中包含公开来源快照和其 URL：

- [Salesforce FY27 Q1 results](https://investor.salesforce.com/news/news-details/2026/Salesforce-Delivers-Record-First-Quarter-Fiscal-2027-Results/default.aspx)
- [Salesforce FY27 Q1 10-Q](https://www.sec.gov/Archives/edgar/data/1108524/000110852426000127/crm-20260430.htm)
- [Salesforce Investor Relations](https://investor.salesforce.com/stock-info/default.aspx?languageid=1)
- [Zacks CRM research page](https://www.zacks.com/zer/report/crm?rwid=Y)
- [DBS CRM research page](https://www.dbs.com.sg/treasures/aics/archive/templatedata/article/generic/data/en/GR/US/CRM_US.xml)

这些资料都带发布日期。页面会将历史快照与实时行情严格区分。

## 项目结构

```text
app/
  research/demo/         演示流程
  research/live/         真实研究结果
  settings/api/          模型 API 配置
  studio/                资料包上传与多轮研究入口
components/
  CounterfactualLab.tsx  反事实实验室和三种决策图
  ResearchJourney.tsx    多轮模型调用轨迹
lib/
  api.ts                 浏览器端模型调用与研究流程
  counterfactual.ts      可测试的反事实判定逻辑
  demo.ts                内置公开资料示例
  quantitative.ts        量化字段与透明派生计算
tests/                   纯逻辑单元测试
```

## 测试说明

`tests/counterfactual.test.ts` 覆盖基准等待、人工复核、撤销观察和移除市场来源的分支。

如果 `npm test` 在启动前报 `rolldown` native binding 缺失，这是当前依赖安装未获取可选原生包导致的问题。重新安装依赖后再运行：

```bash
npm install
npm test
```

## 技术栈

- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- Framer Motion
- Vitest
