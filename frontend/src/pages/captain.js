import { ICONS } from "../utils/icons.js";
import { escapeHtml, formatTokenAmount, shortenAddress } from "../utils/format.js";
import { validateAddress, validateTokenAmount } from "../utils/validate.js";
import { fetchAllowance } from "../services/tokenService.js";
import { openConfirmModal } from "../components/modal.js";
import { showToast } from "../components/toast.js";
import { parseWeb3Error } from "../utils/errors.js";

let captainLocal = {
  checkOwner: "",
  checkSpender: "",
  allowanceResult: null,
  allowanceError: "",
  approveSpender: "",
  approveAmount: "50",
  delegateOwner: "",
  delegateRecipient: "",
  delegateAmount: "30",
};

export function renderCaptainPage(
  container,
  state,
  { onApprove, onRevoke, onTransferFrom }
) {
  const deployed = Boolean(state.snapshot?.deployed);
  const symbol = state.snapshot?.symbol || "SAT";
  const decimals = state.snapshot?.decimals ?? 18;
  const treasuryDefault = state.snapshot?.deployment?.treasury || "";
  if (!captainLocal.checkOwner && treasuryDefault) captainLocal.checkOwner = treasuryDefault;
  if (!captainLocal.delegateOwner && treasuryDefault) captainLocal.delegateOwner = treasuryDefault;

  container.innerHTML = `
    <div class="callout" style="margin-bottom:20px;">
      ${ICONS.shield}
      <span>
        <strong>Delegated Spending Control:</strong> The <strong>Treasury/Owner wallet</strong> must sign <code>approve</code> and revocation (<code>approve(0)</code>).
        The <strong>Captain/Delegate wallet</strong> must switch in MetaMask and sign <code>transferFrom</code>. Spending beyond the approved allowance always reverts on-chain.
      </span>
    </div>

    <section class="grid-2" style="margin-bottom:20px;align-items:start;">
      <div class="card">
        <div class="card-header">
          <div>
            <div class="topbar-kicker">READ // ALLOWANCE(OWNER, SPENDER)</div>
            <h3 class="card-title">Check Existing Allowance</h3>
            <p class="card-subtitle">Verify exact remaining permission granted to a team captain</p>
          </div>
        </div>

        <form id="check-allowance-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="check-owner">Owner / Treasury Wallet (A)</label>
            <input id="check-owner" type="text" class="form-input mono" placeholder="0x..." value="${escapeHtml(captainLocal.checkOwner)}" autocomplete="off" spellcheck="false" />
          </div>
          <div class="form-group">
            <label class="form-label" for="check-spender">Delegate / Captain Wallet (B)</label>
            <input id="check-spender" type="text" class="form-input mono" placeholder="0x..." value="${escapeHtml(captainLocal.checkSpender)}" autocomplete="off" spellcheck="false" />
          </div>
          ${captainLocal.allowanceError ? `<div class="form-error" style="margin-bottom:10px;">${escapeHtml(captainLocal.allowanceError)}</div>` : ""}
          <button type="submit" class="btn btn-secondary btn-block" ${!deployed ? "disabled" : ""}>
            ${ICONS.search} Read On-Chain Allowance
          </button>
        </form>

        ${
          captainLocal.allowanceResult
            ? `
              <div style="margin-top:16px;padding:16px;border-radius:var(--radius-md);background:#eaf4ff;border:1px solid rgba(37,99,235,0.3);">
                <div class="stat-label" style="margin-bottom:4px;">Remaining Approved Allowance</div>
                <div class="stat-value" style="font-size:24px;">
                  ${escapeHtml(captainLocal.allowanceResult.formatted)}<span class="unit">${escapeHtml(captainLocal.allowanceResult.symbol)}</span>
                </div>
                <div class="mono text-muted" style="font-size:11.5px;margin-top:6px;">
                  Owner ${shortenAddress(captainLocal.allowanceResult.owner, 6, 4)} → Spender ${shortenAddress(captainLocal.allowanceResult.spender, 6, 4)}
                </div>
              </div>
            `
            : ""
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="topbar-kicker">WRITE // APPROVE &amp; REVOKE</div>
            <h3 class="card-title">Grant or Revoke Allowance</h3>
            <p class="card-subtitle">Authorized by connected owner wallet (does not move tokens)</p>
          </div>
        </div>

        <form id="approve-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="approve-spender">Delegate / Captain Wallet (B)</label>
            <input id="approve-spender" type="text" class="form-input mono" placeholder="0x..." value="${escapeHtml(captainLocal.approveSpender)}" autocomplete="off" spellcheck="false" />
          </div>
          <div class="form-group">
            <label class="form-label" for="approve-amount">Allowance Amount (${escapeHtml(symbol)})</label>
            <div class="input-with-addon">
              <input id="approve-amount" type="text" inputmode="decimal" class="form-input mono" placeholder="50" value="${escapeHtml(captainLocal.approveAmount)}" />
              <div class="input-addon-right"><span class="badge badge-blue">${escapeHtml(symbol)}</span></div>
            </div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="submit" class="btn btn-primary" style="flex:1;" ${!state.connected || !state.isSupportedNetwork || !deployed || state.txPending ? "disabled" : ""}>
              ${state.txPending ? `<span class="spinner"></span> Pending…` : `${ICONS.key} Approve Allowance`}
            </button>
            <button type="button" class="btn btn-danger" id="revoke-btn" ${!state.connected || !state.isSupportedNetwork || !deployed || state.txPending ? "disabled" : ""}>
              ${ICONS.ban} Revoke (0)
            </button>
          </div>
        </form>
      </div>
    </section>

    <section class="card">
      <div class="card-header">
        <div>
          <div class="topbar-kicker">WRITE // ERC20.TRANSFER_FROM</div>
          <h3 class="card-title">Execute Delegated Transfer</h3>
          <p class="card-subtitle">Signed by the approved Captain/Delegate wallet (B) to send SAT from Owner (A) to Recipient (C)</p>
        </div>
        <span class="badge badge-cyan">DELEGATED TX</span>
      </div>

      <form id="transfer-from-form" novalidate>
        <div class="grid-2" style="gap:16px;">
          <div class="form-group">
            <label class="form-label" for="delegate-owner">Owner / Treasury Wallet (A)</label>
            <input id="delegate-owner" type="text" class="form-input mono" placeholder="0x..." value="${escapeHtml(captainLocal.delegateOwner)}" autocomplete="off" spellcheck="false" />
          </div>
          <div class="form-group">
            <label class="form-label" for="delegate-recipient">Recipient Athlete Wallet (C)</label>
            <input id="delegate-recipient" type="text" class="form-input mono" placeholder="0x..." value="${escapeHtml(captainLocal.delegateRecipient)}" autocomplete="off" spellcheck="false" />
          </div>
        </div>
        <div class="form-group" style="max-width:340px;">
          <label class="form-label" for="delegate-amount">Amount to Spend (${escapeHtml(symbol)})</label>
          <div class="input-with-addon">
            <input id="delegate-amount" type="text" inputmode="decimal" class="form-input mono" placeholder="30" value="${escapeHtml(captainLocal.delegateAmount)}" />
            <div class="input-addon-right"><span class="badge badge-lime">${escapeHtml(symbol)}</span></div>
          </div>
        </div>

        <button type="submit" class="btn btn-primary" ${!state.connected || !state.isSupportedNetwork || !deployed || state.txPending ? "disabled" : ""}>
          ${state.txPending ? `<span class="spinner"></span> Pending…` : `${ICONS.send} Execute Delegated Transfer`}
        </button>
      </form>
    </section>
  `;

  const rerender = () => renderCaptainPage(container, state, { onApprove, onRevoke, onTransferFrom });

  container.querySelector("#check-owner")?.addEventListener("input", (e) => {
    captainLocal.checkOwner = e.target.value;
  });
  container.querySelector("#check-spender")?.addEventListener("input", (e) => {
    captainLocal.checkSpender = e.target.value;
  });
  container.querySelector("#approve-spender")?.addEventListener("input", (e) => {
    captainLocal.approveSpender = e.target.value;
  });
  container.querySelector("#approve-amount")?.addEventListener("input", (e) => {
    captainLocal.approveAmount = e.target.value;
  });
  container.querySelector("#delegate-owner")?.addEventListener("input", (e) => {
    captainLocal.delegateOwner = e.target.value;
  });
  container.querySelector("#delegate-recipient")?.addEventListener("input", (e) => {
    captainLocal.delegateRecipient = e.target.value;
  });
  container.querySelector("#delegate-amount")?.addEventListener("input", (e) => {
    captainLocal.delegateAmount = e.target.value;
  });

  container.querySelector("#check-allowance-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const oCheck = validateAddress(captainLocal.checkOwner, "Owner address");
    const sCheck = validateAddress(captainLocal.checkSpender, "Delegate address");
    if (!oCheck.valid || !sCheck.valid) {
      captainLocal.allowanceError = !oCheck.valid ? oCheck.error : sCheck.error;
      captainLocal.allowanceResult = null;
      rerender();
      return;
    }
    try {
      const res = await fetchAllowance(
        state.readProvider,
        state.snapshot.deployment.address,
        oCheck.value,
        sCheck.value
      );
      captainLocal.allowanceResult = {
        owner: oCheck.value,
        spender: sCheck.value,
        formatted: formatTokenAmount(res.raw, res.decimals, 6),
        symbol: res.symbol,
        raw: res.raw,
      };
      captainLocal.allowanceError = "";
      rerender();
    } catch (err) {
      captainLocal.allowanceError = parseWeb3Error(err);
      rerender();
    }
  });

  container.querySelector("#approve-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const sCheck = validateAddress(captainLocal.approveSpender, "Delegate address");
    if (!sCheck.valid) {
      showToast({ title: "Invalid Delegate", message: sCheck.error, type: "error" });
      return;
    }
    const aCheck = validateTokenAmount(captainLocal.approveAmount, decimals, {
      allowZero: true,
      label: "Allowance amount",
    });
    if (!aCheck.valid) {
      showToast({ title: "Invalid Allowance", message: aCheck.error, type: "error" });
      return;
    }

    const ok = await openConfirmModal({
      kicker: "ERC-20 APPROVAL",
      title: `Approve ${aCheck.value} ${symbol}`,
      confirmLabel: "Sign Approval",
      bodyHtml: `
        <div class="kv-list">
          <div class="kv-row"><span class="kv-key">Owner (Signer)</span><span class="kv-val">${escapeHtml(shortenAddress(state.account, 8, 6))}</span></div>
          <div class="kv-row"><span class="kv-key">Delegate (Spender)</span><span class="kv-val">${escapeHtml(sCheck.value)}</span></div>
          <div class="kv-row"><span class="kv-key">New Allowance</span><span class="kv-val text-cyan">${escapeHtml(aCheck.value)} ${escapeHtml(symbol)}</span></div>
        </div>
      `,
      warningText: "Approval sets the maximum amount this delegate can spend from your wallet. No tokens move until transferFrom is called.",
    });
    if (!ok) return;

    const success = await onApprove({
      spender: sCheck.value,
      amount: aCheck.value,
      amountWei: aCheck.wei,
    });
    if (success) {
      captainLocal.checkOwner = state.account;
      captainLocal.checkSpender = sCheck.value;
    }
  });

  container.querySelector("#revoke-btn")?.addEventListener("click", async () => {
    const sCheck = validateAddress(captainLocal.approveSpender, "Delegate address");
    if (!sCheck.valid) {
      showToast({ title: "Invalid Delegate", message: sCheck.error, type: "error" });
      return;
    }
    const ok = await openConfirmModal({
      kicker: "REVOKE PERMISSION",
      title: "Revoke Remaining Allowance",
      confirmLabel: "Revoke to 0 SAT",
      confirmVariant: "btn-danger",
      bodyHtml: `
        <p>This calls <code>approve(${escapeHtml(shortenAddress(sCheck.value, 8, 6))}, 0)</code> from your connected wallet so the delegate can no longer spend SAT on your behalf.</p>
      `,
    });
    if (!ok) return;
    await onRevoke({ spender: sCheck.value });
  });

  container.querySelector("#transfer-from-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const oCheck = validateAddress(captainLocal.delegateOwner, "Owner address");
    const rCheck = validateAddress(captainLocal.delegateRecipient, "Recipient address");
    const aCheck = validateTokenAmount(captainLocal.delegateAmount, decimals, { label: "Delegated amount" });
    if (!oCheck.valid) {
      showToast({ title: "Invalid Owner", message: oCheck.error, type: "error" });
      return;
    }
    if (!rCheck.valid) {
      showToast({ title: "Invalid Recipient", message: rCheck.error, type: "error" });
      return;
    }
    if (!aCheck.valid) {
      showToast({ title: "Invalid Amount", message: aCheck.error, type: "error" });
      return;
    }

    // Check current allowance before asking user to sign
    try {
      const currentAllow = await fetchAllowance(
        state.readProvider,
        state.snapshot.deployment.address,
        oCheck.value,
        state.account
      );
      if (aCheck.wei > currentAllow.raw) {
        showToast({
          title: "Insufficient Allowance",
          message: `Connected wallet has ${formatTokenAmount(currentAllow.raw, decimals)} ${symbol} allowance from ${shortenAddress(oCheck.value, 6, 4)}, but ${aCheck.value} ${symbol} was requested.`,
          type: "error",
        });
        return;
      }
    } catch (err) {
      showToast({ title: "Allowance Check Failed", message: parseWeb3Error(err), type: "error" });
      return;
    }

    const ok = await openConfirmModal({
      kicker: "DELEGATED TRANSFER",
      title: `Spend ${aCheck.value} ${symbol} via Allowance`,
      confirmLabel: "Sign transferFrom",
      bodyHtml: `
        <div class="kv-list">
          <div class="kv-row"><span class="kv-key">Spender (Signer)</span><span class="kv-val">${escapeHtml(shortenAddress(state.account, 8, 6))}</span></div>
          <div class="kv-row"><span class="kv-key">Owner (From)</span><span class="kv-val">${escapeHtml(oCheck.value)}</span></div>
          <div class="kv-row"><span class="kv-key">Recipient (To)</span><span class="kv-val">${escapeHtml(rCheck.value)}</span></div>
          <div class="kv-row"><span class="kv-key">Amount</span><span class="kv-val text-lime">${escapeHtml(aCheck.value)} ${escapeHtml(symbol)}</span></div>
        </div>
      `,
    });
    if (!ok) return;

    await onTransferFrom({
      owner: oCheck.value,
      recipient: rCheck.value,
      amount: aCheck.value,
      amountWei: aCheck.wei,
    });
  });
}
