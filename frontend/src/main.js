import { DEFAULT_CHAIN_ID, getDeploymentForChain } from "./config/contract.js";
import { getNetworkConfig, SUPPORTED_CHAIN_IDS, getTxExplorerUrl } from "./config/networks.js";
import {
  connectWallet,
  getActiveSession,
  isMetaMaskInstalled,
  switchNetwork,
  subscribeWalletEvents,
} from "./services/walletService.js";
import {
  getReadProvider,
  loadDashboardSnapshot,
  fetchChainEvents,
  executeTransfer,
  executeApprove,
  executeTransferFrom,
} from "./services/tokenService.js";
import {
  loadSessionTxs,
  saveSessionTxs,
  clearSessionTxs,
  mergeTimelineRecords,
} from "./services/txStore.js";
import { parseWeb3Error } from "./utils/errors.js";
import { renderSidebar } from "./components/sidebar.js";
import { renderTopbar } from "./components/topbar.js";
import { showToast } from "./components/toast.js";
import { renderDashboardPage } from "./pages/dashboard.js";
import { renderAwardsPage } from "./pages/awards.js";
import { renderWalletPage } from "./pages/wallet.js";
import { renderCaptainPage } from "./pages/captain.js";
import { renderTimelinePage } from "./pages/timeline.js";

const state = {
  activePage: "dashboard",
  connected: false,
  account: "",
  signer: null,
  walletProvider: null,
  readProvider: null,
  chainId: DEFAULT_CHAIN_ID,
  isSupportedNetwork: SUPPORTED_CHAIN_IDS.includes(DEFAULT_CHAIN_ID),
  loadingSnapshot: false,
  txPending: false,
  snapshot: null,
  sessionTxs: [],
  chainEvents: [],
  timeline: [],
  banner: null,
};

const sidebarEl = document.getElementById("sidebar");
const overlayEl = document.getElementById("sidebar-overlay");
const topbarEl = document.getElementById("topbar");
const bannerEl = document.getElementById("status-banner");
const pageRootEl = document.getElementById("page-root");

function setMobileMenu(open) {
  sidebarEl.classList.toggle("open", open);
  overlayEl.classList.toggle("open", open);
}

function updateBanner() {
  if (!state.banner) {
    bannerEl.classList.add("hidden");
    bannerEl.innerHTML = "";
    return;
  }
  bannerEl.className = `status-banner ${state.banner.type || ""}`;
  bannerEl.innerHTML = `
    <span>${state.banner.text}</span>
    ${
      state.banner.actionLabel
        ? `<button type="button" class="btn btn-white btn-sm" id="banner-action-btn">${state.banner.actionLabel}</button>`
        : ""
    }
  `;
  bannerEl.querySelector("#banner-action-btn")?.addEventListener("click", () => {
    state.banner.onAction?.();
  });
}

function syncTimeline() {
  state.timeline = mergeTimelineRecords(state.sessionTxs, state.chainEvents);
}

function recordSessionTx(entry) {
  const deployment = getDeploymentForChain(state.chainId);
  state.sessionTxs = [entry, ...state.sessionTxs];
  if (deployment.address) {
    saveSessionTxs(state.chainId, deployment.address, state.sessionTxs);
  }
  syncTimeline();
}

function updateSessionTx(tempId, patch) {
  const deployment = getDeploymentForChain(state.chainId);
  state.sessionTxs = state.sessionTxs.map((tx) =>
    tx.id === tempId ? { ...tx, ...patch } : tx
  );
  if (deployment.address) {
    saveSessionTxs(state.chainId, deployment.address, state.sessionTxs);
  }
  syncTimeline();
}

function renderAll() {
  renderSidebar(sidebarEl, state, {
    onNavigate: (page) => {
      state.activePage = page;
      renderAll();
      pageRootEl.classList.remove("page-enter");
      void pageRootEl.offsetWidth;
      pageRootEl.classList.add("page-enter");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    onCloseMobile: () => setMobileMenu(false),
  });

  renderTopbar(topbarEl, state, {
    onOpenMobile: () => setMobileMenu(true),
    onConnect: handleConnect,
    onDisconnect: handleDisconnect,
    onSwitchNetwork: handleSwitchNetwork,
    onRefresh: refreshBlockchainState,
  });

  updateBanner();

  if (state.activePage === "dashboard") {
    renderDashboardPage(pageRootEl, state, {
      onNavigate: (p) => {
        state.activePage = p;
        renderAll();
      },
      onConnect: handleConnect,
      onRefresh: refreshBlockchainState,
    });
  } else if (state.activePage === "awards") {
    renderAwardsPage(pageRootEl, state, {
      onIssueAward: ({ activityLabel, recipient, amount, amountWei }) =>
        runWriteTx({
          type: "Sports Award",
          label: activityLabel,
          from: state.account,
          to: recipient,
          amount,
          executor: (addr) =>
            executeTransfer({
              signer: state.signer,
              contractAddress: addr,
              recipient,
              amountWei,
            }),
        }),
      onCancelAward: ({ activityLabel, recipient, amount }) => {
        recordSessionTx({
          id: `cancel-${Date.now()}`,
          txHash: "",
          type: "Award Cancelled",
          label: `${activityLabel} (cancelled before signing)`,
          from: state.account || "0x0000000000000000000000000000000000000000",
          to: recipient,
          amount,
          status: "cancelled",
          blockNumber: null,
          timestamp: Date.now(),
          source: "session",
        });
        renderAll();
      },
    });
  } else if (state.activePage === "wallet") {
    renderWalletPage(pageRootEl, state, {
      onConnect: handleConnect,
      onDisconnect: handleDisconnect,
      onTransfer: ({ recipient, amount, amountWei }) =>
        runWriteTx({
          type: "Transfer",
          label: "Direct ERC-20 transfer",
          from: state.account,
          to: recipient,
          amount,
          executor: (addr) =>
            executeTransfer({
              signer: state.signer,
              contractAddress: addr,
              recipient,
              amountWei,
            }),
        }),
    });
  } else if (state.activePage === "captain") {
    renderCaptainPage(pageRootEl, state, {
      onApprove: ({ spender, amount, amountWei }) =>
        runWriteTx({
          type: amountWei === 0n ? "Revoke Allowance" : "Approve",
          label: amountWei === 0n ? "Allowance set to 0 SAT" : "Captain spending permission granted",
          from: state.account,
          to: spender,
          amount,
          executor: (addr) =>
            executeApprove({
              signer: state.signer,
              contractAddress: addr,
              spender,
              amountWei,
            }),
        }),
      onRevoke: ({ spender }) =>
        runWriteTx({
          type: "Revoke Allowance",
          label: "Captain spending allowance revoked",
          from: state.account,
          to: spender,
          amount: "0",
          executor: (addr) =>
            executeApprove({
              signer: state.signer,
              contractAddress: addr,
              spender,
              amountWei: 0n,
            }),
        }),
      onTransferFrom: ({ owner, recipient, amount, amountWei }) =>
        runWriteTx({
          type: "Delegated Transfer",
          label: `Delegated spend signed by ${state.account.slice(0, 6)}…`,
          from: owner,
          to: recipient,
          amount,
          executor: (addr) =>
            executeTransferFrom({
              signer: state.signer,
              contractAddress: addr,
              owner,
              recipient,
              amountWei,
            }),
        }),
    });
  } else if (state.activePage === "timeline") {
    renderTimelinePage(pageRootEl, state, {
      onRefresh: refreshBlockchainState,
      onClearSessionNotes: () => {
        const deployment = getDeploymentForChain(state.chainId);
        clearSessionTxs(state.chainId, deployment.address);
        state.sessionTxs = [];
        syncTimeline();
        showToast({
          title: "Session Notes Cleared",
          message: "Confirmed on-chain blockchain logs remain untouched.",
          type: "info",
        });
        renderAll();
      },
    });
  }
}

async function refreshBlockchainState() {
  state.loadingSnapshot = true;
  state.banner = null;
  renderAll();

  try {
    const netConfig = getNetworkConfig(state.chainId);
    state.isSupportedNetwork = Boolean(netConfig);

    if (state.connected && !state.isSupportedNetwork) {
      state.snapshot = null;
      state.chainEvents = [];
      syncTimeline();
      state.banner = {
        type: "warning",
        text: `Unsupported network detected (Chain ID ${state.chainId}). Switch to Hardhat Local (31337) or Ethereum Sepolia (11155111).`,
        actionLabel: "Switch to Hardhat (31337)",
        onAction: () => handleSwitchNetwork(31337),
      };
      return;
    }

    const provider = getReadProvider(state.chainId, state.walletProvider);
    state.readProvider = provider;

    if (!provider) {
      state.snapshot = null;
      state.banner = {
        type: "error",
        text: `No RPC endpoint available for Chain ID ${state.chainId}.`,
      };
      return;
    }

    const snap = await loadDashboardSnapshot({
      provider,
      chainId: state.chainId,
      account: state.connected ? state.account : null,
    });
    state.snapshot = snap;

    if (!snap.deployed) {
      state.chainEvents = [];
      state.sessionTxs = [];
      syncTimeline();
      state.banner = {
        type: "warning",
        text: snap.reason || "SAT contract is not deployed on this network.",
      };
      return;
    }

    // Load session notes keyed by current chainId + contract address
    state.sessionTxs = loadSessionTxs(state.chainId, snap.deployment.address);
    try {
      state.chainEvents = await fetchChainEvents(
        provider,
        snap.deployment.address,
        snap.decimals
      );
    } catch {
      state.chainEvents = [];
    }
    syncTimeline();
  } catch (err) {
    state.snapshot = null;
    state.banner = {
      type: "error",
      text: parseWeb3Error(err),
    };
  } finally {
    state.loadingSnapshot = false;
    renderAll();
  }
}

async function runWriteTx({ type, label, from, to, amount, executor }) {
  if (state.txPending) {
    showToast({
      title: "Transaction in Progress",
      message: "Wait for the current transaction to confirm before submitting another.",
      type: "warning",
    });
    return false;
  }
  if (!state.connected || !state.signer) {
    showToast({ title: "Wallet Not Connected", message: "Connect MetaMask first.", type: "error" });
    return false;
  }
  if (!state.isSupportedNetwork) {
    showToast({
      title: "Wrong Network",
      message: "Switch MetaMask to Hardhat Local (31337) or Ethereum Sepolia (11155111).",
      type: "error",
    });
    return false;
  }
  if (!state.snapshot?.deployed) {
    showToast({
      title: "Contract Not Deployed",
      message: "Deploy SportsAchievementToken on the active network first.",
      type: "error",
    });
    return false;
  }

  state.txPending = true;
  const tempId = `tx-${Date.now()}`;
  renderAll();

  try {
    showToast({
      title: "Authorize in MetaMask",
      message: `Please sign the ${type} transaction in your wallet.`,
      type: "info",
      duration: 4000,
    });

    const tx = await executor(state.snapshot.deployment.address);
    recordSessionTx({
      id: tempId,
      txHash: tx.hash,
      type,
      label,
      from,
      to,
      amount,
      status: "pending",
      blockNumber: null,
      timestamp: Date.now(),
      source: "session",
    });
    renderAll();

    showToast({
      title: "Transaction Submitted",
      message: `Waiting for confirmation (${tx.hash.slice(0, 10)}…)`,
      type: "info",
      duration: 4500,
    });

    const receipt = await tx.wait();
    if (!receipt || receipt.status !== 1) {
      throw new Error("Transaction reverted on-chain.");
    }

    updateSessionTx(tempId, {
      status: "confirmed",
      blockNumber: receipt.blockNumber,
    });

    const explorerUrl = getTxExplorerUrl(state.chainId, receipt.hash);
    showToast({
      title: `${type} Confirmed`,
      message: explorerUrl
        ? `Block #${receipt.blockNumber} · Confirmed on Sepolia.`
        : `Block #${receipt.blockNumber} · Hash ${receipt.hash.slice(0, 12)}…`,
      type: "success",
      duration: 6000,
    });

    await refreshBlockchainState();
    return true;
  } catch (err) {
    const message = parseWeb3Error(err);
    const exists = state.sessionTxs.some((t) => t.id === tempId);
    if (exists) {
      updateSessionTx(tempId, { status: "rejected", label: `${label} — ${message}` });
    } else {
      recordSessionTx({
        id: tempId,
        txHash: "",
        type,
        label: `${label} — ${message}`,
        from,
        to,
        amount,
        status: "rejected",
        blockNumber: null,
        timestamp: Date.now(),
        source: "session",
      });
    }
    showToast({
      title: `${type} Failed`,
      message,
      type: "error",
      duration: 6500,
    });
    return false;
  } finally {
    state.txPending = false;
    renderAll();
  }
}

async function handleConnect() {
  if (!isMetaMaskInstalled()) {
    showToast({
      title: "MetaMask Not Installed",
      message: "Install the MetaMask browser extension to connect your wallet.",
      type: "error",
      duration: 7000,
    });
    return;
  }
  try {
    const session = await connectWallet();
    state.connected = true;
    state.account = session.address;
    state.signer = session.signer;
    state.walletProvider = session.provider;
    state.chainId = session.chainId;
    state.isSupportedNetwork = session.isSupportedNetwork;

    showToast({
      title: "Wallet Connected",
      message: `${session.address.slice(0, 6)}…${session.address.slice(-4)}`,
      type: "success",
    });
    await refreshBlockchainState();
  } catch (err) {
    showToast({
      title: "Connection Rejected",
      message: parseWeb3Error(err),
      type: "error",
    });
  }
}

function handleDisconnect() {
  state.connected = false;
  state.account = "";
  state.signer = null;
  state.walletProvider = null;
  state.chainId = DEFAULT_CHAIN_ID;
  state.isSupportedNetwork = SUPPORTED_CHAIN_IDS.includes(DEFAULT_CHAIN_ID);
  showToast({
    title: "Session Disconnected",
    message: "Wallet session reset locally. Reconnect anytime via MetaMask.",
    type: "info",
  });
  refreshBlockchainState();
}

async function handleSwitchNetwork(targetChainId) {
  try {
    await switchNetwork(targetChainId);
    const session = await getActiveSession();
    if (session) {
      state.walletProvider = session.provider;
      state.signer = session.signer;
      state.chainId = session.chainId;
      state.isSupportedNetwork = session.isSupportedNetwork;
    }
    await refreshBlockchainState();
  } catch (err) {
    showToast({
      title: "Network Switch Failed",
      message: parseWeb3Error(err),
      type: "error",
    });
  }
}

async function init() {
  overlayEl.addEventListener("click", () => setMobileMenu(false));

  // Restore already-authorized MetaMask session silently
  const session = await getActiveSession();
  if (session) {
    state.connected = true;
    state.account = session.address;
    state.signer = session.signer;
    state.walletProvider = session.provider;
    state.chainId = session.chainId;
    state.isSupportedNetwork = session.isSupportedNetwork;
  }

  subscribeWalletEvents({
    onAccountsChanged: async (accounts) => {
      if (!accounts.length) {
        handleDisconnect();
        return;
      }
      const next = await getActiveSession();
      if (next) {
        state.connected = true;
        state.account = next.address;
        state.signer = next.signer;
        state.walletProvider = next.provider;
        state.chainId = next.chainId;
        state.isSupportedNetwork = next.isSupportedNetwork;
        showToast({
          title: "Account Changed",
          message: `Active wallet: ${next.address.slice(0, 6)}…${next.address.slice(-4)}`,
          type: "info",
        });
        await refreshBlockchainState();
      }
    },
    onChainChanged: async (newChainId) => {
      const next = await getActiveSession();
      state.chainId = newChainId ?? DEFAULT_CHAIN_ID;
      if (next) {
        state.walletProvider = next.provider;
        state.signer = next.signer;
        state.account = next.address;
      }
      state.isSupportedNetwork = SUPPORTED_CHAIN_IDS.includes(state.chainId);
      showToast({
        title: "Network Changed",
        message: `Switched to Chain ID ${state.chainId}.`,
        type: "info",
      });
      await refreshBlockchainState();
    },
  });

  await refreshBlockchainState();
}

init();
