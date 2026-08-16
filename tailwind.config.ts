import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // 亮色极简体系（对标 motionsites data-relay）：白底 + 单一蓝色 accent
        ink: {
          950: "#020617",
          900: "#0f172a",
          800: "#1e293b",
          700: "#334155",
        },
        neon: {
          cyan: "#2563eb",   // 主 accent：蓝
          teal: "#3b82f6",   // 渐变辅助蓝
          gold: "#d97706",   // 提醒/冲突（琥珀，克制）
          emerald: "#059669",// 通过/成功（灰绿）
          rose: "#dc2626",   // 失败/风险
          violet: "#2563eb", // 归入主蓝
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      boxShadow: {
        glow: "0 1px 2px rgba(16,24,40,.06), 0 8px 24px rgba(37,99,235,.10)",
        "glow-gold": "0 1px 2px rgba(16,24,40,.06), 0 8px 24px rgba(217,119,6,.08)",
        card: "0 1px 2px rgba(16,24,40,.04), 0 1px 3px rgba(16,24,40,.06)",
      },
      backgroundImage: {
        "grid-fade":
          "linear-gradient(rgba(37,99,235,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(37,99,235,.05) 1px, transparent 1px)",
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-200% 0" }, "100%": { backgroundPosition: "200% 0" } },
        pulseRing: {
          "0%": { boxShadow: "0 0 0 0 rgba(37,99,235,.18)" },
          "70%": { boxShadow: "0 0 0 12px rgba(37,99,235,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(37,99,235,0)" },
        },
        ticker: { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        floaty: { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
        dashFlow: { to: { strokeDashoffset: "-24" } },
      },
      animation: {
        shimmer: "shimmer 2.2s linear infinite",
        pulseRing: "pulseRing 1.8s cubic-bezier(.4,0,.6,1) infinite",
        ticker: "ticker 36s linear infinite",
        floaty: "floaty 6s ease-in-out infinite",
        dashFlow: "dashFlow 1s linear infinite",
      },
    },
  },
  plugins: [],
};
export default config;
