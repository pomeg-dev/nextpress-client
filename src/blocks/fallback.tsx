import React from "react";
import Parser from "html-react-parser";
import { BlockParser } from "./block-parser";
import { linkFilter } from "../utils/url";
import { linkOptions, type BlockComponentProps } from "./types";

/**
 * Safety-net renderer for blocks with no registry entry. Parses the block's raw
 * `innerHTML` into React, rewriting any WordPress hrefs to site-relative paths,
 * and recurses into inner blocks.
 *
 * `linkFilter` takes the API URL from the parser context (design rule 3 — no
 * `process.env`); without a context it simply skips the rewrite.
 */
export function Fallback({ parser, language, ...block }: BlockComponentProps) {
  const { innerHTML, innerBlocks } = block;
  const apiUrl = parser?.apiUrl;
  const links = linkOptions(parser, language);

  const filterHrefs = (html: string) =>
    html.replace(/href="([^"]*)"/g, (_match, url) => {
      const filteredUrl = linkFilter(url, apiUrl, links);
      return `href="${filteredUrl}"`;
    });

  // Match the opening tag, its attributes and inner content.
  const tagRegex = /<(\w+)([^>]*)>\s*([\s\S]*?)\s*<\/\1>/;
  const tagMatch = innerHTML.match(tagRegex);

  let tagName = "div";
  let tagHtml = "";
  let tagAtts: Record<string, any> = {};
  if (tagMatch) {
    tagName = tagMatch[1];
    const rawAttributes = tagMatch[2];
    tagHtml = tagMatch[3];
    tagAtts = (rawAttributes.trim().match(/([^\s=]+)(?:="([^"]*)")?/g) || []).reduce(
      (acc: Record<string, any>, attr: string) => {
        if (typeof attr === "string") {
          const [key, value] = attr.split(/=(.+)/);
          if (key) {
            const keyVar = key === "class" ? "className" : key;
            if (keyVar === "style" && value) {
              acc[keyVar] = value
                .replace(/['"]/g, "")
                .split(";")
                .filter(Boolean)
                .reduce((styleObj: Record<string, string>, declaration: string) => {
                  const [prop, val] = declaration.split(":");
                  if (prop && val) {
                    const camelCaseProp = prop
                      .trim()
                      .replace(/-([a-z])/g, (_, char) => char.toUpperCase());
                    styleObj[camelCaseProp] = val.trim();
                  }
                  return styleObj;
                }, {});
            } else {
              acc[keyVar] = value ? value.replace(/['"]/g, "") : true;
            }
          }
        }
        return acc;
      },
      {} as Record<string, any>
    );
  }

  const Tag: any = tagName;

  return (
    <>
      {innerBlocks && innerBlocks.length > 0 ? (
        <Tag {...tagAtts}>
          {Parser(filterHrefs(tagHtml))}
          {parser && <BlockParser blocks={innerBlocks} parser={parser} />}
        </Tag>
      ) : (
        Parser(filterHrefs(innerHTML))
      )}
    </>
  );
}

export default Fallback;
