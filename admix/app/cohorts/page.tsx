"use client";

import { trpc } from "@/lib/trpc";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/table";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

const CHANNEL_COLORS = ["#6366f1", "#3b82f6", "#10b981", "#f59e0b", "#ef4444"];
const MONTHS = ["M1", "M3", "M6", "M12", "M18"];

export default function CohortsPage() {
  const { data: lines } = trpc.cohorts.roasLines.useQuery();
  const { data: table } = trpc.cohorts.cohortTable.useQuery();

  const chartData = MONTHS.map((m, idx) => {
    const key = m.toLowerCase().replace("m", "month") as "m1" | "m3" | "m6" | "m12" | "m18";
    const entry: Record<string, string | number | null> = { month: m };
    lines?.forEach((l) => {
      entry[l.channel] = l[key as keyof typeof l] as number | null;
    });
    return entry;
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Cohort ROAS</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Revenue accumulation by acquisition month</p>
      </div>

      <Card>
        <CardTitle className="mb-4">ROAS Accumulation Curve</CardTitle>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
            <XAxis dataKey="month" tick={{ fill: "#71717a", fontSize: 12 }} />
            <YAxis
              tick={{ fill: "#71717a", fontSize: 12 }}
              tickFormatter={(v) => `${v}x`}
            />
            <Tooltip
              formatter={(v: unknown) => typeof v === "number" ? `${v.toFixed(2)}x` : "—"}
              contentStyle={{ background: "#18181b", border: "1px solid #3f3f46", borderRadius: 6 }}
              labelStyle={{ color: "#fff" }}
            />
            <Legend wrapperStyle={{ fontSize: 12, color: "#a1a1aa" }} />
            {lines?.map((l, i) => (
              <Line
                key={l.channel}
                type="monotone"
                dataKey={l.channel}
                stroke={CHANNEL_COLORS[i % CHANNEL_COLORS.length]}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card className="p-0">
        <Table>
          <Thead>
            <tr>
              <Th>Channel</Th>
              <Th>Cohort Month</Th>
              <Th>M1 ROAS</Th>
              <Th>M3 ROAS</Th>
              <Th>M6 ROAS</Th>
              <Th>M12 ROAS</Th>
              <Th>Status</Th>
            </tr>
          </Thead>
          <Tbody>
            {table?.map((row) => (
              <Tr key={row.id}>
                <Td className="font-medium text-white">{row.channel}</Td>
                <Td className="tabular-nums">{row.cohortMonth}</Td>
                <Td className="tabular-nums">{row.m1 != null ? `${row.m1.toFixed(2)}x` : "—"}</Td>
                <Td className="tabular-nums">{row.m3 != null ? `${row.m3.toFixed(2)}x` : "—"}</Td>
                <Td className="tabular-nums">{row.m6 != null ? `${row.m6.toFixed(2)}x` : "—"}</Td>
                <Td className="tabular-nums">{row.m12 != null ? `${row.m12.toFixed(2)}x` : "—"}</Td>
                <Td>
                  <Badge
                    variant={
                      row.status === "mature" ? "green" : row.status === "growing" ? "amber" : "gray"
                    }
                  >
                    {row.status}
                  </Badge>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      </Card>
    </div>
  );
}
