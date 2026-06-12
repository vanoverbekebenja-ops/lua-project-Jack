import { prisma } from "../prisma";
import { computeAttributionForDeal } from "../attribution";

const BASE = "https://api.hubapi.com";

async function hubspotGet(accessToken: string, path: string, params?: Record<string, string>) {
  const url = new URL(`${BASE}${path}`);
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`HubSpot API error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function paginateAll(accessToken: string, path: string, params?: Record<string, string>) {
  const results: unknown[] = [];
  let after: string | undefined;
  do {
    const p: Record<string, string> = { ...params, limit: "100", ...(after ? { after } : {}) };
    const data = await hubspotGet(accessToken, path, p);
    results.push(...(data.results ?? []));
    after = data.paging?.next?.after;
  } while (after);
  return results;
}

export async function syncHubspot(accessToken: string) {
  await prisma.integrationSync.upsert({
    where: { id: "hubspot" },
    create: { id: "hubspot", platform: "other", status: "running" },
    update: { status: "running", errorMessage: null },
  });

  let recordsSynced = 0;

  try {
    const contacts = await paginateAll(accessToken, "/crm/v3/objects/contacts", {
      properties: "email,hs_analytics_first_url,hs_analytics_last_url,hs_analytics_source,hs_analytics_source_data_2",
    }) as Array<{ id: string; createdAt: string; properties: Record<string, string | null> }>;

    for (const contact of contacts) {
      const props = contact.properties ?? {};
      if (!props.email) continue;

      await prisma.lead.upsert({
        where: { email: props.email },
        create: {
          email: props.email,
          hubspotContactId: contact.id,
          utmSource: props.hs_analytics_source ?? null,
          utmCampaign: props.hs_analytics_source_data_2 ?? null,
          createdAt: new Date(contact.createdAt ?? Date.now()),
        },
        update: {
          hubspotContactId: contact.id,
          utmSource: props.hs_analytics_source ?? null,
          utmCampaign: props.hs_analytics_source_data_2 ?? null,
        },
      });
      recordsSynced++;
    }

    const deals = await paginateAll(accessToken, "/crm/v3/objects/deals", {
      properties: "dealstage,amount,createdate,closedate",
      associations: "contacts",
    }) as Array<{
      id: string;
      properties: Record<string, string | null>;
      associations?: { contacts?: { results: Array<{ id: string }> } };
    }>;

    const stageMap: Record<string, string> = {
      appointmentscheduled: "mql",
      qualifiedtobuy: "sql",
      presentationscheduled: "opportunity",
      contractsent: "opportunity",
      closedwon: "closed_won",
      closedlost: "closed_lost",
    };

    for (const deal of deals) {
      const props = deal.properties ?? {};
      const stage = (stageMap[props.dealstage ?? ""] ?? "mql") as "mql" | "sql" | "opportunity" | "closed_won" | "closed_lost";
      const value = parseFloat(props.amount ?? "0") || 0;
      const createdAt = new Date(props.createdate ?? Date.now());
      const closedAt = props.closedate ? new Date(props.closedate) : null;
      const salesCycleDays = closedAt
        ? Math.round((closedAt.getTime() - createdAt.getTime()) / 86400000)
        : null;

      const assocContacts = deal.associations?.contacts?.results ?? [];
      let leadId: string | null = null;
      for (const assoc of assocContacts) {
        const c = contacts.find((x) => x.id === assoc.id);
        const email = c?.properties?.email;
        if (!email) continue;
        const lead = await prisma.lead.findUnique({ where: { email } });
        if (lead) { leadId = lead.id; break; }
      }
      if (!leadId) continue;

      await prisma.deal.upsert({
        where: { hubspotDealId: deal.id },
        create: { leadId, hubspotDealId: deal.id, stage, value, createdAt, closedAt, salesCycleDays },
        update: { stage, value, closedAt, salesCycleDays },
      });
      recordsSynced++;
    }

    const allDeals = await prisma.deal.findMany({ select: { id: true } });
    for (const d of allDeals) {
      for (const model of ["last_click", "first_click", "linear", "time_decay", "data_driven"] as const) {
        await computeAttributionForDeal(d.id, model);
      }
    }

    await prisma.integrationSync.update({
      where: { id: "hubspot" },
      data: { status: "success", lastSyncAt: new Date(), recordsSynced, errorMessage: null },
    });
  } catch (err: unknown) {
    await prisma.integrationSync.update({
      where: { id: "hubspot" },
      data: { status: "error", errorMessage: String(err) },
    });
    throw err;
  }
}
