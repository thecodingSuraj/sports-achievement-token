import { formatUnits } from "ethers";
import { ICONS } from "../utils/icons.js";
import { getNetworkConfig, getAddressExplorerUrl } from "../config/networks.js";
import {
  escapeHtml,
  formatTokenAmount,
  shortenAddress,
  copyToClipboard,
} from "../utils/format.js";
import { validateAddress, validateTokenAmount } from "../utils/validate.js";
import { fetchBalance } from "../services/tokenService.js";
import { openConfirmModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";
import { parseWeb3Error } from "../utils/errors.js";

let walletLocal = {
  lookupAddress: "",
  lookupResult: null,
  lookupError: "",
  lookupLoading: false,
  transferTo: "",
  transferAmount: "",
};

export function renderWalletPage(
  container,
  state,
  { onConnect, onDisconnect, onTransfer }
) {
  const deployed = Boolean(state.snapshot?.deployed);
  const symbol = state.snapshot?.symbol || "SAT";
  const decimals = state.snapshot?.decimals ?? 18;
  const net = state.chainId ? getNetworkConfig(state.chainId) : null;
  const explorer = state.account ? getAddressExplorerUrl(state.chainId, state.account) : null;

  container.innerHTML = `
    <section class="grid-2" style="margin-bottom:20px;align-items:start;">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="topbar-kicker">SESSION // METAMASK</div>
            <h3 class="card-title">Connected Wallet</h3>
            <p class="card-subtitle">Manage your active MetaMask account and read live holdings</p>
          </div>
          <span class="badge ${state.connected ? "badge-lime" : ""}">
            <span class="status-dot ${state.connected ? "live" : ""}"></span>
            ${state.connected ? "CONNECTED" : "DISCONNECTED"}
          </span>
        </div>

        ${
          state.connected
            ? `
              <div style="padding:18px;border-radius:var(--radius-md);background:linear-gradient(135deg,#edf4ff 0%,#f8fbff 100%);border:1px solid rgba(37,99,235,0.24);margin-bottom:16px;">
                <div class="stat-label" style="margin-bottom:6px;">Available SAT Balance</div>
                <div class="stat-value">
                  ${
                    deployed && state.snapshot.walletBalance !== null
                      ? `${formatTokenAmount(state.snapshot.walletBalance, decimals)}<span class="unit">${escapeHtml(symbol)}</span>`
                      : "—"
                  }
                </div>
              </div>

              <div class="kv-list" style="margin-bottom:16px;">
                <div class="kv-row">
                  <span class="kv-key">Public Address</span>
                  <span class="kv-val">
                    <span>${shortenAddress(state.account, 10, 8)}</span>
                    <button type="button" class="copy-btn" data-copy="${escapeHtml(state.account)}">COPY</button>
                    ${
                      explorer
                        ? `<a href="${explorer}" target="_blank" rel="noopener noreferrer" title="View on Etherscan">${ICONS.external}</a>`
                        : ""
                    }
                  </span>
                </div>
                <div class="kv-row">
                  <span class="kv-key">Network</span>
                  <span class="kv-val">${net ? `${escapeHtml(net.name)} (${net.chainId})` : `Chain ${state.chainId}`}</span>
                </div>
              </div>

              <div style="display:flex;gap:10px;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary" id="wallet-disconnect-btn">
                  ${ICONS.logout} Reset / Disconnect Session
                </button>
              </div>
              <p class="form-hint" style="margin-top:10px;">
                To switch accounts, select another wallet inside MetaMask — the dApp updates automatically.
              </p>
            `
            : `
              <div class="empty-state">
                <div class="empty-icon">${ICONS.wallet}</div>
                <h4>No Wallet Connected</h4>
                <p>Connect your MetaMask wallet to check balances, sign ERC-20 transfers, and interact with the SAT contract.</p>
                <button type="button" class="btn btn-primary" id="wallet-connect-btn">${ICONS.wallet} Connect MetaMask</button>
              </div>
            `
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="topbar-kicker">READ // BALANCE_OF</div>
            <h3 class="card-title">Lookup Any Wallet Balance</h3>
            <p class="card-subtitle">Query real on-chain SAT balance for any Ethereum address</p>
          </div>
        </div>

        <form id="lookup-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="lookup-address">Wallet Address</label>
            <input
              id="lookup-address"
              type="text"
              class="form-input mono"
              placeholder="0x..."
              value="${escapeHtml(walletLocal.lookupAddress)}"
              autocomplete="off"
              spellcheck="false"
            />
            ${walletLocal.lookupError ? `<span class="form-error">${escapeHtml(walletLocal.lookupError)}</span>` : ""}
          </div>

          <button type="submit" class="btn btn-secondary btn-block" ${!deployed || walletLocal.lookupLoading ? "disabled" : ""}>
            ${walletLocal.lookupLoading ? `<span class="spinner"></span> Querying…` : `${ICONS.search} Query On-Chain Balance`}
          </button>
        </form>

        ${
          walletLocal.lookupResult
            ? `
              <div style="margin-top:16px;padding:16px;border-radius:var(--radius-md);background:#eaf4ff;border:1px solid rgba(37,99,235,0.3);">
                <div class="stat-label" style="margin-bottom:4px;">On-Chain Result</div>
                <div class="stat-value" style="font-size:24px;">
                  ${escapeHtml(walletLocal.lookupResult.formatted)}<span class="unit">${escapeHtml(walletLocal.lookupResult.symbol)}</span>
                </div>
                <div class="mono text-muted" style="font-size:11.5px;margin-top:6px;word-break:break-all;">
                  ${escapeHtml(walletLocal.lookupResult.address)}
                </div>
              </div>
            `
            : ""
        }
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <div class="topbar-kicker">WRITE // ERC20.TRANSFER</div>
          <h3 class="card-title">Transfer SAT Tokens</h3>
          <p class="card-subtitle">Send SAT directly from your connected wallet to another Ethereum address</p>
        </div>
        <span class="badge badge-blue">SIGNED TX</span>
      </div>

      <form id="transfer-form" novalidate style="max-width:720px;">
        <div class="grid-2" style="gap:16px;">
          <div class="form-group">
            <label class="form-label" for="transfer-to">Recipient Wallet Address</label>
            <input
              id="transfer-to"
              type="text"
              class="form-input mono"
              placeholder="0x..."
              value="${escapeHtml(walletLocal.transferTo)}"
              autocomplete="off"
              spellcheck="false"
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="transfer-amount">
              <span>Amount (${escapeHtml(symbol)})</span>
              ${
                state.connected && deployed && state.snapshot.walletBalance !== null
                  ? `<button type="button" class="copy-btn" id="transfer-max-btn">MAX</button>`
                  : ""
              }
            </label>
            <div class="input-with-addon">
              <input
                id="transfer-amount"
                type="text"
                inputmode="decimal"
                class="form-input mono"
                placeholder="100"
                value="${escapeHtml(walletLocal.transferAmount)}"
              />
              <div class="input-addon-right">
                <span class="badge badge-cyan">${escapeHtml(symbol)}</span>
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          class="btn btn-primary"
          ${!state.connected || !state.isSupportedNetwork || !deployed || state.txPending ? "disabled" : ""}
        >
          ${state.txPending ? `<span class="spinner"></span> Waiting for Confirmation…` : `${ICONS.send} Review &amp; Transfer SAT`}
        </button>
      </form>
    </section>
  `;

  const rerender = () =>
    renderWalletPage(container, state, { onConnect, onDisconnect, onTransfer });

  container.querySelector("#wallet-connect-btn")?.addEventListener("click", onConnect);
  container.querySelector("#wallet-disconnect-btn")?.addEventListener("click", onDisconnect);

  container.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await copyToClipboard(btn.dataset.copy);
      showToast({
        title: ok ? "Address Copied" : "Copy failed",
        message: btn.dataset.copy,
        type: ok ? "success" : "error",
        duration: 2400,
      });
    });
  });

  container.querySelector("#lookup-address")?.addEventListener("input", (e) => {
    walletLocal.lookupAddress = e.target.value;
    walletLocal.lookupError = "";
  });

  container.querySelector("#lookup-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const check = validateAddress(walletLocal.lookupAddress, "Lookup wallet address");
    if (!check.valid) {
      walletLocal.lookupError = check.error;
      walletLocal.lookupResult = null;
      rerender();
      return;
    }
    if (!deployed || !state.readProvider) {
      walletLocal.lookupError = "SAT contract is not deployed/reachable on this network.";
      rerender();
      return;
    }

    walletLocal.lookupLoading = true;
    walletLocal.lookupError = "";
    rerender();

    try {
      const res = await fetchBalance(state.readProvider, state.snapshot.deployment.address, check.value);
      walletLocal.lookupResult = {
        address: check.value,
        formatted: formatTokenAmount(res.raw, res.decimals, 6),
        symbol: res.symbol,
      };
    } catch (err) {
      walletLocal.lookupError = parseWeb3Error(err);
      walletLocal.lookupResult = null;
    } finally {
      walletLocal.lookupLoading = false;
      rerender();
    }
  });

  container.querySelector("#transfer-to")?.addEventListener("input", (e) => {
    walletLocal.transferTo = e.target.value;
  });
  container.querySelector("#transfer-amount")?.addEventListener("input", (e) => {
    walletLocal.transferAmount = e.target.value;
  });
  container.querySelector("#transfer-max-btn")?.addEventListener("click", () => {
    if (state.snapshot?.walletBalance !== null) {
      walletLocal.transferAmount = formatUnits(state.snapshot.walletBalance, decimals);
      rerender();
    }
  });

  container.querySelector("#transfer-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const toCheck = validateAddress(walletLocal.transferTo, "Recipient address");
    if (!toCheck.valid) {
      showToast({ title: "Invalid Recipient", message: toCheck.error, type: "error" });
      return;
    }
    const amtCheck = validateTokenAmount(walletLocal.transferAmount, decimals, { label: "Transfer amount" });
    if (!amtCheck.valid) {
      showToast({ title: "Invalid Amount", message: amtCheck.error, type: "error" });
      return;
    }
    if (state.snapshot?.walletBalance !== null && amtCheck.wei > state.snapshot.walletBalance) {
      showToast({
        title: "Insufficient SAT Balance",
        message: `Wallet holds ${formatTokenAmount(state.snapshot.walletBalance, decimals)} ${symbol}, cannot transfer ${amtCheck.value} ${symbol}.`,
        type: "error",
      });
      return;
    }

    const ok = await openConfirmModal({
      kicker: "ERC-20 TRANSFER",
      title: `Transfer ${amtCheck.value} ${symbol}`,
      confirmLabel: "Sign & Send",
      bodyHtml: `
        <div class="kv-list">
          <div class="kv-row"><span class="kv-key">From</span><span class="kv-val">${escapeHtml(shortenAddress(state.account, 8, 6))}</span></div>
          <div class="kv-row"><span class="kv-key">To</span><span class="kv-val">${escapeHtml(toCheck.value)}</span></div>
          <div class="kv-row"><span class="kv-key">Amount</span><span class="kv-val text-lime">${escapeHtml(amtCheck.value)} ${escapeHtml(symbol)}</span></div>
        </div>
      `,
      warningText: "On-chain ERC-20 transfers are irreversible once confirmed.",
    });

    if (!ok) return;

    const succeeded = await onTransfer({
      recipient: toCheck.value,
      amount: amtCheck.value,
      amountWei: amtCheck.wei,
    });
    if (succeeded) {
      walletLocal.transferAmount = "";
    }
  });
}
