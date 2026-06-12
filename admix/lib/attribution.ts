import { prisma } from "./prisma";

export type AttributionModelType =
  | "last_click"
  | "first_click"
  | "linear"
  | "time_decay"
  | "data_driven";

interface TouchPointData {
  id: string;
  campaignId: string;
  touchedAt: Date;
  stage: "awareness" | "consideration" | "decision";
}

function computeCredits(
  touchPoints: TouchPointData[],
  model: AttributionModelType
): Map<string, number> {
  const credits = new Map<string, number>();
  if (touchPoints.length === 0) return credits;

  const sorted = [...touchPoints].sort(
    (a, b) => a.touchedAt.getTime() - b.touchedAt.getTime()
  );

  if (model === "last_click") {
    const last = sorted[sorted.length - 1];
    credits.set(last.campaignId, 1.0);
  } else if (model === "first_click") {
    credits.set(sorted[0].campaignId, 1.0);
  } else if (model === "linear") {
    const weight = 1 / sorted.length;
    for (const tp of sorted) {
      credits.set(tp.campaignId, (credits.get(tp.campaignId) ?? 0) + weight);
    }
  } else if (model === "time_decay") {
    const lastTime = sorted[sorted.length - 1].touchedAt.getTime();
    const halfLifeMs = 7 * 24 * 60 * 60 * 1000;
    const rawWeights = sorted.map((tp) => {
      const daysAgo = (lastTime - tp.touchedAt.getTime()) / halfLifeMs;
      return Math.pow(0.5, daysAgo);
    });
    const total = rawWeights.reduce((a, b) => a + b, 0);
    sorted.forEach((tp, i) => {
      credits.set(
        tp.campaignId,
        (credits.get(tp.campaignId) ?? 0) + rawWeights[i] / total
      );
    });
  } else if (model === "data_driven") {
    const stageWeights: Record<string, number> = {
      awareness: 0.2,
      consideration: 0.35,
      decision: 0.45,
    };
    const rawWeights = sorted.map((tp) => stageWeights[tp.stage] ?? 0.2);
    const total = rawWeights.reduce((a, b) => a + b, 0);
    sorted.forEach((tp, i) => {
      credits.set(
        tp.campaignId,
        (credits.get(tp.campaignId) ?? 0) + rawWeights[i] / total
      );
    });
  }

  return credits;
}

export async function computeAttributionForDeal(
  dealId: string,
  model: AttributionModelType
) {
  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    include: {
      lead: {
        include: {
          touchPoints: {
            orderBy: { touchedAt: "asc" },
          },
        },
      },
    },
  });

  if (!deal) return;

  const touchPoints = deal.lead.touchPoints.map((tp) => ({
    id: tp.id,
    campaignId: tp.campaignId,
    touchedAt: tp.touchedAt,
    stage: tp.stage as "awareness" | "consideration" | "decision",
  }));

  const credits = computeCredits(touchPoints, model);

  for (const [campaignId, creditPct] of Array.from(credits.entries())) {
    await prisma.attribution.upsert({
      where: { dealId_campaignId_model: { dealId, campaignId, model } },
      create: {
        dealId,
        campaignId,
        model,
        creditPct,
        attributedRevenue: deal.value * creditPct,
      },
      update: {
        creditPct,
        attributedRevenue: deal.value * creditPct,
      },
    });
  }
}

export async function computeAllAttributions() {
  const deals = await prisma.deal.findMany({ select: { id: true } });
  const models: AttributionModelType[] = [
    "last_click",
    "first_click",
    "linear",
    "time_decay",
    "data_driven",
  ];

  for (const deal of deals) {
    for (const model of models) {
      await computeAttributionForDeal(deal.id, model);
    }
  }
}
