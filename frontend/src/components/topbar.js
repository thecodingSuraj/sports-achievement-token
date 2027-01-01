import { ICONS } from "../utils/icons.js";
import { getNetworkConfig } from "../config/networks.js";
import { shortenAddress } from "../utils/format.js";

const PAGE_TITLES = {
  dashboard: { kicker: "SYSTEM // OVERVIEW", title: "Sports Achievement Dashboard" },
  awards: { kicker: "CATALOG // TREASURY AWARDS", title: "Sports Activity Awards" },
  wallet: { kicker: "MODULE // ERC-20 WALLET", title: "Athlete Wallet" },
  captain: { kicker: "DELEGATION // ALLOWANCE", title: "Captain Permissions" },
  timeline: { kicker: "LEDGER // AUDIT LOG", title: "Transaction Receipt Timeline" },
};

export function renderTopbar(
  container,
  state,
  { onOpenMobile, onConnect, onDisconnect, onSwitchNetwork, onRefresh }
) {
  const meta = PAGE_TITLES[state.activePage] || PAGE_TITLES.dashboard;
  const net = state.chainId ? getNetworkConfig(state.chainId) : null;
  const networkBadgeClass = !state.connected
    ? "badge"
    : state.isSupportedNetwork
      ? "badge badge-lime"
      : "badge badge-amber";

  container.innerHTML = `
    <div class="topbar-left">
      <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Open navigation menu">
        ${ICONS.menu}
      </button>
      <div class="topbar-title-block">
        <div class="topbar-kicker">${meta.kicker}</div>
        <h1 class="topbar-title">${meta.title}</h1>
      </div>
    </div>

    <div class="topbar-right">
      <span class="${networkBadgeClass}" title="Current Ethereum network">
        <span class="status-dot ${state.connected && state.isSupportedNetwork ? "live" : ""}"></span>
        ${net ? `${net.shortName} · ${net.chainId}` : state.chainId ? `CHAIN ${state.chainId}` : "NO WALLET"}
      </span>

      <button type="button" class="btn btn-secondary btn-sm" id="topbar-refresh-btn" title="Refresh on-chain data" ${
        state.loadingSnapshot ? "disabled" : ""
      }>
        <span class="${state.loadingSnapshot ? "spinner" : ""}" style="${
          state.loadingSnapshot ? "width:13px;height:13px;" : "display:inline-flex;"
        }">${state.loadingSnapshot ? "" : ICONS.refresh}</span>
        <span class="hide-xs">Sync</span>
      </button>

      ${
        state.connected && !state.isSupportedNetwork
          ? `<button type="button" class="btn btn-lime btn-sm" id="topbar-switch-btn">Switch Network</button>`
          : ""
      }

      ${
        state.connected
          ? `
            <span class="badge badge-cyan" title="${state.account}">
              ${shortenAddress(state.account, 6, 4)}
            </span>
            <button type="button" class="btn btn-secondary btn-sm" id="topbar-disconnect-btn" title="Disconnect wallet session">
              ${ICONS.logout}
              <span>Disconnect</span>
            </button>
          `
          : `
            <button type="button" class="btn btn-primary btn-sm" id="topbar-connect-btn">
              ${ICONS.wallet}
              <span>Connect MetaMask</span>
            </button>
          `
      }
    </div>
  `;

  container.querySelector("#mobile-menu-btn")?.addEventListener("click", onOpenMobile);
  container.querySelector("#topbar-connect-btn")?.addEventListener("click", onConnect);
  container.querySelector("#topbar-disconnect-btn")?.addEventListener("click", onDisconnect);
  container.querySelector("#topbar-switch-btn")?.addEventListener("click", () => onSwitchNetwork(31337));
  container.querySelector("#topbar-refresh-btn")?.addEventListener("click", onRefresh);
}
