/* clients.js - leads, clients, onboarding, account command center */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Catalog = window.MAM_Templates.catalog;
  const Brain = window.MAM_Brain;

  function managerOptions(db, selectedId){
    return db.team
      .slice()
      .sort((a, b)=>a.name.localeCompare(b.name))
      .map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === selectedId ? "selected" : ""}>${UI.esc(member.name)} • ${UI.esc(member.role)}</option>`)
      .join("");
  }

  function stageDistribution(db){
    return Catalog.leadStages.map((stage)=>({
      stage,
      count: db.leads.filter((lead)=>lead.stage === stage).length
    }));
  }

  function buildLeadRecord(formData, existing){
    return {
      id: existing?.id || Storage.uid("lead"),
      leadName: String(formData.leadName || "").trim(),
      companyName: String(formData.companyName || "").trim(),
      contactPerson: String(formData.contactPerson || "").trim(),
      email: String(formData.email || "").trim(),
      phone: String(formData.phone || "").trim(),
      source: String(formData.source || "").trim(),
      interestedService: String(formData.interestedService || "").trim(),
      estimatedBudgetRange: String(formData.estimatedBudgetRange || "").trim(),
      urgency: String(formData.urgency || "Normal").trim(),
      assignedManagerId: String(formData.assignedManagerId || "").trim(),
      stage: String(formData.stage || "new").trim(),
      meetingStatus: String(formData.meetingStatus || "not booked").trim(),
      proposalState: String(formData.proposalState || "not started").trim(),
      nextFollowUpDate: String(formData.nextFollowUpDate || "").trim(),
      nextAction: String(formData.nextAction || "").trim(),
      probability: Workflow.Validation.clampProbability(formData.probability),
      notesHistory: existing?.notesHistory || [],
      lostReason: String(formData.lostReason || "").trim(),
      convertedClientId: existing?.convertedClientId || "",
      status: String(formData.stage || "new").trim(),
      notes: String(formData.notes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateLead(lead, existing){
    return [
      Workflow.Validation.required(lead.leadName, "Lead name"),
      Workflow.Validation.required(lead.companyName, "Company name"),
      Workflow.Validation.required(lead.contactPerson, "Contact person"),
      Workflow.Validation.email(lead.email, "Email"),
      lead.probability < 0 || lead.probability > 100 ? "Probability must stay between 0 and 100." : null,
      Workflow.Rules.leadCanMoveToStage(existing || lead, lead.stage, { lostReason: lead.lostReason }).error
    ].filter(Boolean)[0] || null;
  }

  function getLeadForm(db, modalState){
    const lead = modalState.id ? Workflow.Relations.getLead(db, modalState.id) : null;
    const item = lead || {
      leadName: "",
      companyName: "",
      contactPerson: "",
      email: "",
      phone: "",
      source: Catalog.leadSources[0],
      interestedService: Catalog.services[0],
      estimatedBudgetRange: Catalog.budgetRanges[1],
      urgency: "Normal",
      assignedManagerId: db.team[0]?.id || "",
      stage: "new",
      meetingStatus: Catalog.leadMeetingStatuses[0],
      proposalState: Catalog.proposalStates[0],
      nextFollowUpDate: Storage.todayISO(),
      nextAction: "",
      probability: 20,
      lostReason: "",
      notes: ""
    };
    return {
      title: lead ? "Edit Lead" : "Add Lead",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Lead Profile</div>
              <label class="field"><span class="field__label">Lead Name</span><input class="input" name="leadName" value="${UI.esc(item.leadName)}" /></label>
              <label class="field"><span class="field__label">Company Name</span><input class="input" name="companyName" value="${UI.esc(item.companyName)}" /></label>
              <label class="field"><span class="field__label">Contact Person</span><input class="input" name="contactPerson" value="${UI.esc(item.contactPerson)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Email</span><input class="input" name="email" value="${UI.esc(item.email)}" /></label>
                <label class="field"><span class="field__label">Phone</span><input class="input" name="phone" value="${UI.esc(item.phone)}" /></label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Pipeline Context</div>
              <div class="form-grid">
                <label class="field">
                  <span class="field__label">Source</span>
                  <select class="select" name="source">${Catalog.leadSources.map((option)=>`<option ${option === item.source ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select>
                </label>
                <label class="field">
                  <span class="field__label">Interested Service</span>
                  <select class="select" name="interestedService">${Catalog.services.map((option)=>`<option ${option === item.interestedService ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select>
                </label>
              </div>
              <div class="form-grid">
                <label class="field">
                  <span class="field__label">Budget Range</span>
                  <select class="select" name="estimatedBudgetRange">${Catalog.budgetRanges.map((option)=>`<option ${option === item.estimatedBudgetRange ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select>
                </label>
                <label class="field">
                  <span class="field__label">Urgency</span>
                  <select class="select" name="urgency">${Catalog.urgencies.map((option)=>`<option ${option === item.urgency ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select>
                </label>
              </div>
              <div class="form-grid">
                <label class="field">
                  <span class="field__label">Assigned Manager</span>
                  <select class="select" name="assignedManagerId"><option value="">Unassigned</option>${managerOptions(db, item.assignedManagerId)}</select>
                </label>
                <label class="field">
                  <span class="field__label">Stage</span>
                  <select class="select" name="stage">${Catalog.leadStages.map((option)=>`<option value="${UI.esc(option)}" ${option === item.stage ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
                </label>
              </div>
              <div class="form-grid">
                <label class="field">
                  <span class="field__label">Meeting Status</span>
                  <select class="select" name="meetingStatus">${Catalog.leadMeetingStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.meetingStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
                </label>
                <label class="field">
                  <span class="field__label">Proposal State</span>
                  <select class="select" name="proposalState">${Catalog.proposalStates.map((option)=>`<option value="${UI.esc(option)}" ${option === item.proposalState ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
                </label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Next Follow-up Date</span><input class="input" type="date" name="nextFollowUpDate" value="${UI.esc(item.nextFollowUpDate)}" /></label>
                <label class="field"><span class="field__label">Probability</span><input class="input" type="number" min="0" max="100" name="probability" value="${UI.esc(item.probability)}" /></label>
              </div>
              <label class="field"><span class="field__label">Next Recommended Action</span><input class="input" name="nextAction" value="${UI.esc(item.nextAction || "")}" placeholder="Book discovery call, send proposal update, confirm scope..." /></label>
              <label class="field"><span class="field__label">Lost Reason</span><input class="input" name="lostReason" value="${UI.esc(item.lostReason)}" placeholder="Required only if stage is lost" /></label>
            </div>
          </div>
          <label class="field"><span class="field__label">Context Notes</span><textarea name="notes">${UI.esc(item.notes || "")}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Lead</button>
      `
    };
  }

  function saveLead(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getLead(db, modalState.id) : null;
    const record = buildLeadRecord(formData, existing);
    const error = validateLead(record, existing);
    if (error) return { ok: false, error };
    if (existing){
      db.leads = db.leads.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Leads", action: "Lead updated", entityType: "lead", entityId: record.id, entityLabel: record.companyName, details: `Lead stage is now ${record.stage}.` });
      return { ok: true, message: "Lead updated." };
    }
    db.leads.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Leads", action: "Lead created", entityType: "lead", entityId: record.id, entityLabel: record.companyName, details: `Lead added in stage ${record.stage}.` });
    return { ok: true, message: "Lead created." };
  }

  function getLeadNoteForm(db, modalState){
    const lead = Workflow.Relations.getLead(db, modalState.id);
    return {
      title: `Follow-up Note • ${lead ? lead.companyName : "Lead"}`,
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <label class="field"><span class="field__label">Follow-up Note</span><textarea name="noteBody" placeholder="What changed, what was promised, and what needs to happen next?"></textarea></label>
          <div class="form-grid">
            <label class="field"><span class="field__label">Next Action Date</span><input class="input" type="date" name="nextFollowUpDate" value="${UI.esc(lead?.nextFollowUpDate || Storage.todayISO())}" /></label>
            <label class="field">
              <span class="field__label">Author</span>
              <select class="select" name="authorId"><option value="">System</option>${managerOptions(db, "")}</select>
            </label>
          </div>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Note</button>
      `
    };
  }

  function addLeadNote(db, leadId, formData){
    const lead = Workflow.Relations.getLead(db, leadId);
    if (!lead) return { ok: false, error: "Lead not found." };
    const body = String(formData.noteBody || "").trim();
    if (!body) return { ok: false, error: "Follow-up note is required." };
    lead.notesHistory.unshift({ id: Storage.uid("lead-note"), body, authorId: String(formData.authorId || "").trim(), createdAt: Storage.nowISO(), updatedAt: Storage.nowISO() });
    lead.nextFollowUpDate = String(formData.nextFollowUpDate || lead.nextFollowUpDate || "").trim();
    lead.updatedAt = Storage.nowISO();
    Workflow.Activity.addActivity(db, { module: "Leads", action: "Follow-up logged", entityType: "lead", entityId: lead.id, entityLabel: lead.companyName, details: body });
    return { ok: true, message: "Lead follow-up saved." };
  }

  function buildClientRecord(formData, existing){
    return {
      id: existing?.id || Storage.uid("client"),
      companyName: String(formData.companyName || "").trim(),
      contactPerson: String(formData.contactPerson || "").trim(),
      email: String(formData.email || "").trim(),
      phone: String(formData.phone || "").trim(),
      website: String(formData.website || "").trim(),
      primaryServiceCategory: String(formData.primaryServiceCategory || "").trim(),
      billingModel: String(formData.billingModel || "").trim(),
      monthlyValue: Number(formData.monthlyValue || 0),
      contractRenewalDate: String(formData.contractRenewalDate || "").trim(),
      paymentStatusSummary: String(formData.paymentStatusSummary || "").trim(),
      accountManagerId: String(formData.accountManagerId || "").trim(),
      communicationPreference: String(formData.communicationPreference || "").trim(),
      clientHealthStatus: String(formData.clientHealthStatus || "Watch").trim(),
      originLeadId: existing?.originLeadId || String(formData.originLeadId || "").trim(),
      onboardingId: existing?.onboardingId || "",
      clientStatus: String(formData.clientStatus || "onboarding").trim(),
      internalNotesTimeline: existing?.internalNotesTimeline || [],
      notes: String(formData.notes || "").trim(),
      status: String(formData.clientStatus || "onboarding").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateClient(client){
    return [
      Workflow.Validation.required(client.companyName, "Company name"),
      Workflow.Validation.required(client.contactPerson, "Contact person"),
      Workflow.Validation.email(client.email, "Email"),
      Workflow.Validation.nonNegative(client.monthlyValue, "Monthly value")
    ].filter(Boolean)[0] || null;
  }

  function ensureOnboardingForClient(db, client){
    const existing = Workflow.Relations.getOnboardingByClient(db, client.id);
    if (existing) return existing.id;
    const onboardingId = Storage.uid("onboarding");
    db.onboarding.push({
      id: onboardingId,
      clientId: client.id,
      serviceType: client.primaryServiceCategory,
      packageType: "",
      engagementType: client.billingModel,
      monthlyFee: client.monthlyValue,
      contractSigned: false,
      kickoffDate: "",
      accountManagerId: client.accountManagerId,
      requiredAccesses: [{ id: Storage.uid("check"), label: "Core access checklist defined", done: false, required: true, note: "" }],
      brandAssetsChecklist: [{ id: Storage.uid("check"), label: "Brand asset request checklist defined", done: false, required: true, note: "" }],
      goals: "",
      targetKPIs: "",
      reportingFrequency: "",
      communicationPreference: client.communicationPreference,
      onboardingNotes: "",
      completionStatus: "pending",
      status: "pending",
      notes: "",
      createdAt: Storage.nowISO(),
      updatedAt: Storage.nowISO()
    });
    return onboardingId;
  }

  function getClientForm(db, modalState){
    const client = modalState.id ? Workflow.Relations.getClient(db, modalState.id) : null;
    const item = client || {
      companyName: "",
      contactPerson: "",
      email: "",
      phone: "",
      website: "",
      primaryServiceCategory: Catalog.services[0],
      billingModel: "Retainer",
      monthlyValue: 0,
      contractRenewalDate: "",
      paymentStatusSummary: "",
      accountManagerId: db.team[0]?.id || "",
      communicationPreference: "Email",
      clientHealthStatus: "Watch",
      clientStatus: "onboarding",
      notes: ""
    };
    return {
      title: client ? "Edit Client Account" : "Add Client Account",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Account Basics</div>
              <label class="field"><span class="field__label">Company Name</span><input class="input" name="companyName" value="${UI.esc(item.companyName)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Contact Person</span><input class="input" name="contactPerson" value="${UI.esc(item.contactPerson)}" /></label>
                <label class="field"><span class="field__label">Email</span><input class="input" name="email" value="${UI.esc(item.email)}" /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Phone</span><input class="input" name="phone" value="${UI.esc(item.phone)}" /></label>
                <label class="field"><span class="field__label">Website</span><input class="input" name="website" value="${UI.esc(item.website)}" /></label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Commercial Profile</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Primary Service</span><select class="select" name="primaryServiceCategory">${Catalog.services.map((option)=>`<option ${option === item.primaryServiceCategory ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Billing Model</span><select class="select" name="billingModel">${Catalog.billingModels.map((option)=>`<option ${option === item.billingModel ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Monthly Value</span><input class="input" type="number" min="0" name="monthlyValue" value="${UI.esc(item.monthlyValue)}" /></label>
                <label class="field"><span class="field__label">Contract Renewal</span><input class="input" type="date" name="contractRenewalDate" value="${UI.esc(item.contractRenewalDate)}" /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Account Manager</span><select class="select" name="accountManagerId"><option value="">Unassigned</option>${managerOptions(db, item.accountManagerId)}</select></label>
                <label class="field"><span class="field__label">Communication Preference</span><select class="select" name="communicationPreference">${Catalog.communicationPreferences.map((option)=>`<option ${option === item.communicationPreference ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Client Status</span><select class="select" name="clientStatus">${Catalog.clientStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.clientStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Health Status</span><select class="select" name="clientHealthStatus">${["Healthy", "Watch", "At Risk"].map((option)=>`<option ${option === item.clientHealthStatus ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Payment Status Summary</span><input class="input" name="paymentStatusSummary" value="${UI.esc(item.paymentStatusSummary)}" placeholder="Example: Retainer paid, next invoice due May 12" /></label>
            </div>
          </div>
          <label class="field"><span class="field__label">Internal Account Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Client</button>
      `
    };
  }

  function saveClient(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getClient(db, modalState.id) : null;
    const record = buildClientRecord(formData, existing);
    const error = validateClient(record);
    if (error) return { ok: false, error };
    record.onboardingId = existing?.onboardingId || ensureOnboardingForClient(db, record);
    if (existing){
      const onboardingComplete = Workflow.Rules.isOnboardingComplete(db, existing.id);
      if (!onboardingComplete && record.clientStatus === "active"){
        record.clientStatus = "onboarding";
        record.status = "onboarding";
      }
      db.clients = db.clients.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Clients", action: "Client updated", entityType: "client", entityId: record.id, entityLabel: record.companyName, details: `Client status is ${record.clientStatus}.` });
      return { ok: true, message: "Client updated." };
    }
    db.clients.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Clients", action: "Client created", entityType: "client", entityId: record.id, entityLabel: record.companyName, details: "Client account added into workspace." });
    return { ok: true, message: "Client added." };
  }

  function linesToChecklist(value){
    return String(value || "").split(/\r?\n/).map((line)=>line.trim()).filter(Boolean).map((line)=>{
      const done = /^\[(x|done)\]\s*/i.test(line);
      const label = line.replace(/^\[(x|done)\]\s*/i, "").trim();
      return { id: Storage.uid("check"), label, done, required: true, note: "" };
    }).filter((item)=>item.label);
  }

  function mergeChecklist(existing, nextLines){
    const fresh = linesToChecklist(nextLines);
    return (existing || [])
      .filter((item)=>fresh.some((freshItem)=>freshItem.label === item.label))
      .map((item)=>({ id: item.id, label: item.label, done: item.done, required: true, note: item.note || "" }))
      .concat(fresh.filter((freshItem)=>!(existing || []).some((item)=>item.label === freshItem.label)));
  }

  function checklistToLines(items){
    return (items || []).map((item)=>`${item.done ? "[x] " : ""}${item.label}`).join("\n");
  }

  function getOnboardingForm(db, modalState){
    const client = Workflow.Relations.getClient(db, modalState.clientId);
    const onboarding = Workflow.Relations.getOnboardingByClient(db, modalState.clientId) || {
      serviceType: client?.primaryServiceCategory || "",
      packageType: "",
      engagementType: client?.billingModel || "",
      monthlyFee: client?.monthlyValue || 0,
      contractSigned: false,
      kickoffDate: "",
      accountManagerId: client?.accountManagerId || "",
      requiredAccesses: [],
      brandAssetsChecklist: [],
      goals: "",
      targetKPIs: "",
      reportingFrequency: "",
      communicationPreference: client?.communicationPreference || "Email",
      onboardingNotes: "",
      completionStatus: "pending",
      notes: ""
    };
    return {
      title: `Onboarding • ${client ? client.companyName : "Client"}`,
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Commercial Setup</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Service Type</span><select class="select" name="serviceType">${Catalog.services.map((option)=>`<option ${option === onboarding.serviceType ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Package Type</span><input class="input" name="packageType" value="${UI.esc(onboarding.packageType)}" placeholder="Launch Sprint, Monthly Growth..." /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Engagement Type</span><select class="select" name="engagementType">${Catalog.billingModels.map((option)=>`<option ${option === onboarding.engagementType ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Monthly Fee / Project Value</span><input class="input" type="number" min="0" name="monthlyFee" value="${UI.esc(onboarding.monthlyFee)}" /></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Kickoff Date</span><input class="input" type="date" name="kickoffDate" value="${UI.esc(onboarding.kickoffDate)}" /></label>
                <label class="field">
                  <span class="field__label">Account Manager</span>
                  <select class="select" name="accountManagerId"><option value="">Unassigned</option>${managerOptions(db, onboarding.accountManagerId)}</select>
                </label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Completion Status</span><select class="select" name="completionStatus">${Catalog.onboardingStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === onboarding.completionStatus ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
                <label class="field">
                  <span class="field__label">Contract Signed</span>
                  <input type="checkbox" data-boolean name="contractSigned" ${onboarding.contractSigned ? "checked" : ""} />
                </label>
              </div>
            </div>
            <div class="form-section">
              <div class="form-section__title">Operational Readiness</div>
              <label class="field">
                <span class="field__label">Required Accesses</span>
                <textarea name="requiredAccesses">${UI.esc(checklistToLines(onboarding.requiredAccesses || []))}</textarea>
                <span class="field-help">Use one line per item. Prefix completed items with [x].</span>
              </label>
              <label class="field">
                <span class="field__label">Brand Assets Checklist</span>
                <textarea name="brandAssetsChecklist">${UI.esc(checklistToLines(onboarding.brandAssetsChecklist || []))}</textarea>
                <span class="field-help">Use one line per item. Prefix completed items with [x].</span>
              </label>
            </div>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Goals and Objectives</span><textarea name="goals">${UI.esc(onboarding.goals)}</textarea></label>
            <label class="field"><span class="field__label">Target KPIs</span><textarea name="targetKPIs">${UI.esc(onboarding.targetKPIs)}</textarea></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Reporting Frequency</span><input class="input" name="reportingFrequency" value="${UI.esc(onboarding.reportingFrequency)}" placeholder="Weekly, bi-weekly, monthly..." /></label>
            <label class="field"><span class="field__label">Communication Preference</span><select class="select" name="communicationPreference">${Catalog.communicationPreferences.map((option)=>`<option ${option === onboarding.communicationPreference ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          </div>
          <label class="field"><span class="field__label">Onboarding Notes</span><textarea name="onboardingNotes">${UI.esc(onboarding.onboardingNotes || onboarding.notes || "")}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Onboarding</button>
      `
    };
  }

  function saveOnboarding(db, formData, modalState){
    const client = Workflow.Relations.getClient(db, modalState.clientId);
    if (!client) return { ok: false, error: "Client not found." };
    const existing = Workflow.Relations.getOnboardingByClient(db, client.id);
    const record = {
      id: existing?.id || Storage.uid("onboarding"),
      clientId: client.id,
      serviceType: String(formData.serviceType || "").trim(),
      packageType: String(formData.packageType || "").trim(),
      engagementType: String(formData.engagementType || "").trim(),
      monthlyFee: Number(formData.monthlyFee || 0),
      contractSigned: Boolean(formData.contractSigned),
      kickoffDate: String(formData.kickoffDate || "").trim(),
      accountManagerId: String(formData.accountManagerId || "").trim(),
      requiredAccesses: mergeChecklist(existing?.requiredAccesses, formData.requiredAccesses),
      brandAssetsChecklist: mergeChecklist(existing?.brandAssetsChecklist, formData.brandAssetsChecklist),
      goals: String(formData.goals || "").trim(),
      targetKPIs: String(formData.targetKPIs || "").trim(),
      reportingFrequency: String(formData.reportingFrequency || "").trim(),
      communicationPreference: String(formData.communicationPreference || "").trim(),
      onboardingNotes: String(formData.onboardingNotes || "").trim(),
      completionStatus: String(formData.completionStatus || "pending").trim(),
      status: String(formData.completionStatus || "pending").trim(),
      notes: String(formData.onboardingNotes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
    const progress = Workflow.Progress.onboardingProgress(record);
    if (record.completionStatus === "completed" && !progress.isComplete){
      return { ok: false, error: "Onboarding cannot be marked completed while required checklist items are still open." };
    }
    if (existing){
      db.onboarding = db.onboarding.map((item)=>item.id === existing.id ? record : item);
    } else {
      db.onboarding.unshift(record);
    }
    client.onboardingId = record.id;
    client.clientStatus = progress.isComplete ? (client.clientStatus === "paused" ? "paused" : "active") : "onboarding";
    client.status = client.clientStatus;
    client.updatedAt = Storage.nowISO();
    Workflow.Activity.addActivity(db, { module: "Onboarding", action: "Onboarding updated", entityType: "onboarding", entityId: record.id, entityLabel: client.companyName, details: `Onboarding is ${record.completionStatus}.` });
    return { ok: true, message: "Onboarding updated." };
  }

  function convertLead(db, leadId){
    const lead = Workflow.Relations.getLead(db, leadId);
    const permission = Workflow.Rules.canConvertLead(db, lead);
    if (!permission.ok) return permission;
    const clientId = Storage.uid("client");
    const onboardingId = Storage.uid("onboarding");
    db.clients.unshift({
      id: clientId,
      companyName: lead.companyName,
      contactPerson: lead.contactPerson,
      email: lead.email,
      phone: lead.phone,
      website: "",
      primaryServiceCategory: lead.interestedService,
      billingModel: "Project",
      monthlyValue: 0,
      contractRenewalDate: "",
      paymentStatusSummary: "",
      accountManagerId: lead.assignedManagerId,
      communicationPreference: "Email",
      clientHealthStatus: "Watch",
      originLeadId: lead.id,
      onboardingId,
      clientStatus: "onboarding",
      internalNotesTimeline: [{ id: Storage.uid("note"), body: "Client created from converted lead.", authorId: lead.assignedManagerId || "", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO() }],
      status: "onboarding",
      notes: lead.notes || "",
      createdAt: Storage.nowISO(),
      updatedAt: Storage.nowISO()
    });
    db.onboarding.unshift({
      id: onboardingId,
      clientId,
      serviceType: lead.interestedService,
      packageType: "",
      engagementType: "Project",
      monthlyFee: 0,
      contractSigned: false,
      kickoffDate: "",
      accountManagerId: lead.assignedManagerId || "",
      requiredAccesses: [{ id: Storage.uid("check"), label: "Gather platform access list", done: false, required: true, note: "" }],
      brandAssetsChecklist: [{ id: Storage.uid("check"), label: "Receive brand asset pack", done: false, required: true, note: "" }],
      goals: "",
      targetKPIs: "",
      reportingFrequency: "",
      communicationPreference: "Email",
      onboardingNotes: "Created automatically during lead conversion.",
      completionStatus: "pending",
      status: "pending",
      notes: "Lead converted. Finish onboarding before launching campaigns.",
      createdAt: Storage.nowISO(),
      updatedAt: Storage.nowISO()
    });
    lead.convertedClientId = clientId;
    lead.stage = "won";
    lead.status = "won";
    lead.updatedAt = Storage.nowISO();
    Workflow.Activity.addActivity(db, { module: "Leads", action: "Lead converted", entityType: "client", entityId: clientId, entityLabel: lead.companyName, details: "Lead converted into a client account and onboarding record." });
    return { ok: true, clientId, message: "Lead converted into client." };
  }

  function deleteLead(db, leadId){
    const lead = Workflow.Relations.getLead(db, leadId);
    if (!lead) return { ok: false, error: "Lead not found." };
    if (lead.convertedClientId){
      return { ok: false, error: "Converted leads stay in the history and cannot be deleted." };
    }
    db.leads = db.leads.filter((item)=>item.id !== leadId);
    Workflow.Activity.addActivity(db, { module: "Leads", action: "Lead deleted", entityType: "lead", entityId: leadId, entityLabel: lead.companyName, details: "Lead removed from pipeline." });
    return { ok: true, message: "Lead deleted." };
  }

  function deleteClient(db, clientId){
    const linkedCampaigns = Workflow.Relations.listClientCampaigns(db, clientId).length;
    const linkedEvents = Workflow.Relations.listClientEvents(db, clientId).length;
    const linkedInvoices = Workflow.Relations.listClientInvoices(db, clientId).length;
    if (linkedCampaigns || linkedEvents || linkedInvoices){
      return { ok: false, error: "Client cannot be deleted while campaigns, events, or invoices are still linked." };
    }
    const client = Workflow.Relations.getClient(db, clientId);
    db.clients = db.clients.filter((item)=>item.id !== clientId);
    db.onboarding = db.onboarding.filter((item)=>item.clientId !== clientId);
    Workflow.Activity.addActivity(db, { module: "Clients", action: "Client deleted", entityType: "client", entityId: clientId, entityLabel: client?.companyName || "", details: "Client removed from workspace." });
    return { ok: true, message: "Client deleted." };
  }

  function renderPipelineCards(db){
    return `<div class="metrics-grid">${stageDistribution(db).map((item)=>`
      <div class="metric-card">
        <div class="metric-card__label">${UI.esc(UI.labelize(item.stage))}</div>
        <div class="metric-card__value tabular">${item.count}</div>
        <div class="metric-card__note">Pipeline stage count</div>
      </div>
    `).join("")}</div>`;
  }

  function renderLeadsView(db, viewState){
    const filters = viewState.filters.leads || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const stage = String(filters.stage || "");
    const overdueOnly = Boolean(filters.overdueOnly);
    const managerId = String(filters.managerId || "");
    const rows = db.leads.filter((lead)=>{
      if (stage && lead.stage !== stage) return false;
      if (managerId && lead.assignedManagerId !== managerId) return false;
      if (overdueOnly){
        const days = UI.daysUntil(lead.nextFollowUpDate);
        if (days === null || days >= 0) return false;
      }
      if (!query) return true;
      return `${lead.leadName} ${lead.companyName} ${lead.contactPerson} ${lead.email} ${lead.interestedService} ${lead.nextAction} ${lead.proposalState} ${lead.meetingStatus}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.nextFollowUpDate || "").localeCompare(b.nextFollowUpDate || ""));
    const overdue = Workflow.Metrics.overdueFollowUps(db).length;
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Leads Pipeline</h2>
            <p>Track inquiries, enforce stage movement, and convert won deals into client accounts with onboarding attached.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--primary" type="button" data-action="open-form" data-form="lead">Add Lead</button>
          </div>
        </div>
        ${renderPipelineCards(db)}
        <div class="notice-strip ${overdue ? "notice-strip--warning" : ""}"><strong>${overdue}</strong> overdue follow-up${overdue === 1 ? "" : "s"} require action.</div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="leads" placeholder="Search pipeline..." />
              <select class="select select--sm" data-change-filter="stage" data-filter-view="leads">
                <option value="">All stages</option>
                ${Catalog.leadStages.map((option)=>`<option value="${UI.esc(option)}" ${option === stage ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}
              </select>
              <select class="select select--sm" data-change-filter="managerId" data-filter-view="leads">
                <option value="">All managers</option>
                ${managerOptions(db, managerId)}
              </select>
              <label class="chip"><input type="checkbox" data-boolean-filter="overdueOnly" data-filter-view="leads" ${overdueOnly ? "checked" : ""} />Overdue follow-ups only</label>
            </div>
            <div class="filters-bar__right small muted">${rows.length} lead${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `
            <div class="responsive-list">
              <table class="data-table">
                <thead><tr><th>Lead</th><th>Intake Context</th><th>Owner</th><th>Next Action</th><th>Probability</th><th>Stage</th><th></th></tr></thead>
                <tbody>
                  ${rows.map((lead)=>{
                    const days = UI.daysUntil(lead.nextFollowUpDate);
                    const intelligence = Workflow.Metrics.leadPipelineIntelligence(lead);
                    const nextAction = days === null ? "No follow-up date" : days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Due today" : `In ${days}d`;
                    return `
                      <tr>
                        <td><div class="data-table__title">${UI.esc(lead.companyName)}</div><div class="data-table__sub">${UI.esc(lead.leadName)} • ${UI.esc(lead.contactPerson)}</div></td>
                        <td><div>${UI.esc(lead.interestedService || "—")}</div><div class="data-table__sub">${UI.esc(lead.source || "—")} • ${UI.esc(UI.labelize(lead.proposalState || "not started"))}</div></td>
                        <td><div>${UI.esc(Workflow.Relations.teamName(db, lead.assignedManagerId))}</div><div class="data-table__sub">${UI.esc(UI.labelize(lead.meetingStatus || "not booked"))}</div></td>
                        <td><div>${UI.esc(lead.nextAction || "No next action set")}</div><div class="data-table__sub">${UI.esc(UI.fmtDate(lead.nextFollowUpDate))} • ${UI.esc(intelligence.warnings[0] || nextAction)}</div></td>
                        <td class="tabular">${lead.probability}%</td>
                        <td><div>${UI.badge(UI.labelize(lead.stage))}</div><div class="data-table__sub">${UI.esc(intelligence.warnings[0] || "No intake warnings")}</div></td>
                        <td><div class="table-actions">
                          <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="lead" data-id="${UI.esc(lead.id)}">Open Lead</button>
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="lead" data-id="${UI.esc(lead.id)}">Edit</button>
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="lead-note" data-id="${UI.esc(lead.id)}">Follow Up</button>
                          <button class="btn btn--sm ${lead.stage === "won" && !lead.convertedClientId ? "btn--secondary" : ""}" type="button" data-action="convert-lead" data-id="${UI.esc(lead.id)}" ${lead.stage === "won" && !lead.convertedClientId ? "" : "disabled"}>Convert to Client</button>
                          <button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="lead" data-id="${UI.esc(lead.id)}">Delete</button>
                        </div></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          ` : UI.emptyState({ eyebrow: "Leads", title: "No leads match these filters", text: "Add a new lead or widen the current filter scope to inspect the pipeline." })}
        </div>
      </div>
    `;
  }

  function renderOnboardingView(db, viewState){
    const filters = viewState.filters.onboarding || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const managerId = String(filters.managerId || "");
    const rows = db.onboarding.filter((item)=>{
      const client = Workflow.Relations.getClient(db, item.clientId);
      if (status && item.completionStatus !== status) return false;
      if (managerId && item.accountManagerId !== managerId) return false;
      if (!query) return true;
      return `${client?.companyName || ""} ${item.serviceType} ${item.goals} ${item.targetKPIs} ${item.onboardingNotes}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.kickoffDate || "").localeCompare(b.kickoffDate || ""));
    const completed = db.onboarding.filter((item)=>item.completionStatus === "completed").length;
    const blocked = db.onboarding.filter((item)=>Workflow.Progress.onboardingMissingItems(item).length).length;
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Onboarding Gate</h2>
            <p>Client activation stays visible here so managers can see missing access, asset, goals, and reporting setup before launch work begins.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="onboarding">Apply Onboarding Template</button>
          </div>
        </div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Pending Activation</div><div class="metric-card__value tabular">${db.onboarding.filter((item)=>item.completionStatus !== "completed").length}</div><div class="metric-card__note">These clients still have onboarding work open.</div></div>
          <div class="metric-card"><div class="metric-card__label">Completed</div><div class="metric-card__value tabular">${completed}</div><div class="metric-card__note">Ready for active delivery workflows.</div></div>
          <div class="metric-card"><div class="metric-card__label">Visible Gaps</div><div class="metric-card__value tabular">${blocked}</div><div class="metric-card__note">Missing required accesses, assets, or KPI setup.</div></div>
          <div class="metric-card"><div class="metric-card__label">Kickoffs Scheduled</div><div class="metric-card__value tabular">${db.onboarding.filter((item)=>item.kickoffDate).length}</div><div class="metric-card__note">Kickoff dates recorded in the workspace.</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="onboarding" placeholder="Search onboarding..." />
              <select class="select select--sm" data-change-filter="status" data-filter-view="onboarding">
                <option value="">All statuses</option>
                ${Catalog.onboardingStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}
              </select>
              <select class="select select--sm" data-change-filter="managerId" data-filter-view="onboarding">
                <option value="">All owners</option>
                ${managerOptions(db, managerId)}
              </select>
            </div>
            <div class="filters-bar__right small muted">${rows.length} onboarding record${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `
            <div class="responsive-list">
              <table class="data-table">
                <thead><tr><th>Client</th><th>Owner</th><th>Progress</th><th>Missing Critical Items</th><th>Status</th><th></th></tr></thead>
                <tbody>
                  ${rows.map((item)=>{
                    const client = Workflow.Relations.getClient(db, item.clientId);
                    const progress = Workflow.Progress.onboardingProgress(item);
                    const missing = Workflow.Progress.onboardingMissingItems(item);
                    return `
                      <tr>
                        <td><div class="data-table__title">${UI.esc(client?.companyName || "Client")}</div><div class="data-table__sub">${UI.esc(item.serviceType || "No service set")} • Kickoff ${UI.esc(UI.fmtDate(item.kickoffDate))}</div></td>
                        <td><div>${UI.esc(Workflow.Relations.teamName(db, item.accountManagerId))}</div><div class="data-table__sub">${UI.esc(item.reportingFrequency || "Reporting frequency not set")}</div></td>
                        <td><div>${progress.percent}%</div><div class="data-table__sub">${progress.done}/${progress.total} checklist items complete</div></td>
                        <td><div>${UI.esc(missing[0]?.label || "No critical items missing")}</div><div class="data-table__sub">${UI.esc(missing[1]?.label || (missing.length ? `${missing.length} total gaps` : "Activation gate is clear"))}</div></td>
                        <td>${UI.badge(UI.labelize(item.completionStatus))}</td>
                        <td><div class="table-actions">
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="onboarding" data-client-id="${UI.esc(item.clientId)}">Continue Onboarding</button>
                          <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="client" data-id="${UI.esc(item.clientId)}">Open Account</button>
                        </div></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          ` : UI.emptyState({
            eyebrow: "Onboarding",
            title: "No onboarding records yet",
            text: "Convert a lead or create a client to start the activation checklist for accesses, assets, goals, and reporting setup."
          })}
        </div>
      </div>
    `;
  }

  function renderClientDetail(db, clientId){
    const client = Workflow.Relations.getClient(db, clientId);
    const onboarding = Workflow.Relations.getOnboardingByClient(db, clientId);
    const campaigns = Workflow.Relations.listClientCampaigns(db, clientId);
    const deliverables = Workflow.Relations.listClientDeliverables(db, clientId);
    const approvals = Workflow.Relations.listClientApprovals(db, clientId);
    const invoices = Workflow.Relations.listClientInvoices(db, clientId);
    const events = Workflow.Relations.listClientEvents(db, clientId);
    const tasks = Workflow.Relations.listClientTasks(db, clientId);
    const briefs = db.briefs.filter((brief)=>brief.clientId === clientId);
    const expenses = db.expenses.filter((expense)=>expense.clientId === clientId);
    const recentActivity = db.activity.filter((item)=>item.entityId === clientId || item.details.includes(client.companyName)).slice(0, 6);
    const progress = Workflow.Progress.onboardingProgress(onboarding);
    const operating = Workflow.OperatingState.clientOperatingState(db, client);
    const missing = Workflow.Progress.onboardingMissingItems(onboarding);
    const outstanding = invoices.reduce((sum, invoice)=>sum + Math.max(0, Number(invoice.amount || 0) - Number(invoice.paidAmount || 0)), 0);
    const spend = expenses.reduce((sum, expense)=>sum + Number(expense.amount || 0), 0);
    return {
      title: client.companyName,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Account Status</div><div class="detail-card__value">${UI.esc(UI.labelize(client.clientStatus))}</div><div class="detail-card__note">${UI.esc(client.paymentStatusSummary || "No payment summary added yet.")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Onboarding Progress</div><div class="detail-card__value">${progress.percent}%</div><div class="detail-card__note">${progress.done}/${progress.total} readiness items complete.</div></div>
            <div class="detail-card"><div class="detail-card__label">Open Work</div><div class="detail-card__value">${campaigns.length} campaigns</div><div class="detail-card__note">${tasks.filter((item)=>item.status !== "done").length} tasks • ${deliverables.filter((item)=>!["approved", "delivered", "archived"].includes(item.status)).length} deliverables still open.</div></div>
            <div class="detail-card"><div class="detail-card__label">Approvals / Finance</div><div class="detail-card__value">${approvals.filter((item)=>!["approved", "rejected"].includes(item.status)).length} waiting</div><div class="detail-card__note">${invoices.filter((item)=>item.status === "overdue").length} overdue invoices • ${UI.fmtMoney(outstanding, db.settings.currency)} outstanding • Spend ${UI.fmtMoney(spend, db.settings.currency)}</div></div>
          </div>
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Operating State</div>
                <div class="section-head__meta">This account behaves like a control surface, not just a profile.</div>
              </div>
              ${UI.badge(operating.blocked ? "Client Not Ready" : "Operational", operating.blocked ? "danger" : "success")}
            </div>
            <div class="detail-grid">
              <div class="detail-card"><div class="detail-card__label">Current Gate</div><div class="detail-card__value">${UI.esc(operating.stage || UI.labelize(client.clientStatus))}</div><div class="detail-card__note">${UI.esc(operating.blockingReason || "No active client gate.")}</div></div>
              <div class="detail-card"><div class="detail-card__label">Next Required Step</div><div class="detail-card__value">${UI.esc(operating.nextAction || "Review account state")}</div><div class="detail-card__note">Owner: ${UI.esc(Workflow.Relations.teamName(db, operating.ownerId || client.accountManagerId))}</div></div>
            </div>
            <div class="table-actions">
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="onboarding" data-client-id="${UI.esc(client.id)}">Continue Onboarding</button>
              <button class="btn btn--sm" type="button" data-action="go-view" data-view="finance">Review Payment Risk</button>
              <button class="btn btn--sm" type="button" data-action="go-view" data-view="campaigns">View Campaign Dependencies</button>
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="onboarding" data-client-id="${UI.esc(client.id)}">Apply Onboarding Template</button>
            </div>
          </div>
          <div class="split-card">
            <div class="view-stack">
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Onboarding Gate</div><div class="section-head__meta">Campaign launch stays blocked until required onboarding items are complete.</div></div></div>${onboarding ? UI.renderChecklist([...(onboarding.requiredAccesses || []), ...(onboarding.brandAssetsChecklist || [])]) : `<div class="small muted">No onboarding record found.</div>`}${missing.length ? `<div class="table-actions" style="margin-top:12px;"><button class="btn btn--sm" type="button" data-action="open-form" data-form="task" data-client-id="${UI.esc(client.id)}">Create Task From Gap</button></div>` : ""}</div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Briefs</div><div class="section-head__meta">Execution should stay anchored to a brief.</div></div><button class="btn btn--sm" type="button" data-action="open-form" data-form="brief" data-client-id="${UI.esc(client.id)}">Create Client Brief</button></div><div class="list-card">${briefs.length ? briefs.map((brief)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(brief.title)}</div><div class="list-card__item-meta">${UI.esc(brief.objective || "Objective missing")} • ${UI.esc(brief.keyMessage || "Key message missing")}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="brief" data-id="${UI.esc(brief.id)}">Review Brief</button></div></div>`).join("") : `<div class="small muted">No briefs linked to this client yet.</div>`}</div></div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Campaigns</div><div class="section-head__meta">Operational work connected to this client.</div></div></div><div class="list-card">${campaigns.length ? campaigns.map((campaign)=>{const state = Workflow.OperatingState.campaignOperatingState(db, campaign);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(campaign.campaignName)}</div><div class="list-card__item-meta">${UI.esc(state.nextAction || campaign.objective || "No objective recorded.")} • ${UI.esc(campaign.briefId ? Workflow.Relations.briefTitle(db, campaign.briefId) : "No brief linked")}</div></div><div class="table-actions">${UI.badge(state.blocked ? "Blocked" : UI.labelize(campaign.status), state.blocked ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="campaign" data-id="${UI.esc(campaign.id)}">${state.blocked ? "Resolve Gate" : "Review Campaign"}</button></div></div>`;}).join("") : `<div class="small muted">No campaigns yet.</div>`}</div></div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Tasks & Deliverables</div><div class="section-head__meta">Execution chain visibility for production, review, and completion.</div></div><button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="task" data-client-id="${UI.esc(client.id)}">Apply Task Template</button></div><div class="list-card">${tasks.length ? tasks.slice(0,4).map((task)=>{const state = Workflow.OperatingState.taskOperatingState(db, task);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(task.title)}</div><div class="list-card__item-meta">${UI.esc(state.nextAction || task.statusSummary || "Execution task")} • ${UI.esc(task.deliverableId ? Workflow.Relations.deliverableTitle(db, task.deliverableId) : task.campaignId ? Workflow.Relations.campaignName(db, task.campaignId) : task.eventId ? Workflow.Relations.eventName(db, task.eventId) : "Client-linked task")}</div></div><div class="table-actions">${UI.badge(state.blocked ? "Blocked" : UI.labelize(task.status), state.blocked ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="task" data-id="${UI.esc(task.id)}">${state.blocked ? "Resolve Blocker" : "Review Task"}</button></div></div>`;}).join("") : `<div class="small muted">No tasks linked to this client yet.</div>`}${deliverables.length ? deliverables.slice(0,4).map((deliverable)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(deliverable.title)}</div><div class="list-card__item-meta">v${deliverable.version} • ${UI.esc(deliverable.reviewStatus || "No review state")} • ${UI.esc(deliverable.campaignId ? Workflow.Relations.campaignName(db, deliverable.campaignId) : deliverable.eventId ? Workflow.Relations.eventName(db, deliverable.eventId) : "Client-linked")}</div></div><div class="table-actions">${UI.badge(UI.labelize(deliverable.status), ["changes requested"].includes(deliverable.status) ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="go-view" data-view="deliverables">Review Deliverables</button></div></div>`).join("") : `<div class="small muted">No deliverables in progress for this client yet.</div>`}</div></div>
            </div>
            <div class="view-stack">
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Finance Snapshot</div><div class="section-head__meta">Real figures from stored invoice and expense values.</div></div><button class="btn btn--sm" type="button" data-action="go-view" data-view="finance">Open Finance</button></div><div class="list-card">${invoices.length ? invoices.map((invoice)=>{const state = Workflow.OperatingState.invoiceOperatingState(invoice);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(invoice.invoiceNumber || "Invoice")}</div><div class="list-card__item-meta">Due ${UI.esc(UI.fmtDate(invoice.dueDate))} • ${UI.esc(state.nextAction)}</div></div><div class="table-actions">${UI.badge(UI.labelize(invoice.status), state.blocked ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="invoice" data-id="${UI.esc(invoice.id)}">${invoice.status === "overdue" ? "Follow Up Payment" : "Review Invoice"}</button></div></div>`;}).join("") : `<div class="small muted">No invoices yet.</div>`}</div></div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Internal Notes</div><div class="section-head__meta">Timeline of account updates.</div></div></div>${UI.renderTimeline(client.internalNotesTimeline, "No account notes yet.")}</div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Events</div><div class="section-head__meta">Event management work tied to this client.</div></div><button class="btn btn--sm" type="button" data-action="open-form" data-form="event" data-client-id="${UI.esc(client.id)}">Plan Event</button></div><div class="list-card">${events.length ? events.map((event)=>{const state = Workflow.OperatingState.eventOperatingState(db, event);return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(event.eventName)}</div><div class="list-card__item-meta">${UI.esc(state.nextAction)} • ${UI.esc(UI.fmtDate(event.eventDate))}</div></div><div class="table-actions">${UI.badge(state.blocked ? "Blocked" : UI.labelize(event.status), state.blocked ? "danger" : undefined)}<button class="btn btn--sm" type="button" data-action="open-detail" data-detail="event" data-id="${UI.esc(event.id)}">${state.blocked ? "Continue Planning" : "Open Event Plan"}</button></div></div>`;}).join("") : `<div class="small muted">No events for this client yet.</div>`}</div></div>
              <div class="section-card"><div class="section-head"><div><div class="section-head__title">Recent Activity</div><div class="section-head__meta">Operational history linked to this client context.</div></div></div>${recentActivity.length ? `<div class="list-card">${recentActivity.map((entry)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(entry.action)}</div><div class="list-card__item-meta">${UI.esc(entry.module)} • ${UI.esc(UI.fmtDateTime(entry.timestamp))} • ${UI.esc(entry.details)}</div></div></div>`).join("")}</div>` : `<div class="small muted">No recent client-linked activity yet.</div>`}</div>
            </div>
          </div>
          ${Brain.renderEntityPanel(db, { scope: "client", entityType: "client", entityId: client.id })}
        </div>
      `
    };
  }

  function renderClientsView(db, viewState){
    const filters = viewState.filters.clients || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const managerId = String(filters.managerId || "");
    const rows = db.clients.filter((client)=>{
      if (status && client.clientStatus !== status) return false;
      if (managerId && client.accountManagerId !== managerId) return false;
      if (!query) return true;
      return `${client.companyName} ${client.contactPerson} ${client.email} ${client.primaryServiceCategory} ${client.notes}`.toLowerCase().includes(query);
    }).sort((a, b)=>a.companyName.localeCompare(b.companyName));
    const activeCount = db.clients.filter((client)=>client.clientStatus === "active").length;
    const onboardingPending = db.clients.filter((client)=>client.clientStatus === "onboarding").length;
    const monthlyValue = db.clients.reduce((sum, client)=>sum + Number(client.monthlyValue || 0), 0);
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Clients & Accounts</h2>
            <p>Account command center for onboarding, campaigns, approvals, events, finance, and internal notes.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--primary" type="button" data-action="open-form" data-form="client">Add Client</button>
          </div>
        </div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Active Clients</div><div class="metric-card__value tabular">${activeCount}</div><div class="metric-card__note">Fully onboarded and operational.</div></div>
          <div class="metric-card"><div class="metric-card__label">Onboarding Pending</div><div class="metric-card__value tabular">${onboardingPending}</div><div class="metric-card__note">Launch stays blocked for incomplete onboarding.</div></div>
          <div class="metric-card"><div class="metric-card__label">Monthly Value</div><div class="metric-card__value tabular">${UI.fmtMoney(monthlyValue, db.settings.currency)}</div><div class="metric-card__note">From stored client account values only.</div></div>
          <div class="metric-card"><div class="metric-card__label">At Risk</div><div class="metric-card__value tabular">${db.clients.filter((client)=>client.clientHealthStatus === "At Risk").length}</div><div class="metric-card__note">Use client detail view for context and next steps.</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar">
            <div class="filters-bar__left">
              <input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="clients" placeholder="Search clients..." />
              <select class="select select--sm" data-change-filter="status" data-filter-view="clients"><option value="">All statuses</option>${Catalog.clientStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select>
              <select class="select select--sm" data-change-filter="managerId" data-filter-view="clients"><option value="">All managers</option>${managerOptions(db, managerId)}</select>
            </div>
            <div class="filters-bar__right small muted">${rows.length} client${rows.length === 1 ? "" : "s"}</div>
          </div>
          ${rows.length ? `
            <div class="responsive-list">
              <table class="data-table">
                <thead><tr><th>Client</th><th>Commercial</th><th>Onboarding</th><th>Open Work</th><th>Health</th><th></th></tr></thead>
                <tbody>
                  ${rows.map((client)=>{
                    const onboarding = Workflow.Relations.getOnboardingByClient(db, client.id);
                    const progress = Workflow.Progress.onboardingProgress(onboarding);
                    const campaignCount = Workflow.Relations.listClientCampaigns(db, client.id).length;
                    const deliverableCount = Workflow.Relations.listClientDeliverables(db, client.id).filter((item)=>!["approved", "delivered", "archived"].includes(item.status)).length;
                    const approvalCount = Workflow.Relations.listClientApprovals(db, client.id).filter((item)=>!["approved", "rejected"].includes(item.status)).length;
                    const overdueInvoices = Workflow.Relations.listClientInvoices(db, client.id).filter((invoice)=>invoice.status === "overdue").length;
                    return `
                      <tr>
                        <td><div class="data-table__title">${UI.esc(client.companyName)}</div><div class="data-table__sub">${UI.esc(client.contactPerson)} • ${UI.esc(client.email || "No email recorded")}</div></td>
                        <td><div>${UI.esc(client.primaryServiceCategory || "—")}</div><div class="data-table__sub">${UI.esc(client.billingModel || "No billing model")} • ${UI.fmtMoney(client.monthlyValue, db.settings.currency)}</div></td>
                        <td><div>${UI.badge(UI.labelize(client.clientStatus))}</div><div class="data-table__sub">${progress.percent}% complete</div></td>
                        <td><div>${campaignCount} campaigns</div><div class="data-table__sub">${deliverableCount} deliverables • ${approvalCount} approvals • ${overdueInvoices} overdue invoices</div></td>
                        <td>${UI.badge(client.clientHealthStatus, client.clientHealthStatus === "Healthy" ? "success" : client.clientHealthStatus === "At Risk" ? "danger" : "warning")}</td>
                        <td><div class="table-actions">
                          <button class="btn btn--sm" type="button" data-action="open-detail" data-detail="client" data-id="${UI.esc(client.id)}">Open Account</button>
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="onboarding" data-client-id="${UI.esc(client.id)}">Continue Onboarding</button>
                          <button class="btn btn--sm" type="button" data-action="open-form" data-form="client" data-id="${UI.esc(client.id)}">Edit</button>
                          <button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="client" data-id="${UI.esc(client.id)}">Delete</button>
                        </div></td>
                      </tr>
                    `;
                  }).join("")}
                </tbody>
              </table>
            </div>
          ` : UI.emptyState({ eyebrow: "Clients", title: "No client accounts yet", text: "Convert won leads or create direct clients to start onboarding, campaigns, finance, and event tracking." })}
        </div>
      </div>
    `;
  }

  function renderLeadDetail(db, leadId){
    const lead = Workflow.Relations.getLead(db, leadId);
    const intelligence = Workflow.Metrics.leadPipelineIntelligence(lead);
    return {
      title: lead.companyName,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Stage</div><div class="detail-card__value">${UI.esc(UI.labelize(lead.stage))}</div><div class="detail-card__note">${lead.probability}% close probability</div></div>
            <div class="detail-card"><div class="detail-card__label">Assigned Manager</div><div class="detail-card__value">${UI.esc(Workflow.Relations.teamName(db, lead.assignedManagerId))}</div><div class="detail-card__note">${UI.esc(lead.interestedService || "No service selected")} • ${UI.esc(UI.labelize(lead.meetingStatus || "not booked"))}</div></div>
            <div class="detail-card"><div class="detail-card__label">Budget Range</div><div class="detail-card__value">${UI.esc(lead.estimatedBudgetRange || "Not set")}</div><div class="detail-card__note">${UI.esc(lead.urgency)} urgency</div></div>
            <div class="detail-card"><div class="detail-card__label">Next Follow-up</div><div class="detail-card__value">${UI.esc(UI.fmtDate(lead.nextFollowUpDate))}</div><div class="detail-card__note">${UI.esc(lead.nextAction || "No next action recorded")} • ${UI.esc(UI.labelize(lead.proposalState || "not started"))}</div></div>
          </div>
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Next Action</div>
                <div class="section-head__meta">Visible intake guidance keeps pipeline work moving.</div>
              </div>
              ${UI.badge(intelligence.warnings.length ? "Needs Attention" : "On Track", intelligence.warnings.length ? "warning" : "success")}
            </div>
            <div class="detail-grid">
              <div class="detail-card"><div class="detail-card__label">Required Step</div><div class="detail-card__value">${UI.esc(lead.nextAction || "Schedule follow-up")}</div><div class="detail-card__note">Owner: ${UI.esc(Workflow.Relations.teamName(db, lead.assignedManagerId))}</div></div>
              <div class="detail-card"><div class="detail-card__label">Active Risk</div><div class="detail-card__value">${UI.esc(intelligence.warnings[0] || "No active pipeline warning")}</div><div class="detail-card__note">${UI.esc(lead.contactPerson)} • ${UI.esc(lead.email || lead.phone || "No direct contact recorded")}</div></div>
            </div>
            <div class="table-actions">
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="lead-note" data-id="${UI.esc(lead.id)}">Follow Up Lead</button>
              ${lead.stage === "won" && !lead.convertedClientId ? `<button class="btn btn--sm" type="button" data-action="convert-lead" data-id="${UI.esc(lead.id)}">Convert to Client</button>` : ""}
            </div>
          </div>
          <div class="section-card"><div class="section-head"><div><div class="section-head__title">Notes History</div><div class="section-head__meta">Lead history remains visible after conversion.</div></div></div>${UI.renderTimeline(lead.notesHistory, "No lead notes yet.")}</div>
          ${Brain.renderEntityPanel(db, { scope: "lead", entityType: "lead", entityId: lead.id })}
        </div>
      `
    };
  }

  window.MAM_Clients = {
    renderLeadsView,
    renderClientsView,
    getLeadForm,
    getLeadNoteForm,
    saveLead,
    addLeadNote,
    getClientForm,
    saveClient,
    getOnboardingForm,
    saveOnboarding,
    convertLead,
    deleteLead,
    deleteClient,
    renderOnboardingView,
    renderClientDetail,
    renderLeadDetail
  };
})();
