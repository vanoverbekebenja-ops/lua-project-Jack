import { publicProcedure, router } from "../trpc";

export const pipelineRouter = router({
  funnelByChannel: publicProcedure.query(async ({ ctx }) => {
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

      const stages = { mql: 0, sql: 0, opportunity: 0, closed_won: 0, closed_lost: 0 };
      const seenDeals = new Set<string>();
      const cycleDays: number[] = [];

      ch.campaigns.forEach((c) =>
        c.touchPoints.forEach((tp) =>
          tp.lead.deals.forEach((d) => {
            if (!seenDeals.has(d.id)) {
              seenDeals.add(d.id);
              if (d.stage in stages) stages[d.stage as keyof typeof stages]++;
              if (d.salesCycleDays) cycleDays.push(d.salesCycleDays);
            }
          })
        )
      );

      const sqlTotal = stages.sql + stages.opportunity + stages.closed_won;
      const costPerSql = sqlTotal > 0 ? spend / sqlTotal : 0;
      const winRate =
        sqlTotal > 0 ? stages.closed_won / sqlTotal : 0;
      const avgCycle =
        cycleDays.length > 0
          ? Math.round(cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length)
          : 0;

      return {
        id: ch.id,
        name: ch.name,
        platform: ch.platform,
        spend,
        ...stages,
        costPerSql: Math.round(costPerSql),
        winRate: Math.round(winRate * 1000) / 10,
        avgCycleDays: avgCycle,
      };
    });
  }),
});
