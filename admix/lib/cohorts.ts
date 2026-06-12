import { prisma } from "./prisma";
import { startOfMonth, addMonths, differenceInMonths } from "date-fns";

export async function computeCohortRoas() {
  const channels = await prisma.channel.findMany({
    include: { campaigns: true },
  });

  const now = new Date();

  for (const channel of channels) {
    const campaignIds = channel.campaigns.map((c) => c.id);
    if (campaignIds.length === 0) continue;

    // Get all distinct cohort months from ad spend
    const spendData = await prisma.adSpend.findMany({
      where: { campaignId: { in: campaignIds } },
      orderBy: { date: "asc" },
    });

    const cohortMonthsSet = new Set(
      spendData.map((s) => startOfMonth(s.date).toISOString())
    );

    for (const cohortMonthStr of Array.from(cohortMonthsSet)) {
      const cohortMonth = new Date(cohortMonthStr);
      const cohortMonthEnd = addMonths(cohortMonth, 1);

      // Total spend in that month for this channel
      const cohortSpend = spendData
        .filter((s) => {
          const d = startOfMonth(s.date);
          return d.getTime() === cohortMonth.getTime();
        })
        .reduce((sum, s) => sum + s.spend, 0);

      if (cohortSpend === 0) continue;

      // Find leads whose first touch was in this cohort month on this channel
      const leads = await prisma.lead.findMany({
        where: {
          firstTouchCampaignId: { in: campaignIds },
          createdAt: { gte: cohortMonth, lt: cohortMonthEnd },
        },
        include: { deals: { include: { attributions: true } } },
      });

      const milestones = [1, 3, 6, 12, 18];
      const roasByMonth: Record<number, number | null> = {};

      for (const m of milestones) {
        const cutoff = addMonths(cohortMonth, m);
        if (cutoff > now) {
          // Project using sqrt diminishing returns
          const latestAvailable = milestones
            .filter((x) => x < m && addMonths(cohortMonth, x) <= now)
            .pop();
          if (!latestAvailable) {
            roasByMonth[m] = null;
          } else {
            const knownRoas = roasByMonth[latestAvailable];
            if (knownRoas == null) {
              roasByMonth[m] = null;
            } else {
              const growthFactor = Math.sqrt(m / latestAvailable);
              roasByMonth[m] = knownRoas * growthFactor;
            }
          }
          continue;
        }

        let cumulativeRevenue = 0;
        for (const lead of leads) {
          for (const deal of lead.deals) {
            if (!deal.closedAt || deal.closedAt > cutoff) continue;
            for (const attr of deal.attributions) {
              if (
                attr.model === "linear" &&
                campaignIds.includes(attr.campaignId)
              ) {
                cumulativeRevenue += attr.attributedRevenue;
              }
            }
          }
        }

        roasByMonth[m] = cohortSpend > 0 ? cumulativeRevenue / cohortSpend : 0;
      }

      // Upsert one CohortEntry per campaign (use first campaign as representative)
      const repCampaignId = campaignIds[0];
      await prisma.cohortEntry.upsert({
        where: {
          campaignId_cohortMonth: {
            campaignId: repCampaignId,
            cohortMonth,
          },
        },
        create: {
          campaignId: repCampaignId,
          cohortMonth,
          month1Roas: roasByMonth[1],
          month3Roas: roasByMonth[3],
          month6Roas: roasByMonth[6],
          month12Roas: roasByMonth[12],
          month18Roas: roasByMonth[18],
        },
        update: {
          month1Roas: roasByMonth[1],
          month3Roas: roasByMonth[3],
          month6Roas: roasByMonth[6],
          month12Roas: roasByMonth[12],
          month18Roas: roasByMonth[18],
        },
      });
    }
  }
}
