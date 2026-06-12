"use client";

import { trpc } from "@/lib/trpc";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Table, Thead, Tbody, Th, Td, Tr } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { fmt } from "@/lib/utils";

const PLATFORM_COLORS: Record<string, string> = {
  google: "text-blue-400",
  meta: "text-indigo-400",
  linkedin: "text-sky-400",
  tiktok: "text-pink-400",
  other: "text-zinc-400",
};

export default function DashboardPage() {
  const { data: kpis, isLoading: kpisLoading } = trpc.dashboard.kpis.useQuery();
  const { data: channels, isLoading: chLoading } = trpc.dashboard.channelPerformance.useQuery();

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Overview</h1>
        <p className="text-sm text-zinc-500 mt-0.5">B2B pipeline attribution · all time</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <Card>
          <CardTitle>Pipeline Influenced</CardTitle>
          <CardValue className="mt-1">
            {kpisLoading ? "—" : fmt(kpis!.totalPipelineInfluenced, "currency")}
          </CardValue>
          <p className="text-xs text-zinc-500 mt-1">SQL + Opportunity stages</p>
        </Card>
        <Card>
          <CardTitle>Avg Deal Cycle</CardTitle>
          <CardValue className="mt-1">
            {kpisLoading ? "—" : `${kpis!.avgDealCycle}d`}
          </CardValue>
          <p className="text-xs text-zinc-500 mt-1">closed-won deals</p>
        </Card>
        <Card>
          <CardTitle>Cost / SQL</CardTitle>
          <CardValue className="mt-1">
            {kpisLoading ? "—" : fmt(kpis!.costPerSql, "currency")}
          </CardValue>
          <p className="text-xs text-zinc-500 mt-1">blended across channels</p>
        </Card>
        <Card>
          <CardTitle>Blended Pipeline ROAS</CardTitle>
          <CardValue className="mt-1">
            {kpisLoading ? "—" : `${kpis!.blendedRoas}x`}
          </CardValue>
          <p className="text-xs text-zinc-500 mt-1">attributed rev / spend (12mo)</p>
        </Card>
      </div>

      {/* Channel Performance Table */}
      <div>
        <h2 className="text-sm font-semibold text-zinc-300 mb-3 uppercase tracking-wide">Channel Performance</h2>
        <Card className="p-0">
          <Table>
            <Thead>
              <tr>
                <Th>Channel</Th>
                <Th>Spend</Th>
                <Th>MQL</Th>
                <Th>SQL</Th>
                <Th>Opportunity</Th>
                <Th>Closed Won</Th>
                <Th>Cost / SQL</Th>
                <Th>Win Rate</Th>
              </tr>
            </Thead>
            <Tbody>
              {chLoading ? (
                <Tr>
                  <Td className="py-8 text-center text-zinc-500" colSpan={8}>Loading…</Td>
                </Tr>
              ) : (
                channels?.map((ch) => (
                  <Tr key={ch.id}>
                    <Td>
                      <span className={PLATFORM_COLORS[ch.platform] ?? "text-zinc-400"}>
                        {ch.name}
                      </span>
                    </Td>
                    <Td>{fmt(ch.spend, "currency")}</Td>
                    <Td>{fmt(ch.mql)}</Td>
                    <Td>{fmt(ch.sql)}</Td>
                    <Td>{fmt(ch.opportunity)}</Td>
                    <Td>{fmt(ch.closed_won)}</Td>
                    <Td>{fmt(ch.costPerSql, "currency")}</Td>
                    <Td>
                      <Badge
                        variant={
                          ch.winRate >= 28 ? "green" : ch.winRate >= 15 ? "amber" : "red"
                        }
                      >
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
    </div>
  );
}
