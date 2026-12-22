import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";

export interface SafeEndpoint {
  url: URL;
  addresses: string[];
}

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

function inCidr(ip: string, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

function unwrapMappedAddress(address: string): string {
  const normalized = address.toLowerCase();
  if (normalized.startsWith("::ffff:")) return normalized.slice(7);
  return normalized;
}

export function isLoopbackAddress(address: string): boolean {
  const ip = unwrapMappedAddress(address);
  return ip === "127.0.0.1" || ip === "::1" || ip.startsWith("127.");
}

export function isPrivateAddress(address: string): boolean {
  const ip = unwrapMappedAddress(address);

  if (net.isIP(ip) === 4) {
    return (
      inCidr(ip, "10.0.0.0", 8) ||
      inCidr(ip, "127.0.0.0", 8) ||
      inCidr(ip, "169.254.0.0", 16) ||
      inCidr(ip, "172.16.0.0", 12) ||
      inCidr(ip, "192.168.0.0", 16) ||
      inCidr(ip, "0.0.0.0", 8) ||
      inCidr(ip, "100.64.0.0", 10)
    );
  }

  if (net.isIP(ip) === 6) {
    return (
      ip === "::1" ||
      ip === "::" ||
      ip.startsWith("fc") ||
      ip.startsWith("fd") ||
      ip.startsWith("fe80")
    );
  }

  return true;
}

function assertPublicOrAllowedLoopback(addresses: string[], allowLoopback: boolean) {
  if (addresses.length === 0) {
    throw new Error("The model endpoint hostname could not be resolved.");
  }

  for (const address of addresses) {
    if (isLoopbackAddress(address)) {
      if (!allowLoopback) {
        throw new Error("The model endpoint resolves to a private address.");
      }
      continue;
    }
    if (isPrivateAddress(address)) {
      throw new Error("The model endpoint resolves to a private address.");
    }
  }
}

export async function assertSafeLlmBaseUrl(raw: string): Promise<SafeEndpoint> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("The model endpoint is not a valid URL.");
  }

  if (url.username || url.password) {
    throw new Error("The model endpoint cannot include credentials.");
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("The model endpoint must use http or https.");
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const published = Boolean(process.env.CURSOR_APP_ID?.trim());
  const loopbackName =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

  if (loopbackName) {
    if (published) {
      throw new Error("A published app cannot call a loopback model endpoint.");
    }
    const addresses = hostname === "localhost" ? ["127.0.0.1"] : [hostname];
    return { url, addresses };
  }

  if (url.protocol !== "https:") {
    throw new Error("Remote model endpoints must use https.");
  }

  if (net.isIP(hostname)) {
    assertPublicOrAllowedLoopback([hostname], false);
    return { url, addresses: [hostname] };
  }

  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  const addresses = records.map((record) => record.address);
  assertPublicOrAllowedLoopback(addresses, false);
  return { url, addresses };
}

export async function fetchPinned(
  endpoint: SafeEndpoint,
  pathSuffix: string,
  init: {
    headers: Record<string, string>;
    body: string;
    timeoutMs: number;
  },
): Promise<{ status: number; text: string }> {
  const target = new URL(endpoint.url.toString());
  const basePath = target.pathname.replace(/\/+$/, "");
  target.pathname = `${basePath}${pathSuffix}`;
  target.search = "";
  target.hash = "";

  const transport = target.protocol === "https:" ? https : http;
  const addresses = endpoint.addresses;

  return new Promise((resolve, reject) => {
    const request = transport.request(
      target,
      {
        method: "POST",
        headers: init.headers,
        lookup: (_hostname, options, callback) => {
          const records = addresses.map((address) => ({
            address,
            family: net.isIP(unwrapMappedAddress(address)) === 6 ? 6 : 4,
          }));
          if (typeof options === "object" && options && "all" in options && options.all) {
            callback(null, records);
            return;
          }
          const first = records[0];
          callback(null, first.address, first.family);
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          response.resume();
          reject(new Error("The model endpoint redirected."));
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > 200_000) {
            request.destroy();
            reject(new Error("The model response was too large."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({ status, text: Buffer.concat(chunks).toString("utf8") });
        });
      },
    );

    const timer = setTimeout(() => {
      request.destroy();
      reject(new Error("The model request timed out."));
    }, init.timeoutMs);

    request.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    request.on("close", () => clearTimeout(timer));
    request.write(init.body);
    request.end();
  });
}
