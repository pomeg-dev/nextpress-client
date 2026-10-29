import React from "react";
import classNames from "classnames";
import { BlockParser } from "../block-parser";
import type { BlockComponentProps } from "../types";

const Buttons: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  return (
    <div
      className={classNames(
        "buttons",
        block?.data?.layout?.type === "flex" && "flex gap-2",
        block?.data?.layout?.justifyContent === "right" && "justify-end",
        block?.data?.layout?.justifyContent === "left" && "justify-start",
        block?.data?.layout?.justifyContent === "center" && "justify-center"
      )}
    >
      {parser && <BlockParser blocks={block.innerBlocks} parser={parser} language={language} />}
    </div>
  );
};

export default Buttons;
