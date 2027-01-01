import { formatUnits } from "ethers";

export function shortenAddress(address, start = 6, end = 4) {
  if (!address || typeof address !== "string") return "—";
  if (address.length <= start + end + 2) return address;
  return `${address.slice(0, start)}…${address.slice(-end)}`;
}

export function shortenHash(hash) {
  if (!hash || typeof hash !== "string") return "—";
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

export function formatTokenAmount(rawBigInt, decimals = 18, maxFrac = 4) {
  if (rawBigInt === null || rawBigInt === undefined) return "—";
  try {
    const str = formatUnits(rawBigInt, decimals);
    const [intPart, fracPart = ""] = str.split(".");
    const formattedInt = Number(intPart).toLocaleString("en-US");
    const trimmedFrac = fracPart.slice(0, maxFrac).replace(/0+$/, "");
    return trimmedFrac ? `${formattedInt}.${trimmedFrac}` : formattedInt;
  } catch {
    return "0";
  }
}

export function formatDateTime(timestampMs) {
  if (!timestampMs) return "—";
  const d = new Date(timestampMs);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function copyToClipboard(text) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  }
}
