import { PlaceholderValue } from "next/dist/shared/lib/get-img-props";

export interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  marketing: boolean;
  functional: boolean;
}

export type Post = {
  acf_data: any;
  breadcrumbs: string;
  content: string;
  id: number;
  slug: Slug;
  type: PostType;
  path: string;
  status: string;
  date: Date | string;
  title: string;
  excerpt: string;
  featured_image: FeaturedImage;
  image: PostImage;
  categories: PostCategory[];
  category_names: string[];
  terms: { [key: string]: string[] };
  template: Template;
  tags: PostTag[];
  related_posts: number[];
  password: string;
  card?: Cards;
  yoastHeadJSON?: any;
};

export type Slug = {
  slug: string;
  full_path: string;
};

export type Template = {
  beforeContent: Block[];
  afterContent: Block[];
  title: string;
  slug: string;
};

export type PostWithContent = Post & {
  content: Block[];
};

export type PostCategory = {
  id: number;
  name: string;
  slug: string;
};

export type PostTag = {
  id: number;
  name: string;
  slug: string;
};

export type PostImage = {
  full: string;
  thumbnail: string;
};

export type FeaturedImage = {
  sizes: {
    full: string;
    large: string;
    medium: string;
    thumbnail: string;
  };
  url: string;
};

export type PostType = {
  id: string | number;
  name: string;
  slug: string;
};

export type Block = {
  id: number;
  blockName: string;
  className?: string;
  slug: string;
  innerHTML: string;
  innerContent: string[];
  type: BlockType;
  attrs?: Record<string, any>;
  innerBlocks: Block[];
  parent: number;
  data: any;
  /** Polylang locale threaded through the block parser to every block. */
  language?: string;
};

export type BlockType = {
  id: number;
  name: string;
  slug: string;
};

export type WPQuery = {
  include_content?: boolean;
  include_metadata?: boolean;
  page?: number;
  post__in?: number[];
  post__not_in?: number[];
  post_type?: string | string[];
  post_type__not_in?: string | string[];
  post_status?: string | string[];
  per_page?: number;
  search?: string;
  after?: string;
  author?: number[];
  author_exclude?: number[];
  before?: string;
  exclude?: number[];
  include?: number[];
  offset?: number;
  order?: "asc" | "desc";
  orderby?:
    | "author"
    | "date"
    | "id"
    | "include"
    | "modified"
    | "parent"
    | "relevance"
    | "slug"
    | "include_slugs"
    | "post__in"
    | "title";
  slug?: string[];
  status?: string[];
  /** Polylang language slug to scope the query to a locale. */
  lang?: string;
  tax_relation?: "AND" | "OR";
  category_name?: string | string[];
  tag_name?: string | string[];
  category__in?: number[];
  tag__in?: number[];
  [key: `filter_${string}`]: string | string[] | number | number[] | undefined;
};

export type ImageProps = {
  src: string;
  alt: string;
  url?: string;
  name?: string;
  mime_type?: string;
  icon?: string;
  width?: number;
  height?: number;
  className?: string;
  blurImage?: string;
  blurDataURL?: string;
  loading?: "eager" | "lazy" | undefined;
  quality?: number;
  sizes?: any;
  description?: string;
  caption?: string;
  placeholder?: PlaceholderValue | undefined;
};

export type LinkItemProps = {
  url: string;
  title?: string;
  target?: string;
};

/**
 * Default style names shipped by the package. A consumer maps these to its own
 * CSS; the package core blocks never hardcode brand colours. Override by
 * passing a different set through a block registry override.
 */
export const BUTTON_STYLES = [
  "primary",
  "secondary",
  "tertiary",
  "quaternary",
  "accent",
  "no-fill",
] as const;
export type ButtonStyles = (typeof BUTTON_STYLES)[number];

export type ButtonProps = {
  link: LinkItemProps;
  style?: ButtonStyles;
  size?: "lg" | "md" | "sm";
  icon?: ImageProps;
};

export type MenuItemsProps = {
  ID?: number;
  title: string;
  url: string;
  target?: string;
  classes?: string[];
  children?: MenuItemsProps[];
  active?: boolean;
  gated?: boolean;
  acf_data?: any;
};

export type Cards = "PostCard";

export type BlockOptions = {
  theme_override?: string;
  padding_top?: number | string;
  padding_bottom?: number | string;
};
