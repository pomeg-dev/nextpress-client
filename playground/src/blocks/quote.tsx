import type { BlockComponentProps } from "@pomeg-dev/nextpress-client";

// A hand-written core-block override, wired in nextpress.config.ts with the
// `typeof window` guard the README documents. The check greps the client
// chunks for this text, so it fails if the override reaches the browser.
export default function Quote({ innerHTML }: BlockComponentProps) {
  return <blockquote data-override="core/quote">Quote override: {innerHTML}</blockquote>;
}
