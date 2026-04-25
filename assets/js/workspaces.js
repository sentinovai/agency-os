/* workspaces.js - workspace landing views and PR operations */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Catalog = window.MAM_Templates.catalog;

  function clientOptions(db, selectedId){
    return db.clients
      .slice()
      .sort((a, b)=>a.companyName.localeCompare(b.companyName))
      .map((client)=>`<option value="${UI.esc(client.id)}" ${client.id === selectedId ? "selected" : ""}>${UI.esc(client.companyName)}</option>`)
      .join("");
  }

  function briefOptions(db, selectedId, clientId){
    return db.briefs
      .filter((brief)=>!clientId || brief.clientId === clientId)
      .slice()
      .sort((a, b)=>a.title.localeCompare(b.title))
      .map((brief)=>`<option value="${UI.esc(brief.id)}" ${brief.id === selectedId ? "selected" : ""}>${UI.esc(brief.title)}</option>`)
      .join("");
  }

  function teamOptions(db, selectedId){
    return db.team
      .slice()
      .sort((a, b)=>a.name.localeCompare(b.name))
      .map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === selectedId ? "selected" : ""}>${UI.esc(member.name)} • ${UI.esc(member.role)}</option>`)
      .join("");
  }

  function prContactOptions(db, selectedId){
    return db.prContacts
      .slice()
      .sort((a, b)=>a.name.localeCompare(b.name))
      .map((contact)=>`<option value="${UI.esc(contact.id)}" ${contact.id === selectedId ? "selected" : ""}>${UI.esc(contact.name)} • ${UI.esc(contact.outlet || "No outlet")}</option>`)
      .join("");
  }

  function outreachTaskOptions(db, selectedId){
    return db.tasks
      .slice()
      .sort((a, b)=>a.title.localeCompare(b.title))
      .map((task)=>`<option value="${UI.esc(task.id)}" ${task.id === selectedId ? "selected" : ""}>${UI.esc(task.title)}</option>`)
      .join("");
  }

  function safeDaysLabel(date){
    const days = UI.daysUntil(date);
    if (days === null) return "No date";
    if (days < 0) return `${Math.abs(days)}d overdue`;
    if (days === 0) return "Due today";
    return `In ${days}d`;
  }

  function renderMarketingWorkspace(db){
    const campaigns = db.campaigns
      .slice()
      .sort((a, b)=>(a.dueDate || "").localeCompare(b.dueDate || ""));
    const blockedCampaigns = campaigns.filter((campaign)=>Workflow.OperatingState.campaignOperatingState(db, campaign).blocked);
    const runningCampaigns = campaigns.filter((campaign)=>["scheduled", "running"].includes(String(campaign.status || "").toLowerCase()));
    const pendingApprovals = db.approvals
      .filter((approval)=>!["approved", "rejected"].includes(String(approval.status || "").toLowerCase()))
      .sort((a, b)=>(a.submittedDate || "").localeCompare(b.submittedDate || ""));
    const missingBriefs = campaigns.filter((campaign)=>!campaign.briefId);
    const deliverableGaps = campaigns.filter((campaign)=>!db.deliverables.some((deliverable)=>deliverable.campaignId === campaign.id));
    const dueSoon = campaigns.filter((campaign)=>{
      const days = UI.daysUntil(campaign.dueDate);
      return days !== null && days >= 0 && days <= 7 && !["completed", "archived"].includes(String(campaign.status || "").toLowerCase());
    });

    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Marketing Workspace</h2>
            <p>Campaign execution hub for readiness, approvals, deliverables, spend, and launch control.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="campaign">Apply Campaign Template</button>
            <button class="btn btn--primary" type="button" data-action="open-form" data-form="campaign">Create Campaign</button>
            <button class="btn" type="button" data-action="go-view" data-view="campaigns">Campaign Engine</button>
            <button class="btn" type="button" data-action="go-view" data-view="planner">Planner</button>
            <button class="btn" type="button" data-action="go-view" data-view="assets">Asset Library</button>
          </div>
        </div>
        <div class="notice-strip ${blockedCampaigns.length ? "notice-strip--warning" : ""}">
          <strong>Workspace signal:</strong>
          ${blockedCampaigns.length
            ? `${blockedCampaigns.length} campaign${blockedCampaigns.length === 1 ? " is" : "s are"} blocked by onboarding, brief, approval, or readiness gates.`
            : "Campaign workflow gates are currently clear, so the team can focus on delivery and reporting."}
        </div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Active Campaigns</div><div class="metric-card__value tabular">${campaigns.filter((campaign)=>!["completed", "archived"].includes(String(campaign.status || "").toLowerCase())).length}</div><div class="metric-card__note">Operational campaigns still in motion.</div></div>
          <div class="metric-card"><div class="metric-card__label">Blocked Launches</div><div class="metric-card__value tabular">${blockedCampaigns.length}</div><div class="metric-card__note">Campaigns stopped by real workflow rules.</div></div>
          <div class="metric-card"><div class="metric-card__label">Pending Approvals</div><div class="metric-card__value tabular">${pendingApprovals.length}</div><div class="metric-card__note">Approval queue linked to live work only.</div></div>
          <div class="metric-card"><div class="metric-card__label">Running Now</div><div class="metric-card__value tabular">${runningCampaigns.length}</div><div class="metric-card__note">Scheduled and running campaign activity.</div></div>
        </div>
        <div class="split-card">
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Campaign Control</div>
                <div class="section-head__meta">What exists, what is blocked, and what needs the next operational move.</div>
              </div>
              <button class="btn btn--sm" type="button" data-action="go-view" data-view="campaigns">Open Full Campaign List</button>
            </div>
            <div class="list-card">
              ${campaigns.length ? campaigns.slice(0, 8).map((campaign)=>{
                const state = Workflow.OperatingState.campaignOperatingState(db, campaign);
                const spend = Workflow.Metrics.getCampaignActualSpend(db, campaign.id);
                return `
                  <div class="list-card__item">
                    <div>
                      <div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div>
                      <div class="list-card__item-meta">${UI.esc(Workflow.Relations.clientName(db, campaign.clientId))} • ${UI.esc(campaign.nextMilestone || "Next milestone missing")} • Spend ${UI.fmtMoney(spend, db.settings.currency)}</div>
                    </div>
                    <div class="table-actions">
                      ${UI.badge(state.blocked ? "Blocked" : UI.labelize(campaign.status), state.blocked ? "danger" : undefined)}
                      <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(campaign.id)}">${state.blocked ? "Resolve Gate" : "Review Campaign"}</button>
                    </div>
                  </div>
                `;
              }).join("") : `<div class="small muted">No campaigns in the workspace yet.</div>`}
            </div>
          </div>
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Launch Risks</div>
                <div class="section-head__meta">Missing briefs, pending approvals, and campaigns with no deliverable trail.</div>
              </div>
            </div>
            <div class="list-card">
              ${blockedCampaigns.slice(0, 4).map((campaign)=>{
                const state = Workflow.OperatingState.campaignOperatingState(db, campaign);
                return `
                  <div class="list-card__item">
                    <div>
                      <div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div>
                      <div class="list-card__item-meta">${UI.esc(state.blockingReason || "Campaign gate needs review.")}</div>
                    </div>
                    <div class="table-actions">
                      <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(campaign.id)}">Resolve Gate</button>
                    </div>
                  </div>
                `;
              }).join("") || `<div class="small muted">No blocked launches right now.</div>`}
              ${pendingApprovals.slice(0, 3).map((approval)=>`
                <div class="list-card__item">
                  <div>
                    <div class="list-card__item-title">${UI.esc(Workflow.Relations.deliverableTitle(db, approval.deliverableId))}</div>
                    <div class="list-card__item-meta">${UI.esc(UI.labelize(approval.status))} • ${UI.esc(Workflow.Relations.teamName(db, approval.reviewOwnerId))}</div>
                  </div>
                  <div class="table-actions">
                    <button class="btn btn--sm" type="button" data-action="open-form" data-form="approval" data-id="${UI.esc(approval.id)}">${approval.status === "changes requested" ? "Resolve Revision" : "Review Now"}</button>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        </div>
        <div class="split-card">
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Brief Coverage</div>
                <div class="section-head__meta">Campaigns must stay brief-driven to avoid shallow execution.</div>
              </div>
            </div>
            <div class="list-card">
              ${missingBriefs.length ? missingBriefs.slice(0, 6).map((campaign)=>`
                <div class="list-card__item">
                  <div>
                    <div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div>
                    <div class="list-card__item-meta">No approved brief linked yet for ${UI.esc(Workflow.Relations.clientName(db, campaign.clientId))}.</div>
                  </div>
                  <div class="table-actions">
                    <button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(campaign.clientId)}">Create Campaign Brief</button>
                  </div>
                </div>
              `).join("") : `<div class="small muted">All visible campaigns already have linked briefs.</div>`}
            </div>
          </div>
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Production Gaps</div>
                <div class="section-head__meta">Campaigns without deliverables or nearing due dates need direct attention.</div>
              </div>
            </div>
            <div class="list-card">
              ${deliverableGaps.slice(0, 4).map((campaign)=>`
                <div class="list-card__item">
                  <div>
                    <div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div>
                    <div class="list-card__item-meta">No deliverables linked yet for this campaign.</div>
                  </div>
                  <div class="table-actions">
                    <button class="btn btn--sm" type="button" data-action="open-form" data-form="deliverable" data-client-id="${UI.esc(campaign.clientId)}" data-campaign-id="${UI.esc(campaign.id)}" data-brief-id="${UI.esc(campaign.briefId || "")}">Add Deliverable</button>
                  </div>
                </div>
              `).join("")}
              ${dueSoon.slice(0, 4).map((campaign)=>`
                <div class="list-card__item">
                  <div>
                    <div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div>
                    <div class="list-card__item-meta">Due ${UI.esc(UI.fmtDate(campaign.dueDate))} • ${UI.esc(safeDaysLabel(campaign.dueDate))}</div>
                  </div>
                  <div class="table-actions">
                    <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(campaign.id)}">Review Milestone</button>
                  </div>
                </div>
              `).join("") || `<div class="small muted">No urgent production gaps are currently flagged.</div>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function getPrContactForm(db, modalState){
    const existing = modalState.id ? db.prContacts.find((item)=>item.id === modalState.id) : null;
    const item = existing || {
      name: "",
      outlet: "",
      role: "",
      email: "",
      phone: "",
      beat: "",
      preferredChannel: "Email",
      linkedClientId: modalState.clientId || "",
      notes: "",
      status: Catalog.prContactStatuses[0]
    };
    return {
      title: existing ? "Edit Press Contact" : "Add Press Contact",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Contact Name</span><input class="input" name="name" value="${UI.esc(item.name)}" /></label>
            <label class="field"><span class="field__label">Outlet</span><input class="input" name="outlet" value="${UI.esc(item.outlet)}" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Role</span><input class="input" name="role" value="${UI.esc(item.role)}" placeholder="Editor, journalist, producer..." /></label>
            <label class="field"><span class="field__label">Beat</span><input class="input" name="beat" value="${UI.esc(item.beat)}" placeholder="Retail, business, hospitality..." /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Email</span><input class="input" name="email" value="${UI.esc(item.email)}" /></label>
            <label class="field"><span class="field__label">Phone</span><input class="input" name="phone" value="${UI.esc(item.phone)}" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Linked Client</span><select class="select" name="linkedClientId"><option value="">General contact</option>${clientOptions(db, item.linkedClientId)}</select></label>
            <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.prContactStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
          </div>
          <label class="field"><span class="field__label">Preferred Channel</span><input class="input" name="preferredChannel" value="${UI.esc(item.preferredChannel)}" placeholder="Email, phone, WhatsApp..." /></label>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Press Contact</button>
      `
    };
  }

  function savePrContact(db, formData, modalState){
    const existing = modalState.id ? db.prContacts.find((item)=>item.id === modalState.id) : null;
    const record = {
      id: existing?.id || Storage.uid("pr-contact"),
      name: String(formData.name || "").trim(),
      outlet: String(formData.outlet || "").trim(),
      role: String(formData.role || "").trim(),
      email: String(formData.email || "").trim(),
      phone: String(formData.phone || "").trim(),
      beat: String(formData.beat || "").trim(),
      preferredChannel: String(formData.preferredChannel || "").trim(),
      linkedClientId: String(formData.linkedClientId || "").trim(),
      notes: String(formData.notes || "").trim(),
      status: String(formData.status || Catalog.prContactStatuses[0]).trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const error = Workflow.Validation.required(record.name, "Contact name")
      || Workflow.Validation.required(record.outlet, "Outlet")
      || Workflow.Validation.email(record.email, "Email");
    if (error) return { ok: false, error };
    if (existing){
      db.prContacts = db.prContacts.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "PR", action: "Press contact updated", entityType: "prContact", entityId: record.id, entityLabel: record.name, details: `${record.outlet} contact updated.` });
      return { ok: true, message: "Press contact updated." };
    }
    db.prContacts.unshift(record);
    Workflow.Activity.addActivity(db, { module: "PR", action: "Press contact added", entityType: "prContact", entityId: record.id, entityLabel: record.name, details: `${record.outlet} contact added to PR workspace.` });
    return { ok: true, message: "Press contact added." };
  }

  function deletePrContact(db, id){
    if (db.prOutreach.some((item)=>item.contactId === id && item.status !== "archived")){
      return { ok: false, error: "Archive or reassign linked outreach before deleting this press contact." };
    }
    const contact = db.prContacts.find((item)=>item.id === id);
    db.prContacts = db.prContacts.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "PR", action: "Press contact removed", entityType: "prContact", entityId: id, entityLabel: contact?.name || "", details: "Press contact removed from the workspace." });
    return { ok: true, message: "Press contact deleted." };
  }

  function getPrOutreachForm(db, modalState){
    const existing = modalState.id ? db.prOutreach.find((item)=>item.id === modalState.id) : null;
    const clientId = existing?.clientId || modalState.clientId || "";
    const item = existing || {
      title: "",
      clientId,
      briefId: modalState.briefId || "",
      contactId: "",
      ownerId: modalState.ownerId || db.team[0]?.id || "",
      pitchStatus: Catalog.prPitchStatuses[0],
      coverageStatus: Catalog.prCoverageStatuses[0],
      pitchDate: Storage.todayISO(),
      followUpDate: "",
      outlet: "",
      linkedTaskId: "",
      notes: "",
      status: "active"
    };
    return {
      title: existing ? "Edit PR Outreach" : "Create PR Outreach",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Outreach Title</span><input class="input" name="title" value="${UI.esc(item.title)}" /></label>
            <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientOptions(db, item.clientId)}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Linked Brief</span><select class="select" name="briefId"><option value="">No brief linked</option>${briefOptions(db, item.briefId, item.clientId)}</select></label>
            <label class="field"><span class="field__label">Press Contact</span><select class="select" name="contactId"><option value="">Select contact</option>${prContactOptions(db, item.contactId)}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamOptions(db, item.ownerId)}</select></label>
            <label class="field"><span class="field__label">Outlet</span><input class="input" name="outlet" value="${UI.esc(item.outlet)}" placeholder="Auto-fill or override outlet label" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Pitch Status</span><select class="select" name="pitchStatus">${Catalog.prPitchStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.pitchStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
            <label class="field"><span class="field__label">Coverage Status</span><select class="select" name="coverageStatus">${Catalog.prCoverageStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.coverageStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Pitch Date</span><input class="input" type="date" name="pitchDate" value="${UI.esc(item.pitchDate)}" /></label>
            <label class="field"><span class="field__label">Follow-Up Date</span><input class="input" type="date" name="followUpDate" value="${UI.esc(item.followUpDate)}" /></label>
          </div>
          <label class="field"><span class="field__label">Linked Task</span><select class="select" name="linkedTaskId"><option value="">No task linked</option>${outreachTaskOptions(db, item.linkedTaskId)}</select></label>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save PR Outreach</button>
      `
    };
  }

  function savePrOutreach(db, formData, modalState){
    const existing = modalState.id ? db.prOutreach.find((item)=>item.id === modalState.id) : null;
    const pitchStatus = String(formData.pitchStatus || Catalog.prPitchStatuses[0]).trim();
    const record = {
      id: existing?.id || Storage.uid("pr-outreach"),
      title: String(formData.title || "").trim(),
      clientId: String(formData.clientId || "").trim(),
      briefId: String(formData.briefId || "").trim(),
      contactId: String(formData.contactId || "").trim(),
      ownerId: String(formData.ownerId || "").trim(),
      pitchStatus,
      coverageStatus: String(formData.coverageStatus || Catalog.prCoverageStatuses[0]).trim(),
      pitchDate: String(formData.pitchDate || "").trim(),
      followUpDate: String(formData.followUpDate || "").trim(),
      outlet: String(formData.outlet || "").trim(),
      notes: String(formData.notes || "").trim(),
      linkedTaskId: String(formData.linkedTaskId || "").trim(),
      status: ["won", "lost"].includes(pitchStatus) ? "archived" : "active",
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const error = Workflow.Validation.required(record.title, "Outreach title")
      || Workflow.Validation.required(record.clientId, "Client")
      || Workflow.Validation.required(record.contactId, "Press contact")
      || Workflow.Validation.required(record.ownerId, "Owner")
      || Workflow.Validation.dateOrder(record.pitchDate, record.followUpDate, { start: "Pitch date", end: "Follow-up date" });
    if (error) return { ok: false, error };
    if (!record.outlet){
      record.outlet = db.prContacts.find((item)=>item.id === record.contactId)?.outlet || "";
    }
    if (existing){
      db.prOutreach = db.prOutreach.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "PR", action: "PR outreach updated", entityType: "prOutreach", entityId: record.id, entityLabel: record.title, details: `Pitch status is ${record.pitchStatus}.` });
      return { ok: true, message: "PR outreach updated." };
    }
    db.prOutreach.unshift(record);
    Workflow.Activity.addActivity(db, { module: "PR", action: "PR outreach created", entityType: "prOutreach", entityId: record.id, entityLabel: record.title, details: `Pitch opened for ${record.outlet || "target outlet"}.` });
    return { ok: true, message: "PR outreach created." };
  }

  function deletePrOutreach(db, id){
    const item = db.prOutreach.find((row)=>row.id === id);
    db.prOutreach = db.prOutreach.filter((row)=>row.id !== id);
    Workflow.Activity.addActivity(db, { module: "PR", action: "PR outreach deleted", entityType: "prOutreach", entityId: id, entityLabel: item?.title || "", details: "PR outreach removed from workspace." });
    return { ok: true, message: "PR outreach deleted." };
  }

  function renderPrWorkspace(db, viewState){
    const filters = viewState.filters.pr || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const pitchStatus = String(filters.pitchStatus || "");
    const rows = db.prOutreach.filter((item)=>{
      if (pitchStatus && item.pitchStatus !== pitchStatus) return false;
      if (!query) return true;
      return `${item.title} ${item.outlet} ${item.notes} ${Workflow.Relations.clientName(db, item.clientId)} ${Workflow.Relations.briefTitle(db, item.briefId)}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.followUpDate || "9999-12-31").localeCompare(b.followUpDate || "9999-12-31"));
    const overdueFollowUps = db.prOutreach.filter((item)=>{
      const days = UI.daysUntil(item.followUpDate);
      return days !== null && days < 0 && !["won", "lost"].includes(String(item.pitchStatus || "").toLowerCase());
    });
    const activeOutreach = db.prOutreach.filter((item)=>!["won", "lost"].includes(String(item.pitchStatus || "").toLowerCase()));
    const pendingOutreach = activeOutreach.filter((item)=>["draft", "pitched", "follow-up due"].includes(String(item.pitchStatus || "").toLowerCase()));
    const responseTracking = db.prOutreach.filter((item)=>["responded", "won"].includes(String(item.pitchStatus || "").toLowerCase()) || ["secured", "published"].includes(String(item.coverageStatus || "").toLowerCase()));
    const securedCoverage = db.prOutreach.filter((item)=>["secured", "published"].includes(String(item.coverageStatus || "").toLowerCase()));
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>PR Workspace</h2>
            <p>Offline press outreach control for contacts, pitches, follow-ups, client briefs, and coverage tracking.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="task">Apply Task Template</button>
            <button class="btn" type="button" data-action="open-form" data-form="pr-contact">Add Press Contact</button>
            <button class="btn btn--primary" type="button" data-action="open-form" data-form="pr-outreach">Create Outreach</button>
          </div>
        </div>
        <div class="notice-strip ${overdueFollowUps.length ? "notice-strip--warning" : ""}">
          <strong>Workspace signal:</strong>
          ${overdueFollowUps.length
            ? `${overdueFollowUps.length} PR follow-up${overdueFollowUps.length === 1 ? " is" : "s are"} overdue and need owner action.`
            : "PR outreach is currently on time, with no overdue follow-up risk surfaced by stored records."}
        </div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Press Contacts</div><div class="metric-card__value tabular">${db.prContacts.filter((item)=>item.status !== "archived").length}</div><div class="metric-card__note">Active outlet contacts tracked locally.</div></div>
          <div class="metric-card"><div class="metric-card__label">Active Outreach</div><div class="metric-card__value tabular">${activeOutreach.length}</div><div class="metric-card__note">Open pitches and follow-up work in motion.</div></div>
          <div class="metric-card"><div class="metric-card__label">Overdue Follow-Ups</div><div class="metric-card__value tabular">${overdueFollowUps.length}</div><div class="metric-card__note">Follow-ups missed from real follow-up dates only.</div></div>
          <div class="metric-card"><div class="metric-card__label">Coverage Secured</div><div class="metric-card__value tabular">${securedCoverage.length}</div><div class="metric-card__note">Secured or published outreach outcomes.</div></div>
          <div class="metric-card"><div class="metric-card__label">Pending Outreach</div><div class="metric-card__value tabular">${pendingOutreach.length}</div><div class="metric-card__note">Pitches still waiting for follow-up or response.</div></div>
          <div class="metric-card"><div class="metric-card__label">Responses Tracked</div><div class="metric-card__value tabular">${responseTracking.length}</div><div class="metric-card__note">Responses and coverage outcomes already recorded.</div></div>
        </div>
        <div class="split-card">
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Outreach Pipeline</div>
                <div class="section-head__meta">Pitch status, coverage progress, and next follow-up ownership.</div>
              </div>
            </div>
            <div class="filters-bar">
              <div class="filters-bar__left">
                <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="pr" placeholder="Search PR outreach..." />
                <select class="select select--sm" data-change-filter="pitchStatus" data-filter-view="pr">
                  <option value="">All pitch statuses</option>
                  ${Catalog.prPitchStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === pitchStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}
                </select>
              </div>
              <div class="filters-bar__right small muted">${rows.length} outreach item${rows.length === 1 ? "" : "s"}</div>
            </div>
            ${rows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Outreach</th><th>Client / Brief</th><th>Contact</th><th>Follow-Up</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((item)=>`
              <tr>
                <td><div class="data-table__title">${UI.esc(item.title)}</div><div class="data-table__sub">${UI.esc(item.outlet || db.prContacts.find((contact)=>contact.id === item.contactId)?.outlet || "Outlet pending")} • ${UI.esc(Workflow.Relations.teamName(db, item.ownerId))} • ${UI.esc(item.briefId ? "Brief linked" : "Brief missing")}</div></td>
                <td><div>${UI.esc(Workflow.Relations.clientName(db, item.clientId))}</div><div class="data-table__sub">${UI.esc(item.briefId ? Workflow.Relations.briefTitle(db, item.briefId) : "No brief linked")}</div></td>
                <td><div>${UI.esc(db.prContacts.find((contact)=>contact.id === item.contactId)?.name || "Contact missing")}</div><div class="data-table__sub">${UI.esc(db.prContacts.find((contact)=>contact.id === item.contactId)?.preferredChannel || "Channel not set")}</div></td>
                <td><div>${UI.esc(UI.fmtDate(item.followUpDate || item.pitchDate))}</div><div class="data-table__sub">${UI.esc(safeDaysLabel(item.followUpDate || item.pitchDate))}</div></td>
                <td><div>${UI.badge(UI.labelize(item.pitchStatus), ["follow-up due", "lost"].includes(item.pitchStatus) ? "warning" : item.pitchStatus === "won" ? "success" : undefined)}</div><div class="data-table__sub">${UI.esc(UI.labelize(item.coverageStatus))}</div></td>
                <td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="pr-outreach" data-id="${UI.esc(item.id)}">${item.pitchStatus === "follow-up due" ? "Plan Follow-Up" : item.coverageStatus === "secured" ? "Track Coverage" : "Update Outreach"}</button>${item.briefId ? `<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(item.briefId)}">Open Brief</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(item.clientId)}">Create PR Brief</button>`}<button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="pr-outreach" data-id="${UI.esc(item.id)}">Delete</button></div></td>
              </tr>`).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow: "PR", title: "No outreach yet", text: "Add press contacts and outreach records to track pitches, follow-ups, and coverage without fake integrations." })}
          </div>
          <div class="view-stack">
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Press Contacts</div>
                  <div class="section-head__meta">Outlet roster connected to clients and outreach history.</div>
                </div>
              </div>
              <div class="list-card">
                ${db.prContacts.length ? db.prContacts.slice(0, 6).map((contact)=>`
                  <div class="list-card__item">
                    <div>
                      <div class="list-card__item-title">${UI.esc(contact.name)}</div>
                      <div class="list-card__item-meta">${UI.esc(contact.outlet || "No outlet")} • ${UI.esc(contact.beat || "No beat")} • ${UI.esc(contact.preferredChannel || "No channel")}</div>
                    </div>
                    <div class="table-actions">
                      ${UI.badge(UI.labelize(contact.status), contact.status === "active" ? "success" : undefined)}
                      <button class="btn btn--sm" type="button" data-action="open-form" data-form="pr-contact" data-id="${UI.esc(contact.id)}">Update Contact</button>
                      <button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="pr-contact" data-id="${UI.esc(contact.id)}">Delete</button>
                    </div>
                  </div>
                `).join("") : `<div class="small muted">No press contacts recorded yet.</div>`}
              </div>
            </div>
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Overdue Follow-Ups</div>
                  <div class="section-head__meta">Use this queue to recover missed pitches before opportunities go stale.</div>
                </div>
              </div>
              <div class="list-card">
                ${overdueFollowUps.length ? overdueFollowUps.slice(0, 5).map((item)=>`
                  <div class="list-card__item">
                    <div>
                      <div class="list-card__item-title">${UI.esc(item.title)}</div>
                      <div class="list-card__item-meta">${UI.esc(Workflow.Relations.teamName(db, item.ownerId))} • ${UI.esc(safeDaysLabel(item.followUpDate))}</div>
                    </div>
                    <div class="table-actions">
                      <button class="btn btn--sm" type="button" data-action="open-form" data-form="pr-outreach" data-id="${UI.esc(item.id)}">Plan Follow-Up</button>
                    </div>
                  </div>
                `).join("") : `<div class="small muted">No overdue PR follow-ups right now.</div>`}
              </div>
            </div>
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Response Tracking</div>
                  <div class="section-head__meta">Monitor outreach that received a response or turned into secured coverage.</div>
                </div>
              </div>
              <div class="list-card">
                ${responseTracking.length ? responseTracking.slice(0, 5).map((item)=>`
                  <div class="list-card__item">
                    <div>
                      <div class="list-card__item-title">${UI.esc(item.title)}</div>
                      <div class="list-card__item-meta">${UI.esc(UI.labelize(item.pitchStatus))} • ${UI.esc(UI.labelize(item.coverageStatus))} • ${UI.esc(item.outlet || "Outlet pending")}</div>
                    </div>
                    <div class="table-actions">
                      <button class="btn btn--sm" type="button" data-action="open-form" data-form="pr-outreach" data-id="${UI.esc(item.id)}">${item.coverageStatus === "secured" || item.coverageStatus === "published" ? "Track Coverage" : "Update Response"}</button>
                    </div>
                  </div>
                `).join("") : `<div class="small muted">No PR responses or coverage outcomes tracked yet.</div>`}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  window.MAM_Workspaces = {
    renderMarketingWorkspace,
    renderPrWorkspace,
    getPrContactForm,
    savePrContact,
    deletePrContact,
    getPrOutreachForm,
    savePrOutreach,
    deletePrOutreach
  };
})();
