import { prisma } from "../prisma";

export async function syncGoogleAds(
  customerId: string,
  developerToken: string,
  accessToken: string
) {
  const query = `
    SELECT
      campaign.id,
      campaign.name,
      campaign.status,
      segments.date,
      metrics.cost_micros,
      metrics.impressions,
      metrics.clicks
    FROM campaign
    WHERE segments.date DURING LAST_90_DAYS
  `;

  const res = await fetch(
    `https://googleads.googleapis.com/v17/customers/${customerId}/googleAds:search`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "developer-token": developerToken,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
    }
  );

  if (!res.ok) throw new Error(`Google Ads API error: ${await res.text()}`);
  const data = await res.json();

  const channel = await prisma.channel.upsert({
    where: { id: "google" },
    create: { id: "google", name: "Google Ads", platform: "google" },
    update: {},
  });

  for (const row of data.results ?? []) {
    const externalId = String(row.campaign.id);
    const campaign = await prisma.campaign.upsert({
      where: { channelId_externalId: { channelId: channel.id, externalId } },
      create: {
        channelId: channel.id,
        externalId,
        name: row.campaign.name,
        status: row.campaign.status?.toLowerCase() ?? "active",
      },
      update: { name: row.campaign.name },
    });

    const date = new Date(row.segments.date);
    const spend = (row.metrics.cost_micros ?? 0) / 1_000_000;

    await prisma.adSpend.upsert({
      where: { campaignId_date: { campaignId: campaign.id, date } },
      create: {
        campaignId: campaign.id,
        date,
        spend,
        impressions: row.metrics.impressions ?? 0,
        clicks: row.metrics.clicks ?? 0,
      },
      update: {
        spend,
        impressions: row.metrics.impressions ?? 0,
        clicks: row.metrics.clicks ?? 0,
      },
    });
  }
}
