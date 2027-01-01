import { escapeHtml } from "../utils/format.js";
import { ICONS } from "../utils/icons.js";

/**
 * Displays an accessible confirmation modal returning a Promise<boolean>.
 */
export function openConfirmModal({
  title,
  kicker = "CONFIRM TRANSACTION",
  bodyHtml = "",
  confirmLabel = "Confirm & Sign",
  cancelLabel = "Cancel",
  confirmVariant = "btn-primary",
  warningText = "",
}) {
  const root = document.getElementById("modal-root");
  if (!root) return Promise.resolve(false);

  return new Promise((resolve) => {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop page-enter";
    backdrop.innerHTML = `
      <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title-id">
        <div class="modal-header">
          <div>
            <div class="topbar-kicker">${escapeHtml(kicker)}</div>
            <h3 id="modal-title-id" style="font-size:20px;margin-top:2px;">${escapeHtml(title)}</h3>
          </div>
          <button type="button" class="copy-btn" data-action="cancel" aria-label="Close dialog" style="width:32px;height:32px;padding:0;">
            ${ICONS.x}
          </button>
        </div>
        <div class="modal-body">
          ${bodyHtml}
          ${
            warningText
              ? `<div class="callout warning" style="margin-top:14px;">${ICONS.alert}<span>${escapeHtml(warningText)}</span></div>`
              : ""
          }
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${confirmVariant}" data-action="confirm">${escapeHtml(confirmLabel)}</button>
        </div>
      </div>
    `;

    const cleanup = (result) => {
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      resolve(result);
    };

    const onKey = (e) => {
      if (e.key === "Escape") cleanup(false);
    };

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) cleanup(false);
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      cleanup(btn.dataset.action === "confirm");
    });

    document.addEventListener("keydown", onKey);
    root.innerHTML = "";
    root.appendChild(backdrop);
    backdrop.querySelector('[data-action="confirm"]')?.focus();
  });
}
