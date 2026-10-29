import { NextRequest, NextResponse } from "next/server";
import type { NextpressContext } from "../config";
import { isAllowedHost } from "./proxy-shared";

/**
 * File proxy route handler factory (new in Mission 2026). Streams a file from
 * the WordPress backend as an attachment download. Only fetches from localhost
 * or the configured API host.
 */
export function createFileProxyHandler(ctx: NextpressContext) {
  const apiUrl = ctx.apiUrl;

  async function GET(request: NextRequest) {
    const url = request.nextUrl.searchParams.get("url");
    const filename = request.nextUrl.searchParams.get("filename") || "download";

    if (!url) {
      return NextResponse.json({ error: "URL parameter is required" }, { status: 400 });
    }

    try {
      if (!isAllowedHost(url, apiUrl)) {
        return NextResponse.json({ error: "Unauthorized file source" }, { status: 403 });
      }

      const response = await fetch(url);
      if (!response.ok) {
        return NextResponse.json({ error: "Failed to fetch file" }, { status: response.status });
      }

      const responseHeaders = new Headers({
        "Content-Type": response.headers.get("content-type") || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "public, max-age=31536000, immutable",
      });

      const contentLength = response.headers.get("content-length");
      if (contentLength) responseHeaders.set("content-length", contentLength);

      return new NextResponse(response.body, { status: response.status, headers: responseHeaders });
    } catch (error) {
      console.error("File proxy error:", error);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  }

  return { GET };
}
