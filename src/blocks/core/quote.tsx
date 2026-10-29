import React from "react";
import Parser from "html-react-parser";
import classNames from "classnames";
import { BlockParser } from "../block-parser";
import type { BlockComponentProps } from "../types";

// NOTE: Mission 2026 and 2025 both imported a brand `QuoteMark` icon here but
// never rendered it. Dropped (design rule 6).

const Quote: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  const { innerBlocks, innerContent, innerHTML, data } = block;
  const backgroundColor = data?.style?.color?.background || data?.backgroundColor;
  const textColor = data?.style?.color?.text;

  let id: string | undefined = undefined;
  if (innerContent?.[0]) {
    const regex = /id=["']([^"']*)["']/;
    const match = regex.exec(innerContent?.[0]);
    id = match ? match[1] : undefined;
  }

  // 25's guard: strip tags and whitespace so an empty `<blockquote></blockquote>`
  // doesn't render a stray wrapper.
  const innerText = innerHTML.replace(/<\/?[^>]+(>|$)/g, "").replace(/\s/g, "");

  return (
    <blockquote
      id={id}
      className={classNames(
        "core-block quote-block relative overflow-hidden my-md",
        data?.style?.color?.text && "has-text-color",
        block?.className
      )}
      style={{
        ...(textColor && {
          color: textColor.includes("#") ? textColor : `var(--color-${textColor})`,
        }),
        ...(backgroundColor && {
          backgroundColor: backgroundColor.includes("#")
            ? backgroundColor
            : `var(--color-${backgroundColor})`,
        }),
      }}
    >
      {innerBlocks && parser && (
        <div className="inner-content flex flex-col">
          <BlockParser blocks={innerBlocks} parser={parser} language={language} />
        </div>
      )}
      {innerHTML && innerText && <div className="mt-4 not-italic">{Parser(innerHTML)}</div>}
    </blockquote>
  );
};

export default Quote;
