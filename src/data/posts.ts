import type { NextpressContext } from "../config";
import type { WPQuery } from "../types";

export type GetPostsParams = WPQuery & {
  include_content?: boolean;
  include_metadata?: boolean;
  slug_only?: boolean;
  publicly_queryable?: boolean;
  cache_context?: string;
};

export type DefaultTemplateContent = {
  before_content: any[];
  after_content: any[];
};

/** Error thrown when the WordPress API responds with a non-404 error status. */
export class NextpressFetchError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "NextpressFetchError";
  }
}

export function createPostsApi(ctx: NextpressContext) {
  const { apiUrl } = ctx;

  async function getPosts(params: GetPostsParams = {}, withHeaders: boolean = false) {
    const tags = ["posts"];
    let revalidate = 604800;
    let postIdsTag = "";

    if (params.post__in) {
      const postIds = Array.isArray(params.post__in) ? params.post__in : [params.post__in];
      postIdsTag = `post-ids-${postIds.join("-")}`;
      tags.push(postIdsTag);
    } else if (params.post_type) {
      const postTypes = Array.isArray(params.post_type) ? params.post_type : [params.post_type];
      postTypes.forEach((type) => tags.push(`post-type-${type}`));
    } else if (params.publicly_queryable) {
      tags.push("sitemap");
      revalidate = 86400;
    }

    const queryParams = new URLSearchParams();

    // Parameters joined with commas when they're arrays.
    const commaSeparatedParams = [
      "post__in",
      "post__not_in",
      "category",
      "tag",
      "tag_id",
      "category__in",
      "tag__in",
    ];

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        if (Array.isArray(value)) {
          if (commaSeparatedParams.includes(key) || key.includes("filter_")) {
            queryParams.append(key, value.join(","));
          } else {
            value.forEach((item) => queryParams.append(key, item.toString()));
          }
        } else if (key === "include_content" || key === "include_metadata" || key === "slug_only") {
          // Convert boolean to 0 or 1
          queryParams.append(key, value ? "1" : "0");
        } else {
          queryParams.append(key, value.toString());
        }
      }
    });

    let url = `${apiUrl}/wp-json/nextpress/posts`;

    const queryString = queryParams.toString();
    if (queryString) {
      url += `?${queryString}`;
    }

    if (postIdsTag) {
      url += (queryString ? "&" : "?") + `cache_tag=${encodeURIComponent(postIdsTag)}`;
    }

    const response = await fetch(url, {
      method: "GET",
      next: { revalidate, tags },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    const res = await response.json();
    return withHeaders ? { posts: res, headers: response.headers } : res;
  }

  /**
   * Resolve a post by its path via the WordPress router.
   *
   * Returns `null` only for a genuine 404 (so the consumer can `notFound()` and
   * Next can cache the miss). Any other failure — 5xx, network error — throws,
   * so a WordPress outage is never cached as a 404 (RECONCILIATION §1).
   */
  async function getPostByPath(
    path?: string,
    includeContent: boolean = true,
    isDraft: boolean = false,
    id?: number,
  ) {
    if (path?.includes("devtools")) return;
    const baseUrl = `${apiUrl}/wp-json/nextpress/router`;
    const fullPath = path && !isDraft ? `/${path}` : "";
    const queryParams = new URLSearchParams();
    if (includeContent !== undefined) {
      queryParams.append("include_content", includeContent.toString());
    }
    if (isDraft) {
      queryParams.append("p", id ? id.toString() : (path ?? ""));
    }
    const url = `${baseUrl}${fullPath}?${queryParams.toString()}`;

    const response = await fetch(url, {
      method: "GET",
      next: {
        revalidate: isDraft ? 0 : 604800, // No cache for drafts, 1 week for published
        // No tags - path-based revalidation handled by the WordPress router
      },
    });

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  async function getDefaultTemplate(): Promise<DefaultTemplateContent> {
    const url = `${apiUrl}/wp-json/nextpress/default-template`;

    const response = await fetch(url, {
      method: "GET",
      next: { revalidate: 604800, tags: ["template"] },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  async function getTaxTerms(taxonomy: string, hideEmpty = false, lang?: string) {
    const query = new URLSearchParams({ hide_empty: String(hideEmpty) });
    if (lang) query.append("lang", lang);
    const url = `${apiUrl}/wp-json/nextpress/tax_list/${encodeURIComponent(taxonomy)}?${query.toString()}`;

    const response = await fetch(url, {
      method: "GET",
      next: { revalidate: 604800, tags: ["taxonomy"] },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  async function getTaxTerm(taxonomy: string, term: string) {
    const url = `${apiUrl}/wp-json/nextpress/tax_term/${encodeURIComponent(taxonomy)}/${encodeURIComponent(term)}`;

    const response = await fetch(url, {
      method: "GET",
      next: { revalidate: 604800, tags: ["taxonomy"] },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  async function getForm(formId: string) {
    const url = `${apiUrl}/wp-json/nextpress/form/${encodeURIComponent(formId)}`;

    const response = await fetch(url, {
      method: "GET",
      next: { revalidate: 604800, tags: ["form"] },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  return {
    getPosts,
    getPostByPath,
    getDefaultTemplate,
    getTaxTerms,
    getTaxTerm,
    getForm,
  };
}
