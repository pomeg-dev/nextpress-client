import React from "react";
import Parser from "html-react-parser";
import { linkFilter } from "../../utils/url";
import { linkOptions, type BlockComponentProps } from "../types";

const Paragraph: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  const { data } = block;
  const apiUrl = parser?.apiUrl;
  const links = linkOptions(parser, language);

  const filterHrefs = (html: string) =>
    html.replace(/href="([^"]*)"/g, (_match, url) => {
      const filteredUrl = linkFilter(url, apiUrl, links);
      return `href="${filteredUrl}"`;
    });

  const backgroundColor = data?.style?.color?.background || data?.backgroundColor || "transparent";
  const textColor = data?.style?.color?.text || data?.textColor || "primary";

  let styleStr = "";
  if (backgroundColor && backgroundColor !== "transparent") {
    const bgColor = backgroundColor.includes("#")
      ? backgroundColor
      : `var(--color-${backgroundColor})`;
    styleStr += `background-color: ${bgColor}; `;
  }

  if (textColor && textColor !== "primary") {
    const txtColor = textColor.includes("#") ? textColor : `var(--color-${textColor})`;
    styleStr += `color: ${txtColor}; `;
  }

  let modifiedHTML = block.innerHTML;
  if (styleStr) {
    modifiedHTML = block.innerHTML.replace(/<(p)(.*?)>/, `<$1$2 style="${styleStr}">`);
  }

  return <>{Parser(filterHrefs(modifiedHTML))}</>;
};

export default Paragraph;
