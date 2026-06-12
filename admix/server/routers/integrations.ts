import { publicProcedure, router } from "../trpc";

export const integrationsRouter = router({
  list: publicProcedure.query(async ({ ctx }) => {
    const { prisma } = ctx;
    const syncs = await prisma.integrationSync.findMany();

    const platforms = ["google", "meta", "linkedin", "other"] as const;
    const platformNames: Record<string, string> = {
      google: "Google Ads",
      meta: "Meta",
      linkedin: "LinkedIn",
      other: "HubSpot",
    };

    return platforms.map((p) => {
      const sync = syncs.find((s) => s.platform === p);
      return {
        platform: p,
        name: platformNames[p],
        status: sync?.status ?? "disconnected",
        lastSyncAt: sync?.lastSyncAt?.toISOString() ?? null,
        recordsSynced: sync?.recordsSynced ?? 0,
        errorMessage: sync?.errorMessage ?? null,
      };
    });
  }),
});
