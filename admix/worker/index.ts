import { Worker, Queue } from "bullmq";
import { syncHubspot } from "../lib/integrations/hubspot";
import { syncGoogleAds } from "../lib/integrations/google-ads";
import { syncMeta } from "../lib/integrations/meta";

const connection = {
  host: process.env.REDIS_HOST ?? "localhost",
  port: parseInt(process.env.REDIS_PORT ?? "6379"),
};

// Queues
export const hubspotQueue = new Queue("hubspot-sync", { connection });
export const googleAdsQueue = new Queue("google-ads-sync", { connection });
export const metaQueue = new Queue("meta-sync", { connection });

// Workers
new Worker(
  "hubspot-sync",
  async (job) => {
    const { accessToken } = job.data;
    await syncHubspot(accessToken);
  },
  { connection }
);

new Worker(
  "google-ads-sync",
  async (job) => {
    const { customerId, developerToken, accessToken } = job.data;
    await syncGoogleAds(customerId, developerToken, accessToken);
  },
  { connection }
);

new Worker(
  "meta-sync",
  async (job) => {
    const { adAccountId, accessToken } = job.data;
    await syncMeta(adAccountId, accessToken);
  },
  { connection }
);

// Schedule recurring syncs every 6 hours
async function scheduleRecurring() {
  await hubspotQueue.add(
    "scheduled-sync",
    { accessToken: process.env.HUBSPOT_ACCESS_TOKEN },
    { repeat: { every: 6 * 60 * 60 * 1000 } }
  );
  await googleAdsQueue.add(
    "scheduled-sync",
    {
      customerId: process.env.GOOGLE_ADS_CUSTOMER_ID,
      developerToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN,
      accessToken: process.env.GOOGLE_ADS_ACCESS_TOKEN,
    },
    { repeat: { every: 6 * 60 * 60 * 1000 } }
  );
  await metaQueue.add(
    "scheduled-sync",
    {
      adAccountId: process.env.META_AD_ACCOUNT_ID,
      accessToken: process.env.META_ACCESS_TOKEN,
    },
    { repeat: { every: 6 * 60 * 60 * 1000 } }
  );
}

scheduleRecurring().then(() => {
  console.log("AdMix worker running. Syncs scheduled every 6 hours.");
});
