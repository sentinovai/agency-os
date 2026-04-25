/* planner.js - content calendar and publishing plan */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Catalog = window.MAM_Templates.catalog;

  const calendarState = {
    year: new Date().getFullYear(),
    month: new Date().getMonth()
  };

  function monthLabel(){
    return new Date(calendarState.year, calendarState.month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  }

  function dateKey(year, month, day){
    return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  function buildItem(formData, existing){
    return {
      id: existing?.id || Storage.uid("content"),
      campaignId: String(formData.campaignId || "").trim(),
      clientId: String(formData.clientId || "").trim(),
      title: String(formData.title || "").trim(),
      platform: String(formData.platform || "").trim(),
      scheduledDate: String(formData.scheduledDate || "").trim(),
      ownerId: String(formData.ownerId || "").trim(),
      deliverableId: String(formData.deliverableId || "").trim(),
      status: String(formData.status || "planned").trim(),
      notes: String(formData.notes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateItem(item){
    return [
      Workflow.Validation.required(item.title, "Planner title"),
      Workflow.Validation.required(item.campaignId, "Campaign"),
      Workflow.Validation.required(item.platform, "Platform"),
      Workflow.Validation.required(item.scheduledDate, "Scheduled date")
    ].filter(Boolean)[0] || null;
  }

  function getPlannerForm(db, modalState){
    const item = modalState.id ? db.contentItems.find((entry)=>entry.id === modalState.id) : null;
    const current = item || {
      campaignId: modalState.campaignId || db.campaigns[0]?.id || "",
      clientId: modalState.clientId || "",
      title: "",
      platform: Catalog.plannerPlatforms[0],
      scheduledDate: Storage.todayISO(),
      ownerId: db.team[0]?.id || "",
      deliverableId: "",
      status: "planned",
      notes: ""
    };
    return {
      title: item ? "Edit Planner Item" : "Add Planner Item",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Content Planning</div>
              <label class="field"><span class="field__label">Title</span><input class="input" name="title" value="${UI.esc(current.title)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Campaign</span><select class="select" name="campaignId"><option value="">Select campaign</option>${db.campaigns.map((campaign)=>`<option value="${UI.esc(campaign.id)}" ${campaign.id === current.campaignId ? "selected" : ""}>${UI.esc(campaign.campaignName)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Platform</span><select class="select" name="platform">${Catalog.plannerPlatforms.map((platform)=>`<option ${platform === current.platform ? "selected" : ""}>${UI.esc(platform)}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Scheduled Date</span><input class="input" type="date" name="scheduledDate" value="${UI.esc(current.scheduledDate)}" /></label>
                <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.plannerStatuses.map((status)=>`<option value="${UI.esc(status)}" ${status === current.status ? "selected" : ""}>${UI.esc(UI.labelize(status))}</option>`).join("")}</select></label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Ownership</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${db.team.map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === current.ownerId ? "selected" : ""}>${UI.esc(member.name)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Deliverable Link</span><select class="select" name="deliverableId"><option value="">Not linked</option>${db.deliverables.map((deliverable)=>`<option value="${UI.esc(deliverable.id)}" ${deliverable.id === current.deliverableId ? "selected" : ""}>${UI.esc(deliverable.title)}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(current.notes)}</textarea></label>
            </div>
          </div>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Planner Item</button>
      `
    };
  }

  function savePlannerItem(db, formData, modalState){
    const existing = modalState.id ? db.contentItems.find((item)=>item.id === modalState.id) : null;
    const campaign = Workflow.Relations.getCampaign(db, formData.campaignId);
    const record = buildItem({
      ...formData,
      clientId: campaign?.clientId || existing?.clientId || ""
    }, existing);
    const error = validateItem(record);
    if (error) return { ok: false, error };
    if (existing){
      db.contentItems = db.contentItems.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Planner", action: "Planner item updated", entityType: "content", entityId: record.id, entityLabel: record.title, details: `Scheduled for ${record.scheduledDate}.` });
      return { ok: true, message: "Planner item updated." };
    }
    db.contentItems.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Planner", action: "Planner item created", entityType: "content", entityId: record.id, entityLabel: record.title, details: `Scheduled for ${record.scheduledDate}.` });
    return { ok: true, message: "Planner item created." };
  }

  function deletePlannerItem(db, id){
    const item = db.contentItems.find((entry)=>entry.id === id);
    db.contentItems = db.contentItems.filter((entry)=>entry.id !== id);
    Workflow.Activity.addActivity(db, { module: "Planner", action: "Planner item deleted", entityType: "content", entityId: id, entityLabel: item?.title || "", details: "Planner item removed." });
    return { ok: true, message: "Planner item deleted." };
  }

  function buildCalendar(items){
    const first = new Date(calendarState.year, calendarState.month, 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMonth = new Date(calendarState.year, calendarState.month + 1, 0).getDate();
    const previousMonthDays = new Date(calendarState.year, calendarState.month, 0).getDate();
    const cells = [];
    for (let index = 0; index < 42; index += 1){
      const day = index - offset + 1;
      let year = calendarState.year;
      let month = calendarState.month;
      let cellDay = day;
      let out = false;
      if (day < 1){
        out = true;
        month -= 1;
        if (month < 0){
          month = 11;
          year -= 1;
        }
        cellDay = previousMonthDays + day;
      }
      if (day > daysInMonth){
        out = true;
        month += 1;
        if (month > 11){
          month = 0;
          year += 1;
        }
        cellDay = day - daysInMonth;
      }
      const key = dateKey(year, month, cellDay);
      cells.push({
        key,
        label: cellDay,
        out,
        items: items.filter((item)=>item.scheduledDate === key)
      });
    }
    return cells;
  }

  function renderPlannerView(db, viewState){
    const filters = viewState.filters.planner || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const platform = String(filters.platform || "");
    const items = db.contentItems.filter((item)=>{
      if (platform && item.platform !== platform) return false;
      if (!query) return true;
      return `${item.title} ${item.platform} ${Workflow.Relations.campaignName(db, item.campaignId)}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.scheduledDate || "").localeCompare(b.scheduledDate || ""));
    const cells = buildCalendar(items);
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Planner</h2><p>Content and publishing calendar connected to campaigns, deliverables, and team ownership.</p></div><div class="module-head__actions"><button class="btn" type="button" data-action="planner-prev">Previous</button><button class="btn" type="button" data-action="planner-next">Next</button><button class="btn btn--primary" type="button" data-action="open-form" data-form="planner">Add Planner Item</button></div></div>
        <div class="section-card">
          <div class="section-head"><div><div class="section-head__title">${UI.esc(monthLabel())}</div><div class="section-head__meta">Planner only shows real stored items, never generated placeholders.</div></div><div class="toolbar__right"><input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="planner" placeholder="Search planner..." /><select class="select select--sm" data-change-filter="platform" data-filter-view="planner"><option value="">All platforms</option>${Catalog.plannerPlatforms.map((value)=>`<option ${value === platform ? "selected" : ""}>${UI.esc(value)}</option>`).join("")}</select></div></div>
          <div class="calendar">
            ${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((label)=>`<div class="calendar__dow">${label}</div>`).join("")}
            ${cells.map((cell)=>`<div class="calendar__cell ${cell.out ? "is-out" : ""}"><div class="calendar__date">${cell.label}</div>${cell.items.map((item)=>`<button class="calendar__item" type="button" data-action="open-form" data-form="planner" data-id="${UI.esc(item.id)}">${UI.esc(item.platform)} • ${UI.esc(item.title)}</button>`).join("")}</div>`).join("")}
          </div>
        </div>
        <div class="table-shell">
          ${items.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Title</th><th>Campaign</th><th>Scheduled</th><th>Owner</th><th>Status</th><th></th></tr></thead><tbody>${items.map((item)=>`<tr><td><div class="data-table__title">${UI.esc(item.title)}</div><div class="data-table__sub">${UI.esc(item.platform)}</div></td><td>${UI.esc(Workflow.Relations.campaignName(db, item.campaignId))}</td><td>${UI.esc(UI.fmtDate(item.scheduledDate))}</td><td>${UI.esc(Workflow.Relations.teamName(db, item.ownerId))}</td><td>${UI.badge(UI.labelize(item.status))}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="planner" data-id="${UI.esc(item.id)}">Edit</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="planner" data-id="${UI.esc(item.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Planner", title:"No planner items yet", text:"Add calendar items to map upcoming content and publishing commitments." })}
        </div>
      </div>
    `;
  }

  function prevMonth(){
    calendarState.month -= 1;
    if (calendarState.month < 0){
      calendarState.month = 11;
      calendarState.year -= 1;
    }
  }

  function nextMonth(){
    calendarState.month += 1;
    if (calendarState.month > 11){
      calendarState.month = 0;
      calendarState.year += 1;
    }
  }

  window.MAM_Planner = {
    renderPlannerView,
    getPlannerForm,
    savePlannerItem,
    deletePlannerItem,
    prevMonth,
    nextMonth
  };
})();
