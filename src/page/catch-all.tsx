// Catch-all page factory.
//
// The `app/[[...slug]]/page.tsx` that every consumer owns is ~280 lines of
// near-identical logic: slug guards, settings fetch, coming-soon redirect,
// taxonomy-page detection, post resolution (incl. drafts), Yoast redirects, the
// 404 gate, schema-URL rewriting, before/after/sidebar template wrapping, plus
// `generateMetadata` and `generateStaticParams`. Only a few bits differ per
// client (the taxonomy archive component, the sidebar markup, coming-soon).
//
// This factory holds the shared logic and exposes the per-client bits as slots,
// the same way the route handlers became one-liners. It is opt-in: a client with
// a genuinely bespoke page keeps its own file. The consumer page becomes:
//
// ```tsx
// import { nextpress } from "@/nextpress.config";
// import CategoryArchive from "@/ui/category-archive";
//
// const page = nextpress.page.createCatchAllPage({
//   renderTaxPage: ({ taxonomy, term }) => (
//     <CategoryArchive taxonomy={taxonomy} term={term} />
//   ),
// });
// export default page.Page;
// export const generateMetadata = page.generateMetadata;
// export const generateStaticParams = page.generateStaticParams;
// ```

import React from "react";
import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";
import type { NextpressContext } from "../config";
import type { NextpressData } from "../data";
import type { NextpressBlocks } from "../blocks";
import { parseTemplateBlocks, additionalPostData } from "../utils/content";
import { stripTrailingSlash, warnMissingFrontendUrl } from "../utils/url";
import { buildMetadata, NOT_FOUND_METADATA } from "./metadata";

/** The props Next.js passes to a page / `generateMetadata` in the app router. */
export type CatchAllPageProps = {
  params: Promise<{ slug: string[] }>;
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
};

/** Everything the default content renderer (or a consumer override) receives. */
export interface CatchAllRenderArgs {
  /** The resolved post (may be absent on a taxonomy page). */
  post: any;
  /** Settings-merged blocks to render before the main content. */
  beforeContent: any[];
  /** Settings-merged blocks to render after the main content. */
  afterContent: any[];
  /** Sidebar blocks, or `null` when there is no sidebar. */
  sidebarContent: any[] | null;
  /** Parsed Yoast JSON-LD schema, or `null`. */
  schema: any;
  /** Whether the request resolved to a taxonomy archive page. */
  isTaxPage: boolean;
  /** Taxonomy slug when `isTaxPage`. */
  taxonomy?: string;
  /** Term slug when `isTaxPage`. */
  term?: string;
  /** The page's Polylang language (`post.language`), else `config.locales.default`. */
  language?: string;
}

/** Args for the `renderBefore` slot — the settings-merged pre-content blocks. */
export interface CatchAllBeforeArgs {
  beforeContent: any[];
  post: any;
  /** The page's language, for `<BlockParser language>` (design rule 9). */
  language?: string;
}

/**
 * Args for the `renderMain` slot — the page's main content. `hasSidebar` is true
 * when a sidebar renders alongside (so the slot can pick the right wrapper class).
 */
export interface CatchAllMainArgs {
  post: any;
  hasSidebar: boolean;
  /** The page's language, for `<BlockParser language>` (design rule 9). */
  language?: string;
}

/** Args for the `renderSidebar` slot — only called when there is sidebar content. */
export interface CatchAllSidebarArgs {
  sidebarContent: any[];
  post: any;
  /** The page's language, for `<BlockParser language>` (design rule 9). */
  language?: string;
}

/** Args for the `renderAfter` slot — the settings-merged post-content blocks. */
export interface CatchAllAfterArgs {
  afterContent: any[];
  post: any;
  /** The page's language, for `<BlockParser language>` (design rule 9). */
  language?: string;
}

export interface CatchAllPageOptions {
  /**
   * Render a taxonomy archive page (e.g. `/blog/category/news`). The component
   * is brand-specific (it imports the consumer's feed/archive), so it is a slot.
   * Omit to `notFound()` taxonomy routes.
   */
  renderTaxPage?: (args: { taxonomy: string; term: string }) => React.ReactNode;
  /**
   * Override just the pre-content region (settings-merged `before_content`).
   * Default renders `<BlockParser blocks={beforeContent} />`.
   */
  renderBefore?: (args: CatchAllBeforeArgs) => React.ReactNode;
  /**
   * Override just the main region. Default renders
   * `<main class="no-sidebar?" data-cpt data-pageurl data-postid>` wrapping the
   * post's blocks. Return your own `<main>` to change the markup/classes.
   */
  renderMain?: (args: CatchAllMainArgs) => React.ReactNode;
  /**
   * Override just the sidebar region (only rendered when the post has sidebar
   * content and it isn't disabled). Default renders `<aside class="sidebar">`.
   */
  renderSidebar?: (args: CatchAllSidebarArgs) => React.ReactNode;
  /**
   * Override just the post-content region (settings-merged `after_content`).
   * Default renders `<BlockParser blocks={afterContent} />`.
   */
  renderAfter?: (args: CatchAllAfterArgs) => React.ReactNode;
  /**
   * First slug segments that are not WordPress routes and short-circuit to
   * `null`. Default `["favicon.ico", "api", "status"]`.
   */
  skipSlugs?: string[];
  /**
   * Path to redirect to while the `enable_coming_soon` setting is truthy.
   * Default `"/coming-soon"`. Set to `null` to disable the redirect entirely.
   */
  comingSoonPath?: string | null;
  /**
   * Escape hatch: take over the **entire** body render (schema + before + the
   * main/sidebar/tax layout + after). When set, the per-region slots above
   * (`renderBefore`/`renderMain`/`renderSidebar`/`renderAfter`) are ignored —
   * use it only when you need to change the surrounding layout itself.
   */
  renderContent?: (args: CatchAllRenderArgs) => React.ReactNode;
  /**
   * Wrap the whole rendered body (whatever `renderContent` or the default layout
   * returns), e.g. a password gate on `post.password`, a geo gate or an A/B
   * wrapper. Unlike `renderContent` it keeps the package layout. Default: none.
   */
  wrapContent?: (args: CatchAllWrapArgs) => React.ReactNode;
}

/** Args for the `wrapContent` slot. */
export interface CatchAllWrapArgs {
  /** The rendered body to wrap. */
  children: React.ReactNode;
  /** The resolved post (may be absent on a taxonomy page). */
  post: any;
}

export interface CatchAllPage {
  Page: (props: CatchAllPageProps) => Promise<React.ReactNode>;
  generateMetadata: (props: CatchAllPageProps) => Promise<Metadata>;
  generateStaticParams: () => Promise<{ slug: string[] }[]>;
}

/** The page API hung off the instance as `nextpress.page`. */
export interface NextpressPage {
  createCatchAllPage: (options?: CatchAllPageOptions) => CatchAllPage;
}

const DEFAULT_SKIP_SLUGS = ["favicon.ico", "api", "status"];
const DEFAULT_COMING_SOON_PATH = "/coming-soon";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Build the page API. Needs the data layer (settings + post resolution) and the
 * blocks `BlockParser`; both come from the same instance.
 */
export function createPage(
  ctx: NextpressContext,
  deps: { data: NextpressData; blocks: NextpressBlocks }
): NextpressPage {
  const { data, blocks } = deps;
  const BlockParser = blocks.BlockParser;

  // The public site URL: explicit config wins, else the WP `frontend_url`
  // setting (single source of truth the client can edit without a redeploy).
  // Trailing slash stripped so canonical/OG rewrites don't produce `host//path`.
  function resolveFrontendUrl(settings: any): string {
    const raw = ctx.frontendUrl || settings?.frontend_url || "";
    if (!raw) {
      warnMissingFrontendUrl("page", "Canonical, og:url and metadataBase will be relative.");
      return "";
    }
    return stripTrailingSlash(String(raw).trim());
  }

  function createCatchAllPage(options: CatchAllPageOptions = {}): CatchAllPage {
    const skipSlugs = options.skipSlugs ?? DEFAULT_SKIP_SLUGS;
    const comingSoonPath =
      options.comingSoonPath === undefined ? DEFAULT_COMING_SOON_PATH : options.comingSoonPath;
    const comingSoonSlug = comingSoonPath ? comingSoonPath.replace(/^\//, "") : null;

    // Default region renderers — each overridable via the matching slot.
    function defaultBefore({ beforeContent, language }: CatchAllBeforeArgs): React.ReactNode {
      return <BlockParser blocks={beforeContent} language={language} />;
    }

    function defaultMain({ post, hasSidebar, language }: CatchAllMainArgs): React.ReactNode {
      return (
        <main
          className={hasSidebar ? undefined : "no-sidebar"}
          data-cpt={post?.type?.id || "page"}
          data-pageurl={post?.slug?.slug || "/"}
          data-postid={post?.id || 0}
          id="main"
        >
          {/* Stamp `data.current_post` on each block, as before/after/sidebar
              content already gets: post-aware blocks (hero, related posts) read it. */}
          {post?.content && (
            <BlockParser blocks={additionalPostData(post.content, post)} language={language} />
          )}
        </main>
      );
    }

    function defaultSidebar({ sidebarContent, language }: CatchAllSidebarArgs): React.ReactNode {
      return (
        <aside className="sidebar">
          <BlockParser blocks={sidebarContent} language={language} />
        </aside>
      );
    }

    function defaultAfter({ afterContent, language }: CatchAllAfterArgs): React.ReactNode {
      return <BlockParser blocks={afterContent} language={language} />;
    }

    const renderBefore = options.renderBefore ?? defaultBefore;
    const renderMain = options.renderMain ?? defaultMain;
    const renderSidebar = options.renderSidebar ?? defaultSidebar;
    const renderAfter = options.renderAfter ?? defaultAfter;

    // Compose the body from the (overridable) region renderers. The factory owns
    // the layout that places them (the `content-sidebar` wrapper, the tax branch);
    // a consumer that needs to change *that* passes `renderContent` instead.
    function composeContent(args: CatchAllRenderArgs): React.ReactNode {
      const {
        post,
        beforeContent,
        afterContent,
        sidebarContent,
        schema,
        isTaxPage,
        taxonomy,
        term,
        language,
      } = args;
      const hasSidebar = !!sidebarContent;

      return (
        <>
          {schema && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
            />
          )}
          {renderBefore({ beforeContent, post, language })}
          {isTaxPage && taxonomy && term ? (
            options.renderTaxPage ? (
              options.renderTaxPage({ taxonomy, term })
            ) : (
              notFound()
            )
          ) : hasSidebar ? (
            <section className="content-sidebar container">
              {renderMain({ post, hasSidebar: true, language })}
              {renderSidebar({ sidebarContent: sidebarContent as any[], post, language })}
            </section>
          ) : (
            renderMain({ post, hasSidebar: false, language })
          )}
          {renderAfter({ afterContent, post, language })}
        </>
      );
    }

    async function Page({ params }: CatchAllPageProps): Promise<React.ReactNode> {
      const { slug } = await params;

      // Not WordPress routes (favicon, api, status, …).
      if (slug && skipSlugs.includes(slug[0])) return null;

      const settings = await data.getSettings([
        "page_for_posts_slug",
        "frontend_url",
        "before_content",
        "after_content",
        "enable_coming_soon",
      ]);

      // Coming-soon gate.
      if (comingSoonSlug && settings?.enable_coming_soon) {
        const isComingSoonPage = slug && slug[0] === comingSoonSlug;
        if (!isComingSoonPage) redirect(comingSoonPath!);
      }

      // Taxonomy archive page, e.g. `/<page_for_posts_slug>/<taxonomy>/<term>`.
      let isTaxPage = false;
      let taxonomy: string | undefined;
      let term: string | undefined;
      if (
        slug &&
        settings?.page_for_posts_slug &&
        slug[0] === settings.page_for_posts_slug &&
        slug[1] &&
        slug[2]
      ) {
        isTaxPage = true;
        taxonomy = slug[1];
        term = slug[2];
      }

      const path = slug ? slug.join("/") : "";
      let post: any;
      if (slug && slug[0] === "draft") {
        post = await data.getPostByPath(slug[1], true, true);
      } else {
        post = await data.getPostByPath(path);
      }

      // Yoast redirect.
      if (post?.yoastHeadJSON?.redirect) {
        const target = post.yoastHeadJSON.redirect;
        // Match the site's `trailingSlash`, or Next adds a second (308) hop.
        const redirectUrl = !ctx.trailingSlash
          ? stripTrailingSlash(target)
          : target.endsWith("/")
            ? target
            : target + "/";
        if (target.includes("http")) {
          permanentRedirect(redirectUrl);
        } else {
          permanentRedirect(`${resolveFrontendUrl(settings)}/${redirectUrl}`);
        }
      }

      // 404 (but never for taxonomy pages, which resolve their own content).
      if ((!post && !isTaxPage) || (!isTaxPage && post?.["404"] === true)) {
        notFound();
      }

      // Rewrite JSON-LD schema URLs from the WP host to the frontend host.
      let schema: any = null;
      if (post?.yoastHeadJSON?.schema) {
        schema = ctx.apiUrl
          ? JSON.parse(
              JSON.stringify(post.yoastHeadJSON.schema).replace(
                new RegExp(escapeRegExp(ctx.apiUrl), "g"),
                resolveFrontendUrl(settings)
              )
            )
          : post.yoastHeadJSON.schema;
      }

      // The page's Polylang language: picks the per-language before/after
      // content and is threaded to every block (design rule 9).
      const language: string | undefined = post?.language || ctx.locales?.default;

      // Settings-level before/after content, per language when WordPress has it
      // (`before_content_<lang>`), else the unsuffixed default.
      let defaultBefore = settings?.before_content || [];
      let defaultAfter = settings?.after_content || [];
      if (post?.language) {
        const localized = await data.getSettings([
          `before_content_${post.language}`,
          `after_content_${post.language}`,
        ]);
        defaultBefore = localized?.[`before_content_${post.language}`] || defaultBefore;
        defaultAfter = localized?.[`after_content_${post.language}`] || defaultAfter;
      }

      // Merge page blocks with the settings-level before/after content.
      const beforeContent = parseTemplateBlocks(
        post?.template?.before_content?.length ? post.template.before_content : [],
        defaultBefore,
        post as any,
        true
      );
      const afterContent = parseTemplateBlocks(
        post?.template?.after_content?.length ? post.template.after_content : [],
        defaultAfter,
        post as any
      );

      const disableSidebar = post?.acf_data?.disable_sidebar || false;
      let sidebarContent: any[] | null = null;
      if (post?.template?.sidebar_content && !disableSidebar) {
        sidebarContent = additionalPostData(post.template.sidebar_content, post as any);
      }

      const renderArgs: CatchAllRenderArgs = {
        post,
        beforeContent,
        afterContent,
        sidebarContent,
        schema,
        isTaxPage,
        taxonomy,
        term,
        language,
      };

      const content = (options.renderContent ?? composeContent)(renderArgs);
      return options.wrapContent ? options.wrapContent({ children: content, post }) : content;
    }

    async function generateMetadata({ params }: CatchAllPageProps): Promise<Metadata> {
      const { slug } = await params;

      // Not WordPress routes, and drafts never expose metadata.
      if (slug && [...skipSlugs, "draft"].includes(slug[0])) return NOT_FOUND_METADATA;

      const path = slug ? slug.join("/") : "";
      const settings = await data.getSettings(["page_for_posts_slug", "frontend_url", "blog_public"]);
      const frontendUrl = resolveFrontendUrl(settings);

      let post: any = await data.getPostByPath(path, false);
      if (
        slug &&
        settings?.page_for_posts_slug &&
        slug[0] === settings.page_for_posts_slug &&
        slug[1] &&
        slug[2]
      ) {
        post = await data.getTaxTerm(slug[1], slug[2]);
      }

      if (!post) return NOT_FOUND_METADATA;

      return buildMetadata({
        post,
        apiUrl: ctx.apiUrl,
        frontendUrl,
        path,
        blogPublic: settings?.blog_public,
        trailingSlash: ctx.trailingSlash,
        locales: ctx.locales,
      });
    }

    async function generateStaticParams(): Promise<{ slug: string[] }[]> {
      try {
        const allPosts = await data.getPosts({
          per_page: -1,
          include_metadata: false,
          slug_only: true,
        });

        return (allPosts as any[])
          .filter((post) => post.slug?.full_path)
          .map((post) => ({
            slug: Array.isArray(post.slug.full_path)
              ? post.slug.full_path
              : post.slug.full_path.split("/").filter(Boolean),
          }));
      } catch (error) {
        console.error("[nextpress] Error generating static params:", error);
        return [];
      }
    }

    return { Page, generateMetadata, generateStaticParams };
  }

  return { createCatchAllPage };
}
