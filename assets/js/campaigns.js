/* campaigns.js - campaigns, deliverables, approvals, workflow enforcement */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Catalog = window.MAM_Templates.catalog;

  function teamOptions(db, selectedId){
    return db.team
      .slice()
      .sort((a, b)=>a.name.localeCompare(b.name))
      .map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === selectedId ? "selected" : ""}>${UI.esc(member.name)} • ${UI.esc(member.role)}</option>`)
      .join("");
  }

  function clientOptions(db, selectedId){
    return db.clients
      .slice()
      .sort((a, b)=>a.companyName.localeCompare(b.companyName))
      .map((client)=>`<option value="${UI.esc(client.id)}" ${client.id === selectedId ? "selected" : ""}>${UI.esc(client.companyName)}</option>`)
      .join("");
  }

  function campaignOptions(db, selectedId){
    return db.campaigns
      .slice()
      .sort((a, b)=>a.campaignName.localeCompare(b.campaignName))
      .map((campaign)=>`<option value="${UI.esc(campaign.id)}" ${campaign.id === selectedId ? "selected" : ""}>${UI.esc(campaign.campaignName)} • ${UI.esc(Workflow.Relations.clientName(db, campaign.clientId))}</option>`)
      .join("");
  }

  function deliverableOptions(db, selectedId){
    return db.deliverables
      .slice()
      .sort((a, b)=>a.title.localeCompare(b.title))
      .map((deliverable)=>`<option value="${UI.esc(deliverable.id)}" ${deliverable.id === selectedId ? "selected" : ""}>${UI.esc(deliverable.title)}</option>`)
      .join("");
  }

  function briefOptions(db, selectedId, clientId){
    return db.briefs
      .filter((brief)=>!clientId || brief.clientId === clientId)
      .slice()
      .sort((a, b)=>a.title.localeCompare(b.title))
      .map((brief)=>`<option value="${UI.esc(brief.id)}" ${brief.id === selectedId ? "selected" : ""}>${UI.esc(brief.title)} • ${UI.esc(Workflow.Relations.clientName(db, brief.clientId))}</option>`)
      .join("");
  }

  function defaultLaunchChecklist(){
    return [
      { id: Storage.uid("check"), label: "Onboarding completed", done: false, required: true, note: "" },
      { id: Storage.uid("check"), label: "Required deliverables submitted", done: false, required: true, note: "" },
      { id: Storage.uid("check"), label: "Approval path cleared", done: false, required: true, note: "" },
      { id: Storage.uid("check"), label: "Report due date set", done: false, required: true, note: "" }
    ];
  }

  function mergeChecklist(existing, value){
    const lines = String(value || "")
      .split(/\r?\n/)
      .map((line)=>line.trim())
      .filter(Boolean)
      .map((line)=>({
        label: line.replace(/^\[(x|done)\]\s*/i, "").trim(),
        done: /^\[(x|done)\]\s*/i.test(line)
      }))
      .filter((line)=>line.label);
    return (existing || [])
      .filter((item)=>lines.some((line)=>line.label === item.label))
      .map((item)=>{
        const match = lines.find((line)=>line.label === item.label);
        return { id: item.id, label: item.label, done: match ? match.done : item.done, required: true, note: item.note || "" };
      })
      .concat(lines.filter((line)=>!(existing || []).some((item)=>item.label === line.label)).map((line)=>({
        id: Storage.uid("check"),
        label: line.label,
        done: line.done,
        required: true,
        note: ""
      })));
  }

  function mergeBlockers(existing, value){
    const lines = String(value || "")
      .split(/\r?\n/)
      .map((line)=>line.trim())
      .filter(Boolean)
      .map((line)=>({
        text: line.replace(/^\[(resolved|closed)\]\s*/i, "").trim(),
        open: !/^\[(resolved|closed)\]\s*/i.test(line)
      }))
      .filter((line)=>line.text);
    return (existing || [])
      .filter((item)=>lines.some((line)=>line.text === item.text))
      .map((item)=>{
        const match = lines.find((line)=>line.text === item.text);
        return { id: item.id, text: item.text, critical: item.critical, open: match ? match.open : item.open !== false };
      })
      .concat(lines.filter((line)=>!(existing || []).some((item)=>item.text === line.text)).map((line)=>({
        id: Storage.uid("blocker"),
        text: line.text,
        critical: true,
        open: line.open
      })));
  }

  function checklistToLines(items){
    return (items || []).map((item)=>`${item.done ? "[x] " : ""}${item.label}`).join("\n");
  }

  function blockersToLines(items){
    return (items || []).map((item)=>`${item.open === false ? "[resolved] " : ""}${item.text}`).join("\n");
  }

  function buildCampaignRecord(formData, existing){
    return {
      id: existing?.id || Storage.uid("campaign"),
      clientId: String(formData.clientId || "").trim(),
      briefId: String(formData.briefId || "").trim(),
      campaignName: String(formData.campaignName || "").trim(),
      serviceType: String(formData.serviceType || "").trim(),
      campaignOwnerId: String(formData.campaignOwnerId || "").trim(),
      reviewerId: String(formData.reviewerId || "").trim(),
      objective: String(formData.objective || "").trim(),
      channel: String(formData.channel || "").trim(),
      priority: String(formData.priority || "Normal").trim(),
      startDate: String(formData.startDate || "").trim(),
      dueDate: String(formData.dueDate || "").trim(),
      targetKPIs: String(formData.targetKPIs || "").trim(),
      actualKPIs: String(formData.actualKPIs || "").trim(),
      plannedBudget: Number(formData.plannedBudget || 0),
      nextMilestone: String(formData.nextMilestone || "").trim(),
      blockers: mergeBlockers(existing?.blockers, formData.blockers),
      requiredDeliverableIds: existing?.requiredDeliverableIds || [],
      approvalRequired: Boolean(formData.approvalRequired),
      launchChecklist: mergeChecklist(existing?.launchChecklist || defaultLaunchChecklist(), formData.launchChecklist),
      reportDueDate: String(formData.reportDueDate || "").trim(),
      reportCompletedAt: String(formData.reportCompletedAt || "").trim(),
      relatedInvoiceIds: existing?.relatedInvoiceIds || [],
      notes: String(formData.notes || "").trim(),
      statusSummary: String(formData.statusSummary || "").trim(),
      status: String(formData.status || "draft").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateCampaign(db, campaign, existing){
    const workflowCheck = Workflow.Rules.campaignCanMoveToStatus(db, Object.assign({}, existing || {}, campaign), campaign.status);
    return [
      Workflow.Validation.required(campaign.campaignName, "Campaign name"),
      Workflow.Validation.required(campaign.clientId, "Client"),
      Workflow.Validation.required(campaign.serviceType, "Service type"),
      Workflow.Validation.dateOrder(campaign.startDate, campaign.dueDate, { start: "Start date", end: "Due date" }),
      Workflow.Validation.nonNegative(campaign.plannedBudget, "Planned budget"),
      workflowCheck.error
    ].filter(Boolean)[0] || null;
  }

  function syncCampaignRequirements(db, deliverable){
    const campaign = Workflow.Relations.getCampaign(db, deliverable.campaignId);
    if (!campaign) return;
    campaign.requiredDeliverableIds = campaign.requiredDeliverableIds || [];
    if (deliverable.approvalRequired && !campaign.requiredDeliverableIds.includes(deliverable.id)){
      campaign.requiredDeliverableIds.push(deliverable.id);
    }
    if (!deliverable.approvalRequired){
      campaign.requiredDeliverableIds = campaign.requiredDeliverableIds.filter((item)=>item !== deliverable.id);
    }
  }

  function getCampaignForm(db, modalState){
    const campaign = modalState.id ? Workflow.Relations.getCampaign(db, modalState.id) : null;
    const item = campaign || {
      clientId: modalState.clientId || db.clients[0]?.id || "",
      briefId: modalState.briefId || "",
      campaignName: "",
      serviceType: Catalog.services[0],
      campaignOwnerId: db.team[0]?.id || "",
      reviewerId: db.team.find((member)=>member.role === "Reviewer")?.id || db.team[0]?.id || "",
      objective: "",
      channel: "",
      priority: "Normal",
      startDate: Storage.todayISO(),
      dueDate: "",
      targetKPIs: "",
      actualKPIs: "",
      plannedBudget: 0,
      nextMilestone: "",
      blockers: [],
      approvalRequired: true,
      launchChecklist: defaultLaunchChecklist(),
      reportDueDate: "",
      reportCompletedAt: "",
      notes: "",
      statusSummary: "",
      status: "draft"
    };
    return {
      title: campaign ? "Edit Campaign" : "Create Campaign",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Campaign Scope</div>
              <label class="field"><span class="field__label">Campaign Name</span><input class="input" name="campaignName" value="${UI.esc(item.campaignName)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
                <label class="field"><span class="field__label">Service Type</span><select class="select" name="serviceType">${Catalog.services.map((option)=>`<option ${option === item.serviceType ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Linked Brief</span><select class="select" name="briefId"><option value="">No brief linked</option>${briefOptions(db, item.briefId, item.clientId)}</select></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Campaign Owner</span><select class="select" name="campaignOwnerId"><option value="">Unassigned</option>${teamOptions(db, item.campaignOwnerId)}</select></label>
                <label class="field"><span class="field__label">Reviewer</span><select class="select" name="reviewerId"><option value="">Unassigned</option>${teamOptions(db, item.reviewerId)}</select></label>
              </div>
              <label class="field"><span class="field__label">Objective</span><textarea name="objective">${UI.esc(item.objective)}</textarea></label>
              <label class="field"><span class="field__label">Next Milestone</span><input class="input" name="nextMilestone" value="${UI.esc(item.nextMilestone || "")}" placeholder="Await approval, finalize targeting, confirm launch date..." /></label>
              <label class="field"><span class="field__label">Channel / Platform</span><input class="input" name="channel" value="${UI.esc(item.channel)}" placeholder="Instagram, Meta Ads, Event venue, landing page..." /></label>
            </div>
            <div class="form-section">
              <div class="form-section__title">Execution Controls</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Priority</span><select class="select" name="priority">${Catalog.priorities.map((option)=>`<option ${option === item.priority ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.campaignStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Start Date</span><input class="input" type="date" name="startDate" value="${UI.esc(item.startDate)}" /></label>
                <label class="field"><span class="field__label">Due Date</span><input class="input" type="date" name="dueDate" value="${UI.esc(item.dueDate)}" /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Planned Budget</span><input class="input" type="number" min="0" name="plannedBudget" value="${UI.esc(item.plannedBudget)}" /></label>
                <label class="field"><span class="field__label">Approval Required</span><input type="checkbox" data-boolean name="approvalRequired" ${item.approvalRequired ? "checked" : ""} /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Report Due Date</span><input class="input" type="date" name="reportDueDate" value="${UI.esc(item.reportDueDate)}" /></label>
                <label class="field"><span class="field__label">Report Completed Date</span><input class="input" type="date" name="reportCompletedAt" value="${UI.esc(item.reportCompletedAt)}" /></label>
              </div>
              <label class="field"><span class="field__label">Launch Checklist</span><textarea name="launchChecklist">${UI.esc(checklistToLines(item.launchChecklist || []))}</textarea></label>
              <label class="field"><span class="field__label">Critical Blockers</span><textarea name="blockers">${UI.esc(blockersToLines(item.blockers || []))}</textarea></label>
            </div>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Target KPIs</span><textarea name="targetKPIs">${UI.esc(item.targetKPIs)}</textarea></label>
            <label class="field"><span class="field__label">Actual KPIs</span><textarea name="actualKPIs">${UI.esc(item.actualKPIs)}</textarea></label>
          </div>
          <label class="field"><span class="field__label">Internal Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <label class="field"><span class="field__label">Status Summary</span><input class="input" name="statusSummary" value="${UI.esc(item.statusSummary)}" placeholder="High-level state for dashboard visibility" /></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Campaign</button>
      `
    };
  }

  function saveCampaign(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getCampaign(db, modalState.id) : null;
    const record = buildCampaignRecord(formData, existing);
    const error = validateCampaign(db, record, existing);
    if (error) return { ok: false, error };
    if (existing){
      db.campaigns = db.campaigns.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Campaigns", action: "Campaign updated", entityType: "campaign", entityId: record.id, entityLabel: record.campaignName, details: `Campaign status is ${record.status}.` });
      return { ok: true, message: "Campaign updated." };
    }
    db.campaigns.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Campaigns", action: "Campaign created", entityType: "campaign", entityId: record.id, entityLabel: record.campaignName, details: "Campaign created in workspace." });
    return { ok: true, message: "Campaign created." };
  }

  function buildDeliverableRecord(formData, existing){
    return {
      id: existing?.id || Storage.uid("deliverable"),
      title: String(formData.title || "").trim(),
      clientId: String(formData.clientId || "").trim(),
      briefId: String(formData.briefId || "").trim(),
      campaignId: String(formData.campaignId || "").trim(),
      eventId: String(formData.eventId || "").trim(),
      type: String(formData.type || "").trim(),
      ownerId: String(formData.ownerId || "").trim(),
      dueDate: String(formData.dueDate || "").trim(),
      version: Number(formData.version || 1),
      status: String(formData.status || "draft").trim(),
      reviewStatus: String(formData.reviewStatus || "").trim(),
      attachmentReference: String(formData.attachmentReference || "").trim(),
      notes: String(formData.notes || "").trim(),
      submittedDate: String(formData.submittedDate || "").trim(),
      finalDeliveryDate: String(formData.finalDeliveryDate || "").trim(),
      approvalRequired: Boolean(formData.approvalRequired),
      revisionCount: Number(formData.revisionCount || existing?.revisionCount || 0),
      latestApprovalId: existing?.latestApprovalId || "",
      finalDeliveryProof: String(formData.finalDeliveryProof || existing?.finalDeliveryProof || "").trim(),
      statusSummary: String(formData.statusSummary || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateDeliverable(record){
    return [
      Workflow.Validation.required(record.title, "Deliverable title"),
      Workflow.Validation.required(record.clientId, "Client"),
      Workflow.Validation.required(record.type, "Deliverable type"),
      record.campaignId || record.eventId ? null : "Link the deliverable to a campaign or event.",
      Workflow.Validation.dateOrder(record.submittedDate, record.finalDeliveryDate, { start: "Submitted date", end: "Final delivery date" })
    ].filter(Boolean)[0] || null;
  }

  function getDeliverableForm(db, modalState){
    const deliverable = modalState.id ? Workflow.Relations.getDeliverable(db, modalState.id) : null;
    const item = deliverable || {
      title: "",
      clientId: modalState.clientId || db.clients[0]?.id || "",
      briefId: modalState.briefId || "",
      campaignId: modalState.campaignId || "",
      eventId: modalState.eventId || "",
      type: Catalog.deliverableTypes[0],
      ownerId: db.team[0]?.id || "",
      dueDate: "",
      version: 1,
      status: "draft",
      reviewStatus: "not submitted",
      attachmentReference: "",
      notes: "",
      submittedDate: "",
      finalDeliveryDate: "",
      approvalRequired: true,
      revisionCount: 0,
      finalDeliveryProof: "",
      statusSummary: ""
    };
    return {
      title: deliverable ? "Edit Deliverable" : "Create Deliverable",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Deliverable Scope</div>
              <label class="field"><span class="field__label">Title</span><input class="input" name="title" value="${UI.esc(item.title)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
                <label class="field"><span class="field__label">Type</span><select class="select" name="type">${Catalog.deliverableTypes.map((option)=>`<option ${option === item.type ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Linked Brief</span><select class="select" name="briefId"><option value="">No brief linked</option>${briefOptions(db, item.briefId, item.clientId)}</select></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Related Campaign</span><select class="select" name="campaignId"><option value="">Not linked</option>${campaignOptions(db, item.campaignId)}</select></label>
                <label class="field"><span class="field__label">Related Event</span><select class="select" name="eventId"><option value="">Not linked</option>${db.events.map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === item.eventId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamOptions(db, item.ownerId)}</select></label>
                <label class="field"><span class="field__label">Due Date</span><input class="input" type="date" name="dueDate" value="${UI.esc(item.dueDate)}" /></label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Delivery Controls</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Version</span><input class="input" type="number" min="1" name="version" value="${UI.esc(item.version)}" /></label>
                <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.deliverableStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Review Status</span><input class="input" name="reviewStatus" value="${UI.esc(item.reviewStatus)}" placeholder="Pending client review, approved, not submitted..." /></label>
                <label class="field"><span class="field__label">Approval Required</span><input type="checkbox" data-boolean name="approvalRequired" ${item.approvalRequired ? "checked" : ""} /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Submitted Date</span><input class="input" type="date" name="submittedDate" value="${UI.esc(item.submittedDate)}" /></label>
                <label class="field"><span class="field__label">Final Delivery Date</span><input class="input" type="date" name="finalDeliveryDate" value="${UI.esc(item.finalDeliveryDate)}" /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Revision Count</span><input class="input" type="number" min="0" name="revisionCount" value="${UI.esc(item.revisionCount || 0)}" /></label>
                <label class="field"><span class="field__label">Final Delivery Proof</span><input class="input" name="finalDeliveryProof" value="${UI.esc(item.finalDeliveryProof || "")}" placeholder="Delivery note, proof reference, or local handoff path" /></label>
              </div>
              <label class="field"><span class="field__label">Attachment / Reference</span><input class="input" name="attachmentReference" value="${UI.esc(item.attachmentReference)}" placeholder="Local reference, folder path, or structured note" /></label>
              <label class="field"><span class="field__label">Status Summary</span><input class="input" name="statusSummary" value="${UI.esc(item.statusSummary)}" placeholder="Short explanation for dashboard or review queue" /></label>
            </div>
          </div>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Deliverable</button>
      `
    };
  }

  function saveDeliverable(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getDeliverable(db, modalState.id) : null;
    const record = buildDeliverableRecord(formData, existing);
    const error = validateDeliverable(record);
    if (error) return { ok: false, error };
    if (existing){
      db.deliverables = db.deliverables.map((item)=>item.id === existing.id ? record : item);
      syncCampaignRequirements(db, record);
      Workflow.Activity.addActivity(db, { module: "Deliverables", action: "Deliverable updated", entityType: "deliverable", entityId: record.id, entityLabel: record.title, details: `Deliverable status is ${record.status}.` });
      return { ok: true, message: "Deliverable updated." };
    }
    db.deliverables.unshift(record);
    syncCampaignRequirements(db, record);
    Workflow.Activity.addActivity(db, { module: "Deliverables", action: "Deliverable created", entityType: "deliverable", entityId: record.id, entityLabel: record.title, details: "Deliverable created in workspace." });
    return { ok: true, message: "Deliverable created." };
  }

  function buildApprovalRecord(formData, existing){
    const nextStatus = String(formData.status || "pending internal review").trim();
    const revisionCount = existing
      ? existing.revisionCount + (nextStatus === "changes requested" && existing.status !== "changes requested" ? 1 : 0)
      : (nextStatus === "changes requested" ? 1 : Number(formData.revisionCount || 0));
    return {
      id: existing?.id || Storage.uid("approval"),
      deliverableId: String(formData.deliverableId || "").trim(),
      versionNumber: Number(formData.versionNumber || 1),
      submittedById: String(formData.submittedById || "").trim(),
      submittedDate: String(formData.submittedDate || Storage.todayISO()).trim(),
      reviewOwnerId: String(formData.reviewOwnerId || "").trim(),
      status: nextStatus,
      reviewType: String(formData.reviewType || "internal").trim(),
      comments: String(formData.comments || "").trim(),
      requestedChanges: String(formData.requestedChanges || "").trim(),
      approvedById: nextStatus === "approved" ? String(formData.approvedById || existing?.approvedById || "").trim() : "",
      approvedDate: nextStatus === "approved" ? String(formData.approvedDate || Storage.todayISO()).trim() : "",
      revisionCount,
      finalNote: String(formData.finalNote || "").trim(),
      proofReference: String(formData.proofReference || "").trim(),
      statusSummary: String(formData.statusSummary || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateApproval(db, approval){
    return [
      Workflow.Validation.required(approval.deliverableId, "Deliverable"),
      Workflow.Validation.required(approval.reviewOwnerId, "Review owner"),
      approval.status === "changes requested" && !approval.requestedChanges ? "Requested changes must be described when changes are requested." : null,
      approval.status === "approved" && !approval.approvedById ? "Approved by is required when marking approval as approved." : null
    ].filter(Boolean)[0] || null;
  }

  function getApprovalForm(db, modalState){
    const approval = modalState.id ? Workflow.Relations.getApproval(db, modalState.id) : null;
    const deliverable = modalState.deliverableId ? Workflow.Relations.getDeliverable(db, modalState.deliverableId) : null;
    const item = approval || {
      deliverableId: modalState.deliverableId || db.deliverables[0]?.id || "",
      versionNumber: deliverable?.version || 1,
      submittedById: deliverable?.ownerId || db.team[0]?.id || "",
      submittedDate: Storage.todayISO(),
      reviewOwnerId: db.team.find((member)=>member.role === "Reviewer")?.id || db.team[0]?.id || "",
      status: "pending internal review",
      reviewType: "internal",
      comments: "",
      requestedChanges: "",
      approvedById: "",
      approvedDate: "",
      revisionCount: 0,
      finalNote: "",
      proofReference: "",
      statusSummary: ""
    };
    return {
      title: approval ? "Edit Approval" : "Request Approval",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Approval Context</div>
              <label class="field"><span class="field__label">Deliverable</span><select class="select" name="deliverableId"><option value="">Select deliverable</option>${deliverableOptions(db, item.deliverableId)}</select></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Version Number</span><input class="input" type="number" min="1" name="versionNumber" value="${UI.esc(item.versionNumber)}" /></label>
                <label class="field"><span class="field__label">Review Type</span><select class="select" name="reviewType">${Catalog.approvalTypes.map((option)=>`<option value="${UI.esc(option)}" ${option === item.reviewType ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Submitted By</span><select class="select" name="submittedById"><option value="">Unassigned</option>${teamOptions(db, item.submittedById)}</select></label>
                <label class="field"><span class="field__label">Submitted Date</span><input class="input" type="date" name="submittedDate" value="${UI.esc(item.submittedDate)}" /></label>
              </div>
              <label class="field"><span class="field__label">Review Owner</span><select class="select" name="reviewOwnerId"><option value="">Select reviewer</option>${teamOptions(db, item.reviewOwnerId)}</select></label>
            </div>
            <div class="form-section">
              <div class="form-section__title">Decision</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.approvalStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Revision Count</span><input class="input" type="number" min="0" name="revisionCount" value="${UI.esc(item.revisionCount)}" /></label>
              </div>
              <label class="field"><span class="field__label">Comments</span><textarea name="comments">${UI.esc(item.comments)}</textarea></label>
              <label class="field"><span class="field__label">Requested Changes</span><textarea name="requestedChanges">${UI.esc(item.requestedChanges)}</textarea></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Approved By</span><select class="select" name="approvedById"><option value="">Select approver</option>${teamOptions(db, item.approvedById)}</select></label>
                <label class="field"><span class="field__label">Approved Date</span><input class="input" type="date" name="approvedDate" value="${UI.esc(item.approvedDate)}" /></label>
              </div>
              <label class="field"><span class="field__label">Proof Reference</span><input class="input" name="proofReference" value="${UI.esc(item.proofReference)}" placeholder="Meeting note, file ref, signed thread..." /></label>
              <label class="field"><span class="field__label">Final Note</span><textarea name="finalNote">${UI.esc(item.finalNote)}</textarea></label>
              <label class="field"><span class="field__label">Status Summary</span><input class="input" name="statusSummary" value="${UI.esc(item.statusSummary)}" placeholder="Short queue summary" /></label>
            </div>
          </div>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Approval</button>
      `
    };
  }

  function saveApproval(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getApproval(db, modalState.id) : null;
    const record = buildApprovalRecord(formData, existing);
    const error = validateApproval(db, record);
    if (error) return { ok: false, error };
    const deliverable = Workflow.Relations.getDeliverable(db, record.deliverableId);
    if (!deliverable) return { ok: false, error: "Linked deliverable was not found." };
    if (existing){
      db.approvals = db.approvals.map((item)=>item.id === existing.id ? record : item);
    } else {
      db.approvals.unshift(record);
    }
    deliverable.latestApprovalId = record.id;
    deliverable.reviewStatus = record.status;
    if (record.status === "approved"){
      deliverable.status = deliverable.finalDeliveryDate ? "delivered" : "approved";
    }
    if (record.status === "changes requested"){
      deliverable.status = "changes requested";
      deliverable.revisionCount = Number(deliverable.revisionCount || 0) + 1;
    }
    if (["pending client review", "pending internal review"].includes(record.status)){
      deliverable.status = record.reviewType === "client" ? "client review" : "internal review";
    }
    syncCampaignRequirements(db, deliverable);
    Workflow.Activity.addActivity(db, { module: "Approvals", action: "Approval saved", entityType: "approval", entityId: record.id, entityLabel: deliverable.title, details: `Approval is ${record.status}.` });
    return { ok: true, message: existing ? "Approval updated." : "Approval created." };
  }

  function deleteCampaign(db, id){
    const linkedDeliverables = db.deliverables.filter((item)=>item.campaignId === id).length;
    const linkedTasks = db.tasks.filter((item)=>item.campaignId === id).length;
    const linkedContent = db.contentItems.filter((item)=>item.campaignId === id).length;
    const linkedInvoices = db.invoices.filter((item)=>item.campaignId === id).length;
    if (linkedDeliverables || linkedTasks || linkedContent || linkedInvoices){
      return { ok: false, error: "Campaign cannot be deleted while deliverables, tasks, planner items, or invoices are linked." };
    }
    const campaign = Workflow.Relations.getCampaign(db, id);
    db.campaigns = db.campaigns.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "Campaigns", action: "Campaign deleted", entityType: "campaign", entityId: id, entityLabel: campaign?.campaignName || "", details: "Campaign removed from workspace." });
    return { ok: true, message: "Campaign deleted." };
  }

  function deleteDeliverable(db, id){
    if (db.approvals.some((item)=>item.deliverableId === id)){
      return { ok: false, error: "Deliverable cannot be deleted while approvals are linked. Keep the history or remove approvals first." };
    }
    const deliverable = Workflow.Relations.getDeliverable(db, id);
    db.deliverables = db.deliverables.filter((item)=>item.id !== id);
    db.campaigns.forEach((campaign)=>{
      campaign.requiredDeliverableIds = (campaign.requiredDeliverableIds || []).filter((deliverableId)=>deliverableId !== id);
    });
    Workflow.Activity.addActivity(db, { module: "Deliverables", action: "Deliverable deleted", entityType: "deliverable", entityId: id, entityLabel: deliverable?.title || "", details: "Deliverable removed from workspace." });
    return { ok: true, message: "Deliverable deleted." };
  }

  function deleteApproval(db, id){
    const approval = Workflow.Relations.getApproval(db, id);
    if (!approval) return { ok: false, error: "Approval not found." };
    db.approvals = db.approvals.filter((item)=>item.id !== id);
    const deliverable = Workflow.Relations.getDeliverable(db, approval.deliverableId);
    if (deliverable?.latestApprovalId === id){
      deliverable.latestApprovalId = "";
      deliverable.reviewStatus = "not submitted";
    }
    Workflow.Activity.addActivity(db, { module: "Approvals", action: "Approval deleted", entityType: "approval", entityId: id, entityLabel: deliverable?.title || "", details: "Approval removed from workspace." });
    return { ok: true, message: "Approval deleted." };
  }

  function renderCampaignDetail(db, campaignId){
    const campaign = Workflow.Relations.getCampaign(db, campaignId);
    const readiness = Workflow.Progress.campaignReadiness(db, campaign);
    const spend = Workflow.Metrics.getCampaignActualSpend(db, campaign.id);
    const deliverables = Workflow.Relations.listCampaignDeliverables(db, campaign.id);
    const approvals = Workflow.Relations.listCampaignApprovals(db, campaign.id);
    const state = Workflow.OperatingState.campaignOperatingState(db, campaign);
    const brief = Workflow.Relations.getBrief(db, campaign.briefId);
    return {
      title: campaign.campaignName,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Status</div><div class="detail-card__value">${UI.esc(UI.labelize(campaign.status))}</div><div class="detail-card__note">${UI.esc(campaign.statusSummary || "No status summary recorded.")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Readiness</div><div class="detail-card__value">${readiness.launchAllowed ? "Ready" : "Blocked"}</div><div class="detail-card__note">${readiness.launchAllowed ? "Campaign can move into scheduled/running." : "Readiness rules still block launch."}</div></div>
            <div class="detail-card"><div class="detail-card__label">Budget</div><div class="detail-card__value">${UI.fmtMoney(campaign.plannedBudget, db.settings.currency)}</div><div class="detail-card__note">Actual spend recorded: ${UI.fmtMoney(spend, db.settings.currency)}</div></div>
            <div class="detail-card"><div class="detail-card__label">Approvals</div><div class="detail-card__value">${approvals.filter((item)=>item.status !== "approved").length}</div><div class="detail-card__note">${deliverables.length} deliverables linked to this campaign.</div></div>
          </div>
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Workflow Enforcement</div>
                <div class="section-head__meta">Campaign control shows the blocking gate, next required action, and responsible owner.</div>
              </div>
              ${UI.badge(state.blocked ? "Blocked" : "Launch Ready", state.blocked ? "danger" : "success")}
            </div>
            <div class="detail-grid">
              <div class="detail-card"><div class="detail-card__label">Blocking Reason</div><div class="detail-card__value">${UI.esc(state.blockingReason || "No blocking rule active")}</div><div class="detail-card__note">Stage: ${UI.esc(UI.labelize(campaign.status))}</div></div>
              <div class="detail-card"><div class="detail-card__label">Next Required Step</div><div class="detail-card__value">${UI.esc(state.nextAction || campaign.nextMilestone || "Review campaign state")}</div><div class="detail-card__note">Owner: ${UI.esc(Workflow.Relations.teamName(db, state.ownerId || campaign.campaignOwnerId))}</div></div>
            </div>
            <div class="table-actions">
              ${brief ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(brief.id)}">Review Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(campaign.clientId)}">Create Campaign Brief</button>`}
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="campaign" data-id="${UI.esc(campaign.id)}">${state.blocked ? "Resolve Gate" : "Update Campaign"}</button>
            </div>
          </div>
          <div class="split-card">
            <div class="view-stack">
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Linked Brief</div><div class="section-head__meta">Campaign objective and message should stay anchored to a brief.</div></div></div>${brief ? `<div class="list-card"><div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(brief.title)}</div><div class="list-card__item-meta">${UI.esc(brief.objective || "Objective missing")} • ${UI.esc(brief.keyMessage || "Key message missing")}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(brief.id)}">Review Brief</button></div></div></div>` : `<div class="small muted">No Brief Linked</div>`}</div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Launch Checklist</div><div class="section-head__meta">Scheduled and running statuses stay blocked until this checklist and approval flow are complete.</div></div></div>${UI.renderChecklist(campaign.launchChecklist)}</div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Deliverables</div><div class="section-head__meta">Required outputs and review flow.</div></div></div><div class="list-card">${deliverables.length ? deliverables.map((deliverable)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(deliverable.title)}</div><div class="list-card__item-meta">${UI.esc(deliverable.type)} • Due ${UI.esc(UI.fmtDate(deliverable.dueDate))}</div></div><div>${UI.badge(UI.labelize(deliverable.status))}</div></div>`).join("") : `<div class="small muted">No deliverables linked yet.</div>`}</div></div>
            </div>
            <div class="view-stack">
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Critical Blockers</div><div class="section-head__meta">Launch and completion checks read these blockers directly.</div></div></div><div class="list-card">${campaign.blockers.length ? campaign.blockers.map((blocker)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(blocker.text)}</div><div class="list-card__item-meta">${blocker.open ? "Still open" : "Resolved"} • ${blocker.critical ? "Critical" : "Standard"}</div></div><div>${UI.badge(blocker.open ? "Open" : "Resolved", blocker.open ? "danger" : "success")}</div></div>`).join("") : `<div class="small muted">No blockers recorded.</div>`}</div></div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Approvals</div><div class="section-head__meta">Revision history remains attached to the campaign.</div></div></div><div class="list-card">${approvals.length ? approvals.map((approval)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(Workflow.Relations.deliverableTitle(db, approval.deliverableId))} v${approval.versionNumber}</div><div class="list-card__item-meta">${UI.esc(UI.labelize(approval.reviewType))} review • ${UI.esc(Workflow.Relations.teamName(db, approval.reviewOwnerId))}</div></div><div>${UI.badge(UI.labelize(approval.status))}</div></div>`).join("") : `<div class="small muted">No approvals yet.</div>`}</div></div>
            </div>
          </div>
        </div>
      `
    };
  }

  function renderCampaignsView(db, viewState){
    const filters = viewState.filters.campaigns || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const clientId = String(filters.clientId || "");
    const rows = db.campaigns.filter((campaign)=>{
      if (status && campaign.status !== status) return false;
      if (clientId && campaign.clientId !== clientId) return false;
      if (!query) return true;
      return `${campaign.campaignName} ${campaign.objective} ${campaign.channel} ${Workflow.Relations.clientName(db, campaign.clientId)}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.dueDate || "").localeCompare(b.dueDate || ""));
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Campaign Engine</h2><p>Operational campaigns with readiness gating, budget truth from expenses, and approval-aware launch rules.</p></div><div class="module-head__actions"><button class="btn btn--primary" type="button" data-action="open-form" data-form="campaign">Create Campaign</button></div></div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Awaiting Approval</div><div class="metric-card__value tabular">${db.campaigns.filter((campaign)=>campaign.status === "awaiting approval").length}</div><div class="metric-card__note">Launch stays blocked until approvals clear.</div></div>
          <div class="metric-card"><div class="metric-card__label">Running</div><div class="metric-card__value tabular">${db.campaigns.filter((campaign)=>campaign.status === "running").length}</div><div class="metric-card__note">Active operational campaigns.</div></div>
          <div class="metric-card"><div class="metric-card__label">Blocked by Onboarding</div><div class="metric-card__value tabular">${db.campaigns.filter((campaign)=>!Workflow.Rules.isOnboardingComplete(db, campaign.clientId)).length}</div><div class="metric-card__note">Cannot launch until onboarding is complete.</div></div>
          <div class="metric-card"><div class="metric-card__label">Open Critical Blockers</div><div class="metric-card__value tabular">${db.campaigns.filter((campaign)=>(campaign.blockers || []).some((blocker)=>blocker.open !== false && blocker.critical)).length}</div><div class="metric-card__note">Critical issues that prevent launch or closure.</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="campaigns" placeholder="Search campaigns..." />
              <select class="select select--sm" data-change-filter="status" data-filter-view="campaigns"><option value="">All statuses</option>${Catalog.campaignStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
              <select class="select select--sm" data-change-filter="clientId" data-filter-view="campaigns"><option value="">All clients</option>${clientOptions(db, clientId)}</select>
            </div>
            <div class="filters-bar__right small muted">${rows.length} campaign${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Campaign</th><th>Client / Brief</th><th>Dates</th><th>Budget</th><th>Next Action</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((campaign)=>{const readiness=Workflow.Progress.campaignReadiness(db,campaign);const spend=Workflow.Metrics.getCampaignActualSpend(db,campaign.id);const state=Workflow.OperatingState.campaignOperatingState(db,campaign);return `<tr><td><div class="data-table__title">${UI.esc(campaign.campaignName)}</div><div class="data-table__sub">${UI.esc(campaign.objective || "No objective recorded.")}</div></td><td><div>${UI.esc(Workflow.Relations.clientName(db, campaign.clientId))}</div><div class="data-table__sub">${UI.esc(campaign.briefId ? Workflow.Relations.briefTitle(db, campaign.briefId) : "No brief linked")}</div></td><td><div>${UI.esc(UI.fmtDate(campaign.startDate))} → ${UI.esc(UI.fmtDate(campaign.dueDate))}</div><div class="data-table__sub">${UI.esc(campaign.nextMilestone || `${campaign.priority} priority`)}</div></td><td><div>${UI.fmtMoney(campaign.plannedBudget, db.settings.currency)}</div><div class="data-table__sub">Spend ${UI.fmtMoney(spend, db.settings.currency)}</div></td><td><div>${UI.esc(state.nextAction || "Review campaign state")}</div><div class="data-table__sub">${UI.esc(state.blockingReason || (readiness.launchAllowed ? "Launch path is clear." : "Readiness checks still open."))}</div></td><td>${UI.badge(state.blocked ? "Blocked" : UI.labelize(campaign.status), state.blocked ? "danger" : undefined)}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(campaign.id)}">${state.blocked ? "Resolve Gate" : "Control Campaign"}</button>${campaign.briefId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(campaign.briefId)}">Review Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(campaign.clientId)}">Create Campaign Brief</button>`}<button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="campaign" data-id="${UI.esc(campaign.id)}">Delete</button></div></td></tr>`;}).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Campaigns", title:"No campaigns found", text:"Create a campaign to connect deliverables, approvals, tasks, content plans, and finance." })}
        </div>
      </div>
    `;
  }

  function renderDeliverablesView(db, viewState){
    const filters = viewState.filters.deliverables || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const rows = db.deliverables.filter((deliverable)=>{
      if (status && deliverable.status !== status) return false;
      if (!query) return true;
      return `${deliverable.title} ${deliverable.type} ${Workflow.Relations.clientName(db, deliverable.clientId)}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.dueDate || "").localeCompare(b.dueDate || ""));
    const overdue = db.deliverables.filter((deliverable)=>{ const days = UI.daysUntil(deliverable.dueDate); return days !== null && days < 0 && !["approved","delivered","archived"].includes(deliverable.status); }).length;
    const reviewReady = db.deliverables.filter((deliverable)=>["internal review","client review"].includes(deliverable.status) || /review/i.test(deliverable.reviewStatus || "")).length;
    const revisionPressure = db.deliverables.filter((deliverable)=>(deliverable.revisionCount || 0) >= 2 && !["approved","delivered","archived"].includes(deliverable.status)).length;
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Deliverables</h2><p>Track versions, review handoffs, revision cycles, and final delivery across campaigns, events, and client work.</p></div><div class="module-head__actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="task">Apply Task Template</button><button class="btn btn--primary" type="button" data-action="open-form" data-form="deliverable">Add Deliverable</button></div></div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">In Production</div><div class="metric-card__value tabular">${db.deliverables.filter((item)=>["draft","in progress"].includes(item.status)).length}</div><div class="metric-card__note">Outputs still being created.</div></div>
          <div class="metric-card"><div class="metric-card__label">Ready for Review</div><div class="metric-card__value tabular">${reviewReady}</div><div class="metric-card__note">Waiting on internal or client review action.</div></div>
          <div class="metric-card"><div class="metric-card__label">Revision Pressure</div><div class="metric-card__value tabular">${revisionPressure}</div><div class="metric-card__note">Deliverables with extended revision cycles.</div></div>
          <div class="metric-card"><div class="metric-card__label">Overdue</div><div class="metric-card__value tabular">${overdue}</div><div class="metric-card__note">Late outputs that still block work.</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="deliverables" placeholder="Search deliverables..." />
              <select class="select select--sm" data-change-filter="status" data-filter-view="deliverables"><option value="">All statuses</option>${Catalog.deliverableStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
            </div>
            <div class="filters-bar__right small muted">${rows.length} deliverable${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Deliverable</th><th>Flow Context</th><th>Due / Delivery</th><th>Versioning</th><th>Next Action</th><th></th></tr></thead><tbody>${rows.map((deliverable)=>{const days=UI.daysUntil(deliverable.dueDate);const dueMeta=days===null?"No due date":days<0?`${Math.abs(days)}d overdue`:days===0?"Due today":`In ${days}d`;const state=Workflow.OperatingState.deliverableOperatingState(db, deliverable);return `<tr><td><div class="data-table__title">${UI.esc(deliverable.title)}</div><div class="data-table__sub">${UI.esc(deliverable.type)} • Owner ${UI.esc(Workflow.Relations.teamName(db, deliverable.ownerId))} • Reviewer ${UI.esc(Workflow.Relations.teamName(db, deliverable.reviewerId))}</div></td><td><div>${UI.esc(Workflow.Relations.clientName(db, deliverable.clientId))}</div><div class="data-table__sub">${UI.esc(deliverable.campaignId ? Workflow.Relations.campaignName(db, deliverable.campaignId) : deliverable.eventId ? Workflow.Relations.eventName(db, deliverable.eventId) : "Client-linked work")} • ${UI.esc(deliverable.briefId ? Workflow.Relations.briefTitle(db, deliverable.briefId) : "No brief linked")}</div></td><td><div>${UI.esc(UI.fmtDate(deliverable.dueDate))}</div><div class="data-table__sub">${UI.esc(dueMeta)} • ${UI.esc(deliverable.finalDeliveryDate ? `Delivered ${UI.fmtDate(deliverable.finalDeliveryDate)}` : deliverable.finalDeliveryProof || "Final handoff not logged")}</div></td><td><div>v${deliverable.version} • r${deliverable.revisionCount || 0}</div><div class="data-table__sub">${UI.esc(deliverable.reviewStatus || "No review state yet")}</div></td><td><div>${UI.esc(state.nextAction || "Review deliverable state")}</div><div class="data-table__sub">${UI.esc(state.blockingReason || (deliverable.latestApprovalId ? "Approval relation preserved." : "Approval step not yet logged"))}</div></td><td><div class="table-actions">${deliverable.approvalRequired ? `<button class="btn btn--sm" type="button" data-action="open-form" data-form="approval" data-deliverable-id="${UI.esc(deliverable.id)}">${deliverable.latestApprovalId ? "Review Approval" : "Add Approval Step"}</button>` : ""}${deliverable.briefId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(deliverable.briefId)}">Open Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(deliverable.clientId)}">Create Deliverable Brief</button>`}<button class="btn btn--sm" type="button" data-action="open-form" data-form="deliverable" data-id="${UI.esc(deliverable.id)}">${state.blocked ? "Resolve Revision" : "Update Deliverable"}</button></div></td></tr>`;}).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Deliverables", title:"No deliverables yet", text:"Add deliverables to connect approvals, due dates, and launch readiness." })}
        </div>
      </div>
    `;
  }

  function renderApprovalsView(db, viewState){
    const filters = viewState.filters.approvals || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const rows = db.approvals.filter((approval)=>{
      if (status && approval.status !== status) return false;
      if (!query) return true;
      return `${Workflow.Relations.deliverableTitle(db, approval.deliverableId)} ${approval.comments} ${approval.requestedChanges}`.toLowerCase().includes(query);
    }).sort((a, b)=>(b.submittedDate || "").localeCompare(a.submittedDate || ""));
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Approvals & Revisions</h2><p>Preserve approval history, show waiting reviews clearly, and enforce revision-aware delivery workflows.</p></div><div class="module-head__actions"><button class="btn btn--primary" type="button" data-action="open-form" data-form="approval">Request Approval</button></div></div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Pending Internal</div><div class="metric-card__value tabular">${db.approvals.filter((approval)=>approval.status === "pending internal review").length}</div><div class="metric-card__note">Reviewer queue</div></div>
          <div class="metric-card"><div class="metric-card__label">Pending Client</div><div class="metric-card__value tabular">${db.approvals.filter((approval)=>approval.status === "pending client review").length}</div><div class="metric-card__note">Waiting on external sign-off</div></div>
          <div class="metric-card"><div class="metric-card__label">Changes Requested</div><div class="metric-card__value tabular">${db.approvals.filter((approval)=>approval.status === "changes requested").length}</div><div class="metric-card__note">Revision flow active</div></div>
          <div class="metric-card"><div class="metric-card__label">Approved</div><div class="metric-card__value tabular">${db.approvals.filter((approval)=>approval.status === "approved").length}</div><div class="metric-card__note">Ready for delivery or launch</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="approvals" placeholder="Search approvals..." />
              <select class="select select--sm" data-change-filter="status" data-filter-view="approvals"><option value="">All statuses</option>${Catalog.approvalStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
            </div>
            <div class="filters-bar__right small muted">${rows.length} approval${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Deliverable</th><th>Review Owner</th><th>Submitted</th><th>Revision Count</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((approval)=>`<tr><td><div class="data-table__title">${UI.esc(Workflow.Relations.deliverableTitle(db, approval.deliverableId))} v${approval.versionNumber}</div><div class="data-table__sub">${UI.esc(approval.comments || approval.requestedChanges || "No summary recorded.")}</div></td><td><div>${UI.esc(Workflow.Relations.teamName(db, approval.reviewOwnerId))}</div><div class="data-table__sub">${UI.esc(UI.labelize(approval.reviewType))}</div></td><td>${UI.esc(UI.fmtDate(approval.submittedDate))}</td><td>${approval.revisionCount}</td><td>${UI.badge(UI.labelize(approval.status), approval.status === "changes requested" ? "danger" : undefined)}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="approval" data-id="${UI.esc(approval.id)}">${approval.status === "approved" ? "View Approval" : approval.status === "changes requested" ? "Request Changes" : "Review"}</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="approval" data-id="${UI.esc(approval.id)}">Delete</button></div></td></tr>`).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Approvals", title:"No approvals queued", text:"Create approval records from deliverables when internal or client review begins." })}
        </div>
      </div>
    `;
  }

  window.MAM_Campaigns = {
    renderCampaignsView,
    renderDeliverablesView,
    renderApprovalsView,
    getCampaignForm,
    saveCampaign,
    getDeliverableForm,
    saveDeliverable,
    getApprovalForm,
    saveApproval,
    deleteCampaign,
    deleteDeliverable,
    deleteApproval,
    renderCampaignDetail
  };
})();
