import { publicProcedure, router } from "../trpc";

export const cohortsRouter = router({
  roasLines: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const channels = await prisma.channel.findMany({
      include: {
        campaigns: {
          include: { cohortEntries: true },
        },
      },
    });

    return channels.map((ch) => {
      const entries = ch.campaigns.flatMap((c) => c.cohortEntries);

      const byMonth: Record<number, number[]> = { 1: [], 3: [], 6: [], 12: [], 18: [] };
      for (const e of entries) {
        if (e.month1Roas != null) byMonth[1].push(e.month1Roas);
        if (e.month3Roas != null) byMonth[3].push(e.month3Roas);
        if (e.month6Roas != null) byMonth[6].push(e.month6Roas);
        if (e.month12Roas != null) byMonth[12].push(e.month12Roas);
        if (e.month18Roas != null) byMonth[18].push(e.month18Roas);
      }

      const avg = (arr: number[]) =>
        arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

      return {
        channel: ch.name,
        platform: ch.platform,
        m1: avg(byMonth[1]),
        m3: avg(byMonth[3]),
        m6: avg(byMonth[6]),
        m12: avg(byMonth[12]),
        m18: avg(byMonth[18]),
      };
    });
  }),

  cohortTable: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;

    const entries = await prisma.cohortEntry.findMany({
      include: { campaign: { include: { channel: true } } },
      orderBy: { cohortMonth: "desc" },
    });

    return entries.map((e) => ({
      id: e.id,
      channel: e.campaign.channel.name,
      platform: e.campaign.channel.platform,
      cohortMonth: e.cohortMonth.toISOString().slice(0, 7),
      m1: e.month1Roas,
      m3: e.month3Roas,
      m6: e.month6Roas,
      m12: e.month12Roas,
      m18: e.month18Roas,
      status:
        e.month12Roas != null
          ? "mature"
          : e.month6Roas != null
          ? "growing"
          : "early",
    }));
  }),
});
