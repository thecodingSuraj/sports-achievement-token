import { ICONS } from "../utils/icons.js";
import { getTxExplorerUrl } from "../config/networks.js";
import {
  escapeHtml,
  shortenAddress,
  shortenHash,
  formatDateTime,
  copyToClipboard,
} from "../utils/format.js";
import { showToast } from "../components/toast.js";

let timelineFilter = "all";

export function renderTimelinePage(
  container,
  state,
  { onRefresh, onClearSessionNotes }
) {
  const symbol = state.snapshot?.symbol || "SAT";
  const all = state.timeline || [];
  const filtered =
    timelineFilter === "all"
      ? all
      : all.filter((item) => item.status === timelineFilter);

  const counts = {
    all: all.length,
    confirmed: all.filter((t) => t.status === "confirmed").length,
    pending: all.filter((t) => t.status === "pending").length,
    rejected: all.filter((t) => t.status === "rejected").length,
    cancelled: all.filter((t) => t.status === "cancelled").length,
  };

  container.innerHTML = `
    <div class="card" style="margin-bottom:20px;">
      <div class="card-header" style="margin-bottom:14px;">
        <div>
          <div class="topbar-kicker">ON-CHAIN EVENTS &amp; RECEIPTS</div>
          <h3 class="card-title">Real Blockchain Activity Timeline</h3>
          <p class="card-subtitle">
            Displays verified on-chain events plus pending, rejected, and cancelled session actions. Zero fabricated history.
          </p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="tl-refresh-btn">
            ${ICONS.refresh} Refresh Chain Logs
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="tl-clear-btn">
            Clear Session Notes
          </button>
        </div>
      </div>

      <div class="filter-bar" style="margin-bottom:0;">
        <button type="button" class="chip ${timelineFilter === "all" ? "active" : ""}" data-tl-filter="all">All (${counts.all})</button>
        <button type="button" class="chip ${timelineFilter === "confirmed" ? "active" : ""}" data-tl-filter="confirmed">Confirmed (${counts.confirmed})</button>
        <button type="button" class="chip ${timelineFilter === "pending" ? "active" : ""}" data-tl-filter="pending">Pending (${counts.pending})</button>
        <button type="button" class="chip ${timelineFilter === "rejected" ? "active" : ""}" data-tl-filter="rejected">Rejected (${counts.rejected})</button>
        <button type="button" class="chip ${timelineFilter === "cancelled" ? "active" : ""}" data-tl-filter="cancelled">Cancelled (${counts.cancelled})</button>
      </div>
    </div>

    <div class="card">
      ${
        filtered.length === 0
          ? `
            <div class="empty-state">
              <div class="empty-icon">${ICONS.activity}</div>
              <h4>No Matching Transactions</h4>
              <p>${
                timelineFilter === "all"
                  ? "Deploy or sync a contract and perform a transfer, approval, or sports award to populate authentic transaction receipts."
                  : `There are currently no ${timelineFilter} transactions recorded.`
              }</p>
            </div>
          `
          : `
            <div class="table-wrap">
              <table class="tx-table">
                <thead>
                  <tr>
                    <th>Type &amp; Label</th>
                    <th>Sender</th>
                    <th>Receiver</th>
                    <th>Amount</th>
                    <th>Block</th>
                    <th>Status</th>
                    <th>Timestamp</th>
                    <th>Hash / Link</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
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
                            <div class="text-pure" style="font-weight:600;">${escapeHtml(tx.type)}</div>
                            ${
                              tx.label
                                ? `<div class="text-muted" style="font-size:11.5px;">${escapeHtml(tx.label)}</div>`
                                : ""
                            }
                          </td>
                          <td class="mono" style="font-size:12px;">${shortenAddress(tx.from, 6, 4)}</td>
                          <td class="mono" style="font-size:12px;">${shortenAddress(tx.to, 6, 4)}</td>
                          <td class="mono text-pure">${escapeHtml(tx.amount)} ${escapeHtml(symbol)}</td>
                          <td class="mono text-muted">${tx.blockNumber ?? "—"}</td>
                          <td><span class="badge ${statusClass}">${escapeHtml(tx.status.toUpperCase())}</span></td>
                          <td style="font-size:12px;color:var(--text-secondary);white-space:nowrap;">${formatDateTime(tx.timestamp)}</td>
                          <td class="mono" style="font-size:12px;">
                            ${
                              tx.txHash
                                ? `
                                  <div style="display:inline-flex;align-items:center;gap:6px;">
                                    <span>${shortenHash(tx.txHash)}</span>
                                    <button type="button" class="copy-btn" data-copy="${escapeHtml(tx.txHash)}">COPY</button>
                                    ${
                                      explorer
                                        ? `<a href="${explorer}" target="_blank" rel="noopener noreferrer" title="Open on Sepolia Etherscan">${ICONS.external}</a>`
                                        : ""
                                    }
                                  </div>
                                `
                                : `<span class="text-muted">Not broadcast</span>`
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
    </div>
  `;

  container.querySelectorAll("[data-tl-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      timelineFilter = btn.dataset.tlFilter;
      renderTimelinePage(container, state, { onRefresh, onClearSessionNotes });
    });
  });

  container.querySelector("#tl-refresh-btn")?.addEventListener("click", onRefresh);
  container.querySelector("#tl-clear-btn")?.addEventListener("click", onClearSessionNotes);

  container.querySelectorAll("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const ok = await copyToClipboard(btn.dataset.copy);
      showToast({
        title: ok ? "Transaction Hash Copied" : "Copy failed",
        message: btn.dataset.copy,
        type: ok ? "success" : "error",
        duration: 2400,
      });
    });
  });
}
