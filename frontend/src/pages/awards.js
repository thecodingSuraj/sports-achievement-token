import { ICONS } from "../utils/icons.js";
import { escapeHtml, formatTokenAmount, shortenAddress } from "../utils/format.js";
import { validateAddress, validateTokenAmount } from "../utils/validate.js";
import { fetchBalance } from "../services/tokenService.js";
import { openConfirmModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";
import { parseWeb3Error } from "../utils/errors.js";

export const ACTIVITY_CATALOG = [
  {
    id: "practice",
    category: "Practice Attendance",
    title: "Practice Attendance",
    code: "ACT-01",
    defaultAmount: "10",
    icon: ICONS.calendar,
    description:
      "Recognize consistent presence during scheduled training sessions, drills, and team warm-ups.",
  },
  {
    id: "tournament",
    category: "Tournament Participation",
    title: "Tournament Participation",
    code: "ACT-02",
    defaultAmount: "25",
    icon: ICONS.trophy,
    description:
      "Distribute recognition credits for representing the institution in inter-college or intramural fixtures.",
  },
  {
    id: "volunteering",
    category: "Team Volunteering",
    title: "Team Volunteering",
    code: "ACT-03",
    defaultAmount: "15",
    icon: ICONS.users,
    description:
      "Acknowledge logistics support, event coordination, equipment management, and match-day assistance.",
  },
  {
    id: "training",
    category: "Sports Training",
    title: "Sports Training",
    code: "ACT-04",
    defaultAmount: "20",
    icon: ICONS.dumbbell,
    description:
      "Award structured conditioning camps, tactical workshops, and coach-led fitness program completion.",
  },
];

let localState = {
  filter: "All",
  selectedId: "practice",
  recipient: "",
  amount: "10",
  lookupResult: null,
  lookupError: "",
};

export function renderAwardsPage(container, state, { onIssueAward, onCancelAward }) {
  const filters = ["All", ...ACTIVITY_CATALOG.map((a) => a.category)];
  const visible =
    localState.filter === "All"
      ? ACTIVITY_CATALOG
      : ACTIVITY_CATALOG.filter((a) => a.category === localState.filter);

  const selected = ACTIVITY_CATALOG.find((a) => a.id === localState.selectedId) || ACTIVITY_CATALOG[0];
  const deployed = Boolean(state.snapshot?.deployed);
  const symbol = state.snapshot?.symbol || "SAT";
  const decimals = state.snapshot?.decimals ?? 18;
  const awardEvents = (state.timeline || []).filter(
    (tx) => tx.type === "Sports Award" || tx.type === "Award Cancelled"
  );

  container.innerHTML = `
    <div class="callout" style="margin-bottom:20px;">
      ${ICONS.info}
      <span>
        <strong>Interface-Only Activity Labels:</strong> Activity categories and award previews exist solely in this UI.
        Smart contract transfers occur <strong>only after explicit confirmation</strong> in the preview dialog and your MetaMask wallet.
        The blockchain does not verify physical attendance, eligibility, identity, or tournament results.
      </span>
    </div>

    <div class="filter-bar" role="tablist" aria-label="Filter sports activities">
      ${filters
        .map(
          (f) => `
            <button type="button" class="chip ${localState.filter === f ? "active" : ""}" data-filter="${escapeHtml(f)}">
              ${escapeHtml(f)}
            </button>
          `
        )
        .join("")}
    </div>

    <div class="grid-main-aside" style="align-items:start;">
      <div class="catalog-grid">
        ${visible
          .map(
            (item) => `
              <article
                class="award-card ${item.id === selected.id ? "selected" : ""}"
                data-select-award="${item.id}"
                tabindex="0"
                role="button"
                aria-pressed="${item.id === selected.id ? "true" : "false"}"
              >
                <div class="award-card-head">
                  <div class="award-icon-box">${item.icon}</div>
                  <span class="award-amount-pill">${item.defaultAmount} ${escapeHtml(symbol)}</span>
                </div>
                <div>
                  <div class="mono text-cyan" style="font-size:11px;margin-bottom:4px;">${item.code} // ${escapeHtml(item.category.toUpperCase())}</div>
                  <h3 class="award-card-title">${escapeHtml(item.title)}</h3>
                </div>
                <p class="award-card-desc">${escapeHtml(item.description)}</p>
                <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;">
                  <span class="text-muted" style="font-size:12px;">Preview label only</span>
                  <span class="badge ${item.id === selected.id ? "badge-cyan" : ""}">
                    ${item.id === selected.id ? "SELECTED" : "SELECT"}
                  </span>
                </div>
              </article>
            `
          )
          .join("")}
      </div>

      <div class="card" style="position:sticky;top:92px;">
        <div class="card-header">
          <div>
            <div class="topbar-kicker">AWARD PREVIEW // ${selected.code}</div>
            <h3 class="card-title">${escapeHtml(selected.title)}</h3>
            <p class="card-subtitle">Prepare an ERC-20 transfer from connected treasury wallet</p>
          </div>
          <span class="badge badge-lime">${escapeHtml(localState.amount || selected.defaultAmount)} ${escapeHtml(symbol)}</span>
        </div>

        <form id="award-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="award-recipient">
              <span>Athlete Wallet Address</span>
              <button type="button" class="copy-btn" id="award-lookup-btn">Check Bal</button>
            </label>
            <input
              id="award-recipient"
              type="text"
              class="form-input mono"
              placeholder="0x..."
              value="${escapeHtml(localState.recipient)}"
              autocomplete="off"
              spellcheck="false"
            />
            <span class="form-hint" id="award-recipient-feedback">
              ${
                localState.lookupError
                  ? `<span class="text-red">${escapeHtml(localState.lookupError)}</span>`
                  : localState.lookupResult
                    ? `Current balance: <strong class="text-pure mono">${escapeHtml(localState.lookupResult)} ${escapeHtml(symbol)}</strong>`
                    : "Enter a valid public Ethereum address (non-zero)."
              }
            </span>
          </div>

          <div class="form-group">
            <label class="form-label" for="award-amount">
              <span>Award Amount (${escapeHtml(symbol)})</span>
              <span class="mono text-muted">Suggested: ${selected.defaultAmount}</span>
            </label>
            <div class="input-with-addon">
              <input
                id="award-amount"
                type="text"
                inputmode="decimal"
                class="form-input mono"
                placeholder="10"
                value="${escapeHtml(localState.amount)}"
              />
              <div class="input-addon-right">
                <span class="badge badge-blue">${escapeHtml(symbol)}</span>
              </div>
            </div>
          </div>

          <div class="kv-list" style="margin-bottom:16px;">
            <div class="kv-row">
              <span class="kv-key">Sender (Signer)</span>
              <span class="kv-val">${state.connected ? shortenAddress(state.account, 6, 4) : "Connect wallet"}</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">Activity Label</span>
              <span class="kv-val text-cyan">${escapeHtml(selected.title)}</span>
            </div>
            <div class="kv-row">
              <span class="kv-key">On-Chain Action</span>
              <span class="kv-val">ERC20.transfer(to, amount)</span>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button
              type="submit"
              class="btn btn-primary"
              style="flex:1;"
              ${!state.connected || !state.isSupportedNetwork || !deployed || state.txPending ? "disabled" : ""}
            >
              ${state.txPending ? `<span class="spinner"></span> Pending…` : `${ICONS.check} Preview &amp; Confirm`}
            </button>
            <button type="button" class="btn btn-secondary" id="award-cancel-preview-btn" ${
              state.txPending ? "disabled" : ""
            }>
              ${ICONS.ban} Cancel Preview
            </button>
          </div>
          ${
            !state.connected
              ? `<p class="form-hint" style="margin-top:10px;">Connect MetaMask in the top bar to confirm real awards.</p>`
              : !deployed
                ? `<p class="form-error" style="margin-top:10px;">Deploy the SAT contract on this network before issuing awards.</p>`
                : ""
          }
        </form>
      </div>
    </div>

    <section class="card" style="margin-top:22px;">
      <div class="card-header">
        <div>
          <h3 class="card-title">Session Award Activity</h3>
          <p class="card-subtitle">Confirmed on-chain awards and cancelled previews from this browser session</p>
        </div>
      </div>

      ${
        awardEvents.length === 0
          ? `<p class="text-muted" style="font-size:13.5px;">No sports awards confirmed or cancelled yet in this session.</p>`
          : `
            <div class="kv-list">
              ${awardEvents
                .slice(0, 8)
                .map(
                  (ev) => `
                    <div class="kv-row">
                      <div>
                        <strong class="text-pure">${escapeHtml(ev.label || ev.type)}</strong>
                        <span class="mono text-muted" style="margin-left:8px;font-size:12px;">→ ${shortenAddress(ev.to, 6, 4)}</span>
                      </div>
                      <div style="display:flex;align-items:center;gap:8px;">
                        <span class="mono text-pure">${escapeHtml(ev.amount)} ${escapeHtml(symbol)}</span>
                        <span class="badge ${ev.status === "confirmed" ? "badge-lime" : ev.status === "pending" ? "badge-amber" : ev.status === "rejected" ? "badge-red" : ""}">
                          ${escapeHtml(ev.status.toUpperCase())}
                        </span>
                      </div>
                    </div>
                  `
                )
                .join("")}
            </div>
          `
      }
    </section>
  `;

  const rerender = () => renderAwardsPage(container, state, { onIssueAward, onCancelAward });

  container.querySelectorAll("[data-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      localState.filter = btn.dataset.filter;
      rerender();
    });
  });

  container.querySelectorAll("[data-select-award]").forEach((card) => {
    const pick = () => {
      const id = card.dataset.selectAward;
      const found = ACTIVITY_CATALOG.find((a) => a.id === id);
      localState.selectedId = id;
      if (found) localState.amount = found.defaultAmount;
      rerender();
    };
    card.addEventListener("click", pick);
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
  });

  const recipientInput = container.querySelector("#award-recipient");
  const amountInput = container.querySelector("#award-amount");

  recipientInput?.addEventListener("input", (e) => {
    localState.recipient = e.target.value;
    localState.lookupResult = null;
    localState.lookupError = "";
  });

  amountInput?.addEventListener("input", (e) => {
    localState.amount = e.target.value;
  });

  container.querySelector("#award-lookup-btn")?.addEventListener("click", async () => {
    const check = validateAddress(localState.recipient, "Athlete wallet address");
    if (!check.valid) {
      localState.lookupError = check.error;
      localState.lookupResult = null;
      rerender();
      return;
    }
    if (!deployed || !state.readProvider) {
      showToast({
        title: "Contract unavailable",
        message: "Connect to a network with a deployed SAT contract first.",
        type: "warning",
      });
      return;
    }
    try {
      const bal = await fetchBalance(state.readProvider, state.snapshot.deployment.address, check.value);
      localState.lookupResult = formatTokenAmount(bal.raw, bal.decimals);
      localState.lookupError = "";
      rerender();
    } catch (err) {
      localState.lookupError = parseWeb3Error(err);
      rerender();
    }
  });

  container.querySelector("#award-cancel-preview-btn")?.addEventListener("click", () => {
    onCancelAward({
      activityLabel: selected.title,
      recipient: localState.recipient.trim() || "0x0000000000000000000000000000000000000000",
      amount: localState.amount.trim() || selected.defaultAmount,
    });
    showToast({
      title: "Award Preview Cancelled",
      message: `${selected.title} (${localState.amount || selected.defaultAmount} ${symbol}) cancelled — zero tokens transferred.`,
      type: "warning",
    });
  });

  container.querySelector("#award-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const addrCheck = validateAddress(localState.recipient, "Athlete wallet address");
    if (!addrCheck.valid) {
      showToast({ title: "Invalid Address", message: addrCheck.error, type: "error" });
      recipientInput?.focus();
      return;
    }
    const amtCheck = validateTokenAmount(localState.amount, decimals, { label: "Award amount" });
    if (!amtCheck.valid) {
      showToast({ title: "Invalid Amount", message: amtCheck.error, type: "error" });
      amountInput?.focus();
      return;
    }

    if (state.snapshot?.walletBalance !== null && amtCheck.wei > state.snapshot.walletBalance) {
      showToast({
        title: "Insufficient SAT Balance",
        message: `Connected wallet holds ${formatTokenAmount(state.snapshot.walletBalance, decimals)} ${symbol}, which is less than ${amtCheck.value} ${symbol}.`,
        type: "error",
      });
      return;
    }

    const confirmed = await openConfirmModal({
      kicker: `PREVIEW // ${selected.code}`,
      title: `Confirm ${selected.title} Award`,
      confirmLabel: "Confirm & Transfer SAT",
      cancelLabel: "Cancel Award",
      bodyHtml: `
        <div class="kv-list">
          <div class="kv-row"><span class="kv-key">Activity Label</span><span class="kv-val text-cyan">${escapeHtml(selected.title)}</span></div>
          <div class="kv-row"><span class="kv-key">From (Treasury)</span><span class="kv-val">${escapeHtml(shortenAddress(state.account, 8, 6))}</span></div>
          <div class="kv-row"><span class="kv-key">To (Athlete)</span><span class="kv-val">${escapeHtml(addrCheck.value)}</span></div>
          <div class="kv-row"><span class="kv-key">Amount</span><span class="kv-val text-lime">${escapeHtml(amtCheck.value)} ${escapeHtml(symbol)}</span></div>
        </div>
      `,
      warningText:
        "Activity label is interface-only. Confirming will ask MetaMask to sign a real ERC-20 transfer from your wallet.",
    });

    if (!confirmed) {
      onCancelAward({
        activityLabel: selected.title,
        recipient: addrCheck.value,
        amount: amtCheck.value,
      });
      showToast({
        title: "Award Cancelled",
        message: "No blockchain transaction was submitted and no SAT tokens moved.",
        type: "info",
      });
      return;
    }

    await onIssueAward({
      activityLabel: selected.title,
      recipient: addrCheck.value,
      amount: amtCheck.value,
      amountWei: amtCheck.wei,
    });
  });
}
