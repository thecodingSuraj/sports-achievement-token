export const SUPPORTED_NETWORKS = {
  31337: {
    chainId: 31337,
    chainIdHex: "0x7a69",
    name: "Hardhat Local",
    shortName: "LOCALHOST",
    rpcUrls: ["http://127.0.0.1:8545"],
    nativeCurrency: {
      name: "Hardhat ETH",
      symbol: "ETH",
      decimals: 18,
    },
    blockExplorerUrls: [],
    isTestnet: true,
  },
  11155111: {
    chainId: 11155111,
    chainIdHex: "0xaa36a7",
    name: "Ethereum Sepolia",
    shortName: "SEPOLIA",
    rpcUrls: [import.meta.env.VITE_SEPOLIA_RPC_URL || "https://rpc.sepolia.org"],
    nativeCurrency: {
      name: "Sepolia ETH",
      symbol: "ETH",
      decimals: 18,
    },
    blockExplorerUrls: ["https://sepolia.etherscan.io"],
    isTestnet: true,
  },
};

export const SUPPORTED_CHAIN_IDS = Object.keys(SUPPORTED_NETWORKS).map(Number);

export function getNetworkConfig(chainId) {
  return SUPPORTED_NETWORKS[Number(chainId)] || null;
}

export function getTxExplorerUrl(chainId, txHash) {
  if (!txHash) return null;
  const net = getNetworkConfig(chainId);
  if (!net || !net.blockExplorerUrls.length) return null;
  return `${net.blockExplorerUrls[0]}/tx/${txHash}`;
}

export function getAddressExplorerUrl(chainId, address) {
  if (!address) return null;
  const net = getNetworkConfig(chainId);
  if (!net || !net.blockExplorerUrls.length) return null;
  return `${net.blockExplorerUrls[0]}/address/${address}`;
}
