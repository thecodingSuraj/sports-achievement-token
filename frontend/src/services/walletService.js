import { BrowserProvider } from "ethers";
import { getNetworkConfig, SUPPORTED_CHAIN_IDS } from "../config/networks.js";

export function isMetaMaskInstalled() {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

export function createBrowserProvider() {
  if (!isMetaMaskInstalled()) {
    throw new Error("MetaMask is not installed. Please install the MetaMask browser extension to connect.");
  }
  return new BrowserProvider(window.ethereum);
}

export async function connectWallet() {
  if (!isMetaMaskInstalled()) {
    throw new Error("MetaMask is not installed. Install MetaMask from metamask.io to connect your wallet.");
  }

  const provider = new BrowserProvider(window.ethereum);
  const accounts = await provider.send("eth_requestAccounts", []);
  if (!accounts || !accounts.length) {
    throw new Error("No wallet account authorized in MetaMask.");
  }

  const signer = await provider.getSigner(accounts[0]);
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);

  return {
    provider,
    signer,
    address: await signer.getAddress(),
    chainId,
    isSupportedNetwork: SUPPORTED_CHAIN_IDS.includes(chainId),
  };
}

export async function getActiveSession() {
  if (!isMetaMaskInstalled()) return null;
  try {
    const accounts = await window.ethereum.request({ method: "eth_accounts" });
    if (!accounts || !accounts.length) return null;

    const provider = new BrowserProvider(window.ethereum);
    const signer = await provider.getSigner(accounts[0]);
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);

    return {
      provider,
      signer,
      address: await signer.getAddress(),
      chainId,
      isSupportedNetwork: SUPPORTED_CHAIN_IDS.includes(chainId),
    };
  } catch {
    return null;
  }
}

export async function switchNetwork(targetChainId) {
  if (!isMetaMaskInstalled()) {
    throw new Error("MetaMask is not installed.");
  }
  const config = getNetworkConfig(targetChainId);
  if (!config) {
    throw new Error(`Unsupported network chain ID: ${targetChainId}`);
  }

  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: config.chainIdHex }],
    });
  } catch (err) {
    // 4902 = chain not added in MetaMask yet
    if (err?.code === 4902 || err?.data?.originalError?.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: config.chainIdHex,
            chainName: config.name,
            rpcUrls: config.rpcUrls,
            nativeCurrency: config.nativeCurrency,
            blockExplorerUrls: config.blockExplorerUrls.length ? config.blockExplorerUrls : undefined,
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export function subscribeWalletEvents({ onAccountsChanged, onChainChanged }) {
  if (!isMetaMaskInstalled() || !window.ethereum.on) {
    return () => {};
  }

  const handleAccounts = (accounts) => onAccountsChanged?.(accounts || []);
  const handleChain = (chainIdHex) => {
    const parsed = parseInt(chainIdHex, 16);
    onChainChanged?.(Number.isFinite(parsed) ? parsed : null);
  };

  window.ethereum.on("accountsChanged", handleAccounts);
  window.ethereum.on("chainChanged", handleChain);

  return () => {
    if (window.ethereum.removeListener) {
      window.ethereum.removeListener("accountsChanged", handleAccounts);
      window.ethereum.removeListener("chainChanged", handleChain);
    }
  };
}
