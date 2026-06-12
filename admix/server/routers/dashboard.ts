import { publicProcedure, router } from "../trpc";
import { z } from "zod";

export const dashboardRouter = router({
  kpis: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const [totalDeals, closedWonDeals, sqlDeals, allSpend] = await Promise.all([
      prisma.deal.count(),
      prisma.deal.findMany({
        where: { stage: "closed_won" },
        include: { attributions: { where: { model: "linear" } } },
      }),
      prisma.deal.count({ where: { stage: { in: ["sql", "opportunity", "closed_won"] } } }),
      prisma.adSpend.aggregate({ _sum: { spend: true } }),
    ]);

    const totalAttributedRevenue = closedWonDeals.reduce((sum, d) => {
      return sum + d.attributions.reduce((s, a) => s + a.attributedRevenue, 0);
    }, 0);

    const totalSpend = allSpend._sum.spend ?? 0;
    const blendedRoas = totalSpend > 0 ? totalAttributedRevenue / totalSpend : 0;

    const cycleData = await prisma.deal.aggregate({
      where: { salesCycleDays: { not: null }, stage: "closed_won" },
      _avg: { salesCycleDays: true },
    });

    const totalPipelineValue = await prisma.deal.aggregate({
      where: { stage: { in: ["sql", "opportunity"] } },
      _sum: { value: true },
    });

    const totalSqlSpend = await prisma.adSpend.aggregate({ _sum: { spend: true } });
    const costPerSql = sqlDeals > 0 ? (totalSqlSpend._sum.spend ?? 0) / sqlDeals : 0;

    return {
      totalPipelineInfluenced: totalPipelineValue._sum.value ?? 0,
      avgDealCycle: Math.round(cycleData._avg.salesCycleDays ?? 0),
      costPerSql: Math.round(costPerSql),
      blendedRoas: Math.round(blendedRoas * 100) / 100,
      totalSpend,
      totalAttributedRevenue,
    };
  }),

  channelPerformance: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const channels = await prisma.channel.findMany({
      include: {
        campaigns: {
          include: {
            adSpends: true,
            touchPoints: {
              include: { lead: { include: { deals: true } } },
            },
          },
        },
      },
    });

    return channels.map((ch) => {
      const spend = ch.campaigns
        .flatMap((c) => c.adSpends)
        .reduce((s, a) => s + a.spend, 0);

      const dealsByStage = { mql: 0, sql: 0, opportunity: 0, closed_won: 0 };
      const seenDeals = new Set<string>();

      ch.campaigns.forEach((c) =>
        c.touchPoints.forEach((tp) =>
          tp.lead.deals.forEach((d) => {
            if (!seenDeals.has(d.id)) {
              seenDeals.add(d.id);
              if (d.stage in dealsByStage)
                dealsByStage[d.stage as keyof typeof dealsByStage]++;
            }
          })
        )
      );

      const costPerSql =
        dealsByStage.sql + dealsByStage.opportunity + dealsByStage.closed_won > 0
          ? spend / (dealsByStage.sql + dealsByStage.opportunity + dealsByStage.closed_won)
          : 0;

      const winRate =
        dealsByStage.sql + dealsByStage.opportunity + dealsByStage.closed_won > 0
          ? dealsByStage.closed_won /
            (dealsByStage.sql + dealsByStage.opportunity + dealsByStage.closed_won)
          : 0;

      return {
        id: ch.id,
        name: ch.name,
        platform: ch.platform,
        spend,
        ...dealsByStage,
        costPerSql: Math.round(costPerSql),
        winRate: Math.round(winRate * 1000) / 10,
      };
    });
  }),
});
