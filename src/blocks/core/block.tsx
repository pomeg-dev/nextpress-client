// Renders `core/block` — reusable blocks and synced patterns. Just unwraps its
// inner blocks through the parser.

import React from "react";
import { BlockParser } from "../block-parser";
import type { BlockComponentProps } from "../types";

const CoreBlock: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  if (!parser) return null;
  return <BlockParser blocks={block.innerBlocks} parser={parser} language={language} />;
};

export default CoreBlock;
