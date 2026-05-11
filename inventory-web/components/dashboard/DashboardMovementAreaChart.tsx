"use client";

import * as React from "react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export type MovementChartPoint = {
  /** ISO date YYYY-MM-DD */
  date: string;
  /** Short label for axis */
  label: string;
  stockIn: number;
  stockOut: number;
};

const chartConfig = {
  stockIn: {
    label: "Stock in",
    color: "oklch(0.78 0.12 195)",
  },
  stockOut: {
    label: "Stock out",
    color: "oklch(0.78 0.11 75)",
  },
} satisfies ChartConfig;

type Props = {
  data: MovementChartPoint[];
};

export function DashboardMovementAreaChart({ data }: Props) {
  const chartId = React.useId().replace(/:/g, "");

  return (
    <Card className="border-zinc-800 bg-zinc-950/40">
      <CardHeader>
        <CardTitle className="text-zinc-100">Movement (30 days)</CardTitle>
        <CardDescription>
          Units received vs issued per day. Hover points for totals
        </CardDescription>
      </CardHeader>
      <CardContent className="pt-0">
        <ChartContainer config={chartConfig} className="aspect-auto h-[280px] w-full">
          <AreaChart
            accessibilityLayer
            data={data}
            margin={{ left: 4, right: 8, top: 8, bottom: 0 }}
          >
            <defs>
              <linearGradient id={`fillStockIn-${chartId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-stockIn)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--color-stockIn)" stopOpacity={0.02} />
              </linearGradient>
              <linearGradient id={`fillStockOut-${chartId}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--color-stockOut)" stopOpacity={0.35} />
                <stop offset="95%" stopColor="var(--color-stockOut)" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-border/40" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval="preserveStartEnd"
              minTickGap={24}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              width={44}
              tickFormatter={(v) => (typeof v === "number" ? v.toLocaleString() : String(v))}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--border)", strokeWidth: 1, strokeDasharray: "4 4" }}
              content={<ChartTooltipContent indicator="line" />}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Area
              dataKey="stockIn"
              type="monotone"
              stroke="var(--color-stockIn)"
              strokeWidth={2}
              fill={`url(#fillStockIn-${chartId})`}
              fillOpacity={1}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
            <Area
              dataKey="stockOut"
              type="monotone"
              stroke="var(--color-stockOut)"
              strokeWidth={2}
              fill={`url(#fillStockOut-${chartId})`}
              fillOpacity={1}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
