import { prisma } from "../prisma";

export async function syncMeta(adAccountId: string, accessToken: string) {
  const fields = "spend,impressions,clicks,date_start,campaign_id,campaign_name";
  const url = new URL(`https://graph.facebook.com/v19.0/act_${adAccountId}/insights`);
  url.searchParams.set("fields", fields);
  url.searchParams.set("level", "campaign");
  url.searchParams.set("date_preset", "last_90d");
  url.searchParams.set("access_token", accessToken);
  url.searchParams.set("limit", "500");

  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(`Meta API error: ${await res.text()}`);
  const data = await res.json();

  const channel = await prisma.channel.upsert({
    where: { id: "meta" },
    create: { id: "meta", name: "Meta", platform: "meta" },
    update: {},
  });

  for (const row of data.data ?? []) {
    const campaign = await prisma.campaign.upsert({
      where: {
        channelId_externalId: {
          channelId: channel.id,
          externalId: row.campaign_id,
        },
      },
      create: {
        channelId: channel.id,
        externalId: row.campaign_id,
        name: row.campaign_name,
      },
      update: { name: row.campaign_name },
    });

    const date = new Date(row.date_start);
    await prisma.adSpend.upsert({
      where: { campaignId_date: { campaignId: campaign.id, date } },
      create: {
        campaignId: campaign.id,
        date,
        spend: parseFloat(row.spend ?? "0"),
        impressions: parseInt(row.impressions ?? "0"),
        clicks: parseInt(row.clicks ?? "0"),
      },
      update: {
        spend: parseFloat(row.spend ?? "0"),
        impressions: parseInt(row.impressions ?? "0"),
        clicks: parseInt(row.clicks ?? "0"),
      },
    });
  }
}
