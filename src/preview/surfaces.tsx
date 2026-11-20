import React from "react";
import type { PreviewApi } from "./token";
import type { NextpressBlockParserProps } from "../blocks";
import { PreviewWrapper } from "./preview-wrapper";
import { PreviewUnauthorized } from "./placeholders";
import { decompressFromUrlSafeBase64 } from "../utils/compression";

type BlockParserComponent = React.FC<NextpressBlockParserProps>;

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export interface PreviewSurfaces {
  /**
   * Render preview blocks as an RSC payload (a React node, NOT an HTML string),
   * after verifying the token is valid and bound to this post. A consumer wires
   * this into the full-page canvas's `renderAction` with a one-line Server
   * Action:
   *
   * ```tsx
   * async function renderAction(token, post, blocks) {
   *   "use server";
   *   return nextpress.preview.renderPreviewBlocks(token, post, blocks);
   * }
   * ```
   *
   * The auth check lives here because the action is independently callable from
   * the client — it is the boundary the old unauthenticated store never had.
   * Blocks travel with each call, so there is no server state to shard (the
   * render is Vercel-safe and two editors on one post can't collide).
   */
  renderPreviewBlocks: (
    token: string,
    post: string,
    blocks: unknown[]
  ) => Promise<React.ReactNode>;
  /**
   * The `block-preview` route as a bound server component. A consumer's route is
   * one line: `export default nextpress.preview.BlockPreviewPage`. It decodes the
   * `content` query param (pako + URL-safe base64), renders the blocks inside the
   * iframe `PreviewWrapper`, and self-sizes to the parent editor.
   */
  BlockPreviewPage: (props: { searchParams: SearchParams }) => Promise<React.ReactElement>;
}

/**
 * Build the preview render surfaces, binding the auth check and the merged-registry
 * `BlockParser` so the consumer's route files stay pure wiring (design rules 1,
 * 5). No `process.env`, no `fs` — the parser and secret arrive via config.
 */
export function createPreviewSurfaces(
  previewApi: PreviewApi,
  BlockParser: BlockParserComponent
): PreviewSurfaces {
  async function renderPreviewBlocks(
    token: string,
    post: string,
    blocks: unknown[]
  ): Promise<React.ReactNode> {
    if (!previewApi.isAuthorized(token, post)) {
      throw new Error("Unauthorized preview render");
    }
    // Same wrapper as the live catch-all page, so `main`-scoped base styles apply.
    return (
      <main className="no-sidebar" data-cpt="page" data-pageurl="page-preview" data-postid={post} id="main">
        <BlockParser blocks={(blocks ?? []) as never} />
      </main>
    );
  }

  async function BlockPreviewPage({ searchParams }: { searchParams: SearchParams }) {
    const sp = await searchParams;

    let blocks: NextpressBlockParserProps["blocks"] = null;
    if (typeof sp.content === "string") {
      try {
        const decoded = decompressFromUrlSafeBase64(sp.content);
        if (decoded) {
          blocks = JSON.parse(decoded);
        }
      } catch (error) {
        console.error("Error parsing block content:", error);
      }
    }

    return (
      <PreviewWrapper postId={sp.post_id} iframeId={sp.iframe_id}>
        {blocks && <BlockParser blocks={blocks} />}
      </PreviewWrapper>
    );
  }

  return { renderPreviewBlocks, BlockPreviewPage };
}
