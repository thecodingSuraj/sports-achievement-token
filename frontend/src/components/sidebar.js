import { ICONS } from "../utils/icons.js";
import { getNetworkConfig } from "../config/networks.js";
import { shortenAddress } from "../utils/format.js";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: ICONS.grid },
  { id: "awards", label: "Sports Activity Awards", icon: ICONS.trophy },
  { id: "wallet", label: "Athlete Wallet", icon: ICONS.wallet },
  { id: "captain", label: "Captain Permissions", icon: ICONS.shield },
  { id: "timeline", label: "Receipt Timeline", icon: ICONS.activity },
];

export function renderSidebar(container, state, { onNavigate, onCloseMobile }) {
  const net = state.chainId ? getNetworkConfig(state.chainId) : null;
  const txCount = state.timeline?.length || 0;

  container.innerHTML = `
    <div class="sidebar-brand">
      <div class="brand-logo-wrap">
        <img src="/sat-logo.jpg" alt="Sports Achievement Token logo" class="brand-logo-img" />
      </div>
      <div style="min-width:0;">
        <div class="brand-title">SAT Ledger</div>
        <div class="brand-sub">
          <span class="status-dot ${state.snapshot?.deployed ? "live" : ""}"></span>
          <span>ERC-20 // ${state.snapshot?.symbol || "SAT"}</span>
        </div>
      </div>
      <button type="button" class="sidebar-close-btn" id="sidebar-close-btn" aria-label="Close navigation">
        ${ICONS.x}
      </button>
    </div>

    <div class="nav-section-label">Modules</div>
    <nav class="nav-list">
      ${NAV_ITEMS.map((item) => {
        const active = state.activePage === item.id;
        const badge =
          item.id === "timeline" && txCount > 0
            ? `<span class="nav-badge">${txCount}</span>`
            : "";
        return `
          <button
            type="button"
            class="nav-item ${active ? "active" : ""}"
            data-page="${item.id}"
            aria-current="${active ? "page" : "false"}"
          >
            ${item.icon}
            <span>${item.label}</span>
            ${badge}
          </button>
        `;
      }).join("")}
    </nav>

    <div class="sidebar-footer">
      <div class="terminal-line">
        <span class="text-muted">NODE</span>
        <span class="${state.snapshot?.deployed ? "text-lime" : "text-amber"}">
          ${state.snapshot?.deployed ? "SYNCED" : "STANDBY"}
        </span>
      </div>
      <div class="terminal-line">
        <span class="text-muted">CHAIN</span>
        <span class="text-pure">${net ? net.shortName : state.chainId || "UNSET"}</span>
      </div>
      <div class="terminal-line">
        <span class="text-muted">CONTRACT</span>
        <span class="text-cyan">${
          state.snapshot?.deployment?.address
            ? shortenAddress(state.snapshot.deployment.address, 5, 4)
            : "NOT SET"
        }</span>
      </div>
    </div>
  `;

  container.querySelectorAll("[data-page]").forEach((btn) => {
    btn.addEventListener("click", () => {
      onNavigate(btn.dataset.page);
      onCloseMobile();
    });
  });

  container.querySelector("#sidebar-close-btn")?.addEventListener("click", onCloseMobile);
}
