import { NextRequest, NextResponse } from "next/server";
import type { NextpressContext } from "../config";
import { isAllowedHost } from "./proxy-shared";

/**
 * Video proxy route handler factory. Streams video from the WordPress backend
 * with range-request support for seeking. Only fetches from localhost or the
 * configured API host.
 */
export function createVideoProxyHandler(ctx: NextpressContext) {
  const apiUrl = ctx.apiUrl;

  async function GET(request: NextRequest) {
    const url = request.nextUrl.searchParams.get("url");
    if (!url) {
      return NextResponse.json({ error: "URL parameter is required" }, { status: 400 });
    }

    try {
      if (!isAllowedHost(url, apiUrl)) {
        return NextResponse.json({ error: "Unauthorized video source" }, { status: 403 });
      }

      const range = request.headers.get("range");
      const headers: Record<string, string> = {};
      if (range) headers["Range"] = range;

      const response = await fetch(url, { headers, keepalive: true });
      if (!response.ok) {
        return NextResponse.json({ error: "Failed to fetch video" }, { status: response.status });
      }

      const responseHeaders = new Headers({
        "Content-Type": response.headers.get("content-type") || "video/mp4",
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Range",
      });

      const headersToForward = ["content-length", "content-range", "last-modified", "etag", "expires"];
      headersToForward.forEach((headerName) => {
        const headerValue = response.headers.get(headerName);
        if (headerValue) responseHeaders.set(headerName, headerValue);
      });

      return new NextResponse(response.body, { status: response.status, headers: responseHeaders });
    } catch (error) {
      console.error("Video proxy error:", error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  }

  async function HEAD(request: NextRequest) {
    const url = request.nextUrl.searchParams.get("url");
    if (!url) return new NextResponse(null, { status: 400 });

    try {
      if (!isAllowedHost(url, apiUrl)) {
        return new NextResponse(null, { status: 403 });
      }

      const response = await fetch(url, { method: "HEAD" });
      const headers = new Headers({
        "Content-Type": response.headers.get("content-type") || "video/mp4",
        "Content-Length": response.headers.get("content-length") || "",
        "Accept-Ranges": "bytes",
        "Cache-Control": "public, max-age=31536000, immutable",
      });

      return new NextResponse(null, { status: response.status, headers });
    } catch (error) {
      console.error("Video HEAD request error:", error);
      return new NextResponse(null, { status: 500 });
    }
  }

  return { GET, HEAD };
}
