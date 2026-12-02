import React from "react";
import classNames from "classnames";
import { linkFilter } from "../../utils/url";
import { linkOptions, type BlockComponentProps } from "../types";

// Generic `core/button`. Renders the standard WordPress button markup
// (`.wp-block-button` / `.wp-block-button__link`) with no brand component and no
// hardcoded colours (the boilerplate forced `bg-blue-600`/`text-white`; dropped
// per decision #3). Any background/text-colour classes WordPress sets are passed
// straight through so a Tailwind consumer can style them. A consumer that wants
// its own branded button atom overrides `core/button` in its registry.

function extractButtonProps(html: string) {
  let buttonProps = { href: "#", target: "", rel: "", text: "Button" };

  const anchorRegex = /<a[^>]*class="[^"]*wp-block-button__link[^"]*"[^>]*>(.*?)<\/a>/;
  const hrefRegex = /href="([^"]*)"/;
  const targetRegex = /target="([^"]*)"/;
  const relRegex = /rel="([^"]*)"/;

  const anchorMatch = html.match(anchorRegex);
  if (anchorMatch) {
    const anchorTag = anchorMatch[0];
    const innerText = anchorMatch[1];

    const hrefMatch = anchorTag.match(hrefRegex);
    const targetMatch = anchorTag.match(targetRegex);
    const relMatch = anchorTag.match(relRegex);

    buttonProps = {
      href: hrefMatch ? hrefMatch[1] : "#",
      target: targetMatch ? targetMatch[1] : "",
      rel: relMatch ? relMatch[1] : "",
      text: innerText ? innerText.trim() : "Button",
    };
  }

  return buttonProps;
}

const ButtonBlock: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  const { data } = block;
  const { href: rawHref, target, rel, text } = extractButtonProps(block.innerHTML);
  // The href is passed through as WordPress wrote it, unless per-locale domains
  // are on: then it is filtered so it points at the origin that serves it.
  const links = linkOptions(parser, language);
  const href = links ? linkFilter(rawHref, parser?.apiUrl, links) : rawHref;
  const backgroundColor = data?.style?.color?.background || data?.backgroundColor;
  const textColor = data?.style?.color?.text || data?.textColor;

  return (
    <div className={classNames("wp-block-button", block?.className)}>
      <a
        className={classNames("wp-block-button__link", backgroundColor, textColor)}
        href={href}
        {...(target ? { target } : {})}
        {...(rel ? { rel } : {})}
      >
        {text}
      </a>
    </div>
  );
};

export default ButtonBlock;
