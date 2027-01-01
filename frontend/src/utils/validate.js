import { isAddress, parseUnits, ZeroAddress } from "ethers";

export function validateAddress(raw, label = "Wallet address") {
  const value = (raw || "").trim();
  if (!value) {
    return { valid: false, error: `${label} is required.` };
  }
  if (!isAddress(value)) {
    return { valid: false, error: `Invalid ${label.toLowerCase()} format (expected 0x + 40 hex characters).` };
  }
  if (value.toLowerCase() === ZeroAddress.toLowerCase()) {
    return { valid: false, error: `${label} cannot be the zero address (0x0000…0000).` };
  }
  return { valid: true, value };
}

export function validateTokenAmount(raw, decimals = 18, { allowZero = false, label = "Amount" } = {}) {
  const value = String(raw ?? "").trim();
  if (!value) {
    return { valid: false, error: `${label} is required.` };
  }
  if (!/^\d+(\.\d+)?$/.test(value)) {
    return { valid: false, error: `${label} must be a valid positive number.` };
  }

  const [, frac = ""] = value.split(".");
  if (frac.length > decimals) {
    return { valid: false, error: `${label} cannot have more than ${decimals} decimal places.` };
  }

  let parsed;
  try {
    parsed = parseUnits(value, decimals);
  } catch {
    return { valid: false, error: `Could not parse ${label.toLowerCase()}.` };
  }

  if (!allowZero && parsed <= 0n) {
    return { valid: false, error: `${label} must be greater than 0 SAT.` };
  }
  if (allowZero && parsed < 0n) {
    return { valid: false, error: `${label} cannot be negative.` };
  }

  return { valid: true, value, wei: parsed };
}
