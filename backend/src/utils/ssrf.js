import dns from "node:dns/promises";
import net from "node:net";
import { env } from "../config/env.js";

function parseIPv4MappedIPv6(address) {
  const lower = address.toLowerCase();
  if (!lower.startsWith("::ffff:")) return null;
  const suffix = lower.slice(7);
  if (net.isIPv4(suffix)) return suffix;

  const parts = suffix.split(":");
  if (parts.length === 2 && parts.every((part) => /^[0-9a-f]{1,4}$/.test(part))) {
    const hi = parseInt(parts[0], 16);
    const lo = parseInt(parts[1], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }
  return null;
}

function isPrivateIPv4(address) {
  const [a, b] = address.split(".").map(Number);
  return (
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a === 0 ||
    a >= 224
  );
}

export function isPrivateAddress(address) {
  const clean = String(address || "")
    .trim()
    .replace(/^\[|\]$/g, "")
    .split("%")[0]
    .toLowerCase();

  if (net.isIPv4(clean)) {
    return isPrivateIPv4(clean);
  }
  if (net.isIPv6(clean)) {
    const mappedIPv4 = parseIPv4MappedIPv6(clean);
    if (mappedIPv4) return isPrivateIPv4(mappedIPv4);

    return (
      clean === "::1" ||
      clean === "::" ||
      clean === "0:0:0:0:0:0:0:1" ||
      clean === "0:0:0:0:0:0:0:0" ||
      clean.startsWith("fc") ||
      clean.startsWith("fd") ||
      clean.startsWith("fe8") ||
      clean.startsWith("fe9") ||
      clean.startsWith("fea") ||
      clean.startsWith("feb") ||
      clean.startsWith("ff")
    );
  }
  return false;
}

export async function validateServiceUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("URL must be valid");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("URL must use HTTP or HTTPS");
  }
  if (env.ALLOW_PRIVATE_URLS) return;

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (hostname === "localhost" || hostname.endsWith(".localhost")) {
    throw new Error("Private and local URLs are not allowed");
  }
  if (net.isIP(hostname)) {
    if (isPrivateAddress(hostname)) throw new Error("Private and local URLs are not allowed");
    return;
  }

  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true });
  } catch {
    throw new Error("Unable to resolve service URL hostname");
  }

  if (!addresses.length || addresses.some(({ address }) => isPrivateAddress(address))) {
    throw new Error("Private and local URLs are not allowed");
  }
}
