import React from "react";
import Image from "next/image";
import Parser, { domToReact, HTMLReactParserOptions } from "html-react-parser";
import type { BlockComponentProps } from "../types";

const ImageComponent: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  // Extract dimensions from block data or an inline style attribute.
  const getImageDimensions = (styleString?: string) => {
    let width = 0;
    let height = 0;

    if (block.data?.width && block.data?.height) {
      width = parseInt(block.data.width.replace("px", ""));
      height = block.data.height === "auto" ? 0 : parseInt(block.data.height.replace("px", ""));
    }

    if (!width && styleString) {
      const widthMatch = styleString.match(/width:\s*(\d+)px/);
      const heightMatch = styleString.match(/height:\s*(\d+)px/);

      if (widthMatch) width = parseInt(widthMatch[1]);
      if (heightMatch) height = parseInt(heightMatch[1]);
    }

    // Default fallback dimensions for next/image's intrinsic ratio.
    if (!width) width = 800;
    if (!height) height = 600;

    return { width, height };
  };

  const options: HTMLReactParserOptions = {
    replace: (domNode) => {
      if (domNode.type === "tag" && (domNode as any).name === "figure") {
        const figureNode = domNode as any;

        const imgElement = figureNode.children?.find(
          (child: any) => child.type === "tag" && child.name === "img"
        );
        const figcaptionElement = figureNode.children?.find(
          (child: any) => child.type === "tag" && child.name === "figcaption"
        );

        if (imgElement) {
          const src = imgElement.attribs?.src || "";
          const alt = imgElement.attribs?.alt || "";
          const imgClassName = imgElement.attribs?.class || "";
          const style = imgElement.attribs?.style || "";

          const { width, height } = getImageDimensions(style);

          return (
            <figure
              className={figureNode.attribs?.class || ""}
              id={figureNode.attribs?.id || ""}
            >
              <Image
                src={src}
                alt={alt}
                width={width}
                height={height}
                className={imgClassName}
                style={{
                  width: block.data?.width || "100%",
                  height: block.data?.height || "auto",
                }}
                priority={false}
                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              />
              {figcaptionElement && (
                <figcaption className={figcaptionElement.attribs?.class || ""}>
                  {domToReact(figcaptionElement.children || [])}
                </figcaption>
              )}
            </figure>
          );
        }
      }

      // Standalone <img> not wrapped in a <figure>. Keep the `'auto'` height
      // fallback (decision #2) so images without explicit dimensions keep their
      // aspect ratio rather than being forced to the 800x600 intrinsic box.
      if (domNode.type === "tag" && (domNode as any).name === "img") {
        const imgNode = domNode as any;
        const src = imgNode.attribs?.src || "";
        const alt = imgNode.attribs?.alt || "";
        const className = imgNode.attribs?.class || "";
        const style = imgNode.attribs?.style || "";

        const { width, height } = getImageDimensions(style);

        return (
          <Image
            src={src}
            alt={alt}
            width={width}
            height={height}
            className={className}
            style={{
              width: block.data?.width || "100%",
              height: block.data?.height || "auto",
            }}
            priority={false}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          />
        );
      }
    },
  };

  return <>{Parser(block.innerHTML, options)}</>;
};

export default ImageComponent;
