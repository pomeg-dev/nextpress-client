// Server-only: route files import this, client components never do.
import { createHandlers } from "@pomeg-dev/nextpress-client/handlers";
import { nextpress } from "@/nextpress.config";

export const handlers = createHandlers(nextpress.config, nextpress.data);
