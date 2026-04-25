/* media.js - asset library, events, and finance light */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Catalog = window.MAM_Templates.catalog;

  function clientOptions(db, selectedId){
    return db.clients.map((client)=>`<option value="${UI.esc(client.id)}" ${client.id === selectedId ? "selected" : ""}>${UI.esc(client.companyName)}</option>`).join("");
  }

  function campaignOptions(db, selectedId){
    return db.campaigns.map((campaign)=>`<option value="${UI.esc(campaign.id)}" ${campaign.id === selectedId ? "selected" : ""}>${UI.esc(campaign.campaignName)}</option>`).join("");
  }

  function teamOptions(db, selectedId){
    return db.team.map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === selectedId ? "selected" : ""}>${UI.esc(member.name)}</option>`).join("");
  }

  function mergeChecklist(existing, value){
    const lines = String(value || "").split(/\r?\n/).map((line)=>line.trim()).filter(Boolean).map((line)=>({
      label: line.replace(/^\[(x|done)\]\s*/i, "").trim(),
      done: /^\[(x|done)\]\s*/i.test(line)
    })).filter((line)=>line.label);
    return (existing || [])
      .filter((item)=>lines.some((line)=>line.label === item.label))
      .map((item)=>{
        const match = lines.find((line)=>line.label === item.label);
        return { id: item.id, label: item.label, done: match ? match.done : item.done, required: item.required !== false, note: item.note || "" };
      })
      .concat(lines.filter((line)=>!(existing || []).some((item)=>item.label === line.label)).map((line)=>({
        id: Storage.uid("check"),
        label: line.label,
        done: line.done,
        required: true,
        note: ""
      })));
  }

  function mergeVendorNeeds(existing, value){
    const lines = String(value || "").split(/\r?\n/).map((line)=>line.trim()).filter(Boolean).map((line)=>{
      const clean = line.replace(/^\[(confirmed|pending)\]\s*/i, "").trim();
      const [category, label, requiredBy, status, noteText, cost] = clean.split("|").map((part)=>String(part || "").trim());
      return {
        category: category || "Vendor",
        label: label || category || "",
        requiredBy: requiredBy || "",
        status: /^\[confirmed\]\s*/i.test(line) ? "confirmed" : (status || "pending"),
        note: noteText || "",
        cost: Number(cost || 0)
      };
    }).filter((line)=>line.label);
    return (existing || [])
      .filter((item)=>lines.some((line)=>line.label === item.label))
      .map((item)=>{
        const match = lines.find((line)=>line.label === item.label);
        return { id: item.id, category: match?.category || item.category || "Vendor", label: item.label, status: match ? match.status : item.status, requiredBy: match?.requiredBy || item.requiredBy || "", note: match?.note || item.note || "", cost: Number((match?.cost ?? item.cost) || 0) };
      })
      .concat(lines.filter((line)=>!(existing || []).some((item)=>item.label === line.label)).map((line)=>({
        id: Storage.uid("vendor"),
        category: line.category,
        label: line.label,
        status: line.status,
        requiredBy: line.requiredBy,
        note: line.note,
        cost: line.cost
      })));
  }

  function checklistToLines(items){
    return (items || []).map((item)=>`${item.done ? "[x] " : ""}${item.label}`).join("\n");
  }

  function vendorToLines(items){
    return (items || []).map((item)=>`${item.status === "confirmed" ? "[confirmed] " : ""}${item.category || "Vendor"} | ${item.label} | ${item.requiredBy || ""} | ${item.status || "pending"} | ${item.note || ""} | ${Number(item.cost || 0) || ""}`).join("\n");
  }

  function getAssetForm(db, modalState){
    const asset = modalState.id ? db.assets.find((item)=>item.id === modalState.id) : null;
    const item = asset || {
      title: "",
      type: Catalog.assetTypes[0],
      purpose: "",
      clientId: db.clients[0]?.id || "",
      campaignId: "",
      eventId: "",
      deliverableId: "",
      version: 1,
      status: "draft",
      approvalState: "",
      usageNotes: "",
      referenceLabel: "",
      referenceUrl: "",
      metadataNotes: ""
    };
    return {
      title: asset ? "Edit Asset" : "Add Asset",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Title</span><input class="input" name="title" value="${UI.esc(item.title)}" /></label>
            <label class="field"><span class="field__label">Type</span><select class="select" name="type">${Catalog.assetTypes.map((option)=>`<option ${option === item.type ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
            <label class="field"><span class="field__label">Campaign</span><select class="select" name="campaignId"><option value="">Not linked</option>${campaignOptions(db, item.campaignId)}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Event</span><select class="select" name="eventId"><option value="">Not linked</option>${db.events.map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === item.eventId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`).join("")}</select></label>
            <label class="field"><span class="field__label">Deliverable</span><select class="select" name="deliverableId"><option value="">Not linked</option>${db.deliverables.map((deliverable)=>`<option value="${UI.esc(deliverable.id)}" ${deliverable.id === item.deliverableId ? "selected" : ""}>${UI.esc(deliverable.title)}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Version</span><input class="input" type="number" min="1" name="version" value="${UI.esc(item.version)}" /></label>
            <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.assetStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
          </div>
          <label class="field"><span class="field__label">Purpose</span><input class="input" name="purpose" value="${UI.esc(item.purpose)}" /></label>
          <label class="field"><span class="field__label">Approval State</span><input class="input" name="approvalState" value="${UI.esc(item.approvalState)}" placeholder="Pending client review, approved..." /></label>
          <label class="field"><span class="field__label">Reference Label</span><input class="input" name="referenceLabel" value="${UI.esc(item.referenceLabel)}" placeholder="Folder name, note label, or document title" /></label>
          <label class="field"><span class="field__label">Reference URL / Path</span><input class="input" name="referenceUrl" value="${UI.esc(item.referenceUrl)}" placeholder="Structured local reference or URL" /></label>
          <label class="field"><span class="field__label">Usage Notes</span><textarea name="usageNotes">${UI.esc(item.usageNotes)}</textarea></label>
          <label class="field"><span class="field__label">Metadata Notes</span><textarea name="metadataNotes">${UI.esc(item.metadataNotes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Asset</button>
      `
    };
  }

  function saveAsset(db, formData, modalState){
    const existing = modalState.id ? db.assets.find((item)=>item.id === modalState.id) : null;
    const record = {
      id: existing?.id || Storage.uid("asset"),
      title: String(formData.title || "").trim(),
      type: String(formData.type || "").trim(),
      purpose: String(formData.purpose || "").trim(),
      clientId: String(formData.clientId || "").trim(),
      campaignId: String(formData.campaignId || "").trim(),
      eventId: String(formData.eventId || "").trim(),
      deliverableId: String(formData.deliverableId || "").trim(),
      version: Number(formData.version || 1),
      status: String(formData.status || "draft").trim(),
      approvalState: String(formData.approvalState || "").trim(),
      usageNotes: String(formData.usageNotes || "").trim(),
      referenceLabel: String(formData.referenceLabel || "").trim(),
      referenceUrl: String(formData.referenceUrl || "").trim(),
      metadataNotes: String(formData.metadataNotes || "").trim(),
      notes: String(formData.metadataNotes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const error = Workflow.Validation.required(record.title, "Asset title") || Workflow.Validation.required(record.clientId, "Client");
    if (error) return { ok: false, error };
    if (existing){
      db.assets = db.assets.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Assets", action: "Asset updated", entityType: "asset", entityId: record.id, entityLabel: record.title, details: `Asset status is ${record.status}.` });
      return { ok: true, message: "Asset updated." };
    }
    db.assets.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Assets", action: "Asset created", entityType: "asset", entityId: record.id, entityLabel: record.title, details: "Metadata-only asset record created." });
    return { ok: true, message: "Asset created." };
  }

  function deleteAsset(db, id){
    const asset = db.assets.find((item)=>item.id === id);
    db.assets = db.assets.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "Assets", action: "Asset deleted", entityType: "asset", entityId: id, entityLabel: asset?.title || "", details: "Asset record removed." });
    return { ok: true, message: "Asset deleted." };
  }

  function getEventForm(db, modalState){
    const event = modalState.id ? Workflow.Relations.getEvent(db, modalState.id) : null;
    const item = event || {
      eventName: "",
      clientId: db.clients[0]?.id || "",
      briefId: modalState.briefId || "",
      eventType: Catalog.eventTypes[0],
      venue: "",
      eventDate: "",
      setupDate: "",
      ownerId: db.team.find((member)=>member.role === "Event Coordinator")?.id || db.team[0]?.id || "",
      budget: 0,
      vendorNeeds: [],
      status: "inquiry",
      timelineChecklist: [],
      notes: "",
      postEventReportStatus: "pending"
    };
    return {
      title: event ? "Edit Event" : "Create Event",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Event Profile</div>
              <label class="field"><span class="field__label">Event Name</span><input class="input" name="eventName" value="${UI.esc(item.eventName)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
                <label class="field"><span class="field__label">Event Type</span><select class="select" name="eventType">${Catalog.eventTypes.map((option)=>`<option ${option === item.eventType ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Linked Brief</span><select class="select" name="briefId"><option value="">No brief linked</option>${db.briefs.filter((brief)=>!item.clientId || brief.clientId === item.clientId).map((brief)=>`<option value="${UI.esc(brief.id)}" ${brief.id === item.briefId ? "selected" : ""}>${UI.esc(brief.title)}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Venue</span><input class="input" name="venue" value="${UI.esc(item.venue)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Event Date</span><input class="input" type="date" name="eventDate" value="${UI.esc(item.eventDate)}" /></label>
                <label class="field"><span class="field__label">Setup Date</span><input class="input" type="date" name="setupDate" value="${UI.esc(item.setupDate)}" /></label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Execution Readiness</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamOptions(db, item.ownerId)}</select></label>
                <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.eventStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Budget</span><input class="input" type="number" min="0" name="budget" value="${UI.esc(item.budget)}" /></label>
                <label class="field"><span class="field__label">Post-Event Report</span><select class="select" name="postEventReportStatus">${["pending", "in progress", "completed"].map((option)=>`<option ${option === item.postEventReportStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Vendor Needs</span><textarea name="vendorNeeds">${UI.esc(vendorToLines(item.vendorNeeds || []))}</textarea><span class="field-help">Use: Category | Label | Required By | Status | Note | Cost</span></label>
              <label class="field"><span class="field__label">Timeline Checklist</span><textarea name="timelineChecklist">${UI.esc(checklistToLines(item.timelineChecklist || []))}</textarea></label>
            </div>
          </div>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Event</button>
      `
    };
  }

  function saveEvent(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getEvent(db, modalState.id) : null;
    const record = {
      id: existing?.id || Storage.uid("event"),
      eventName: String(formData.eventName || "").trim(),
      clientId: String(formData.clientId || "").trim(),
      briefId: String(formData.briefId || "").trim(),
      eventType: String(formData.eventType || "").trim(),
      venue: String(formData.venue || "").trim(),
      eventDate: String(formData.eventDate || "").trim(),
      setupDate: String(formData.setupDate || "").trim(),
      ownerId: String(formData.ownerId || "").trim(),
      budget: Number(formData.budget || 0),
      vendorNeeds: mergeVendorNeeds(existing?.vendorNeeds, formData.vendorNeeds),
      deliverableIds: existing?.deliverableIds || [],
      approvalIds: existing?.approvalIds || [],
      status: String(formData.status || "inquiry").trim(),
      timelineChecklist: mergeChecklist(existing?.timelineChecklist, formData.timelineChecklist),
      notes: String(formData.notes || "").trim(),
      postEventReportStatus: String(formData.postEventReportStatus || "pending").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const error = Workflow.Validation.required(record.eventName, "Event name")
      || Workflow.Validation.required(record.clientId, "Client")
      || Workflow.Validation.dateOrder(record.setupDate, record.eventDate, { start: "Setup date", end: "Event date" })
      || Workflow.Rules.eventCanMoveToStatus(db, Object.assign({}, existing || {}, record), record.status).error;
    if (error) return { ok: false, error };
    if (existing){
      db.events = db.events.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Events", action: "Event updated", entityType: "event", entityId: record.id, entityLabel: record.eventName, details: `Event status is ${record.status}.` });
      return { ok: true, message: "Event updated." };
    }
    db.events.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Events", action: "Event created", entityType: "event", entityId: record.id, entityLabel: record.eventName, details: "Event created in workspace." });
    return { ok: true, message: "Event created." };
  }

  function deleteEvent(db, id){
    if (db.tasks.some((task)=>task.eventId === id) || db.invoices.some((invoice)=>invoice.eventId === id) || db.expenses.some((expense)=>expense.eventId === id)){
      return { ok: false, error: "Event cannot be deleted while tasks, invoices, or expenses are still linked." };
    }
    const event = Workflow.Relations.getEvent(db, id);
    db.events = db.events.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "Events", action: "Event deleted", entityType: "event", entityId: id, entityLabel: event?.eventName || "", details: "Event removed from workspace." });
    return { ok: true, message: "Event deleted." };
  }

  function getInvoiceForm(db, modalState){
    const invoice = modalState.id ? db.invoices.find((item)=>item.id === modalState.id) : null;
    const item = invoice || {
      clientId: db.clients[0]?.id || "",
      campaignId: "",
      eventId: "",
      invoiceNumber: "",
      dueDate: Storage.todayISO(),
      amount: 0,
      paidAmount: 0,
      status: "draft",
      paymentNotes: "",
      category: "Retainer",
      notes: ""
    };
    return {
      title: invoice ? "Edit Invoice" : "Create Invoice",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
            <label class="field"><span class="field__label">Invoice Number</span><input class="input" name="invoiceNumber" value="${UI.esc(item.invoiceNumber)}" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Campaign</span><select class="select" name="campaignId"><option value="">Not linked</option>${campaignOptions(db, item.campaignId)}</select></label>
            <label class="field"><span class="field__label">Event</span><select class="select" name="eventId"><option value="">Not linked</option>${db.events.map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === item.eventId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Due Date</span><input class="input" type="date" name="dueDate" value="${UI.esc(item.dueDate)}" /></label>
            <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.invoiceStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Amount</span><input class="input" type="number" min="0" name="amount" value="${UI.esc(item.amount)}" /></label>
            <label class="field"><span class="field__label">Paid Amount</span><input class="input" type="number" min="0" name="paidAmount" value="${UI.esc(item.paidAmount)}" /></label>
          </div>
          <label class="field"><span class="field__label">Category</span><select class="select" name="category">${["Retainer", "Project", "Event", "Hybrid"].map((option)=>`<option ${option === item.category ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          <label class="field"><span class="field__label">Payment Notes</span><textarea name="paymentNotes">${UI.esc(item.paymentNotes)}</textarea></label>
          <label class="field"><span class="field__label">Internal Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Invoice</button>
      `
    };
  }

  function saveInvoice(db, formData, modalState){
    const existing = modalState.id ? db.invoices.find((item)=>item.id === modalState.id) : null;
    const record = {
      id: existing?.id || Storage.uid("invoice"),
      clientId: String(formData.clientId || "").trim(),
      campaignId: String(formData.campaignId || "").trim(),
      eventId: String(formData.eventId || "").trim(),
      invoiceNumber: String(formData.invoiceNumber || "").trim(),
      dueDate: String(formData.dueDate || "").trim(),
      amount: Number(formData.amount || 0),
      paidAmount: Number(formData.paidAmount || 0),
      status: String(formData.status || "draft").trim(),
      paymentNotes: String(formData.paymentNotes || "").trim(),
      category: String(formData.category || "").trim(),
      notes: String(formData.notes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const error = Workflow.Validation.required(record.clientId, "Client")
      || Workflow.Validation.required(record.invoiceNumber, "Invoice number")
      || Workflow.Validation.nonNegative(record.amount, "Amount")
      || Workflow.Validation.nonNegative(record.paidAmount, "Paid amount")
      || (record.paidAmount > record.amount ? "Paid amount cannot exceed the invoice amount." : null);
    if (error) return { ok: false, error };
    if (existing){
      db.invoices = db.invoices.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Finance", action: "Invoice updated", entityType: "invoice", entityId: record.id, entityLabel: record.invoiceNumber, details: `Invoice status is ${record.status}.` });
      return { ok: true, message: "Invoice updated." };
    }
    db.invoices.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Finance", action: "Invoice created", entityType: "invoice", entityId: record.id, entityLabel: record.invoiceNumber, details: "Invoice created in finance layer." });
    return { ok: true, message: "Invoice created." };
  }

  function deleteInvoice(db, id){
    const invoice = db.invoices.find((item)=>item.id === id);
    db.invoices = db.invoices.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "Finance", action: "Invoice deleted", entityType: "invoice", entityId: id, entityLabel: invoice?.invoiceNumber || "", details: "Invoice removed from finance layer." });
    return { ok: true, message: "Invoice deleted." };
  }

  function getExpenseForm(db, modalState){
    const expense = modalState.id ? db.expenses.find((item)=>item.id === modalState.id) : null;
    const item = expense || {
      clientId: db.clients[0]?.id || "",
      campaignId: "",
      eventId: "",
      title: "",
      amount: 0,
      date: Storage.todayISO(),
      type: Catalog.expenseTypes[0],
      notes: ""
    };
    return {
      title: expense ? "Edit Cost Entry" : "Add Cost Entry",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
            <label class="field"><span class="field__label">Title</span><input class="input" name="title" value="${UI.esc(item.title)}" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Campaign</span><select class="select" name="campaignId"><option value="">Not linked</option>${campaignOptions(db, item.campaignId)}</select></label>
            <label class="field"><span class="field__label">Event</span><select class="select" name="eventId"><option value="">Not linked</option>${db.events.map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === item.eventId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Amount</span><input class="input" type="number" min="0" name="amount" value="${UI.esc(item.amount)}" /></label>
            <label class="field"><span class="field__label">Date</span><input class="input" type="date" name="date" value="${UI.esc(item.date)}" /></label>
          </div>
          <label class="field"><span class="field__label">Type</span><select class="select" name="type">${Catalog.expenseTypes.map((option)=>`<option ${option === item.type ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Cost Entry</button>
      `
    };
  }

  function saveExpense(db, formData, modalState){
    const existing = modalState.id ? db.expenses.find((item)=>item.id === modalState.id) : null;
    const record = {
      id: existing?.id || Storage.uid("expense"),
      clientId: String(formData.clientId || "").trim(),
      campaignId: String(formData.campaignId || "").trim(),
      eventId: String(formData.eventId || "").trim(),
      title: String(formData.title || "").trim(),
      amount: Number(formData.amount || 0),
      date: String(formData.date || "").trim(),
      type: String(formData.type || "").trim(),
      notes: String(formData.notes || "").trim(),
      status: "recorded",
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const error = Workflow.Validation.required(record.clientId, "Client")
      || Workflow.Validation.required(record.title, "Expense title")
      || Workflow.Validation.required(record.date, "Date")
      || Workflow.Validation.nonNegative(record.amount, "Amount");
    if (error) return { ok: false, error };
    if (existing){
      db.expenses = db.expenses.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Finance", action: "Cost entry updated", entityType: "expense", entityId: record.id, entityLabel: record.title, details: `Cost recorded for ${record.amount}.` });
      return { ok: true, message: "Cost entry updated." };
    }
    db.expenses.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Finance", action: "Cost entry created", entityType: "expense", entityId: record.id, entityLabel: record.title, details: `Cost recorded for ${record.amount}.` });
    return { ok: true, message: "Cost entry created." };
  }

  function deleteExpense(db, id){
    const expense = db.expenses.find((item)=>item.id === id);
    db.expenses = db.expenses.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "Finance", action: "Cost entry deleted", entityType: "expense", entityId: id, entityLabel: expense?.title || "", details: "Cost entry removed." });
    return { ok: true, message: "Cost entry deleted." };
  }

  function renderAssetsView(db, viewState){
    const filters = viewState.filters.assets || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const rows = db.assets.filter((asset)=>{
      if (status && asset.status !== status) return false;
      if (!query) return true;
      return `${asset.title} ${asset.referenceUrl} ${asset.purpose}`.toLowerCase().includes(query);
    }).sort((a, b)=>(b.updatedAt || "").localeCompare(a.updatedAt || ""));
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Asset Library</h2><p>Metadata-first asset tracking for client, campaign, deliverable, and event usage. No fake upload behavior.</p></div><div class="module-head__actions"><button class="btn btn--primary" type="button" data-action="open-form" data-form="asset">Add Asset</button></div></div>
        <div class="table-shell">
          <div class="filters-bar"><div class="filters-bar__left"><input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="assets" placeholder="Search assets..." /><select class="select select--sm" data-change-filter="status" data-filter-view="assets"><option value="">All statuses</option>${Catalog.assetStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></div><div class="filters-bar__right small muted">${rows.length} asset${rows.length === 1 ? "" : "s"}</div></div>
          ${rows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Asset</th><th>Usage</th><th>Reference</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((asset)=>`<tr><td><div class="data-table__title">${UI.esc(asset.title)}</div><div class="data-table__sub">${UI.esc(asset.type)} • v${asset.version}</div></td><td><div>${UI.esc(asset.purpose || "No purpose recorded")}</div><div class="data-table__sub">${UI.esc(Workflow.Relations.clientName(db, asset.clientId))}</div></td><td><div>${UI.esc(asset.referenceLabel || "No label")}</div><div class="data-table__sub">${UI.esc(asset.referenceUrl || "No reference recorded")}</div></td><td>${UI.badge(UI.labelize(asset.status))}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="asset" data-id="${UI.esc(asset.id)}">Edit</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="asset" data-id="${UI.esc(asset.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Assets", title:"No asset references yet", text:"Add metadata-based asset records to track approved files and usage notes safely offline." })}
        </div>
      </div>
    `;
  }

  function renderEventsView(db){
    const events = db.events.slice().sort((a, b)=>(a.eventDate || "").localeCompare(b.eventDate || ""));
    const upcomingEvents = events.filter((event)=>{ const days = UI.daysUntil(event.eventDate); return days !== null && days >= 0; });
    const readinessRisks = events.filter((event)=>Workflow.OperatingState.eventOperatingState(db, event).blocked);
    const pendingVendors = events.reduce((sum, event)=>sum + (event.vendorNeeds || []).filter((item)=>String(item.status || "").toLowerCase() === "pending").length, 0);
    const budgetAlerts = events.filter((event)=>event.budget > 0 && Workflow.Metrics.getEventActualSpend(db, event.id) > Number(event.budget || 0));
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Event Workspace</h2><p>Run venue planning, vendor coordination, event deliverables, approvals, readiness gates, and post-event wrap-up from one workspace.</p></div><div class="module-head__actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="event">Apply Event Template</button><button class="btn" type="button" data-action="open-form" data-form="expense">Add Event Cost</button><button class="btn btn--primary" type="button" data-action="open-form" data-form="event">Create Event</button></div></div>
        <div class="notice-strip ${readinessRisks.length ? "notice-strip--warning" : ""}"><strong>Workspace signal:</strong>${readinessRisks.length ? ` ${readinessRisks.length} event${readinessRisks.length === 1 ? " is" : "s are"} blocked by readiness, brief, vendor, or approval gaps.` : " Event plans are currently moving without active readiness blockers."}</div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Upcoming Events</div><div class="metric-card__value tabular">${upcomingEvents.length}</div><div class="metric-card__note">Future live dates and setup windows.</div></div>
          <div class="metric-card"><div class="metric-card__label">Readiness Risks</div><div class="metric-card__value tabular">${readinessRisks.length}</div><div class="metric-card__note">Blocked by real checklist, vendor, or approval gates.</div></div>
          <div class="metric-card"><div class="metric-card__label">Pending Vendors</div><div class="metric-card__value tabular">${pendingVendors}</div><div class="metric-card__note">Unconfirmed vendor items across all active events.</div></div>
          <div class="metric-card"><div class="metric-card__label">Budget Alerts</div><div class="metric-card__value tabular">${budgetAlerts.length}</div><div class="metric-card__note">Events where recorded spend exceeds budget.</div></div>
        </div>
        <div class="split-card">
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Readiness Queue</div><div class="section-head__meta">See what is ready, what is missing, and what happens next before live date.</div></div></div><div class="list-card">${events.length ? events.slice(0, 6).map((event)=>{const readiness=Workflow.Progress.eventReadiness(db,event);const state=Workflow.OperatingState.eventOperatingState(db,event);const deliverables=db.deliverables.filter((item)=>item.eventId===event.id);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(event.eventName)}</div><div class="list-card__item-meta">${UI.esc(UI.fmtDate(event.eventDate))} • ${UI.esc(event.venue || "Venue pending")} • ${deliverables.length} deliverables</div><div class="data-table__sub">Event Ready: ${readiness.percent}% (${readiness.blockerCount} blocker${readiness.blockerCount === 1 ? "" : "s"} remaining)</div>${UI.renderProgress("Readiness", readiness.done, readiness.total)}</div><div class="table-actions">${UI.badge(state.blocked ? "Blocked" : UI.labelize(event.status), state.blocked ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="event" data-id="${UI.esc(event.id)}">${state.blocked ? "Continue Planning" : "Open Event Plan"}</button></div></div>`;}).join("") : `<div class="small muted">No events recorded yet.</div>`}</div></div>
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Operational Blockers</div><div class="section-head__meta">Vendor, brief, approval, and deliverable gaps that stop event readiness.</div></div></div><div class="list-card">${readinessRisks.length ? readinessRisks.slice(0, 6).map((event)=>{const state=Workflow.OperatingState.eventOperatingState(db,event);const readiness=Workflow.Progress.eventReadiness(db,event);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(event.eventName)}</div><div class="list-card__item-meta">${UI.esc(state.blockingReason || "Event gate active.")} • ${UI.esc(readiness.blockers[0] || "Readiness issue")}</div></div><div class="table-actions">${event.briefId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(event.briefId)}">Open Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(event.clientId)}">Create Event Brief</button>`}<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="event" data-id="${UI.esc(event.id)}">Resolve Gate</button></div></div>`;}).join("") : `<div class="small muted">No event blockers currently surfaced.</div>`}</div></div>
        </div>
        <div class="table-shell">
          ${events.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Event</th><th>Client / Brief</th><th>Date</th><th>Budget / Spend</th><th>Next Action</th><th></th></tr></thead><tbody>${events.map((event)=>{const readiness=Workflow.Progress.eventReadiness(db,event);const state=Workflow.OperatingState.eventOperatingState(db,event);return `<tr><td><div class="data-table__title">${UI.esc(event.eventName)}</div><div class="data-table__sub">${UI.esc(event.eventType)} • ${UI.esc(event.venue || "Venue pending")} • ${UI.esc(Workflow.Relations.teamName(db, event.ownerId))}</div></td><td><div>${UI.esc(Workflow.Relations.clientName(db, event.clientId))}</div><div class="data-table__sub">${UI.esc(event.briefId ? Workflow.Relations.briefTitle(db, event.briefId) : "No brief linked")}</div></td><td><div>${UI.esc(UI.fmtDate(event.eventDate))}</div><div class="data-table__sub">Setup ${UI.esc(UI.fmtDate(event.setupDate))} • Event Ready: ${readiness.percent}% (${readiness.blockerCount} blocker${readiness.blockerCount === 1 ? "" : "s"})</div></td><td><div>${UI.fmtMoney(event.budget, db.settings.currency)}</div><div class="data-table__sub">Spend ${UI.fmtMoney(Workflow.Metrics.getEventActualSpend(db, event.id), db.settings.currency)} • ${UI.esc(UI.labelize(event.postEventReportStatus || "pending"))}</div></td><td><div>${UI.esc(state.nextAction || "Review event plan")}</div><div class="data-table__sub">${UI.esc(state.blockingReason || "Event gates are clear.")}</div></td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="event" data-id="${UI.esc(event.id)}">${state.blocked ? "Continue Planning" : "Open Event Plan"}</button>${event.briefId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(event.briefId)}">Review Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(event.clientId)}">Create Event Brief</button>`}</div></td></tr>`;}).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Events", title:"No events yet", text:"Create events to connect venue planning, vendor work, tasks, deliverables, approvals, and finance." })}
        </div>
      </div>
    `;
  }

  function renderFinanceView(db, viewState){
    const filters = viewState?.filters?.finance || {};
    const statusFilter = String(filters.status || "");
    const clientFilter = String(filters.clientId || "");
    const summary = Workflow.Metrics.financeSummary(db);
    const clientRisk = db.clients.map((client)=>({
      client,
      overdue: db.invoices.filter((invoice)=>invoice.clientId === client.id && Workflow.OperatingState.invoiceOperatingState(invoice).stage === "overdue").length,
      outstanding: db.invoices.filter((invoice)=>invoice.clientId === client.id && invoice.status !== "cancelled").reduce((sum, invoice)=>sum + Math.max(0, Number(invoice.amount || 0) - Number(invoice.paidAmount || 0)), 0),
      spend: db.expenses.filter((expense)=>expense.clientId === client.id).reduce((sum, expense)=>sum + Number(expense.amount || 0), 0)
    })).filter((item)=>item.overdue || item.outstanding).sort((a, b)=>(b.overdue - a.overdue) || (b.outstanding - a.outstanding));
    const upcomingInvoices = db.invoices.filter((invoice)=>{const days = UI.daysUntil(invoice.dueDate);return days !== null && days >= 0 && days <= 14 && invoice.status !== "paid" && invoice.status !== "cancelled";}).sort((a, b)=>(a.dueDate || "").localeCompare(b.dueDate || ""));
    const invoiceRows = db.invoices.filter((invoice)=>{
      const stage = Workflow.OperatingState.invoiceOperatingState(invoice).stage;
      if (statusFilter && statusFilter !== "all" && stage !== statusFilter) return false;
      if (clientFilter && invoice.clientId !== clientFilter) return false;
      return true;
    });
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Finance Workspace</h2><p>Invoices, due dates, spend entries, overdue alerts, and margin snapshots from real stored values only.</p></div><div class="module-head__actions"><button class="btn" type="button" data-action="open-form" data-form="expense">Add Cost</button><button class="btn btn--primary" type="button" data-action="open-form" data-form="invoice">Create Invoice</button></div></div>
        <div class="notice-strip ${summary.overdueCount ? "notice-strip--warning" : ""}"><strong>Workspace signal:</strong>${summary.overdueCount ? ` ${summary.overdueCount} overdue invoice${summary.overdueCount === 1 ? " is" : "s are"} creating payment risk that needs follow-up.` : " No overdue payment risk is currently flagged by stored invoice records."}</div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Revenue Collected</div><div class="metric-card__value tabular">${UI.fmtMoney(summary.revenue, db.settings.currency)}</div><div class="metric-card__note">Only paid invoice amounts.</div></div>
          <div class="metric-card"><div class="metric-card__label">Outstanding</div><div class="metric-card__value tabular">${UI.fmtMoney(summary.outstanding, db.settings.currency)}</div><div class="metric-card__note">Open invoice balance.</div></div>
          <div class="metric-card"><div class="metric-card__label">Spend</div><div class="metric-card__value tabular">${UI.fmtMoney(summary.spend, db.settings.currency)}</div><div class="metric-card__note">From cost entries only.</div></div>
          <div class="metric-card"><div class="metric-card__label">Estimated Margin</div><div class="metric-card__value tabular">${summary.marginEstimate === null ? "—" : UI.fmtMoney(summary.marginEstimate, db.settings.currency)}</div><div class="metric-card__note">${summary.marginEstimate === null ? "Requires paid revenue data." : "Revenue minus spend from entered values."}</div></div>
        </div>
        <div class="split-card">
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Upcoming Payment Follow-Up</div><div class="section-head__meta">Invoices due soon that need owner awareness before they become overdue.</div></div></div><div class="list-card">${upcomingInvoices.length ? upcomingInvoices.slice(0, 6).map((invoice)=>{const state=Workflow.OperatingState.invoiceOperatingState(invoice);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(invoice.invoiceNumber)}</div><div class="list-card__item-meta">${UI.esc(Workflow.Relations.clientName(db, invoice.clientId))} • ${UI.esc(UI.fmtDate(invoice.dueDate))} • ${UI.fmtMoney(Math.max(0, invoice.amount - invoice.paidAmount), db.settings.currency)} outstanding</div></div><div class="table-actions">${UI.badge(UI.labelize(state.stage), state.blocked ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="invoice" data-id="${UI.esc(invoice.id)}">${state.blocked ? "View Overdue" : "Review Invoice"}</button></div></div>`;}).join("") : `<div class="small muted">No upcoming payment follow-up is currently due.</div>`}</div></div>
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Client Payment Risk</div><div class="section-head__meta">Outstanding balances and overdue count by client.</div></div></div><div class="list-card">${clientRisk.length ? clientRisk.slice(0, 6).map((item)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(item.client.companyName)}</div><div class="list-card__item-meta">${item.overdue} overdue • Outstanding ${UI.fmtMoney(item.outstanding, db.settings.currency)} • Spend ${UI.fmtMoney(item.spend, db.settings.currency)}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="client" data-id="${UI.esc(item.client.id)}">Review Account</button></div></div>`).join("") : `<div class="small muted">No client payment risk is currently surfaced.</div>`}</div></div>
        </div>
        <div class="split-card">
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Invoices</div><div class="section-head__meta">${summary.overdueCount} overdue invoices currently need follow-up.</div></div></div><div class="filters-bar"><div class="filters-bar__left"><button class="btn btn--sm ${!statusFilter || statusFilter === "all" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="finance" data-key="status" data-value="all">All</button><button class="btn btn--sm ${statusFilter === "overdue" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="finance" data-key="status" data-value="overdue">Overdue</button><button class="btn btn--sm ${statusFilter === "paid" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="finance" data-key="status" data-value="paid">Paid</button><select class="select select--sm" data-change-filter="clientId" data-filter-view="finance"><option value="">All clients</option>${db.clients.map((client)=>`<option value="${UI.esc(client.id)}" ${client.id === clientFilter ? "selected" : ""}>${UI.esc(client.companyName)}</option>`).join("")}</select></div><div class="filters-bar__right small muted">${invoiceRows.length} invoice${invoiceRows.length === 1 ? "" : "s"}</div></div>${invoiceRows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Invoice</th><th>Client</th><th>Due</th><th>Amount</th><th>Status</th><th></th></tr></thead><tbody>${invoiceRows.map((invoice)=>{const state = Workflow.OperatingState.invoiceOperatingState(invoice);return `<tr><td><div class="data-table__title">${UI.esc(invoice.invoiceNumber)}</div><div class="data-table__sub">${UI.esc(invoice.category)} • ${UI.esc(Workflow.Relations.campaignName(db, invoice.campaignId) || Workflow.Relations.eventName(db, invoice.eventId) || "General billing")}</div></td><td>${UI.esc(Workflow.Relations.clientName(db, invoice.clientId))}</td><td><div>${UI.esc(UI.fmtDate(invoice.dueDate))}</div><div class="data-table__sub">${UI.esc(state.nextAction)}</div></td><td><div>${UI.fmtMoney(invoice.amount, db.settings.currency)}</div><div class="data-table__sub">Outstanding ${UI.fmtMoney(Math.max(0, invoice.amount - invoice.paidAmount), db.settings.currency)}</div></td><td>${UI.badge(UI.labelize(state.stage), state.blocked ? "danger" : undefined)}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="invoice" data-id="${UI.esc(invoice.id)}">${state.stage === "paid" ? "View Invoice" : "Review Invoice"}</button><button class="btn btn--sm" type="button" data-action="open-form" data-form="invoice" data-id="${UI.esc(invoice.id)}">${state.blocked ? "Mark as Paid" : "Update Payment"}</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="invoice" data-id="${UI.esc(invoice.id)}">Delete</button></div></td></tr>`;}).join("")}</tbody></table></div>` : `<div class="small muted">No invoices match the current finance filters.</div>`}</div>
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Cost Entries</div><div class="section-head__meta">Use cost entries for media spend, vendors, production, and event costs.</div></div></div>${db.expenses.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Entry</th><th>Client</th><th>Relation</th><th>Date</th><th>Amount</th><th></th></tr></thead><tbody>${db.expenses.map((expense)=>`<tr><td><div class="data-table__title">${UI.esc(expense.title)}</div><div class="data-table__sub">${UI.esc(expense.type)}</div></td><td>${UI.esc(Workflow.Relations.clientName(db, expense.clientId))}</td><td><div>${UI.esc(Workflow.Relations.campaignName(db, expense.campaignId) || Workflow.Relations.eventName(db, expense.eventId) || "General cost")}</div><div class="data-table__sub">${expense.eventId ? "Event cost" : expense.campaignId ? "Campaign cost" : "Shared operating cost"}</div></td><td>${UI.esc(UI.fmtDate(expense.date))}</td><td>${UI.fmtMoney(expense.amount, db.settings.currency)}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="expense" data-id="${UI.esc(expense.id)}">Edit</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="expense" data-id="${UI.esc(expense.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table></div>` : `<div class="small muted">No cost entries recorded yet.</div>`}</div>
        </div>
      </div>
    `;
  }

  function renderEventDetail(db, eventId){
    const event = Workflow.Relations.getEvent(db, eventId);
    const readiness = Workflow.Progress.eventReadiness(db, event);
    const state = Workflow.OperatingState.eventOperatingState(db, event);
    const brief = Workflow.Relations.getBrief(db, event.briefId);
    const deliverables = db.deliverables.filter((item)=>item.eventId === event.id);
    const approvals = db.approvals.filter((approval)=>deliverables.some((deliverable)=>deliverable.id === approval.deliverableId));
    const tasks = db.tasks.filter((task)=>task.eventId === event.id);
    const invoices = db.invoices.filter((invoice)=>invoice.eventId === event.id);
    const expenses = db.expenses.filter((expense)=>expense.eventId === event.id);
    return {
      title: event.eventName,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Stage</div><div class="detail-card__value">${UI.esc(UI.labelize(event.status))}</div><div class="detail-card__note">${UI.esc(state.blockingReason || "No event gate active.")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Readiness</div><div class="detail-card__value">${readiness.percent}%</div><div class="detail-card__note">Event Ready: ${readiness.percent}% (${readiness.blockerCount} blocker${readiness.blockerCount === 1 ? "" : "s"} remaining)</div></div>
            <div class="detail-card"><div class="detail-card__label">Owner</div><div class="detail-card__value">${UI.esc(Workflow.Relations.teamName(db, event.ownerId))}</div><div class="detail-card__note">${UI.esc(event.venue || "Venue pending")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Budget</div><div class="detail-card__value">${UI.fmtMoney(event.budget, db.settings.currency)}</div><div class="detail-card__note">Spend ${UI.fmtMoney(Workflow.Metrics.getEventActualSpend(db, event.id), db.settings.currency)}</div></div>
          </div>
            <div class="section-card">
              <div class="section-head"><div><div class="section-head__title">Workflow Gate</div><div class="section-head__meta">Ready/live statuses remain blocked until critical planning work is complete.</div></div>${UI.badge(state.blocked ? "Blocked" : "Ready", state.blocked ? "danger" : "success")}</div>
              <div class="small muted" style="margin-bottom:8px">Event Ready: ${readiness.percent}% (${readiness.blockerCount} blocker${readiness.blockerCount === 1 ? "" : "s"} remaining)</div>
              ${UI.renderProgress("Event readiness", readiness.done, readiness.total)}
              ${readiness.blockers.length ? `<div class="list-card" style="margin-top:12px">${readiness.blockers.map((blocker)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(blocker)}</div><div class="list-card__item-meta">This event cannot move to ready/live until this is resolved.</div></div></div>`).join("")}</div>` : ""}
              <div class="table-actions">
                <button class="btn btn--sm" type="button" data-action="open-form" data-form="event" data-id="${UI.esc(event.id)}">${state.blocked ? "Complete Checklist" : "Update Event"}</button>
                ${brief ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(brief.id)}">Review Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(event.clientId)}">Create Event Brief</button>`}
              </div>
            </div>
          <div class="split-card">
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Timeline Checklist</div><div class="section-head__meta">Critical items for setup, approvals, and readiness.</div></div></div>${UI.renderChecklist(event.timelineChecklist)}</div>
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Vendor Coordination</div><div class="section-head__meta">Pending vendors block readiness.</div></div></div><div class="list-card">${(event.vendorNeeds || []).length ? (event.vendorNeeds || []).map((vendor)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(vendor.label)}</div><div class="list-card__item-meta">${UI.esc(vendor.category || "Vendor")} • ${UI.esc(vendor.requiredBy ? `Required ${UI.fmtDate(vendor.requiredBy)}` : "Required date not set")} • ${UI.esc(vendor.note || "No vendor note recorded")}</div></div><div>${UI.badge(UI.labelize(vendor.status), vendor.status === "confirmed" ? "success" : "warning")}</div></div>`).join("") : `<div class="small muted">No vendor coordination items yet.</div>`}</div></div>
          </div>
          <div class="split-card">
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Event Deliverables & Approvals</div><div class="section-head__meta">Creative outputs and review gates linked to this event.</div></div><button class="btn btn--sm" type="button" data-action="open-form" data-form="deliverable" data-client-id="${UI.esc(event.clientId)}" data-event-id="${UI.esc(event.id)}" data-brief-id="${UI.esc(event.briefId || "")}">Add Event Deliverable</button></div><div class="list-card">${deliverables.length ? deliverables.map((deliverable)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(deliverable.title)}</div><div class="list-card__item-meta">${UI.esc(UI.labelize(deliverable.status))} • ${UI.esc(deliverable.reviewStatus || "No review state")}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="deliverable" data-id="${UI.esc(deliverable.id)}">Review Deliverable</button></div></div>`).join("") : `<div class="small muted">No event deliverables linked yet.</div>`}${approvals.length ? approvals.map((approval)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(Workflow.Relations.deliverableTitle(db, approval.deliverableId))}</div><div class="list-card__item-meta">${UI.esc(UI.labelize(approval.status))} • ${UI.esc(UI.labelize(approval.reviewType))}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="approval" data-id="${UI.esc(approval.id)}">${approval.status === "changes requested" ? "Resolve Revision" : "Review Now"}</button></div></div>`).join("") : `<div class="small muted">No approval records linked to this event yet.</div>`}</div></div>
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Assigned Work & Finance</div><div class="section-head__meta">Tasks, invoices, and cost entries tied to event execution.</div></div></div><div class="list-card">${tasks.length ? tasks.map((task)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(task.title)}</div><div class="list-card__item-meta">${UI.esc(Workflow.Relations.teamName(db, task.assigneeId))} • ${UI.esc(UI.labelize(task.status))}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="task" data-id="${UI.esc(task.id)}">Review Task</button></div></div>`).join("") : `<div class="small muted">No tasks linked to this event.</div>`}${invoices.length ? invoices.map((invoice)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(invoice.invoiceNumber)}</div><div class="list-card__item-meta">${UI.esc(UI.labelize(invoice.status))} • Outstanding ${UI.fmtMoney(Math.max(0, invoice.amount - invoice.paidAmount), db.settings.currency)}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="invoice" data-id="${UI.esc(invoice.id)}">Review Invoice</button></div></div>`).join("") : `<div class="small muted">No event invoices linked yet.</div>`}<div class="list-card__item"><div><div class="list-card__item-title">Recorded event costs</div><div class="list-card__item-meta">${expenses.length} entries • Total ${UI.fmtMoney(expenses.reduce((sum, expense)=>sum + Number(expense.amount || 0), 0), db.settings.currency)}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="expense" data-event-id="${UI.esc(event.id)}" data-client-id="${UI.esc(event.clientId)}">Add Event Cost</button></div></div></div></div>
          </div>
        </div>
      `
    };
  }

  function renderInvoiceDetail(db, invoiceId){
    const invoice = db.invoices.find((item)=>item.id === invoiceId);
    const state = Workflow.OperatingState.invoiceOperatingState(invoice);
    return {
      title: invoice.invoiceNumber || "Invoice",
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Status</div><div class="detail-card__value">${UI.esc(UI.labelize(state.stage))}</div><div class="detail-card__note">${UI.esc(state.blockingReason || "No payment risk flagged.")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Client</div><div class="detail-card__value">${UI.esc(Workflow.Relations.clientName(db, invoice.clientId))}</div><div class="detail-card__note">${UI.esc(invoice.category || "General billing")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Due Date</div><div class="detail-card__value">${UI.esc(UI.fmtDate(invoice.dueDate))}</div><div class="detail-card__note">${UI.esc(state.nextAction)}</div></div>
            <div class="detail-card"><div class="detail-card__label">Outstanding</div><div class="detail-card__value">${UI.fmtMoney(Math.max(0, invoice.amount - invoice.paidAmount), db.settings.currency)}</div><div class="detail-card__note">Total ${UI.fmtMoney(invoice.amount, db.settings.currency)} • Paid ${UI.fmtMoney(invoice.paidAmount, db.settings.currency)}</div></div>
          </div>
          <div class="section-card">
            <div class="section-head"><div><div class="section-head__title">Payment Control</div><div class="section-head__meta">Use stored invoice data only. No fake profitability or payment sync.</div></div></div>
            <div class="table-actions">
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="invoice" data-id="${UI.esc(invoice.id)}">${invoice.status === "paid" ? "View Payment Record" : "Mark as Paid"}</button>
              <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="client" data-id="${UI.esc(invoice.clientId)}">Open Client</button>
              ${invoice.campaignId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(invoice.campaignId)}">Open Campaign</button>` : invoice.eventId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="event" data-id="${UI.esc(invoice.eventId)}">Open Event</button>` : ""}
              <button class="btn btn--sm" type="button" data-action="go-view" data-view="finance">View Overdue List</button>
            </div>
            <div class="small muted">${UI.esc(invoice.paymentNotes || "No payment notes added yet.")}</div>
          </div>
        </div>
      `
    };
  }

  window.MAM_Media = {
    renderAssetsView,
    renderEventsView,
    renderFinanceView,
    renderEventDetail,
    renderInvoiceDetail,
    getAssetForm,
    saveAsset,
    deleteAsset,
    getEventForm,
    saveEvent,
    deleteEvent,
    getInvoiceForm,
    saveInvoice,
    deleteInvoice,
    getExpenseForm,
    saveExpense,
    deleteExpense
  };
})();
