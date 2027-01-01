import { formatUnits } from "ethers";

/**
 * Converts ethers v6, MetaMask, RPC, and OpenZeppelin ERC-20 errors into
 * concise, human-readable explanations.
 */
export function parseWeb3Error(error) {
  if (!error) return "An unexpected blockchain error occurred.";

  // User rejected in MetaMask
  if (
    error.code === 4001 ||
    error.code === "ACTION_REJECTED" ||
    error?.info?.error?.code === 4001 ||
    /user rejected|user denied|rejected the request/i.test(error.message || "")
  ) {
    return "Transaction rejected in MetaMask. No tokens were moved.";
  }

  // Pending MetaMask permission prompt
  if (error.code === -32002) {
    return "MetaMask already has a pending request open. Please open the extension and respond.";
  }

  // Insufficient ETH for gas
  if (error.code === "INSUFFICIENT_FUNDS" || /insufficient funds for gas/i.test(error.message || "")) {
    return "Insufficient ETH in the connected wallet to pay network gas fees.";
  }

  // Custom ERC-20 errors decoded by ethers
  const errName = error?.revert?.name || "";
  const errArgs = error?.revert?.args || [];
  if (errName === "ERC20InsufficientBalance") {
    const balance = errArgs[1] != null ? formatUnits(errArgs[1], 18) : "?";
    const needed = errArgs[2] != null ? formatUnits(errArgs[2], 18) : "?";
    return `Insufficient SAT balance: wallet holds ${balance} SAT, but ${needed} SAT is required.`;
  }
  if (errName === "ERC20InsufficientAllowance") {
    const allowance = errArgs[1] != null ? formatUnits(errArgs[1], 18) : "?";
    const needed = errArgs[2] != null ? formatUnits(errArgs[2], 18) : "?";
    return `Insufficient allowance: only ${allowance} SAT is approved, but ${needed} SAT was requested.`;
  }
  if (errName === "ERC20InvalidReceiver") {
    return "Invalid recipient address. Transfers to the zero address are blocked.";
  }
  if (errName === "ERC20InvalidSpender") {
    return "Invalid delegate/spender address. Approvals to the zero address are blocked.";
  }

  // String matching fallback for RPC revert payloads
  const raw = `${error?.shortMessage || ""} ${error?.reason || ""} ${error?.message || ""}`;
  if (/ERC20InsufficientBalance/i.test(raw)) {
    return "Insufficient SAT balance for this transfer.";
  }
  if (/ERC20InsufficientAllowance/i.test(raw)) {
    return "Insufficient SAT spending allowance for this delegated transfer.";
  }
  if (/ERC20InvalidReceiver/i.test(raw)) {
    return "Invalid recipient address (cannot send to zero address).";
  }
  if (/could not decode result data|BAD_DATA/i.test(raw)) {
    return "No valid SAT contract found at the configured address on this network. Verify the contract is deployed and restart/refresh.";
  }
  if (/ECONNREFUSED|Failed to fetch|network error|timeout|SERVER_ERROR/i.test(raw)) {
    return "RPC connection failed. Ensure your local Hardhat node or Sepolia RPC endpoint is running and reachable.";
  }
  if (/missing revert data/i.test(raw)) {
    return "Transaction reverted on-chain. Verify balance, allowance, and contract deployment address.";
  }

  return error.shortMessage || error.reason || error.message || "Transaction failed.";
}
