"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clearApiConfig, getApiConfig, runModelAnalysis, saveApiConfig } from "@/lib/api";

export default function ApiSettingsPage() {
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("step-3.5-flash");
  const [status, setStatus] = useState("");
  useEffect(() => { const saved = getApiConfig(); setBaseUrl(saved.baseUrl); setApiKey(saved.apiKey); setModel(saved.model); }, []);
  const save = () => {
    if (!baseUrl.trim() || !apiKey.trim() || !model.trim()) return setStatus("请填写端点、模型名称和 API Key。");
    if (!/chat\/completions/i.test(baseUrl)) return setStatus("请填写 OpenAI 兼容的 Chat Completions 完整端点，例如 https://…/v1/chat/completions。");
    saveApiConfig({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() }); setStatus("已保存到此浏览器，仅用于真实研究路径。");
  };
  const check = async () => {
    if (!baseUrl.trim() || !apiKey.trim() || !model.trim()) return setStatus("请先填写端点、模型名称和 API Key。");
    if (!/chat\/completions/i.test(baseUrl)) return setStatus("请输入 OpenAI 兼容的 Chat Completions 完整端点。");
    saveApiConfig({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() }); setStatus("正在调用模型验证连接…");
    try { await runModelAnalysis("只回复 OK"); setStatus("模型连接正常，真实研究流程可用。"); }
    catch (e: any) { setStatus(`无法连接：${e.message}`); }
  };
  return <main className="workspace min-h-[100dvh] px-6 py-10">
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between"><Link href="/" className="text-sm font-semibold text-slate-50">Trace<span className="text-cyan-300">Alpha</span></Link><div className="flex items-center gap-4"><Link href="/" className="text-sm text-slate-400 hover:text-slate-100">返回首页</Link><Link href="/studio" className="btn-primary !py-2">开始真实研究</Link></div></div>
      <section className="glass mt-16 p-8">
        <p className="kicker">MODEL API CONFIGURATION</p><h1 className="mt-3 text-3xl font-semibold text-slate-50">连接你的大模型</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">演示路径不读取这些设置。真实研究使用浏览器直接调用你配置的 OpenAI 兼容 Chat Completions API，不依赖 TraceAlpha 后端。</p>
        <div className="mt-8 space-y-5">
          <label className="block"><span className="mb-2 block text-sm text-slate-300">Chat Completions 端点</span><input value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api.stepfun.com/v1/chat/completions" className="field font-mono" /></label>
          <label className="block"><span className="mb-2 block text-sm text-slate-300">模型名称</span><input value={model} onChange={(e) => setModel(e.target.value)} placeholder="例如 step-3.5-flash" className="field font-mono" /></label>
          <label className="block"><span className="mb-2 block text-sm text-slate-300">API Key</span><input value={apiKey} onChange={(e) => setApiKey(e.target.value)} type="password" placeholder="仅保存在当前浏览器" className="field font-mono" /></label>
          <div className="flex flex-wrap gap-3"><button onClick={check} className="btn-primary">测试模型连接</button><button onClick={save} className="btn-ghost">保存配置</button><button onClick={() => { clearApiConfig(); setBaseUrl(""); setApiKey(""); setModel("step-3.5-flash"); setStatus("已清除浏览器中保存的模型配置。"); }} className="btn-ghost">清除配置</button></div>
          {status && <p className="text-sm text-slate-300">{status}</p>}
        </div>
      </section>
    </div>
  </main>;
}
