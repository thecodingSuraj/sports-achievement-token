import addressBook from "./contract-addresses.json";
import artifact from "./SportsAchievementToken.json";

export const TOKEN_ABI = artifact.abi;

export const DEFAULT_CHAIN_ID = Number(import.meta.env.VITE_DEFAULT_CHAIN_ID || 31337);

export function getDeploymentForChain(chainId) {
  const id = String(chainId);
  const envAddress =
    id === "31337"
      ? (import.meta.env.VITE_SAT_CONTRACT_ADDRESS_LOCAL || "").trim()
      : id === "11155111"
        ? (import.meta.env.VITE_SAT_CONTRACT_ADDRESS_SEPOLIA || "").trim()
        : "";

  const record = addressBook?.networks?.[id] || {};
  const address = envAddress || (record.address || "").trim();

  return {
    chainId: Number(id),
    name: record.name || "",
    address,
    treasury: (record.treasury || "").trim(),
    deploymentTxHash: (record.deploymentTxHash || "").trim(),
    blockNumber: record.blockNumber ?? null,
    deployedAt: record.deployedAt || "",
    source: envAddress ? "env" : record.address ? "config" : "none",
  };
}
