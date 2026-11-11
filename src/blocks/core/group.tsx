import React from "react";
import classNames from "classnames";
import { BlockParser } from "../block-parser";
import type { BlockComponentProps } from "../types";

// NOTE: both the boilerplate and Mission 2026 imported and unconditionally
// rendered a brand `TabbedContent` organism here — a design-rule-6 leak (a core
// block must never import a consumer/brand component). Dropped. A consumer that
// wants tabbed groups overrides `core/group` in its block registry.

const Group: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  const { innerBlocks, innerContent, data } = block;
  const backgroundColor = data?.style?.color?.background || data?.backgroundColor;
  const textColor = data?.style?.color?.text || data?.textColor;
  let id: string | undefined = undefined;
  if (innerContent?.[0]) {
    const regex = /id=["']([^"']*)["']/;
    const match = regex.exec(innerContent?.[0]);
    id = match ? match[1] : undefined;
  }

  const layoutType = data?.layout?.type;
  const flexWrap = data?.layout?.flexWrap;
  const verticalAlignment = data?.layout?.verticalAlignment;
  const layoutClasses = classNames({
    "flex flex-col md:flex-row": layoutType === "flex",
    "flex-nowrap": layoutType === "flex" && flexWrap === "nowrap",
    "flex-wrap": layoutType === "flex" && flexWrap === "wrap",
    "items-center": layoutType === "flex" && verticalAlignment === "middle",
    "items-start": layoutType === "flex" && verticalAlignment === "top",
    "items-end": layoutType === "flex" && verticalAlignment === "bottom",
    "items-stretch": layoutType === "flex" && verticalAlignment === "stretch",
    "justify-between": layoutType === "flex",
    "gap-4": layoutType === "flex",
    "w-fit": layoutType === "flex",
  });

  return (
    <div
      id={id}
      className={classNames(
        "core-block group-block relative",
        data?.style?.color?.text && "has-text-color",
        layoutClasses,
        block?.className
      )}
      style={{
        ...(textColor && {
          color: textColor.includes("#") ? textColor : `var(--color-${textColor})`,
        }),
      }}
    >
      {innerBlocks && backgroundColor ? (
        <div
          className="has-background break-out"
          style={{
            backgroundColor: backgroundColor.includes("#")
              ? backgroundColor
              : backgroundColor.includes("card")
                ? `var(--${backgroundColor})`
                : `var(--color-${backgroundColor})`,
          }}
        >
          <div className={parser?.coreBlocks?.groupInnerClassName ?? "container py-8"}>
            {parser && (
              <BlockParser blocks={innerBlocks} parser={parser} language={language} />
            )}
          </div>
        </div>
      ) : (
        parser && (
          <BlockParser blocks={innerBlocks} parser={parser} language={language} />
        )
      )}
    </div>
  );
};

export default Group;
