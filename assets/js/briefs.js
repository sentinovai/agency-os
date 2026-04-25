/* briefs.js - brief-driven planning and execution control */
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
      .map((campaign)=>`<option value="${UI.esc(campaign.id)}" ${campaign.id === selectedId ? "selected" : ""}>${UI.esc(campaign.campaignName)}</option>`)
      .join("");
  }

  function eventOptions(db, selectedId){
    return db.events
      .slice()
      .sort((a, b)=>a.eventName.localeCompare(b.eventName))
      .map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === selectedId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`)
      .join("");
  }

  function toLineArray(value){
    return String(value || "")
      .split(/\r?\n/)
      .map((line)=>line.trim())
      .filter(Boolean);
  }

  function toLines(items){
    return (items || []).join("\n");
  }

  function buildBriefRecord(formData, existing){
    return {
      id: existing?.id || Storage.uid("brief"),
      title: String(formData.title || "").trim(),
      clientId: String(formData.clientId || "").trim(),
      type: String(formData.type || "campaign").trim(),
      objective: String(formData.objective || "").trim(),
      targetAudience: String(formData.targetAudience || "").trim(),
      keyMessage: String(formData.keyMessage || "").trim(),
      requiredDeliverables: toLineArray(formData.requiredDeliverables),
      channels: toLineArray(formData.channels),
      deadline: String(formData.deadline || "").trim(),
      references: toLineArray(formData.references),
      ownerId: String(formData.ownerId || "").trim(),
      approvalRequired: Boolean(formData.approvalRequired),
      linkedCampaignId: String(formData.linkedCampaignId || "").trim(),
      linkedEventId: String(formData.linkedEventId || "").trim(),
      linkedClientId: String(formData.clientId || formData.linkedClientId || "").trim(),
      status: String(formData.status || "draft").trim(),
      notes: String(formData.notes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateBrief(record){
    const completeness = Workflow.Progress.briefCompleteness(record);
    return [
      Workflow.Validation.required(record.title, "Brief title"),
      Workflow.Validation.required(record.clientId, "Client"),
      Workflow.Validation.required(record.type, "Brief type"),
      Workflow.Validation.required(record.objective, "Objective"),
      ["approved", "active"].includes(record.status) && !completeness.isComplete
        ? "Approved or active briefs must be complete before they can move forward."
        : null
    ].filter(Boolean)[0] || null;
  }

  function syncBriefLinks(db, brief){
    db.campaigns.forEach((campaign)=>{
      if (campaign.briefId === brief.id && brief.linkedCampaignId !== campaign.id){
        campaign.briefId = "";
      }
    });
    db.events.forEach((event)=>{
      if (event.briefId === brief.id && brief.linkedEventId !== event.id){
        event.briefId = "";
      }
    });
    if (brief.linkedCampaignId){
      const campaign = Workflow.Relations.getCampaign(db, brief.linkedCampaignId);
      if (campaign){
        campaign.briefId = brief.id;
        campaign.updatedAt = Storage.nowISO();
      }
    }
    if (brief.linkedEventId){
      const event = Workflow.Relations.getEvent(db, brief.linkedEventId);
      if (event){
        event.briefId = brief.id;
        event.updatedAt = Storage.nowISO();
      }
    }
  }

  function getBriefForm(db, modalState){
    const brief = modalState.id ? Workflow.Relations.getBrief(db, modalState.id) : null;
    const item = brief || {
      title: "",
      clientId: modalState.clientId || db.clients[0]?.id || "",
      type: "campaign",
      objective: "",
      targetAudience: "",
      keyMessage: "",
      requiredDeliverables: [],
      channels: [],
      deadline: "",
      references: [],
      ownerId: modalState.ownerId || db.team[0]?.id || "",
      approvalRequired: true,
      linkedCampaignId: modalState.campaignId || "",
      linkedEventId: modalState.eventId || "",
      status: "draft",
      notes: ""
    };
    return {
      title: brief ? "Edit Brief" : "Create Brief",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Brief Core</div>
              <label class="field"><span class="field__label">Title</span><input class="input" name="title" value="${UI.esc(item.title)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
                <label class="field"><span class="field__label">Type</span><select class="select" name="type">${Catalog.briefTypes.map((option)=>`<option value="${UI.esc(option)}" ${option === item.type ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Objective</span><textarea name="objective">${UI.esc(item.objective)}</textarea></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Target Audience</span><textarea name="targetAudience">${UI.esc(item.targetAudience)}</textarea></label>
                <label class="field"><span class="field__label">Key Message</span><textarea name="keyMessage">${UI.esc(item.keyMessage)}</textarea></label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Execution Design</div>
              <label class="field"><span class="field__label">Required Deliverables</span><textarea name="requiredDeliverables">${UI.esc(toLines(item.requiredDeliverables))}</textarea><span class="field-help">Use one line per required output.</span></label>
              <label class="field"><span class="field__label">Channels</span><textarea name="channels">${UI.esc(toLines(item.channels))}</textarea></label>
              <label class="field"><span class="field__label">References</span><textarea name="references">${UI.esc(toLines(item.references))}</textarea></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Deadline</span><input class="input" type="date" name="deadline" value="${UI.esc(item.deadline)}" /></label>
                <label class="field"><span class="field__label">Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamOptions(db, item.ownerId)}</select></label>
              </div>
            </div>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Linked Campaign</span><select class="select" name="linkedCampaignId"><option value="">Not linked</option>${campaignOptions(db, item.linkedCampaignId)}</select></label>
            <label class="field"><span class="field__label">Linked Event</span><select class="select" name="linkedEventId"><option value="">Not linked</option>${eventOptions(db, item.linkedEventId)}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.briefStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
            <label class="field"><span class="field__label">Approval Required</span><input type="checkbox" data-boolean name="approvalRequired" ${item.approvalRequired ? "checked" : ""} /></label>
          </div>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Brief</button>
      `
    };
  }

  function saveBrief(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getBrief(db, modalState.id) : null;
    const record = buildBriefRecord(formData, existing);
    const error = validateBrief(record);
    if (error) return { ok: false, error };
    if (existing){
      db.briefs = db.briefs.map((item)=>item.id === existing.id ? record : item);
    } else {
      db.briefs.unshift(record);
    }
    syncBriefLinks(db, record);
    Workflow.Activity.addActivity(db, {
      module: "Briefs",
      action: existing ? "Brief updated" : "Brief created",
      entityType: "brief",
      entityId: record.id,
      entityLabel: record.title,
      details: `Brief is now ${record.status}.`
    });
    return { ok: true, message: existing ? "Brief updated." : "Brief created." };
  }

  function appendRequiredDeliverable(db, briefId, label){
    const brief = Workflow.Relations.getBrief(db, briefId);
    const clean = String(label || "").trim();
    if (!brief) return { ok: false, error: "Brief not found." };
    if (!clean) return { ok: false, error: "Deliverable label is required." };
    brief.requiredDeliverables = brief.requiredDeliverables || [];
    if (!brief.requiredDeliverables.includes(clean)){
      brief.requiredDeliverables.push(clean);
      brief.updatedAt = Storage.nowISO();
      Workflow.Activity.addActivity(db, {
        module: "Briefs",
        action: "Deliverable template added",
        entityType: "brief",
        entityId: brief.id,
        entityLabel: brief.title,
        details: `${clean} added to the brief requirements.`
      });
    }
    return { ok: true, message: "Brief deliverable template added." };
  }

  function deleteBrief(db, id){
    const linkedCampaigns = db.campaigns.filter((item)=>item.briefId === id).length;
    const linkedEvents = db.events.filter((item)=>item.briefId === id).length;
    const linkedDeliverables = db.deliverables.filter((item)=>item.briefId === id).length;
    const linkedTasks = db.tasks.filter((item)=>item.briefId === id).length;
    if (linkedCampaigns || linkedEvents || linkedDeliverables || linkedTasks){
      return { ok: false, error: "Brief cannot be deleted while campaigns, events, deliverables, or tasks are still linked." };
    }
    const brief = Workflow.Relations.getBrief(db, id);
    db.briefs = db.briefs.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, {
      module: "Briefs",
      action: "Brief deleted",
      entityType: "brief",
      entityId: id,
      entityLabel: brief?.title || "",
      details: "Brief removed from workspace."
    });
    return { ok: true, message: "Brief deleted." };
  }

  function renderLinkedWork(db, brief){
    const campaigns = Workflow.Relations.listBriefCampaigns(db, brief.id);
    const events = Workflow.Relations.listBriefEvents(db, brief.id);
    const deliverables = Workflow.Relations.listBriefDeliverables(db, brief.id);
    const tasks = Workflow.Relations.listBriefTasks(db, brief.id);
    return `${campaigns.length} campaigns • ${events.length} events • ${deliverables.length} deliverables • ${tasks.length} tasks`;
  }

  function renderBriefsView(db, viewState){
    const filters = viewState.filters.briefs || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const ownerId = String(filters.ownerId || "");
    const rows = db.briefs.filter((brief)=>{
      if (status && brief.status !== status) return false;
      if (ownerId && brief.ownerId !== ownerId) return false;
      if (!query) return true;
      return `${brief.title} ${brief.objective} ${brief.targetAudience} ${brief.keyMessage} ${Workflow.Relations.clientName(db, brief.clientId)}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.deadline || "").localeCompare(b.deadline || ""));
    const incompleteCount = db.briefs.filter((brief)=>!Workflow.Progress.briefCompleteness(brief).isComplete).length;
    const pendingApprovalCount = db.briefs.filter((brief)=>["internal review", "client review"].includes(brief.status)).length;
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Briefs</h2>
            <p>Drive campaigns, events, deliverables, and tasks from a real planning brief instead of ad-hoc notes.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--primary" type="button" data-action="open-form" data-form="brief">Create Brief</button>
          </div>
        </div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Active Briefs</div><div class="metric-card__value tabular">${db.briefs.filter((brief)=>brief.status === "active").length}</div><div class="metric-card__note">Briefs already driving active execution.</div></div>
          <div class="metric-card"><div class="metric-card__label">Pending Review</div><div class="metric-card__value tabular">${pendingApprovalCount}</div><div class="metric-card__note">Internal or client review is still open.</div></div>
          <div class="metric-card"><div class="metric-card__label">Incomplete</div><div class="metric-card__value tabular">${incompleteCount}</div><div class="metric-card__note">These briefs still need core planning fields.</div></div>
          <div class="metric-card"><div class="metric-card__label">Linked Work</div><div class="metric-card__value tabular">${db.briefs.reduce((sum, brief)=>sum + Workflow.Relations.listBriefCampaigns(db, brief.id).length + Workflow.Relations.listBriefEvents(db, brief.id).length, 0)}</div><div class="metric-card__note">Campaigns and events already attached to briefs.</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="briefs" placeholder="Search briefs..." />
              <select class="select select--sm" data-change-filter="status" data-filter-view="briefs"><option value="">All statuses</option>${Catalog.briefStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
              <select class="select select--sm" data-change-filter="ownerId" data-filter-view="briefs"><option value="">All owners</option>${teamOptions(db, ownerId)}</select>
            </div>
            <div class="filters-bar__right small muted">${rows.length} brief${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `
            <div class="responsive-list">
              <table class="data-table">
                <thead><tr><th>Brief</th><th>Owner</th><th>Completeness</th><th>Linked Work</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  ${rows.map((brief)=>{
                    const completeness = Workflow.Progress.briefCompleteness(brief);
                    return `
                      <tr>
                        <td><div class="data-table__title">${UI.esc(brief.title)}</div><div class="data-table__sub">${UI.esc(Workflow.Relations.clientName(db, brief.clientId))} • ${UI.esc(UI.labelize(brief.type))}</div></td>
                        <td><div>${UI.esc(Workflow.Relations.teamName(db, brief.ownerId))}</div><div class="data-table__sub">${UI.esc(UI.fmtDate(brief.deadline))}</div></td>
                        <td><div>${completeness.percent}%</div><div class="data-table__sub">${UI.esc(completeness.missing[0] || "Complete")}</div></td>
                        <td>${UI.esc(renderLinkedWork(db, brief))}</td>
                        <td>${UI.badge(UI.labelize(brief.status))}</td>
                        <td><div class="table-actions">
                          <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(brief.id)}">Review Brief</button>
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-id="${UI.esc(brief.id)}">Edit Brief</button>
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="campaign" data-client-id="${UI.esc(brief.clientId)}" data-brief-id="${UI.esc(brief.id)}">Create Campaign</button>
                          <button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="brief" data-id="${UI.esc(brief.id)}">Delete</button>
                        </div></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          ` : UI.emptyState({
            eyebrow: "Briefs",
            title: "No briefs yet",
            text: "Create a brief to define the objective, audience, message, deliverables, and owner before work starts.",
            actions: [{ label: "Create Brief", action: "open-form", className: "btn--primary", dataset: 'data-form="brief"' }]
          })}
        </div>
      </div>
    `;
  }

  function renderBriefDetail(db, briefId){
    const brief = Workflow.Relations.getBrief(db, briefId);
    const completeness = Workflow.Progress.briefCompleteness(brief);
    const campaigns = Workflow.Relations.listBriefCampaigns(db, briefId);
    const events = Workflow.Relations.listBriefEvents(db, briefId);
    const deliverables = Workflow.Relations.listBriefDeliverables(db, briefId);
    const tasks = Workflow.Relations.listBriefTasks(db, briefId);
    const brain = window.MAM_Brain;
    return {
      title: brief.title,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Status</div><div class="detail-card__value">${UI.esc(UI.labelize(brief.status))}</div><div class="detail-card__note">${brief.approvalRequired ? "Approval required before active execution." : "Approval is optional for this brief."}</div></div>
            <div class="detail-card"><div class="detail-card__label">Completeness</div><div class="detail-card__value">${completeness.percent}%</div><div class="detail-card__note">${UI.esc(completeness.missing[0] || "Brief is complete.")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Owner</div><div class="detail-card__value">${UI.esc(Workflow.Relations.teamName(db, brief.ownerId))}</div><div class="detail-card__note">${UI.esc(UI.fmtDate(brief.deadline))}</div></div>
            <div class="detail-card"><div class="detail-card__label">Linked Work</div><div class="detail-card__value">${campaigns.length + events.length}</div><div class="detail-card__note">${deliverables.length} deliverables • ${tasks.length} tasks</div></div>
          </div>
          <div class="split-card">
            <div class="view-stack">
              <div class="section-card">
                <div class="section-head"><div><div class="section-head__title">Brief Summary</div><div class="section-head__meta">This brief should guide what gets created, approved, and assigned next.</div></div></div>
                <div class="timeline">
                  <div class="timeline__item"><div class="timeline__title">Objective</div><div class="timeline__body">${UI.esc(brief.objective || "No objective recorded.")}</div></div>
                  <div class="timeline__item"><div class="timeline__title">Target Audience</div><div class="timeline__body">${UI.esc(brief.targetAudience || "No audience defined.")}</div></div>
                  <div class="timeline__item"><div class="timeline__title">Key Message</div><div class="timeline__body">${UI.esc(brief.keyMessage || "No key message defined.")}</div></div>
                </div>
              </div>
              <div class="section-card">
                <div class="section-head"><div><div class="section-head__title">Required Deliverables</div><div class="section-head__meta">Execution-critical outputs that should exist before launch or live stages.</div></div></div>
                <div class="list-card">${brief.requiredDeliverables.length ? brief.requiredDeliverables.map((label)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(label)}</div><div class="list-card__item-meta">Add linked deliverables and approvals against this brief.</div></div><button class="btn btn--sm" type="button" data-action="open-form" data-form="deliverable" data-client-id="${UI.esc(brief.clientId)}" data-brief-id="${UI.esc(brief.id)}">Add Deliverable</button></div>`).join("") : `<div class="small muted">No deliverables defined yet.</div>`}</div>
              </div>
              <div class="section-card">
                <div class="section-head"><div><div class="section-head__title">Channels & References</div><div class="section-head__meta">Source material and planned channels stay attached to the brief.</div></div></div>
                <div class="stack-list">
                  <div>${UI.renderMetaChips(brief.channels.length ? brief.channels : ["No channels"])}</div>
                  <div class="small muted">${brief.references.length ? UI.esc(brief.references.join(" • ")) : "No references recorded yet."}</div>
                </div>
              </div>
            </div>
            <div class="view-stack">
              <div class="section-card">
                <div class="section-head"><div><div class="section-head__title">Linked Campaigns & Events</div><div class="section-head__meta">Work that already depends on this brief.</div></div></div>
                <div class="list-card">
                  ${campaigns.map((campaign)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div><div class="list-card__item-meta">Campaign • ${UI.esc(UI.labelize(campaign.status))}</div></div><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(campaign.id)}">Review Campaign</button></div>`).join("")}
                  ${events.map((event)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(event.eventName)}</div><div class="list-card__item-meta">Event • ${UI.esc(UI.labelize(event.status))}</div></div><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="event" data-id="${UI.esc(event.id)}">Plan Event</button></div>`).join("")}
                  ${!campaigns.length && !events.length ? `<div class="small muted">No linked campaigns or events yet.</div>` : ""}
                </div>
              </div>
              <div class="section-card">
                <div class="section-head"><div><div class="section-head__title">Linked Deliverables & Tasks</div><div class="section-head__meta">What the team is already executing from this brief.</div></div></div>
                <div class="list-card">
                  ${deliverables.map((deliverable)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(deliverable.title)}</div><div class="list-card__item-meta">Deliverable • ${UI.esc(UI.labelize(deliverable.status))}</div></div><button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="deliverable" data-id="${UI.esc(deliverable.id)}">Review Deliverable</button></div>`).join("")}
                  ${tasks.map((task)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(task.title)}</div><div class="list-card__item-meta">Task • ${UI.esc(UI.labelize(task.status))}</div></div><button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="task" data-id="${UI.esc(task.id)}">View Dependency</button></div>`).join("")}
                  ${!deliverables.length && !tasks.length ? `<div class="small muted">No linked deliverables or tasks yet.</div>` : ""}
                </div>
              </div>
              ${brain ? brain.renderEntityPanel(db, "brief", brief.id, { compact: true }) : ""}
            </div>
          </div>
        </div>
      `
    };
  }

  window.MAM_Briefs = {
    renderBriefsView,
    renderBriefDetail,
    getBriefForm,
    saveBrief,
    deleteBrief,
    appendRequiredDeliverable
  };
})();
