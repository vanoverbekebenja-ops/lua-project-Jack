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
  Legend,
  ResponsiveContainer,
} from "recharts";

export default function JourneysPage() {
  const { data: paths, isLoading: pathsLoading } = trpc.journeys.topPaths.useQuery();
  const { data: influence } = trpc.journeys.stageInfluence.useQuery();
  const { data: stats } = trpc.journeys.stats.useQuery();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Deal Journeys</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Multi-touch path analysis · closed-won deals</p>
      </div>

      {/* Stats row */}
      {stats && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            { label: "Avg Touchpoints to Close", value: stats.avgTouchpointsToClose },
            { label: "Multi-channel Deals", value: `${stats.pctMultiChannel}%` },
            { label: "Top First-Touch", value: stats.topFirstTouchChannel },
            { label: "Top Closing Channel", value: stats.topClosingChannel },
          ].map((s) => (
            <Card key={s.label}>
              <p className="text-xs text-zinc-500 uppercase tracking-wide">{s.label}</p>
              <p className="text-2xl font-bold text-white mt-1">{s.value}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Stage influence chart */}
      <Card>
        <CardTitle className="mb-4">Campaign Influence by Stage</CardTitle>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={influence ?? []} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <XAxis dataKey="channel" tick={{ fill: "#71717a", fontSize: 12 }} />
            <YAxis tick={{ fill: "#71717a", fontSize: 12 }} />
            <Tooltip
              contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 6 }}
            />
            <Legend wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }} />
            <Bar dataKey="awareness" stackId="a" fill="#6366f1" />
            <Bar dataKey="consideration" stackId="a" fill="#3b82f6" />
            <Bar dataKey="decision" stackId="a" fill="#10b981" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* Top paths table */}
      <div>
        <h2 className="text-sm font-semibold text-zinc-300 mb-3 uppercase tracking-wide">Top 10 Conversion Paths</h2>
        <Card className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Path</Th>
                <Th>Deals</Th>
                <Th>Total Value</Th>
                <Th>Avg Cycle</Th>
              </tr>
            </Thead>
            <Tbody>
              {pathsLoading ? (
                <Tr><Td className="py-8 text-center text-zinc-500" colSpan={4}>Loading…</Td></Tr>
              ) : (
                paths?.map((p, i) => (
                  <Tr key={i}>
                    <Td className="font-mono text-xs text-zinc-300 max-w-xs truncate">{p.path || "(direct)"}</Td>
                    <Td>{p.deals}</Td>
                    <Td>{fmt(p.totalValue, "currency")}</Td>
                    <Td>{p.avgCycleDays}d</Td>
                  </Tr>
                ))
              )}
            </Tbody>
          </Table>
        </Card>
      </div>
    </div>
  );
}
