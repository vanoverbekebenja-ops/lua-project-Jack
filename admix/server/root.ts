import { router } from "./trpc";
import { dashboardRouter } from "./routers/dashboard";
import { pipelineRouter } from "./routers/pipeline";
import { cohortsRouter } from "./routers/cohorts";
import { journeysRouter } from "./routers/journeys";
import { efficiencyRouter } from "./routers/efficiency";
import { integrationsRouter } from "./routers/integrations";

export const appRouter = router({
  dashboard: dashboardRouter,
  pipeline: pipelineRouter,
  cohorts: cohortsRouter,
  journeys: journeysRouter,
  efficiency: efficiencyRouter,
  integrations: integrationsRouter,
});

export type AppRouter = typeof appRouter;
