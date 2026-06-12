import { publicProcedure, router } from "../trpc";

export const journeysRouter = router({
  topPaths: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const closedWonDeals = await prisma.deal.findMany({
      where: { stage: "closed_won" },
      include: {
        lead: {
          include: {
            touchPoints: {
              orderBy: { touchedAt: "asc" },
              include: { campaign: { include: { channel: true } } },
            },
          },
        },
      },
    });

    const pathMap = new Map<
      string,
      { count: number; totalValue: number; cycleDays: number[] }
    >();

    for (const deal of closedWonDeals) {
      const path = deal.lead.touchPoints
        .map((tp) => tp.campaign.channel.name)
        .join(" → ");
      const existing = pathMap.get(path) ?? { count: 0, totalValue: 0, cycleDays: [] };
      existing.count++;
      existing.totalValue += deal.value;
      if (deal.salesCycleDays) existing.cycleDays.push(deal.salesCycleDays);
      pathMap.set(path, existing);
    }

    const sorted = [...pathMap.entries()]
      .sort((a: [string, { count: number; totalValue: number; cycleDays: number[] }], b: [string, { count: number; totalValue: number; cycleDays: number[] }]) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([path, data]) => ({
        path,
        deals: data.count,
        totalValue: Math.round(data.totalValue),
        avgCycleDays:
          data.cycleDays.length > 0
            ? Math.round(data.cycleDays.reduce((a, b) => a + b, 0) / data.cycleDays.length)
            : 0,
      }));

    return sorted;
  }),

  stageInfluence: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const channels = await prisma.channel.findMany();
    const touchPoints = await prisma.touchPoint.findMany({
      include: {
        campaign: { include: { channel: true } },
        lead: { include: { deals: true } },
      },
    });

    const result: Record<string, Record<string, number>> = {};

    for (const ch of channels) {
      result[ch.name] = {
        awareness: 0,
        consideration: 0,
        decision: 0,
      };
    }

    for (const tp of touchPoints) {
      const chName = tp.campaign.channel.name;
      if (result[chName]) {
        result[chName][tp.stage] = (result[chName][tp.stage] ?? 0) + 1;
      }
    }

    return Object.entries(result).map(([channel, stages]) => ({
      channel,
      ...stages,
    }));
  }),

  stats: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const closedWonDeals = await prisma.deal.findMany({
      where: { stage: "closed_won" },
      include: {
        lead: {
          include: {
            touchPoints: {
              include: { campaign: { include: { channel: true } } },
            },
          },
        },
      },
    });

    const totalDeals = closedWonDeals.length;
    let multiChannelDeals = 0;
    const firstTouchCounts: Record<string, number> = {};
    const lastTouchCounts: Record<string, number> = {};
    const tpCounts: number[] = [];

    for (const deal of closedWonDeals) {
      const tps = deal.lead.touchPoints.sort(
        (a, b) => a.touchedAt.getTime() - b.touchedAt.getTime()
      );
      tpCounts.push(tps.length);

      const channels = new Set(tps.map((tp) => tp.campaign.channel.name));
      if (channels.size > 1) multiChannelDeals++;

      if (tps.length > 0) {
        const first = tps[0].campaign.channel.name;
        const last = tps[tps.length - 1].campaign.channel.name;
        firstTouchCounts[first] = (firstTouchCounts[first] ?? 0) + 1;
        lastTouchCounts[last] = (lastTouchCounts[last] ?? 0) + 1;
      }
    }

    const topFirst = Object.entries(firstTouchCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
    const topLast = Object.entries(lastTouchCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
    const avgTps =
      tpCounts.length > 0
        ? Math.round((tpCounts.reduce((a, b) => a + b, 0) / tpCounts.length) * 10) / 10
        : 0;

    return {
      avgTouchpointsToClose: avgTps,
      pctMultiChannel: totalDeals > 0 ? Math.round((multiChannelDeals / totalDeals) * 100) : 0,
      topFirstTouchChannel: topFirst,
      topClosingChannel: topLast,
    };
  }),
});
