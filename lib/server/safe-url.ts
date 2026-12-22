import dns from "node:dns/promises";
import net from "node:net";

function ipv4ToInt(ip: string): number {
  return ip.split(".").reduce((acc, octet) => (acc << 8) + Number(octet), 0) >>> 0;
}

function inCidr(ip: string, base: string, bits: number): boolean {
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (ipv4ToInt(ip) & mask) === (ipv4ToInt(base) & mask);
}

export function isLoopbackAddress(address: string): boolean {
  return (
    address === "127.0.0.1" ||
    address === "::1" ||
    address.startsWith("127.")
  );
}

export function isPrivateAddress(address: string): boolean {
  if (net.isIP(address) === 4) {
    return (
      inCidr(address, "10.0.0.0", 8) ||
      inCidr(address, "127.0.0.0", 8) ||
      inCidr(address, "169.254.0.0", 16) ||
      inCidr(address, "172.16.0.0", 12) ||
      inCidr(address, "192.168.0.0", 16) ||
      inCidr(address, "0.0.0.0", 8)
    );
  }

  if (net.isIP(address) === 6) {
    const normalized = address.toLowerCase();
    return (
      normalized === "::1" ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("fe80")
    );
  }

  return true;
}

export async function assertSafeLlmBaseUrl(raw: string): Promise<URL> {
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

  const hostname = url.hostname.toLowerCase();
  const published = Boolean(process.env.CURSOR_APP_ID?.trim());
  const loopbackName =
    hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";

  if (loopbackName) {
    if (published) {
      throw new Error("A published app cannot call a loopback model endpoint.");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new Error("The local model endpoint must use http or https.");
    }
    return url;
  }

  if (url.protocol !== "https:") {
    throw new Error("Remote model endpoints must use https.");
  }

  const records = await dns.lookup(hostname, { all: true });
  if (records.length === 0) {
    throw new Error("The model endpoint hostname could not be resolved.");
  }

  for (const record of records) {
    if (isPrivateAddress(record.address) || isLoopbackAddress(record.address)) {
      throw new Error("The model endpoint resolves to a private address.");
    }
  }

  return url;
}
