"use client";

import { trpc } from "@/lib/trpc";
import { Card, CardTitle } from "@/components/ui/card";
import { Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/table";
import { fmt } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  ZAxis,
  Cell,
} from "recharts";

const COLORS = ["#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444"];

export default function EfficiencyPage() {
  const { data: rows, isLoading } = trpc.efficiency.scorecard.useQuery();

  const ltvCacData = rows?.map((r) => ({ name: r.name, ltvCac: r.ltvCac }));
  const bubbleData = rows?.map((r, i) => ({
    x: r.winRate,
    y: r.avgDealSize,
    z: Math.max(r.spend, 1),
    name: r.name,
    color: COLORS[i % COLORS.length],
  }));

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Channel Efficiency Scorecard</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Cost efficiency, deal quality, and composite ranking</p>
      </div>

      {/* Scorecard table */}
      <Card className="p-0">
        <Table>
          <Thead>
            <tr>
              <Th>Channel</Th>
              <Th>Spend</Th>
              <Th>Cost/MQL</Th>
              <Th>Cost/SQL</Th>
              <Th>Win Rate</Th>
              <Th>Avg Deal</Th>
              <Th>LTV:CAC</Th>
              <Th>Avg Cycle</Th>
              <Th>Score /8</Th>
            </tr>
          </Thead>
          <Tbody>
            {isLoading ? (
              <Tr><Td className="py-8 text-center text-zinc-500" colSpan={9}>Loading…</Td></Tr>
            ) : (
              rows
                ?.slice()
                .sort((a, b) => b.compositeScore - a.compositeScore)
                .map((r) => (
                  <Tr key={r.id}>
                    <Td className="font-medium text-white">{r.name}</Td>
                    <Td>{fmt(r.spend, "currency")}</Td>
                    <Td>{fmt(r.costPerMql, "currency")}</Td>
                    <Td>{fmt(r.costPerSql, "currency")}</Td>
                    <Td>{fmt(r.winRate, "percent")}</Td>
                    <Td>{fmt(r.avgDealSize, "currency")}</Td>
                    <Td>{r.ltvCac}x</Td>
                    <Td>{r.avgCycleDays}d</Td>
                    <Td>
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 rounded-full bg-zinc-800 w-16">
                          <div
                            className="h-1.5 rounded-full bg-indigo-500"
                            style={{ width: `${(r.compositeScore / 8) * 100}%` }}
                          />
                        </div>
                        <span className="tabular-nums text-zinc-300">{r.compositeScore}</span>
                      </div>
                    </Td>
                  </Tr>
                ))
            )}
          </Tbody>
        </Table>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* LTV:CAC Bar */}
        <Card>
          <CardTitle className="mb-4">LTV:CAC Ratio</CardTitle>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={ltvCacData ?? []} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <XAxis dataKey="name" tick={{ fill: "#71717a", fontSize: 12 }} />
              <YAxis tick={{ fill: "#71717a", fontSize: 12 }} tickFormatter={(v) => `${v}x`} />
              <Tooltip
                formatter={(v: unknown) => typeof v === "number" ? `${v}x` : "—"}
                contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 6 }}
              />
              <Bar dataKey="ltvCac" fill="#8b5cf6" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Bubble: Win Rate vs Deal Size */}
        <Card>
          <CardTitle className="mb-4">Win Rate vs Avg Deal Size (bubble = spend)</CardTitle>
          <ResponsiveContainer width="100%" height={220}>
            <ScatterChart margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <XAxis
                dataKey="x"
                name="Win Rate"
                type="number"
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: "#71717a", fontSize: 12 }}
              />
              <YAxis
                dataKey="y"
                name="Avg Deal Size"
                type="number"
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                tick={{ fill: "#71717a", fontSize: 12 }}
              />
              <ZAxis dataKey="z" range={[40, 400]} />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 6 }}
                formatter={(v: unknown, name: unknown) => {
                  const n = typeof v === "number" ? v : 0;
                  if (name === "Win Rate") return `${n}%`;
                  if (name === "Avg Deal Size") return fmt(n, "currency");
                  return fmt(n, "currency");
                }}
              />
              <Scatter data={bubbleData ?? []}>
                {bubbleData?.map((entry, index) => (
                  <Cell key={index} fill={entry.color} fillOpacity={0.8} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}
