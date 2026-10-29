import React from "react";
import classNames from "classnames";
import type { BlockComponentProps } from "../types";

const Embed: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  const { data, className } = block;
  const isVideo = data?.url ? /vimeo|youtube|youtu\.be/i.test(data.url) : false;

  // Convert YouTube/Vimeo watch URLs to their embed form.
  const getEmbedUrl = (url: string): string => {
    if (!url) return url;

    const youtubeRegex =
      /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]+)/;
    const vimeoRegex = /(?:https?:\/\/)?(?:www\.)?vimeo\.com\/(\d+)/;

    const youtubeMatch = url.match(youtubeRegex);
    if (youtubeMatch) {
      return `https://www.youtube.com/embed/${youtubeMatch[1]}`;
    }

    const vimeoMatch = url.match(vimeoRegex);
    if (vimeoMatch) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
    }

    return url;
  };

  const embedUrl = data?.url ? getEmbedUrl(data.url) : "";

  return (
    <figure
      className={classNames(
        "wp-block-embed relative my-4",
        data?.providerNameSlug && `is-provider-${data.providerNameSlug}`,
        data?.type && `is-type-${data.type}`,
        isVideo && "aspect-video",
        className
      )}
    >
      {embedUrl && (
        <iframe
          className={classNames("h-full w-full", isVideo && "absolute")}
          src={embedUrl}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      )}
    </figure>
  );
};

export default Embed;
