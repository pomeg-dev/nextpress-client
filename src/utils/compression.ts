import * as pako from "pako";

/**
 * Decode the `content` payload the WordPress editor passes to the block preview.
 *
 * The editor compresses the block JSON with pako (raw deflate) and URL-safe
 * base64-encodes it so it survives a query string. This reverses that: URL-safe
 * base64 → bytes → inflate → UTF-8 string. The `import * as pako` form keeps it
 * working whether or not the consumer's tsconfig enables `esModuleInterop`.
 *
 * Returns `null` on any malformed input (never throws) so a bad preview link
 * degrades to an empty canvas rather than a 500.
 */
export function decompressFromUrlSafeBase64(urlSafeBase64: string): string | null {
  try {
    const base64 = urlSafeBase64.replace(/-/g, "+").replace(/_/g, "/");

    const padding = base64.length % 4;
    const paddedBase64 = padding ? base64 + "=".repeat(4 - padding) : base64;

    const binaryString = atob(paddedBase64);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const decompressed = pako.inflate(bytes);
    return new TextDecoder().decode(decompressed);
  } catch (error) {
    console.error("Error decompressing data:", error);
    return null;
  }
}
