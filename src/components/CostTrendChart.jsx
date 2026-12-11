import { ClientOnly } from "@tanstack/react-router";
import {
  LabelList,
  Line,
  LineChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function Chart({ data, muted = false }) {
  const baselineColor = "hsl(var(--chart-1))";
  const optimizedColor = muted ? baselineColor : "hsl(var(--chart-2))";
  const lastIndex = data.length - 1;
  const lineLabel = (label, color) => (props) =>
    props.index === lastIndex ? (
      <text x={props.x + 8} y={props.y + 4} fill={color} fontSize={12}>{label}</text>
    ) : null;

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 100, left: 0, bottom: 0 }}>
        <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="2 6" vertical={false} />
        <XAxis
          dataKey="step"
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12, fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          width={52}
          tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12, fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `$${v}`}
        />
        <Tooltip
          contentStyle={{
            background: "hsl(var(--card))",
            border: "1px solid hsl(var(--border))",
            borderRadius: "var(--radius-surface)",
            fontSize: 12,
            fontFamily: "var(--font-mono)",
            fontVariantNumeric: "tabular-nums",
          }}
          labelStyle={{ color: "hsl(var(--muted-foreground))" }}
          formatter={(value, name) => [`$${Number(value).toFixed(2)}`, name]}
        />
        <Line type="monotone" dataKey="baseline" name="Vanilla ReAct" stroke={baselineColor} strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false}>
          <LabelList dataKey="baseline" content={lineLabel("Vanilla ReAct", baselineColor)} />
        </Line>
        <Line type="monotone" dataKey="optimized" name="Optimized" stroke={optimizedColor} strokeWidth={1.8} dot={false} isAnimationActive={false}>
          <LabelList dataKey="optimized" content={lineLabel("Optimized", optimizedColor)} />
        </Line>
      </LineChart>
    </ResponsiveContainer>
  );
}

export default function CostTrendChart({ data = [], muted = false }) {
  return (
    <ClientOnly fallback={<div className="h-[260px] w-full border-b border-l border-border" aria-label="Cost chart loading" />}>
      <Chart data={data} muted={muted} />
    </ClientOnly>
  );
}