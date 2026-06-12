"use client";

import { trpc } from "@/lib/trpc";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow } from "date-fns";

const PLATFORM_META: Record<string, { label: string; color: string }> = {
  google: { label: "Google Ads", color: "text-blue-400" },
  meta: { label: "Meta", color: "text-indigo-400" },
  linkedin: { label: "LinkedIn", color: "text-sky-400" },
  other: { label: "HubSpot CRM", color: "text-orange-400" },
};

export default function IntegrationsPage() {
  const { data: integrations, refetch } = trpc.integrations.list.useQuery();

  const triggerSync = async (platform: string) => {
    if (platform === "other") {
      await fetch("/api/sync/hubspot", { method: "POST" });
      refetch();
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-white">Integrations</h1>
        <p className="text-sm text-zinc-500 mt-0.5">Connect ad platforms and CRM to start syncing data</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {integrations?.map((integration) => {
          const meta = PLATFORM_META[integration.platform] ?? { label: integration.name, color: "text-zinc-400" };

          return (
            <Card key={integration.platform} className="flex flex-col gap-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className={`font-semibold text-base ${meta.color}`}>{meta.label}</p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {integration.lastSyncAt
                      ? `Last synced ${formatDistanceToNow(new Date(integration.lastSyncAt))} ago · ${integration.recordsSynced.toLocaleString()} records`
                      : "Never synced"}
                  </p>
                </div>
                <Badge
                  variant={
                    integration.status === "success"
                      ? "green"
                      : integration.status === "running"
                      ? "blue"
                      : integration.status === "error"
                      ? "red"
                      : "gray"
                  }
                >
                  {integration.status}
                </Badge>
              </div>

              {integration.errorMessage && (
                <p className="text-xs text-red-400 bg-red-900/20 rounded p-2 font-mono">
                  {integration.errorMessage}
                </p>
              )}

              <div className="flex gap-2">
                <button className="px-3 py-1.5 text-sm rounded bg-zinc-800 hover:bg-zinc-700 text-white transition-colors">
                  Connect via OAuth
                </button>
                <button
                  onClick={() => triggerSync(integration.platform)}
                  className="px-3 py-1.5 text-sm rounded border border-zinc-700 hover:bg-zinc-800 text-zinc-300 transition-colors"
                >
                  Sync now
                </button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card>
        <p className="text-sm font-medium text-zinc-300 mb-2">Environment Variables Required</p>
        <div className="font-mono text-xs text-zinc-500 space-y-1">
          {[
            "HUBSPOT_CLIENT_ID",
            "HUBSPOT_CLIENT_SECRET",
            "GOOGLE_ADS_DEVELOPER_TOKEN",
            "GOOGLE_ADS_CLIENT_ID",
            "GOOGLE_ADS_CLIENT_SECRET",
            "META_APP_ID",
            "META_APP_SECRET",
            "LINKEDIN_CLIENT_ID",
            "LINKEDIN_CLIENT_SECRET",
            "ENCRYPTION_KEY",
          ].map((v) => (
            <div key={v} className="flex items-center gap-2">
              <span className={process.env[v] ? "text-emerald-400" : "text-red-400"}>●</span>
              <span>{v}</span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
