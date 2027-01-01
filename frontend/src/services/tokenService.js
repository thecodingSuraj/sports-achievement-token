import { Contract, JsonRpcProvider, ZeroAddress, formatUnits } from "ethers";
import { TOKEN_ABI, getDeploymentForChain } from "../config/contract.js";
import { getNetworkConfig } from "../config/networks.js";

/**
 * Checks whether bytecode exists at the configured contract address.
 * Guards against stale local deployment addresses after restarting Hardhat node.
 */
export async function verifyContractDeployed(provider, address) {
  if (!address) {
    return { deployed: false, reason: "Contract address is not configured for this network." };
  }
  try {
    const code = await provider.getCode(address);
    if (!code || code === "0x") {
      return {
        deployed: false,
        reason: `No smart contract bytecode found at ${address}. If you restarted your local Hardhat node, redeploy with "npm run deploy:local" and refresh.`,
      };
    }
    return { deployed: true };
  } catch (err) {
    return {
      deployed: false,
      reason: err?.message || "Failed to reach blockchain RPC node while verifying contract.",
    };
  }
}

export function getReadProvider(chainId, walletProvider) {
  if (walletProvider) return walletProvider;
  const net = getNetworkConfig(chainId);
  if (!net || !net.rpcUrls.length) return null;
  return new JsonRpcProvider(net.rpcUrls[0], chainId);
}

export async function loadDashboardSnapshot({ provider, chainId, account }) {
  const deployment = getDeploymentForChain(chainId);
  if (!deployment.address) {
    return {
      deployment,
      deployed: false,
      reason: `No SAT contract address configured for Chain ID ${chainId}.`,
    };
  }

  const check = await verifyContractDeployed(provider, deployment.address);
  if (!check.deployed) {
    return {
      deployment,
      deployed: false,
      reason: check.reason,
    };
  }

  const contract = new Contract(deployment.address, TOKEN_ABI, provider);
  const [name, symbol, decimalsRaw, totalSupply, walletBalance, treasuryBalance, blockNumber] =
    await Promise.all([
      contract.name(),
      contract.symbol(),
      contract.decimals(),
      contract.totalSupply(),
      account ? contract.balanceOf(account) : Promise.resolve(null),
      deployment.treasury ? contract.balanceOf(deployment.treasury) : Promise.resolve(null),
      provider.getBlockNumber(),
    ]);

  const decimals = Number(decimalsRaw);

  return {
    deployment,
    deployed: true,
    name,
    symbol,
    decimals,
    totalSupply,
    walletBalance,
    treasuryBalance,
    blockNumber,
  };
}

export async function fetchBalance(provider, contractAddress, targetAddress) {
  const contract = new Contract(contractAddress, TOKEN_ABI, provider);
  const [raw, decimalsRaw, symbol] = await Promise.all([
    contract.balanceOf(targetAddress),
    contract.decimals(),
    contract.symbol(),
  ]);
  return { raw, decimals: Number(decimalsRaw), symbol };
}

export async function fetchAllowance(provider, contractAddress, ownerAddress, spenderAddress) {
  const contract = new Contract(contractAddress, TOKEN_ABI, provider);
  const [raw, decimalsRaw, symbol] = await Promise.all([
    contract.allowance(ownerAddress, spenderAddress),
    contract.decimals(),
    contract.symbol(),
  ]);
  return { raw, decimals: Number(decimalsRaw), symbol };
}

/**
 * Fetches real on-chain Transfer & Approval logs from the deployed contract.
 * Caps block lookback range for public RPC compatibility.
 */
export async function fetchChainEvents(provider, contractAddress, decimals = 18, maxLookback = 10000) {
  const latestBlock = await provider.getBlockNumber();
  const fromBlock = Math.max(0, latestBlock - maxLookback);
  const contract = new Contract(contractAddress, TOKEN_ABI, provider);

  const [transferLogs, approvalLogs] = await Promise.all([
    contract.queryFilter(contract.filters.Transfer(), fromBlock, latestBlock),
    contract.queryFilter(contract.filters.Approval(), fromBlock, latestBlock),
  ]);

  const uniqueBlocks = new Set([
    ...transferLogs.map((l) => l.blockNumber),
    ...approvalLogs.map((l) => l.blockNumber),
  ]);
  const blockTimes = new Map();
  await Promise.all(
    [...uniqueBlocks].slice(-40).map(async (bn) => {
      try {
        const block = await provider.getBlock(bn);
        if (block) blockTimes.set(bn, Number(block.timestamp) * 1000);
      } catch {
        // Ignore single block timestamp fetch failure
      }
    })
  );

  const events = [];

  for (const log of transferLogs) {
    const from = log.args[0];
    const to = log.args[1];
    const value = log.args[2];
    const isMint = from.toLowerCase() === ZeroAddress.toLowerCase();
    events.push({
      id: `chain-${log.transactionHash}-${log.index}`,
      txHash: log.transactionHash,
      type: isMint ? "Initial Mint" : "Transfer",
      from,
      to,
      amount: formatUnits(value, decimals),
      status: "confirmed",
      blockNumber: log.blockNumber,
      timestamp: blockTimes.get(log.blockNumber) || null,
      source: "chain",
      label: isMint ? "Genesis Supply Minted to Treasury" : "",
    });
  }

  for (const log of approvalLogs) {
    const owner = log.args[0];
    const spender = log.args[1];
    const value = log.args[2];
    events.push({
      id: `chain-${log.transactionHash}-${log.index}`,
      txHash: log.transactionHash,
      type: value === 0n ? "Revoke Allowance" : "Approve",
      from: owner,
      to: spender,
      amount: formatUnits(value, decimals),
      status: "confirmed",
      blockNumber: log.blockNumber,
      timestamp: blockTimes.get(log.blockNumber) || null,
      source: "chain",
      label: value === 0n ? "Allowance revoked to 0" : "Captain spending allowance updated",
    });
  }

  return events.sort((a, b) => (b.blockNumber || 0) - (a.blockNumber || 0));
}

export async function executeTransfer({ signer, contractAddress, recipient, amountWei }) {
  const contract = new Contract(contractAddress, TOKEN_ABI, signer);
  const tx = await contract.transfer(recipient, amountWei);
  return tx;
}

export async function executeApprove({ signer, contractAddress, spender, amountWei }) {
  const contract = new Contract(contractAddress, TOKEN_ABI, signer);
  const tx = await contract.approve(spender, amountWei);
  return tx;
}

export async function executeTransferFrom({ signer, contractAddress, owner, recipient, amountWei }) {
  const contract = new Contract(contractAddress, TOKEN_ABI, signer);
  const tx = await contract.transferFrom(owner, recipient, amountWei);
  return tx;
}
