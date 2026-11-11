import type { BlockComponentProps } from "@pomeg-dev/nextpress-client";
import { nextpress } from "@/nextpress.config";

// A theme block, registered by gen-registry as `acf/demo--hello`. It renders its
// inner blocks through the bound parser, the way consumer theme blocks do.
export default function Hello({ data, innerBlocks, language }: BlockComponentProps) {
  return (
    <section data-block="demo--hello" data-language={language}>
      <p>{data?.greeting}</p>
      <p>Current post: {data?.current_post?.title}</p>
      <nextpress.blocks.BlockParser blocks={innerBlocks} language={language} />
    </section>
  );
}
