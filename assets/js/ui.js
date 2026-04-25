/* ui.js - DOM helpers, formatting, modal/panel/toast primitives */
(function(){
  const $ = (selector, root)=> (root || document).querySelector(selector);
  const $$ = (selector, root)=> Array.from((root || document).querySelectorAll(selector));

  function esc(value){
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function labelize(value){
    return String(value || "")
      .replaceAll(/[_-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (match)=>match.toUpperCase());
  }

  function fmtDate(value){
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString(undefined, { month: "short", day: "2-digit", year: "numeric" });
  }

  function fmtDateTime(value){
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString(undefined, {
      month: "short",
      day: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function fmtMoney(value, currency){
    const amount = Number(value || 0);
    return amount.toLocaleString(undefined, {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 0
    });
  }

  function parseDate(value){
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function daysUntil(value){
    const date = parseDate(value);
    if (!date) return null;
    const target = new Date(date);
    target.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / 86400000);
  }

  function percent(value, total){
    const safeTotal = Number(total || 0);
    if (!safeTotal) return 0;
    return Math.max(0, Math.min(100, Math.round((Number(value || 0) / safeTotal) * 100)));
  }

  function unique(values){
    return Array.from(new Set((values || []).filter(Boolean)));
  }

  function toneForStatus(status){
    const value = String(status || "").toLowerCase();
    if (["completed", "approved", "paid", "running", "ready", "active", "won", "done", "published"].includes(value)) return "success";
    if (["awaiting approval", "pending client review", "pending internal review", "changes requested", "overdue", "blocked", "lost", "at risk"].includes(value)) return value === "changes requested" ? "warning" : "danger";
    if (["planning", "production", "in progress", "waiting review", "draft", "scheduled", "sent", "vendor coordination", "onboarding"].includes(value)) return "primary";
    if (["paused", "archived", "cancelled", "new", "contacted", "proposal sent", "negotiation"].includes(value)) return "neutral";
    return "neutral";
  }

  function badge(label, tone){
    const safeLabel = esc(label || "—");
    const safeTone = tone || toneForStatus(label);
    return `<span class="status-pill status-pill--${safeTone}">${safeLabel}</span>`;
  }

  function emptyState(config){
    const eyebrow = esc(config?.eyebrow || "Ready");
    const title = esc(config?.title || "Nothing here yet");
    const text = esc(config?.text || "");
    const actions = Array.isArray(config?.actions) ? config.actions.map((action)=>{
      return `<button class="btn ${esc(action.className || "")}" type="button" data-action="${esc(action.action || "")}" ${action.dataset || ""}>${esc(action.label || "Open")}</button>`;
    }).join("") : "";
    return `
      <div class="empty-state">
        <div class="empty-state__eyebrow">${eyebrow}</div>
        <div class="empty-state__title">${title}</div>
        <div class="empty-state__text">${text}</div>
        ${actions ? `<div class="empty-state__actions">${actions}</div>` : ""}
      </div>
    `;
  }

  function renderMetaChips(items){
    return (items || [])
      .filter(Boolean)
      .map((item)=>`<span class="chip">${esc(item)}</span>`)
      .join("");
  }

  function renderProgress(label, done, total){
    return `
      <div class="health-bars__row">
        <div class="health-bars__label">${esc(label)}</div>
        <div class="health-bars__track">
          <div class="health-bars__fill" style="width:${percent(done, total)}%"></div>
        </div>
        <div class="small tabular">${done}/${total}</div>
      </div>
    `;
  }

  function renderChecklist(items){
    if (!items || !items.length){
      return `<div class="small muted">No checklist items yet.</div>`;
    }
    return `
      <div class="checklist">
        ${items.map((item)=>`
          <label class="checklist__item ${item.done ? "is-done" : ""}">
            <input type="checkbox" ${item.done ? "checked" : ""} disabled />
            <div>
              <div class="checklist__title">${esc(item.label)}</div>
              ${item.note ? `<div class="checklist__note">${esc(item.note)}</div>` : ""}
            </div>
          </label>
        `).join("")}
      </div>
    `;
  }

  function renderTimeline(items, emptyText){
    if (!items || !items.length){
      return `<div class="small muted">${esc(emptyText || "No timeline entries yet.")}</div>`;
    }
    return `
      <div class="timeline">
        ${items.map((item)=>`
          <div class="timeline__item">
            <div class="timeline__title">${esc(item.body || item.title || "Update")}</div>
            <div class="timeline__meta">${esc(item.author || item.authorName || "")}${item.author || item.authorName ? " • " : ""}${esc(fmtDateTime(item.createdAt || item.timestamp))}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  function toast(title, message){
    const host = $("#toasts");
    if (!host) return;
    const node = document.createElement("div");
    node.className = "toast";
    node.innerHTML = `
      <div class="toast__title">${esc(title)}</div>
      <div class="toast__msg">${esc(message)}</div>
    `;
    host.appendChild(node);
    setTimeout(()=>{
      node.style.opacity = "0";
      node.style.transform = "translateY(6px)";
    }, 2600);
    setTimeout(()=>node.remove(), 3200);
  }

  const modal = $("#modal");
  const panel = $("#panel");

  function openModal(config){
    $("#modalTitle").textContent = config?.title || "";
    $("#modalBody").innerHTML = config?.bodyHTML || "";
    $("#modalFoot").innerHTML = config?.footerHTML || "";
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal(){
    $("#modalTitle").textContent = "";
    $("#modalBody").innerHTML = "";
    $("#modalFoot").innerHTML = "";
    modal.setAttribute("aria-hidden", "true");
    if (panel.getAttribute("aria-hidden") !== "false"){
      document.body.style.overflow = "";
    }
  }

  function openPanel(config){
    $("#panelTitle").textContent = config?.title || "";
    $("#panelBody").innerHTML = config?.bodyHTML || "";
    panel.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closePanel(){
    $("#panelTitle").textContent = "";
    $("#panelBody").innerHTML = "";
    panel.setAttribute("aria-hidden", "true");
    if (modal.getAttribute("aria-hidden") !== "false"){
      document.body.style.overflow = "";
    }
  }

  function confirmDialog(config){
    return new Promise((resolve)=>{
      openModal({
        title: config?.title || "Confirm",
        bodyHTML: `<div class="form-error">${esc(config?.message || "Please confirm this action.")}</div>`,
        footerHTML: `
          <button class="btn btn--ghost" type="button" data-action="confirm-cancel">Cancel</button>
          <button class="btn ${config?.danger ? "btn--danger" : "btn--primary"}" type="button" data-action="confirm-accept">${esc(config?.confirmText || "Confirm")}</button>
        `
      });

      const onClick = (event)=>{
        const action = event.target.closest("[data-action]")?.dataset.action;
        if (!action) return;
        if (action === "confirm-accept"){
          cleanup();
          closeModal();
          resolve(true);
        }
        if (action === "confirm-cancel" || action === "modal-close"){
          cleanup();
          closeModal();
          resolve(false);
        }
      };

      function cleanup(){
        modal.removeEventListener("click", onClick);
      }

      modal.addEventListener("click", onClick);
    });
  }

  function serializeForm(form){
    const formData = new FormData(form);
    const data = {};
    for (const [key, value] of formData.entries()){
      if (Object.prototype.hasOwnProperty.call(data, key)){
        if (!Array.isArray(data[key])) data[key] = [data[key]];
        data[key].push(value);
      } else {
        data[key] = value;
      }
    }
    $$("input[type='checkbox'][data-boolean]", form).forEach((field)=>{
      data[field.name] = field.checked;
    });
    return data;
  }

  function setFormError(message){
    const target = $("#formError");
    if (!target) return;
    target.textContent = message || "";
    target.style.display = message ? "block" : "none";
  }

  document.addEventListener("click", (event)=>{
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action) return;
    if (action === "modal-close") closeModal();
    if (action === "panel-close") closePanel();
  });

  window.MAM_UI = {
    $,
    $$,
    esc,
    labelize,
    fmtDate,
    fmtDateTime,
    fmtMoney,
    parseDate,
    daysUntil,
    percent,
    unique,
    toneForStatus,
    badge,
    emptyState,
    renderMetaChips,
    renderProgress,
    renderChecklist,
    renderTimeline,
    toast,
    openModal,
    closeModal,
    openPanel,
    closePanel,
    confirmDialog,
    serializeForm,
    setFormError
  };
})();
