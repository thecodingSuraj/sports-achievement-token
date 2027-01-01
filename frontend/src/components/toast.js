import { escapeHtml } from "../utils/format.js";
import { ICONS } from "../utils/icons.js";

const ICON_MAP = {
  success: `<span class="text-lime">${ICONS.check}</span>`,
  error: `<span class="text-red">${ICONS.alert}</span>`,
  warning: `<span class="text-amber">${ICONS.alert}</span>`,
  info: `<span class="text-cyan">${ICONS.info}</span>`,
};

export function showToast({ title, message, type = "info", duration = 5200 }) {
  const root = document.getElementById("toast-root");
  if (!root) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type} page-enter`;
  toast.setAttribute("role", "status");
  toast.innerHTML = `
    <div style="width:18px;height:18px;margin-top:2px;flex-shrink:0;">${ICON_MAP[type] || ICON_MAP.info}</div>
    <div class="toast-body">
      <div class="toast-title">${escapeHtml(title)}</div>
      ${message ? `<div class="toast-msg">${escapeHtml(message)}</div>` : ""}
    </div>
    <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
  `;

  const remove = () => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "all 180ms ease";
    setTimeout(() => toast.remove(), 190);
  };

  toast.querySelector(".toast-close")?.addEventListener("click", remove);
  root.appendChild(toast);

  if (duration > 0) {
    setTimeout(remove, duration);
  }
}
