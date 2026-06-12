import { publicProcedure, router } from "../trpc";

export const efficiencyRouter = router({
  scorecard: publicProcedure.query(async ({ ctx }) => {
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

      const seenDeals = new Map<string, (typeof ch.campaigns)[0]["touchPoints"][0]["lead"]["deals"][0]>();
      ch.campaigns.forEach((c) =>
        c.touchPoints.forEach((tp) =>
          tp.lead.deals.forEach((d) => {
            if (!seenDeals.has(d.id)) seenDeals.set(d.id, d);
          })
        )
      );

      const deals = Array.from(seenDeals.values());
      const mqlDeals = deals.filter((d) => d.stage !== "closed_lost");
      const sqlDeals = deals.filter((d) =>
        ["sql", "opportunity", "closed_won"].includes(d.stage)
      );
      const wonDeals = deals.filter((d) => d.stage === "closed_won");

      const costPerMql = mqlDeals.length > 0 ? spend / mqlDeals.length : 0;
      const costPerSql = sqlDeals.length > 0 ? spend / sqlDeals.length : 0;
      const winRate =
        sqlDeals.length > 0 ? wonDeals.length / sqlDeals.length : 0;
      const avgDealSize =
        wonDeals.length > 0
          ? wonDeals.reduce((s, d) => s + d.value, 0) / wonDeals.length
          : 0;
      const cycleDays = wonDeals
        .filter((d) => d.salesCycleDays != null)
        .map((d) => d.salesCycleDays!);
      const avgCycleDays =
        cycleDays.length > 0
          ? Math.round(cycleDays.reduce((a, b) => a + b, 0) / cycleDays.length)
          : 0;

      const ltv = avgDealSize * 3;
      const cac = mqlDeals.length > 0 ? spend / mqlDeals.length : 0;
      const ltvCac = cac > 0 ? ltv / cac : 0;

      // Composite score /8: 1 point each for being in top half on
      // winRate, dealSize, ltvCac; 1 for costPerMql, costPerSql (lower=better)
      // simplified: score based on winRate
      const compositeScore = Math.min(
        8,
        Math.round(
          (winRate > 0.28 ? 2 : winRate > 0.15 ? 1 : 0) +
            (ltvCac > 3 ? 2 : ltvCac > 1 ? 1 : 0) +
            (avgDealSize > 20000 ? 2 : avgDealSize > 10000 ? 1 : 0) +
            (avgCycleDays < 60 ? 2 : avgCycleDays < 90 ? 1 : 0)
        )
      );

      return {
        id: ch.id,
        name: ch.name,
        platform: ch.platform,
        spend: Math.round(spend),
        costPerMql: Math.round(costPerMql),
        costPerSql: Math.round(costPerSql),
        winRate: Math.round(winRate * 1000) / 10,
        avgDealSize: Math.round(avgDealSize),
        ltvCac: Math.round(ltvCac * 10) / 10,
        avgCycleDays,
        compositeScore,
      };
    });
  }),
});
