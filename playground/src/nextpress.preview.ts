// Server-only: the preview token helpers pull `node:crypto`.
import { createPreviewServer } from "@pomeg-dev/nextpress-client/preview-server";
import { nextpress } from "@/nextpress.config";

export const preview = createPreviewServer(nextpress.config, nextpress.blocks.BlockParser);
