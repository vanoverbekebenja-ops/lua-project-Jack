import { PrismaClient, Platform, Stage, DealStage, AttributionModel } from "@prisma/client";
import { subMonths, addDays, startOfMonth } from "date-fns";

const prisma = new PrismaClient();

function rand(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randDate(start: Date, end: Date) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

const now = new Date("2026-06-12");
const sixMonthsAgo = subMonths(now, 6);

async function main() {
  console.log("Seeding AdMix database…");

  // Channels
  const channelDefs = [
    { id: "ch_google", name: "Google Ads", platform: Platform.google },
    { id: "ch_meta", name: "Meta", platform: Platform.meta },
    { id: "ch_linkedin", name: "LinkedIn", platform: Platform.linkedin },
    { id: "ch_tiktok", name: "TikTok", platform: Platform.tiktok },
    { id: "ch_email", name: "Email / Nurture", platform: Platform.other },
  ];

  const channels = await Promise.all(
    channelDefs.map((c) =>
      prisma.channel.upsert({
        where: { id: c.id },
        create: c,
        update: c,
      })
    )
  );

  // Campaigns (2–3 per channel)
  const campaignDefs = channels.flatMap((ch, ci) =>
    Array.from({ length: ci === 2 ? 3 : 2 }, (_, i) => ({
      id: `camp_${ch.id}_${i}`,
      channelId: ch.id,
      externalId: `ext_${ch.id}_${i}`,
      name: `${ch.name} Campaign ${i + 1}`,
      status: i === 0 ? "active" : "active",
      dailyBudget: randFloat(50, 500),
    }))
  );

  const campaigns = await Promise.all(
    campaignDefs.map((c) =>
      prisma.campaign.upsert({
        where: { channelId_externalId: { channelId: c.channelId, externalId: c.externalId } },
        create: c,
        update: { name: c.name, status: c.status, dailyBudget: c.dailyBudget },
      })
    )
  );

  // Ad Spend — daily records for 6 months
  console.log("Seeding ad spend…");
  const spendByChannel: Record<string, number> = {
    ch_google: 2000,
    ch_meta: 1400,
    ch_linkedin: 1800,
    ch_tiktok: 800,
    ch_email: 200,
  };

  for (const camp of campaigns) {
    const channel = channels.find((c) => c.id === camp.channelId)!;
    const dailyBase = spendByChannel[channel.id] / 30;

    let d = new Date(sixMonthsAgo);
    while (d <= now) {
      const spend = dailyBase * randFloat(0.6, 1.4);
      await prisma.adSpend.upsert({
        where: { campaignId_date: { campaignId: camp.id, date: new Date(d.toDateString()) } },
        create: {
          campaignId: camp.id,
          date: new Date(d.toDateString()),
          spend: Math.round(spend * 100) / 100,
          impressions: rand(500, 5000),
          clicks: rand(20, 300),
        },
        update: {},
      });
      d = addDays(d, 1);
    }
  }

  // Leads (1200)
  console.log("Seeding leads…");
  const utmSources = ["google", "facebook", "linkedin", "tiktok", "email"];
  const leadIds: string[] = [];

  for (let i = 0; i < 1200; i++) {
    const camp = pick(campaigns);
    const channel = channels.find((c) => c.id === camp.channelId)!;
    const createdAt = randDate(sixMonthsAgo, now);

    const lead = await prisma.lead.upsert({
      where: { email: `lead${i}@b2bcompany${i % 200}.com` },
      create: {
        email: `lead${i}@b2bcompany${i % 200}.com`,
        createdAt,
        firstTouchCampaignId: camp.id,
        utmSource: channel.platform,
        utmCampaign: camp.name,
        hubspotContactId: `hs_${i}`,
      },
      update: {},
    });
    leadIds.push(lead.id);
  }

  // TouchPoints (800)
  console.log("Seeding touchpoints…");
  const stages: Stage[] = ["awareness", "consideration", "decision"];
  for (let i = 0; i < 800; i++) {
    const leadId = leadIds[rand(0, leadIds.length - 1)];
    const camp = pick(campaigns);
    const touchedAt = randDate(sixMonthsAgo, now);

    await prisma.touchPoint.create({
      data: {
        leadId,
        campaignId: camp.id,
        touchedAt,
        stage: pick(stages),
        weight: randFloat(0.5, 1.5),
      },
    });
  }

  // Deals (150)
  console.log("Seeding deals…");
  const dealStages: DealStage[] = [
    "mql", "mql", "mql",
    "sql", "sql",
    "opportunity", "opportunity",
    "closed_won", "closed_won", "closed_won",
    "closed_lost", "closed_lost",
  ];

  const cycleDaysByChannel: Record<string, [number, number]> = {
    ch_google: [30, 75],
    ch_meta: [40, 90],
    ch_linkedin: [60, 120],
    ch_tiktok: [25, 60],
    ch_email: [45, 100],
  };

  for (let i = 0; i < 150; i++) {
    const leadId = leadIds[rand(0, leadIds.length - 1)];
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: { deals: true },
    });
    if (!lead || lead.deals.length > 0) continue;

    const stage = pick(dealStages);
    const value = randFloat(8000, 120000);
    const createdAt = randDate(subMonths(now, 8), subMonths(now, 1));

    let closedAt: Date | null = null;
    let salesCycleDays: number | null = null;

    const camp = campaigns.find((c) => c.id === lead.firstTouchCampaignId);
    const channelId = camp?.channelId ?? "ch_google";
    const [minDays, maxDays] = cycleDaysByChannel[channelId] ?? [30, 90];

    if (stage === "closed_won" || stage === "closed_lost") {
      salesCycleDays = rand(minDays, maxDays);
      closedAt = addDays(createdAt, salesCycleDays);
      if (closedAt > now) closedAt = now;
    }

    await prisma.deal.create({
      data: {
        leadId,
        hubspotDealId: `hs_deal_${i}`,
        stage,
        value: Math.round(value),
        createdAt,
        closedAt,
        salesCycleDays,
      },
    });
  }

  // Attribution for all deals
  console.log("Computing attribution…");
  const allDeals = await prisma.deal.findMany({
    include: {
      lead: {
        include: {
          touchPoints: { orderBy: { touchedAt: "asc" } },
        },
      },
    },
  });

  const models: AttributionModel[] = [
    "last_click", "first_click", "linear", "time_decay", "data_driven",
  ];

  for (const deal of allDeals) {
    const tps = deal.lead.touchPoints;
    if (tps.length === 0) continue;

    for (const model of models) {
      const credits = new Map<string, number>();

      if (model === "last_click") {
        credits.set(tps[tps.length - 1].campaignId, 1.0);
      } else if (model === "first_click") {
        credits.set(tps[0].campaignId, 1.0);
      } else if (model === "linear") {
        const w = 1 / tps.length;
        tps.forEach((tp) => credits.set(tp.campaignId, (credits.get(tp.campaignId) ?? 0) + w));
      } else if (model === "time_decay") {
        const last = tps[tps.length - 1].touchedAt.getTime();
        const halfLife = 7 * 86400000;
        const weights = tps.map((tp) => Math.pow(0.5, (last - tp.touchedAt.getTime()) / halfLife));
        const total = weights.reduce((a, b) => a + b, 0);
        tps.forEach((tp, i) =>
          credits.set(tp.campaignId, (credits.get(tp.campaignId) ?? 0) + weights[i] / total)
        );
      } else {
        const stageW: Record<string, number> = { awareness: 0.2, consideration: 0.35, decision: 0.45 };
        const weights = tps.map((tp) => stageW[tp.stage] ?? 0.2);
        const total = weights.reduce((a, b) => a + b, 0);
        tps.forEach((tp, i) =>
          credits.set(tp.campaignId, (credits.get(tp.campaignId) ?? 0) + weights[i] / total)
        );
      }

      for (const [campaignId, creditPct] of Array.from(credits.entries())) {
        await prisma.attribution.upsert({
          where: { dealId_campaignId_model: { dealId: deal.id, campaignId, model } },
          create: { dealId: deal.id, campaignId, model, creditPct, attributedRevenue: deal.value * creditPct },
          update: { creditPct, attributedRevenue: deal.value * creditPct },
        });
      }
    }
  }

  // Cohort entries
  console.log("Building cohort entries…");
  for (const channel of channels) {
    const campIds = campaigns.filter((c) => c.channelId === channel.id).map((c) => c.id);
    for (let m = 0; m < 6; m++) {
      const cohortMonth = startOfMonth(subMonths(now, 5 - m));
      const baseRoas = randFloat(0.8, 1.5);
      const mature = m <= 3;
      await prisma.cohortEntry.upsert({
        where: { campaignId_cohortMonth: { campaignId: campIds[0], cohortMonth } },
        create: {
          campaignId: campIds[0],
          cohortMonth,
          month1Roas: baseRoas * 0.3,
          month3Roas: m >= 2 ? baseRoas * 0.7 : null,
          month6Roas: m >= 5 ? baseRoas * 1.0 : null,
          month12Roas: mature && m === 0 ? baseRoas * 1.6 : null,
          month18Roas: null,
        },
        update: {},
      });
    }
  }

  // IntegrationSync stubs
  for (const p of ["google", "meta", "linkedin", "other"] as const) {
    await prisma.integrationSync.upsert({
      where: { id: p },
      create: { id: p, platform: p, status: "idle" },
      update: {},
    });
  }

  console.log("Seed complete.");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
