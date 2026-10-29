"use client";

import { useEffect, useRef } from "react";

/**
 * Preview iframe wrapper. Hides consent/cookie banners (OneTrust et al.) inside
 * the preview and reports its rendered height to the parent editor so the iframe
 * can size itself.
 *
 * Consent banners are hidden two ways because a global head script injects them
 * asynchronously and they re-show themselves by toggling their own inline
 * display: an `!important` stylesheet rule (wins regardless of when they mount)
 * plus a MutationObserver that hides dynamically added banners. (Mission 2026
 * lacked the stylesheet rule — this is the canonical boilerplate version.)
 */
export function PreviewWrapper({
  children,
  postId,
  iframeId,
}: {
  children: React.ReactNode;
  postId?: string | string[];
  iframeId?: string | string[];
}) {
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // A stylesheet rule with !important keeps consent banners hidden in the
    // preview regardless of when they mount or how they try to re-show.
    const hideStyle = document.createElement("style");
    hideStyle.setAttribute("data-preview-cookie-hide", "");
    hideStyle.textContent = `
      #onetrust-consent-sdk,
      #onetrust-banner-sdk,
      #onetrust-pc-sdk,
      #ot-sdk-btn-floating,
      .onetrust-pc-dark-filter,
      [id*="onetrust"],
      [class*="onetrust"],
      [class^="ot-"],
      [id*="cookie"],
      [id*="Cookie"],
      [class*="cookie"],
      [class*="Cookie"] {
        display: none !important;
      }
    `;
    document.head.appendChild(hideStyle);

    let lastSentHeight: number | string = 0;
    let isCalculating = false;
    let lastCalculationTime = 0;
    const MIN_CALCULATION_INTERVAL = 300; // Minimum 300ms between calculations

    const hasViewportHeight = (element: Element): boolean => {
      const className = element.className;
      const classString = typeof className === "string" ? className : String(className || "");

      if (
        classString.includes("h-screen") ||
        classString.includes("min-h-screen") ||
        classString.includes("max-h-screen") ||
        classString.includes("h-[100vh]") ||
        classString.includes("min-h-[100vh]") ||
        classString.includes("lg:h-screen") ||
        classString.includes("md:h-screen") ||
        classString.includes("lg\\:h-screen") ||
        classString.includes("md\\:h-screen") ||
        classString.includes("md\\:min-h-screen") ||
        classString.includes("md:min-h-screen")
      ) {
        return true;
      }

      const vhPattern = /(?:h-\[|min-h-\[|max-h-\[)(?:.*?vh|calc\(.*?vh.*?\))/;
      if (vhPattern.test(classString)) {
        return true;
      }

      const computedStyle = window.getComputedStyle(element);
      const heightValue = computedStyle.height || "";
      const minHeightValue = computedStyle.minHeight || "";
      const maxHeightValue = computedStyle.maxHeight || "";

      const viewportUnits = ["vh", "dvh", "svh", "lvh"];
      for (const unit of viewportUnits) {
        if (
          heightValue.includes(unit) ||
          minHeightValue.includes(unit) ||
          maxHeightValue.includes(unit)
        ) {
          return true;
        }
      }

      return false;
    };

    const calculateHeight = () => {
      if (!mainRef.current || isCalculating) return;

      // Throttle calculations to prevent loops.
      const now = Date.now();
      if (now - lastCalculationTime < MIN_CALCULATION_INTERVAL) {
        return;
      }
      lastCalculationTime = now;

      isCalculating = true;

      try {
        const customBlock = mainRef.current.querySelector(".custom-block");

        let useViewportHeight = false;
        if (customBlock && hasViewportHeight(customBlock)) {
          useViewportHeight = true;
        }

        if (!useViewportHeight && mainRef.current) {
          const allElements = mainRef.current.querySelectorAll("*");
          for (let i = 0; i < Math.min(allElements.length, 100); i++) {
            if (hasViewportHeight(allElements[i])) {
              useViewportHeight = true;
              break;
            }
          }
        }

        if (useViewportHeight) {
          // For viewport-based heights, use a fixed large height to prevent loops.
          const fixedHeight = "100vh";
          if (lastSentHeight !== fixedHeight) {
            lastSentHeight = fixedHeight;
            mainRef.current.setAttribute("data-height", fixedHeight);
            if (window.parent && window.parent !== window) {
              window.parent.postMessage(
                { type: "blockPreviewHeight", height: fixedHeight, iframeId },
                "*"
              );
            }
          }
          return;
        }

        const bodyScrollHeight = document.body.scrollHeight;
        const bodyOffsetHeight = document.body.offsetHeight;

        const bodyStyle = window.getComputedStyle(document.body);
        const bodyMarginTop = parseInt(bodyStyle.marginTop, 10) || 0;
        const bodyMarginBottom = parseInt(bodyStyle.marginBottom, 10) || 0;

        let contentHeight = Math.max(bodyScrollHeight, bodyOffsetHeight);

        // Guard against runaway growth.
        const MAX_HEIGHT = 5000;
        if (contentHeight > MAX_HEIGHT) {
          if (typeof lastSentHeight === "number" && lastSentHeight < MAX_HEIGHT) {
            contentHeight = lastSentHeight;
          } else {
            contentHeight = MAX_HEIGHT;
          }
        }

        const totalHeight = contentHeight + bodyMarginTop + bodyMarginBottom + 10;

        // Only update if height changed by more than 5px to prevent micro-adjustments.
        const heightChanged =
          typeof lastSentHeight === "number" ? Math.abs(totalHeight - lastSentHeight) > 5 : true;

        if (heightChanged) {
          lastSentHeight = totalHeight;
          mainRef.current.setAttribute("data-height", `${totalHeight}`);

          if (window.parent && window.parent !== window) {
            window.parent.postMessage(
              { type: "blockPreviewHeight", height: totalHeight, iframeId },
              "*"
            );
          }
        }
      } finally {
        isCalculating = false;
      }
    };

    const COOKIE_BANNER_SELECTOR =
      '[class*="cookie"], [class*="Cookie"], [id*="cookie"], [id*="Cookie"], [id*="onetrust"], [class*="onetrust"], [class^="ot-"]';

    const hideCookieBanners = () => {
      const cookieBanners = document.querySelectorAll(COOKIE_BANNER_SELECTOR);
      cookieBanners.forEach((banner) => {
        (banner as HTMLElement).style.display = "none";
      });
    };

    const hideOtherElements = () => {
      if (mainRef.current) {
        const bodyChildren = document.body.children;
        for (let i = 0; i < bodyChildren.length; i++) {
          const element = bodyChildren[i];
          if (element !== mainRef.current && element.tagName.toLowerCase() !== "script") {
            (element as HTMLElement).style.display = "none";
          }
        }
        const loader = mainRef.current.querySelector(".loader");
        if (loader) {
          (loader as HTMLElement).style.display = "none";
        }

        hideCookieBanners();
      }
    };

    hideOtherElements();

    // Watch for dynamically added cookie banners.
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        mutation.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) {
            if (node.matches(COOKIE_BANNER_SELECTOR)) {
              node.style.display = "none";
            }
            const childCookieBanners = node.querySelectorAll(COOKIE_BANNER_SELECTOR);
            childCookieBanners.forEach((banner) => {
              (banner as HTMLElement).style.display = "none";
            });
          }
        });
      });
    });

    observer.observe(document.body, { childList: true, subtree: true });

    calculateHeight();

    // Recalculate after images load.
    const images = document.querySelectorAll("img");
    let loadedImages = 0;
    const totalImages = images.length;

    if (totalImages > 0) {
      images.forEach((img) => {
        if (img.complete) {
          loadedImages++;
          if (loadedImages === totalImages) {
            setTimeout(calculateHeight, 100);
          }
        } else {
          img.addEventListener("load", () => {
            loadedImages++;
            if (loadedImages === totalImages) {
              setTimeout(calculateHeight, 100);
            }
          });
          img.addEventListener("error", () => {
            loadedImages++;
            if (loadedImages === totalImages) {
              setTimeout(calculateHeight, 100);
            }
          });
        }
      });
    }

    // Fallback timings for fonts and other async content.
    const timeout1 = setTimeout(calculateHeight, 500);
    const timeout2 = setTimeout(calculateHeight, 1000);

    // Carousels need extra time to initialize.
    const emblaCarousels = document.querySelectorAll('.embla, [class*="carousel"]');
    if (emblaCarousels.length > 0) {
      setTimeout(calculateHeight, 2000);
      setTimeout(calculateHeight, 3000);
    } else {
      setTimeout(calculateHeight, 2000);
    }

    let lastWindowWidth = window.innerWidth;
    let lastWindowHeight = window.innerHeight;

    // Only recalculate on actual viewport resize, not iframe resize.
    const handleResize = () => {
      const currentWidth = window.innerWidth;
      const currentHeight = window.innerHeight;

      if (currentWidth !== lastWindowWidth || currentHeight !== lastWindowHeight) {
        lastWindowWidth = currentWidth;
        lastWindowHeight = currentHeight;
        calculateHeight();
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("load", calculateHeight);

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("load", calculateHeight);
      clearTimeout(timeout1);
      clearTimeout(timeout2);
      observer.disconnect();
      hideStyle.remove();
    };
  }, [postId, iframeId]);

  return (
    <main ref={mainRef} data-pageurl="block-preview" data-postid={postId} className="block-preview">
      <div className="loader fixed left-0 top-0 z-[9999] flex h-full w-full items-center justify-center bg-white text-primary">
        Loading...
      </div>
      {children}
    </main>
  );
}
