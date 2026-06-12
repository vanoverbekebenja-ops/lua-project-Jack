"use client";

import { trpc } from "@/lib/trpc";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/table";
import { fmt } from "@/lib/utils";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const STAGE_COLORS: Record<string, string> = {
  mql: "#6366f1",
  sql: "#3b82f6",
  opportunity: "#06b6d4",
  closed_won: "#10b981",
};

export default function PipelinePage() {
  const { data: channels, isLoading } = trpc.pipeline.funnelByChannel.useQuery();

  const funnelData = channels?.map((ch) => ({
    name: ch.name,
    MQL: ch.mql,
    SQL: ch.sql,
    Opportunity: ch.opportunity,
    "Closed Won": ch.closed_won,
  }));

  const cycleData = channels?.map((ch) => ({
    name: ch.name,
    days: ch.avgCycleDays,
  }));

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Pipeline Attribution</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Funnel conversion per channel</p>
      </div>

      {/* Funnel Bar Chart */}
      <Card>
        <CardTitle className="mb-4">Funnel by Channel</CardTitle>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={funnelData ?? []} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <XAxis dataKey="name" tick={{ fill: "#71717a", fontSize: 12 }} />
            <YAxis tick={{ fill: "#71717a", fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 6 }}
              labelStyle={{ color: "#fff" }}
            />
            <Legend wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }} />
            <Bar dataKey="MQL" fill="#6366f1" radius={[2, 2, 0, 0]} />
            <Bar dataKey="SQL" fill="#3b82f6" radius={[2, 2, 0, 0]} />
            <Bar dataKey="Opportunity" fill="#06b6d4" radius={[2, 2, 0, 0]} />
            <Bar dataKey="Closed Won" fill="#10b981" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Avg Sales Cycle */}
      <Card>
        <CardTitle className="mb-4">Avg Sales Cycle (days)</CardTitle>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart
            layout="vertical"
            data={cycleData ?? []}
            margin={{ top: 4, right: 24, left: 60, bottom: 0 }}
          >
            <XAxis type="number" tick={{ fill: "#71717a", fontSize: 12 }} />
            <YAxis dataKey="name" type="category" tick={{ fill: "#71717a", fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 6 }}
            />
            <Bar dataKey="days" fill="#8b5cf6" radius={[0, 2, 2, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Details Table */}
      <Card className="p-0">
        <Table>
          <Thead>
            <tr>
              <Th>Channel</Th>
              <Th>Spend</Th>
              <Th>MQL</Th>
              <Th>SQL</Th>
              <Th>Opp</Th>
              <Th>Won</Th>
              <Th>Cost/SQL</Th>
              <Th>Avg Cycle</Th>
              <Th>Win Rate</Th>
            </tr>
          </Thead>
          <Tbody>
            {isLoading ? (
              <Tr><Td className="py-8 text-center text-zinc-500" colSpan={9}>Loading…</Td></Tr>
            ) : (
              channels?.map((ch) => (
                <Tr key={ch.id}>
                  <Td className="font-medium text-white">{ch.name}</Td>
                  <Td>{fmt(ch.spend, "currency")}</Td>
                  <Td>{ch.mql}</Td>
                  <Td>{ch.sql}</Td>
                  <Td>{ch.opportunity}</Td>
                  <Td>{ch.closed_won}</Td>
                  <Td>{fmt(ch.costPerSql, "currency")}</Td>
                  <Td>{ch.avgCycleDays}d</Td>
                  <Td>
                    <Badge variant={ch.winRate >= 28 ? "green" : ch.winRate >= 15 ? "amber" : "red"}>
                      {fmt(ch.winRate, "percent")}
                    </Badge>
                  </Td>
                </Tr>
              ))
            )}
          </Tbody>
        </Table>
      </Card>
    </div>
  );
}
