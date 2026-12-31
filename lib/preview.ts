import { lookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import ipaddr from "ipaddr.js";

export function isPublicAddress(address: string) {
  const ip = ipaddr.parse(address);
  if (ip.range() !== "unicast") return false;
  // Only globally routable IPv6 space. Exclude transition and special allocations.
  if (ip instanceof ipaddr.IPv6) {
    return ip.match(ipaddr.IPv6.parse("2000::"), 3)
      && !ip.match(ipaddr.IPv6.parse("2001::"), 23)
      && !ip.match(ipaddr.IPv6.parse("3fff::"), 20);
  }
  return address !== "168.63.129.16" && !ip.match(ipaddr.IPv4.parse("198.18.0.0"), 15);
}

async function requestPreview(url: URL, signal: AbortSignal) {
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.port) {
    throw new RangeError("Unsupported URL");
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const answers = await lookup(host, { all: true, verbatim: false });
  if (!answers.length || !answers.every(answer => isPublicAddress(answer.address))) {
    throw new RangeError("Non-public destination");
  }
  const { address, family } = answers[0];
  const transport = url.protocol === "https:" ? https : http;
  return new Promise<http.IncomingMessage>((resolve, reject) => {
    // Keep the URL for TLS identity and Host. Never resolve it again or reuse a socket.
    transport.get(url, {
      agent: false,
      signal,
      family,
      lookup: (_host, _options, callback) => callback(null, address, family),
      headers: { Accept: "text/html,application/xhtml+xml", "Accept-Encoding": "identity" },
    }, resolve).on("error", reject);
  });
}

export async function fetchPreview(input: string) {
  let url = new URL(input);
  const signal = AbortSignal.timeout(5000);
  for (let hop = 0; hop <= 3; hop++) {
    const response = await requestPreview(url, signal);
    try {
      const status = response.statusCode ?? 0;
      if (status >= 300 && status < 400 && response.headers.location) {
        url = new URL(response.headers.location, url);
        continue;
      }
      if (status < 200 || status >= 300) return null;
      const chunks: Buffer[] = [];
      let remaining = 1_000_000;
      for await (const chunk of response) {
        chunks.push(chunk.subarray(0, remaining));
        remaining -= chunk.length;
        if (remaining <= 0) break;
      }
      return { html: Buffer.concat(chunks).toString("utf8"), url: url.href };
    } finally {
      response.destroy();
    }
  }
  return null;
}
