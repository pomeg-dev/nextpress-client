import { nextpress } from "@/nextpress.config";
// Registers the site's blocks for this route (see nextpress.blocks.ts).
import "@/nextpress.blocks";

const page = nextpress.page.createCatchAllPage({
  // Stands in for a site's password gate: wraps the whole body, keeps the layout.
  wrapContent: ({ children, post }) => (
    <div data-gate={post?.password ? "locked" : "open"}>{children}</div>
  ),
});

export default page.Page;
export const generateMetadata = page.generateMetadata;
export const generateStaticParams = page.generateStaticParams;
