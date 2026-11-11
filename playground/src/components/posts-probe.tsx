"use client";

// Client components call data functions from the browser (Mission 2026's archive
// feed filters and paginates this way), so they import the config instance. The
// theme-block registry that instance is built with must not follow them into
// the browser bundle: the playground check greps the client chunks for it.
import { getPosts } from "@/nextpress.config";

export function PostsProbe() {
  return <span hidden data-probe={typeof getPosts} />;
}
