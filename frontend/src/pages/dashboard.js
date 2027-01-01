import { ICONS } from "../utils/icons.js";
import { getNetworkConfig, getAddressExplorerUrl, getTxExplorerUrl } from "../config/networks.js";
import {
  escapeHtml,
  formatTokenAmount,
  shortenAddress,
  shortenHash,
  copyToClipboard,
  formatDateTime,
} from "../utils/format.js";
import { showToast } from "../components/toast.js";

export function renderDashboardPage(container, state, { onNavigate, onConnect, onRefresh }) {
  const snap = state.snapshot;
  const deployed = Boolean(snap?.deployed);
  const net = state.chainId ? getNetworkConfig(state.chainId) : null;
  const decimals = snap?.decimals ?? 18;
  const symbol = snap?.symbol || "SAT";

  const totalSupplyBig = deployed ? snap.totalSupply : null;
  const treasuryBig = deployed && snap.treasuryBalance !== null ? snap.treasuryBalance : null;
  const walletBig = deployed && state.connected && snap.walletBalance !== null ? snap.walletBalance : null;

  let circulatingBig = null;
  let treasuryPct = 100;
  let circulatingPct = 0;

  if (totalSupplyBig !== null && treasuryBig !== null && totalSupplyBig > 0n) {
    circulatingBig = totalSupplyBig > treasuryBig ? totalSupplyBig - treasuryBig : 0n;
    treasuryPct = Number((treasuryBig * 10000n) / totalSupplyBig) / 100;
    circulatingPct = Math.max(0, 100 - treasuryPct);
  }

  const recentTxs = (state.timeline || []).slice(0, 6);
  const confirmedAwards = (state.timeline || []).filter(
    (t) => t.status === "confirmed" && t.type === "Sports Award"
  ).length;
  const confirmedTransfers = (state.timeline || []).filter(
    (t) => t.status === "confirmed" && (t.type === "Transfer" || t.type === "Delegated Transfer" || t.type === "Sports Award")
  ).length;

  const contractAddr = snap?.deployment?.address || "";
  const contractExplorer = getAddressExplorerUrl(state.chainId, contractAddr);

  container.innerHTML = `
    <section class="hero-panel">
      <div>
        <div class="hero-eyebrow">
          <span class="status-dot ${deployed ? "live" : ""}"></span>
          <span>${deployed ? `ON-CHAIN LEDGER // BLOCK #${snap.blockNumber}` : "AWAITING CONTRACT SYNC"}</span>
        </div>
        <h2 class="hero-title">${deployed ? escapeHtml(snap.name) : "Sports Achievement Token"}</h2>
        <p class="hero-desc">
          Fixed-supply ERC-20 recognition ledger for transparent distribution of sports council credits.
          Every balance, transfer, approval, and allowance is read live from Ethereum smart contracts.
        </p>
        <div class="hero-actions">
          ${
            state.connected
              ? `<button type="button" class="btn btn-white" data-go="awards">${ICONS.trophy} Issue Sports Award</button>`
              : `<button type="button" class="btn btn-white" id="hero-connect-btn">${ICONS.wallet} Connect MetaMask</button>`
          }
          <button type="button" class="btn btn-secondary" data-go="captain">${ICONS.shield} Captain Permissions</button>
          <button type="button" class="btn btn-secondary" data-go="timeline">${ICONS.activity} Receipt Timeline</button>
        </div>
      </div>

      <div class="hero-balance-box">
        <div class="stat-label">${state.connected ? "Connected Wallet Balance" : "Wallet Status"}</div>
        <div class="hero-balance-value">
          ${
            state.loadingSnapshot
              ? `<div class="skeleton lg" style="margin-left:auto;"></div>`
              : state.connected && deployed
                ? `${formatTokenAmount(walletBig, decimals)} <span class="unit">${escapeHtml(symbol)}</span>`
                : state.connected
                  ? "—"
                  : "Not Linked"
          }
        </div>
        <div class="mono" style="font-size:12px;color:var(--text-secondary);">
          ${
            state.connected
              ? shortenAddress(state.account, 8, 6)
              : "Connect MetaMask to view balance & sign"
          }
        </div>
      </div>
    </section>

    <section class="stats-grid">
      <div class="stat-card highlight">
        <div class="stat-top">
          <span class="stat-label">Total Fixed Supply</span>
          <span class="stat-icon">${ICONS.layers}</span>
        </div>
        <div class="stat-value">
          ${
            state.loadingSnapshot
              ? `<div class="skeleton lg"></div>`
              : deployed
                ? `${formatTokenAmount(totalSupplyBig, decimals)}<span class="unit">${escapeHtml(symbol)}</span>`
                : "—"
          }
        </div>
        <div class="stat-foot">
          ${deployed ? `Decimals: ${decimals} · No mint / no burn` : "Deploy contract or check RPC"}
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Treasury Balance</span>
          <span class="stat-icon">${ICONS.trophy}</span>
        </div>
        <div class="stat-value">
          ${
            state.loadingSnapshot
              ? `<div class="skeleton lg"></div>`
              : treasuryBig !== null
                ? `${formatTokenAmount(treasuryBig, decimals)}<span class="unit">${escapeHtml(symbol)}</span>`
                : "—"
          }
        </div>
        <div class="stat-foot mono">
          ${snap?.deployment?.treasury ? shortenAddress(snap.deployment.treasury, 6, 4) : "Treasury address unset"}
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Active Network</span>
          <span class="stat-icon">${ICONS.terminal}</span>
        </div>
        <div class="stat-value" style="font-size:21px;">
          ${net ? escapeHtml(net.name) : state.chainId ? `Chain ${state.chainId}` : "Disconnected"}
        </div>
        <div class="stat-foot mono">
          ${net ? `CHAIN_ID: ${net.chainId} · ${net.shortName}` : "Supports 31337 & 11155111"}
        </div>
      </div>

      <div class="stat-card">
        <div class="stat-top">
          <span class="stat-label">Confirmed Activity</span>
          <span class="stat-icon">${ICONS.activity}</span>
        </div>
        <div class="stat-value">
          ${deployed ? confirmedTransfers : "—"}<span class="unit">TX</span>
        </div>
        <div class="stat-foot">
          ${confirmedAwards} confirmed award${confirmedAwards === 1 ? "" : "s"} in session
        </div>
      </div>
    </section>

    <section class="grid-main-aside" style="margin-bottom:20px;">
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Token Distribution Overview</h3>
            <p class="card-subtitle">Live on-chain split between deployer treasury and distributed wallets</p>
          </div>
          <span class="badge badge-cyan">${deployed ? "LIVE READ" : "OFFLINE"}</span>
        </div>

        ${
          deployed && treasuryBig !== null
            ? `
              <div class="dist-bar" role="img" aria-label="Treasury ${treasuryPct.toFixed(2)} percent, Distributed ${circulatingPct.toFixed(2)} percent">
                <div class="dist-seg-treasury" style="width:${treasuryPct.toFixed(4)}%;"></div>
                <div class="dist-seg-circulating" style="width:${circulatingPct.toFixed(4)}%;"></div>
              </div>
              <div class="dist-legend">
                <span class="legend-item">
                  <span class="legend-swatch" style="background:linear-gradient(90deg,#2563eb,#38bdf8);"></span>
                  Treasury Held: <strong class="mono text-pure">${formatTokenAmount(treasuryBig, decimals)} ${escapeHtml(symbol)}</strong> (${treasuryPct.toFixed(2)}%)
                </span>
                <span class="legend-item">
                  <span class="legend-swatch" style="background:linear-gradient(90deg,#84cc16,#a3e635);"></span>
                  Distributed: <strong class="mono text-pure">${formatTokenAmount(circulatingBig, decimals)} ${escapeHtml(symbol)}</strong> (${circulatingPct.toFixed(2)}%)
                </span>
              </div>
            `
            : `
              <div class="empty-state" style="padding:26px 16px;">
                <p style="margin-bottom:10px;">Deploy the SAT contract or connect to a configured network to inspect live supply distribution.</p>
                <button type="button" class="btn btn-secondary btn-sm" id="dash-retry-btn">${ICONS.refresh} Retry Sync</button>
              </div>
            `
        }

        <div style="margin-top:20px;">
          <div class="topbar-kicker" style="margin-bottom:10px;">Sports Activity Categories (Interface Catalog)</div>
          <div class="grid-2" style="gap:10px;">
            <div class="kv-row"><span>Practice Attendance</span><span class="badge badge-blue">Default 10 SAT</span></div>
            <div class="kv-row"><span>Tournament Participation</span><span class="badge badge-blue">Default 25 SAT</span></div>
            <div class="kv-row"><span>Team Volunteering</span><span class="badge badge-blue">Default 15 SAT</span></div>
            <div class="kv-row"><span>Sports Training</span><span class="badge badge-blue">Default 20 SAT</span></div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Smart Contract Telemetry</h3>
            <p class="card-subtitle">Verified on-chain deployment configuration</p>
          </div>
        </div>

        <div class="kv-list">
          <div class="kv-row">
            <span class="kv-key">Contract</span>
            <span class="kv-val">SportsAchievementToken</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">Standard</span>
            <span class="kv-val">OpenZeppelin ERC-20 (5.2.0)</span>
          </div>
          <div class="kv-row">
            <span class="kv-key">Address</span>
            <span class="kv-val">
              ${
                contractAddr
                  ? `
                    <span>${shortenAddress(contractAddr, 8, 6)}</span>
                    <button type="button" class="copy-btn" data-copy="${escapeHtml(contractAddr)}">COPY</button>
                    ${
                      contractExplorer
                        ? `<a href="${contractExplorer}" target="_blank" rel="noopener noreferrer" title="View on Etherscan">${ICONS.external}</a>`
                        : ""
                    }
                  `
                  : `<span class="text-amber">Not configured</span>`
              }
            </span>
          </div>
          <div class="kv-row">
            <span class="kv-key">Connected</span>
            <span class="kv-val">
              ${
                state.connected
                  ? `
                    <span>${shortenAddress(state.account, 8, 6)}</span>
                    <button type="button" class="copy-btn" data-copy="${escapeHtml(state.account)}">COPY</button>
                  `
                  : `<span class="text-muted">Wallet disconnected</span>`
              }
            </span>
          </div>
          <div class="kv-row">
            <span class="kv-key">Security</span>
            <span class="kv-val text-lime">Fixed Supply · No Owner</span>
          </div>
        </div>

        <div class="callout" style="margin-top:14px;">
          ${ICONS.info}
          <span>
            This dApp reads directly from the blockchain with zero backend or database.
            Offline attendance and tournament eligibility remain verified by the human organizer.
          </span>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Recent On-Chain Transactions</h3>
          <p class="card-subtitle">Real events and confirmed session receipts (no simulated history)</p>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-go="timeline">
          View Full Timeline
        </button>
      </div>

      ${
        recentTxs.length === 0
          ? `
            <div class="empty-state">
              <div class="empty-icon">${ICONS.activity}</div>
              <h4>No Transactions Recorded Yet</h4>
              <p>Connect MetaMask on a deployed network and execute a transfer, approval, or sports award to see real blockchain activity here.</p>
              <button type="button" class="btn btn-primary btn-sm" data-go="awards">${ICONS.trophy} Go to Awards</button>
            </div>
          `
          : `
            <div class="table-wrap">
              <table class="tx-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>From → To</th>
                    <th>Amount</th>
                    <th>Block</th>
                    <th>Status</th>
                    <th>Tx Hash</th>
                  </tr>
                </thead>
                <tbody>
                  ${recentTxs
                    .map((tx) => {
                      const explorer = getTxExplorerUrl(state.chainId, tx.txHash);
                      const statusClass =
                        tx.status === "confirmed"
                          ? "badge-lime"
                          : tx.status === "pending"
                            ? "badge-amber"
                            : tx.status === "rejected"
                              ? "badge-red"
                              : "badge";
                      return `
                        <tr>
                          <td>
                            <strong class="text-pure">${escapeHtml(tx.type)}</strong>
                            ${
                              tx.label
                                ? `<div class="text-muted" style="font-size:11.5px;">${escapeHtml(tx.label)}</div>`
                                : ""
                            }
                          </td>
                          <td class="mono" style="font-size:12px;">
                            ${shortenAddress(tx.from, 6, 4)} <span class="text-cyan">→</span> ${shortenAddress(tx.to, 6, 4)}
                          </td>
                          <td class="mono text-pure">${escapeHtml(tx.amount)} ${escapeHtml(symbol)}</td>
                          <td class="mono text-muted">${tx.blockNumber ?? "—"}</td>
                          <td><span class="badge ${statusClass}">${escapeHtml(tx.status.toUpperCase())}</span></td>
                          <td class="mono" style="font-size:12px;">
                            ${
                              tx.txHash
                                ? `
                                  ${shortenHash(tx.txHash)}
                                  ${
                                    explorer
                                      ? `<a href="${explorer}" target="_blank" rel="noopener noreferrer" style="margin-left:6px;">↗</a>`
                                      : ""
                                  }
                                `
                                : `<span class="text-muted" title="${escapeHtml(formatDateTime(tx.timestamp))}">No tx sent</span>`
                            }
                          </td>
                        </tr>
                      `;
                    })
                    .join("")}
                </tbody>
              </table>
            </div>
          `
      }
    </section>
  `;

  container.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => onNavigate(btn.dataset.go));
  });
  container.querySelector("#hero-connect-btn")?.addEventListener("click", onConnect);
  container.querySelector("#dash-retry-btn")?.addEventListener("click", onRefresh);
  container.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await copyToClipboard(btn.dataset.copy);
      showToast({
        title: ok ? "Copied" : "Copy failed",
        message: btn.dataset.copy,
        type: ok ? "success" : "error",
        duration: 2400,
      });
    });
  });
}
