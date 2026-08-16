"use client";

import ReactMarkdown from "react-markdown";

/** 统一的模型文本渲染：把模型返回的 Markdown 渲染成结构化内容，避免裸露的 `**`、`-`、`#` 标记。 */
export default function Markdown({ children, className = "" }: { children: string; className?: string }) {
  return (
    <div className={`space-y-2.5 text-sm leading-6 text-slate-200 [&_a]:text-cyan-200 [&_a]:underline [&_a]:decoration-cyan-200/35 [&_a]:underline-offset-4 [&_blockquote]:border-l-2 [&_blockquote]:border-cyan-300/40 [&_blockquote]:pl-3 [&_blockquote]:text-slate-400 [&_code]:rounded [&_code]:bg-slate-950/60 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[12px] [&_code]:text-cyan-100 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-sm [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_li]:ml-4 [&_li]:list-disc [&_ol>li]:list-decimal [&_p]:whitespace-pre-wrap [&_strong]:font-semibold [&_strong]:text-slate-50 [&_table]:w-full [&_table]:text-left [&_th]:border-b [&_th]:border-white/10 [&_th]:pb-1.5 [&_th]:pr-4 [&_th]:font-medium [&_td]:border-b [&_td]:border-white/5 [&_td]:py-1.5 [&_td]:pr-4 [&_td]:align-top ${className}`}>
      <ReactMarkdown>{children}</ReactMarkdown>
    </div>
  );
}
