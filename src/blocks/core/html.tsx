"use client";

import React, { useEffect } from "react";
import type { BlockComponentProps } from "../types";

// Renders `core/html` — raw embedded markup, re-running any <script> tags it
// contains (WordPress custom-HTML blocks are an intentional script-injection
// surface for admins). Index loops, not `for..of` over the live HTMLCollection,
// so the shipped source type-checks under a consumer tsconfig targeting es5.

const Html: React.FC<BlockComponentProps> = ({ parser, language, ...block }) => {
  useEffect(() => {
    if (!block.innerHTML) return;

    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = block.innerHTML;
    const scripts = tempDiv.getElementsByTagName("script");

    const executeInlineScripts = (scriptList: HTMLCollectionOf<HTMLScriptElement>) => {
      for (let i = 0; i < scriptList.length; i++) {
        const script = scriptList[i];
        if (!script.src && script.innerHTML) {
          try {
            // eslint-disable-next-line no-eval
            eval(script.innerHTML);
          } catch (error) {
            console.error("Error executing script: ", error);
          }
        }
      }
    };

    for (let i = 0; i < scripts.length; i++) {
      const script = scripts[i];
      if (script.src) {
        const newScript = document.createElement("script");
        newScript.src = script.src;
        newScript.type = script.type || "text/javascript";
        newScript.async = true;
        newScript.onload = () => {
          executeInlineScripts(scripts);
        };
        document.body.appendChild(newScript);
      }
    }
  }, [block]);

  return block?.innerHTML ? (
    <div className="core-block" dangerouslySetInnerHTML={{ __html: block.innerHTML }} />
  ) : null;
};

export default Html;
