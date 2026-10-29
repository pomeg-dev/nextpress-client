import { draftMode } from "next/headers";
import { redirect } from "next/navigation";
import type { NextpressContext } from "../config";

/**
 * Draft route handler factory. Enables Next.js draft mode and redirects to the
 * in-app draft route for the given post id.
 *
 * Note: this route is inherently dynamic (it sets the draft-mode cookie). If a
 * consumer needs explicit route segment config, they add it in their own route
 * file — it must be statically analyzable and so cannot come from the package.
 */
export function createDraftHandler(_ctx: NextpressContext) {
  async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) return new Response("Invalid ID", { status: 401 });

    (await draftMode()).enable();
    redirect("/draft/" + id);
  }

  return { GET };
}
