import { ClientOnly } from "@tanstack/react-router";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function Chart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={230}>
      <AreaChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
        <defs>
          <linearGradient id="optFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(74 88% 62%)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="hsl(74 88% 62%)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="baseFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="hsl(210 16% 62%)" stopOpacity={0.16} />
            <stop offset="100%" stopColor="hsl(210 16% 62%)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="hsl(240 5% 18%)" strokeDasharray="2 6" vertical={false} />
        <XAxis
          dataKey="step"
          tick={{ fill: "hsl(240 5% 50%)", fontSize: 10, fontFamily: "IBM Plex Mono" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "hsl(240 5% 50%)", fontSize: 10, fontFamily: "IBM Plex Mono" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `$${v}`}
        />
        <Tooltip
          contentStyle={{
            background: "hsl(240 5% 8%)",
            border: "1px solid hsl(240 5% 20%)",
            borderRadius: 10,
            fontSize: 11,
            fontFamily: "IBM Plex Mono",
          }}
          labelStyle={{ color: "hsl(240 5% 60%)" }}
          formatter={(value, name) => [`$${Number(value).toFixed(2)}`, name === "optimized" ? "Optimized" : "Vanilla"]}
        />
        <Area type="monotone" dataKey="baseline" stroke="hsl(210 16% 62%)" strokeWidth={1.5} fill="url(#baseFill)" />
        <Area type="monotone" dataKey="optimized" stroke="hsl(74 88% 62%)" strokeWidth={1.8} fill="url(#optFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export default function CostTrendChart({ data }) {
  return (
    <ClientOnly fallback={<div className="h-[230px] w-full rounded-lg bg-muted/20" />}>
      <Chart data={data} />
    </ClientOnly>
  );
}