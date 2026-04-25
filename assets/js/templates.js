/* templates.js - shared catalogs and sample workspace generator */
(function(){
  function isoOffset(days, hour){
    const base = new Date();
    base.setHours(hour ?? 10, 0, 0, 0);
    base.setDate(base.getDate() + Number(days || 0));
    return base.toISOString();
  }

  function dayOffset(days){
    return isoOffset(days).slice(0, 10);
  }

  function note(id, body, authorId, days){
    return {
      id,
      body,
      authorId,
      createdAt: isoOffset(days, 11),
      updatedAt: isoOffset(days, 11)
    };
  }

  function checklistItem(id, label, done, required, noteText){
    return {
      id,
      label,
      done: Boolean(done),
      required: required !== false,
      note: noteText || ""
    };
  }

  const CATALOG = {
    currencies: ["USD", "EUR", "GBP", "AED", "SAR", "LBP"],
    services: [
      "Social Media Management",
      "Paid Media",
      "Brand Strategy",
      "Content Production",
      "Performance Marketing",
      "Email Marketing",
      "Event Management",
      "PR Support",
      "Creative Retainer"
    ],
    leadSources: ["Referral", "Website", "Instagram", "LinkedIn", "Cold Outreach", "Event Inquiry", "Partner"],
    budgetRanges: ["Under 2,000", "2,000 - 5,000", "5,000 - 10,000", "10,000 - 25,000", "25,000+"],
    urgencies: ["Low", "Normal", "High", "Critical"],
    leadMeetingStatuses: ["not booked", "booked", "completed"],
    proposalStates: ["not started", "drafting", "sent", "under review", "accepted", "declined"],
    leadStages: ["new", "contacted", "meeting booked", "proposal sent", "negotiation", "won", "lost"],
    clientStatuses: ["onboarding", "active", "at risk", "paused", "closed"],
    onboardingStatuses: ["pending", "in progress", "completed"],
    billingModels: ["Retainer", "Project", "Event", "Hybrid"],
    communicationPreferences: ["Email", "WhatsApp", "Weekly Call", "Slack", "Shared Workspace"],
    briefTypes: ["campaign", "event", "brand", "content", "ad", "landing page", "social", "proposal"],
    briefStatuses: ["draft", "internal review", "client review", "approved", "active", "archived"],
    campaignStatuses: ["draft", "planning", "production", "awaiting approval", "approved", "scheduled", "running", "paused", "completed", "archived"],
    priorities: ["Low", "Normal", "High", "Critical"],
    deliverableTypes: ["Ad Creative", "Social Post", "Video", "Copy", "Report", "Landing Page", "Email Campaign", "Brand Asset", "Event Asset", "Presentation", "Print Item"],
    deliverableStatuses: ["draft", "in progress", "internal review", "client review", "changes requested", "approved", "delivered", "archived"],
    approvalStatuses: ["pending internal review", "pending client review", "changes requested", "approved", "rejected"],
    approvalTypes: ["internal", "client"],
    taskTypes: ["Operational", "Creative", "Review", "Client Follow-up", "Finance", "Event Coordination", "Reporting"],
    taskStatuses: ["todo", "in progress", "waiting review", "blocked", "done"],
    assetTypes: ["Image", "Video", "Document", "Reference", "Deck", "Brand File", "Venue Material"],
    assetStatuses: ["draft", "ready for review", "approved", "rejected", "archived"],
    eventTypes: ["Launch Event", "Conference", "Exhibition Booth", "Brand Activation", "Private Event", "Trade Show"],
    eventStatuses: ["inquiry", "planning", "vendor coordination", "creative production", "awaiting approval", "ready", "live", "completed", "archived"],
    invoiceStatuses: ["draft", "sent", "paid", "overdue", "cancelled"],
    expenseTypes: ["Media Spend", "Vendor", "Production", "Travel", "Printing", "Venue", "Other"],
    availabilityStatuses: ["Available", "Focused", "Busy", "Out of Office"],
    teamRoles: ["Account Manager", "Strategist", "Designer", "Video Editor", "Media Buyer", "Copywriter", "Reviewer", "Event Coordinator", "Finance Lead"],
    departments: ["Accounts", "Strategy", "Creative", "Media", "Events", "Finance", "Operations"],
    plannerPlatforms: ["Instagram", "Facebook", "TikTok", "LinkedIn", "Google Ads", "Email", "Website"],
    plannerStatuses: ["planned", "ready", "published", "archived"],
    prContactStatuses: ["active", "paused", "archived"],
    prPitchStatuses: ["draft", "pitched", "follow-up due", "responded", "won", "lost"],
    prCoverageStatuses: ["not secured", "pending", "secured", "published"]
  };

  const TEMPLATE_KIND_META = {
    campaign: { label: "Campaign Template", collectionKey: "campaignTemplates" },
    onboarding: { label: "Onboarding Template", collectionKey: "onboardingTemplates" },
    event: { label: "Event Template", collectionKey: "eventTemplates" },
    task: { label: "Task Template", collectionKey: "taskTemplates" }
  };

  function splitLines(value){
    return String(value || "")
      .split(/\r?\n/)
      .map((line)=>line.trim())
      .filter(Boolean);
  }

  function templateChecklist(lines){
    return (lines || []).map((label, index)=>({
      id: `tpl-check-${index + 1}`,
      label,
      done: false,
      required: true,
      note: ""
    }));
  }

  function templateVendors(items){
    return (items || []).map((item, index)=>({
      id: `tpl-vendor-${index + 1}`,
      category: String(item.category || "Vendor").trim(),
      label: String(item.label || "").trim(),
      status: String(item.status || "pending").trim(),
      requiredBy: String(item.requiredBy || "").trim(),
      note: String(item.note || "").trim(),
      cost: Number(item.cost || 0)
    })).filter((item)=>item.label);
  }

  function starterTemplates(){
    return {
      campaignTemplates: [
        {
          id: "starter-campaign-performance",
          kind: "campaign",
          builtIn: true,
          name: "Performance Launch Sprint",
          description: "Brief-led performance campaign setup with creative, copy, review gates, and launch checklist.",
          briefType: "campaign",
          defaultServiceType: "Performance Marketing",
          defaultObjective: "Launch a paid growth sprint with clear conversion targets and creative review checkpoints.",
          deliverableTypes: ["Ad Creative", "Copy", "Landing Page", "Report"],
          checklist: ["Onboarding completed", "Brief approved", "Tracking validated", "Launch approval cleared", "Report due date confirmed"],
          taskSequence: ["Build campaign brief", "Prepare creative set", "Validate tracking and destination pages", "Route internal review", "Prepare launch handoff"],
          targetKPIs: "Qualified leads, CPL, CTR, landing page conversion rate",
          approvalMode: "client"
        },
        {
          id: "starter-campaign-social",
          kind: "campaign",
          builtIn: true,
          name: "Social Content Flight",
          description: "Social campaign template with editorial outputs, review rhythm, and reporting setup.",
          briefType: "social",
          defaultServiceType: "Social Media Management",
          defaultObjective: "Ship a coordinated social flight with approved content, clear responsibilities, and reporting cadence.",
          deliverableTypes: ["Social Post", "Copy", "Presentation", "Report"],
          checklist: ["Brief approved", "Content calendar aligned", "Creative review completed", "Client approval logged", "Reporting slot scheduled"],
          taskSequence: ["Draft social brief", "Build content calendar", "Prepare creative batch", "Request review", "Schedule reporting follow-up"],
          targetKPIs: "Reach, engagement rate, saves, traffic quality",
          approvalMode: "client"
        }
      ],
      onboardingTemplates: [
        {
          id: "starter-onboarding-retainer",
          kind: "onboarding",
          builtIn: true,
          name: "Retainer Onboarding",
          description: "Monthly marketing client onboarding with access, assets, kickoff, and reporting setup.",
          serviceType: "Performance Marketing",
          packageType: "Monthly Growth Retainer",
          engagementType: "Retainer",
          requiredAccesses: ["GA4 access", "Ad account access", "Meta Business access", "Website CMS access"],
          brandAssets: ["Brand guidelines", "Logo files", "Past campaign references", "Approved product imagery"],
          kickoffTasks: ["Confirm kickoff agenda", "Create reporting dashboard task", "Request missing accesses", "Document KPI targets"],
          reportingFrequency: "Monthly",
          communicationPreference: "Weekly Call",
          goalsPrompt: "Define client objectives, funnel priorities, and reporting commitments."
        }
      ],
      eventTemplates: [
        {
          id: "starter-event-brand-activation",
          kind: "event",
          builtIn: true,
          name: "Brand Activation Setup",
          description: "Live event structure with vendor categories, event creative, readiness checklist, and run-of-show tasks.",
          briefType: "event",
          eventType: "Brand Activation",
          deliverableTypes: ["Event Asset", "Presentation", "Print Item", "Report"],
          checklist: ["Event brief approved", "Venue confirmed", "Vendor lineup confirmed", "Event deliverables approved", "Live-day run-of-show locked", "Post-event report owner assigned"],
          taskSequence: ["Confirm venue scope", "Collect vendor quotations", "Prepare run-of-show draft", "Route creative for approval", "Assign live-day leads", "Schedule wrap-up report"],
          vendorNeeds: [
            { category: "Venue", label: "Venue confirmation", status: "pending", requiredBy: "", note: "Confirm contract and venue access.", cost: 0 },
            { category: "Production", label: "AV vendor", status: "pending", requiredBy: "", note: "Lock screens, sound, and backup gear.", cost: 0 },
            { category: "Staffing", label: "Hostess staffing", status: "pending", requiredBy: "", note: "Confirm team count and arrival slots.", cost: 0 }
          ]
        }
      ],
      taskTemplates: [
        {
          id: "starter-task-review",
          kind: "task",
          builtIn: true,
          name: "Creative Review Handoff",
          description: "Reusable checklist for moving production work into internal or client review.",
          taskType: "Review",
          priority: "High",
          checklist: ["Scope checked against brief", "Version label updated", "Reviewer notes prepared", "Dependencies confirmed complete"],
          statusSummary: "Prepared for structured review handoff."
        },
        {
          id: "starter-task-client-followup",
          kind: "task",
          builtIn: true,
          name: "Client Follow-Up",
          description: "Follow-up sequence for approvals, payment, or missing onboarding items.",
          taskType: "Client Follow-up",
          priority: "Normal",
          checklist: ["Review open blockers", "Prepare concise status summary", "Send follow-up note", "Log outcome in workspace"],
          statusSummary: "Client-facing follow-up sequence."
        }
      ]
    };
  }

  function cloneTemplates(value){
    return JSON.parse(JSON.stringify(value));
  }

  function ensureTemplateCollections(db){
    const starters = starterTemplates();
    Object.keys(TEMPLATE_KIND_META).forEach((kind)=>{
      const key = TEMPLATE_KIND_META[kind].collectionKey;
      if (!Array.isArray(db[key])) db[key] = [];
      const existingNames = new Set(db[key].map((item)=>String(item.name || "").trim().toLowerCase()));
      starters[key].forEach((item)=>{
        if (!existingNames.has(String(item.name || "").trim().toLowerCase())){
          db[key].push(cloneTemplates(item));
        }
      });
    });
    return db;
  }

  function templateTypeOptions(selected){
    return Object.entries(TEMPLATE_KIND_META)
      .map(([kind, meta])=>`<option value="${kind}" ${kind === selected ? "selected" : ""}>${meta.label}</option>`)
      .join("");
  }

  function templateTextAreaLines(items){
    return Array.isArray(items) ? items.join("\n") : "";
  }

  function vendorTextAreaLines(items){
    return (items || [])
      .map((item)=>[item.category || "Vendor", item.label || "", item.requiredBy || "", item.status || "pending", item.note || "", Number(item.cost || 0) || ""].join(" | "))
      .join("\n");
  }

  function parseVendorTemplateLines(value){
    return splitLines(value).map((line)=>{
      const [category, label, requiredBy, status, noteText, cost] = line.split("|").map((part)=>String(part || "").trim());
      return {
        category: category || "Vendor",
        label,
        requiredBy,
        status: status || "pending",
        note: noteText || "",
        cost: Number(cost || 0)
      };
    }).filter((item)=>item.label);
  }

  function getTemplatesByKind(db, kind){
    const key = TEMPLATE_KIND_META[kind]?.collectionKey;
    return key && Array.isArray(db[key]) ? db[key] : [];
  }

  function getTemplate(db, kind, id){
    return getTemplatesByKind(db, kind).find((item)=>item.id === id) || null;
  }

  function buildTemplateRecord(formData, existing){
    const kind = String(formData.kind || existing?.kind || "campaign").trim();
    const base = {
      id: existing?.id || `template-${kind}-${Math.random().toString(36).slice(2, 10)}`,
      kind,
      builtIn: existing?.builtIn === true,
      name: String(formData.name || "").trim(),
      description: String(formData.description || "").trim(),
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (kind === "campaign"){
      return Object.assign(base, {
        briefType: String(formData.briefType || "campaign").trim(),
        defaultServiceType: String(formData.defaultServiceType || "").trim(),
        defaultObjective: String(formData.defaultObjective || "").trim(),
        deliverableTypes: splitLines(formData.deliverableTypes),
        checklist: splitLines(formData.checklist),
        taskSequence: splitLines(formData.taskSequence),
        targetKPIs: String(formData.targetKPIs || "").trim(),
        approvalMode: String(formData.approvalMode || "client").trim()
      });
    }
    if (kind === "onboarding"){
      return Object.assign(base, {
        serviceType: String(formData.serviceType || "").trim(),
        packageType: String(formData.packageType || "").trim(),
        engagementType: String(formData.engagementType || "Retainer").trim(),
        requiredAccesses: splitLines(formData.requiredAccesses),
        brandAssets: splitLines(formData.brandAssets),
        kickoffTasks: splitLines(formData.kickoffTasks),
        reportingFrequency: String(formData.reportingFrequency || "").trim(),
        communicationPreference: String(formData.communicationPreference || "Email").trim(),
        goalsPrompt: String(formData.goalsPrompt || "").trim()
      });
    }
    if (kind === "event"){
      return Object.assign(base, {
        briefType: String(formData.briefType || "event").trim(),
        eventType: String(formData.eventType || "Brand Activation").trim(),
        deliverableTypes: splitLines(formData.deliverableTypes),
        checklist: splitLines(formData.checklist),
        taskSequence: splitLines(formData.taskSequence),
        vendorNeeds: parseVendorTemplateLines(formData.vendorNeeds)
      });
    }
    return Object.assign(base, {
      taskType: String(formData.taskType || "Operational").trim(),
      priority: String(formData.priority || "Normal").trim(),
      checklist: splitLines(formData.checklist),
      statusSummary: String(formData.statusSummary || "").trim()
    });
  }

  function getTemplateForm(db, modalState){
    const kind = String(modalState.templateKind || modalState.kind || "campaign").trim();
    const existing = modalState.id ? getTemplate(db, kind, modalState.id) : null;
    const item = existing || buildTemplateRecord({ kind, name: "", description: "" }, null);
    const UI = window.MAM_UI;
    return {
      title: existing ? `Edit ${TEMPLATE_KIND_META[kind].label}` : `Create ${TEMPLATE_KIND_META[kind].label}`,
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Template Type</span><select class="select" name="kind">${templateTypeOptions(item.kind)}</select></label>
            <label class="field"><span class="field__label">Template Name</span><input class="input" name="name" value="${UI.esc(item.name || "")}" /></label>
          </div>
          <label class="field"><span class="field__label">Description</span><textarea name="description">${UI.esc(item.description || "")}</textarea></label>
          ${item.kind === "campaign" ? `
            <div class="form-grid">
              <label class="field"><span class="field__label">Brief Type</span><select class="select" name="briefType">${CATALOG.briefTypes.map((option)=>`<option value="${option}" ${option === item.briefType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Default Service</span><select class="select" name="defaultServiceType">${CATALOG.services.map((option)=>`<option value="${option}" ${option === item.defaultServiceType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
            </div>
            <label class="field"><span class="field__label">Default Objective</span><textarea name="defaultObjective">${UI.esc(item.defaultObjective || "")}</textarea></label>
            <div class="form-grid">
              <label class="field"><span class="field__label">Deliverable Types</span><textarea name="deliverableTypes">${UI.esc(templateTextAreaLines(item.deliverableTypes))}</textarea></label>
              <label class="field"><span class="field__label">Task Sequence</span><textarea name="taskSequence">${UI.esc(templateTextAreaLines(item.taskSequence))}</textarea></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Launch Checklist</span><textarea name="checklist">${UI.esc(templateTextAreaLines(item.checklist))}</textarea></label>
              <label class="field"><span class="field__label">Target KPIs</span><textarea name="targetKPIs">${UI.esc(item.targetKPIs || "")}</textarea></label>
            </div>
            <label class="field"><span class="field__label">Approval Mode</span><select class="select" name="approvalMode"><option value="internal" ${item.approvalMode === "internal" ? "selected" : ""}>Internal Review</option><option value="client" ${item.approvalMode !== "internal" ? "selected" : ""}>Client Review</option></select></label>
          ` : item.kind === "onboarding" ? `
            <div class="form-grid">
              <label class="field"><span class="field__label">Service Type</span><select class="select" name="serviceType">${CATALOG.services.map((option)=>`<option value="${option}" ${option === item.serviceType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Package Type</span><input class="input" name="packageType" value="${UI.esc(item.packageType || "")}" /></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Engagement Type</span><select class="select" name="engagementType">${CATALOG.billingModels.map((option)=>`<option value="${option}" ${option === item.engagementType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Reporting Frequency</span><input class="input" name="reportingFrequency" value="${UI.esc(item.reportingFrequency || "")}" /></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Required Accesses</span><textarea name="requiredAccesses">${UI.esc(templateTextAreaLines(item.requiredAccesses))}</textarea></label>
              <label class="field"><span class="field__label">Brand Assets</span><textarea name="brandAssets">${UI.esc(templateTextAreaLines(item.brandAssets))}</textarea></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Kickoff Tasks</span><textarea name="kickoffTasks">${UI.esc(templateTextAreaLines(item.kickoffTasks))}</textarea></label>
              <label class="field"><span class="field__label">Communication Preference</span><select class="select" name="communicationPreference">${CATALOG.communicationPreferences.map((option)=>`<option value="${option}" ${option === item.communicationPreference ? "selected" : ""}>${option}</option>`).join("")}</select></label>
            </div>
            <label class="field"><span class="field__label">Goals Prompt</span><textarea name="goalsPrompt">${UI.esc(item.goalsPrompt || "")}</textarea></label>
          ` : item.kind === "event" ? `
            <div class="form-grid">
              <label class="field"><span class="field__label">Brief Type</span><select class="select" name="briefType">${CATALOG.briefTypes.map((option)=>`<option value="${option}" ${option === item.briefType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Event Type</span><select class="select" name="eventType">${CATALOG.eventTypes.map((option)=>`<option value="${option}" ${option === item.eventType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Deliverable Types</span><textarea name="deliverableTypes">${UI.esc(templateTextAreaLines(item.deliverableTypes))}</textarea></label>
              <label class="field"><span class="field__label">Timeline Tasks</span><textarea name="taskSequence">${UI.esc(templateTextAreaLines(item.taskSequence))}</textarea></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Readiness Checklist</span><textarea name="checklist">${UI.esc(templateTextAreaLines(item.checklist))}</textarea></label>
              <label class="field"><span class="field__label">Vendor Records</span><textarea name="vendorNeeds">${UI.esc(vendorTextAreaLines(item.vendorNeeds))}</textarea><span class="field-help">Use: Category | Label | Required By | Status | Note | Cost</span></label>
            </div>
          ` : `
            <div class="form-grid">
              <label class="field"><span class="field__label">Task Type</span><select class="select" name="taskType">${CATALOG.taskTypes.map((option)=>`<option value="${option}" ${option === item.taskType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Priority</span><select class="select" name="priority">${CATALOG.priorities.map((option)=>`<option value="${option}" ${option === item.priority ? "selected" : ""}>${option}</option>`).join("")}</select></label>
            </div>
            <label class="field"><span class="field__label">Checklist</span><textarea name="checklist">${UI.esc(templateTextAreaLines(item.checklist))}</textarea></label>
            <label class="field"><span class="field__label">Status Summary</span><textarea name="statusSummary">${UI.esc(item.statusSummary || "")}</textarea></label>
          `}
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Template</button>
      `
    };
  }

  function saveTemplate(db, formData, modalState){
    const kind = String(formData.kind || modalState.templateKind || "campaign").trim();
    const key = TEMPLATE_KIND_META[kind]?.collectionKey;
    if (!key) return { ok: false, error: "Template type is not supported." };
    const existing = modalState.id ? getTemplate(db, kind, modalState.id) : null;
    const record = buildTemplateRecord(formData, existing);
    if (!record.name) return { ok: false, error: "Template name is required." };
    if (existing?.builtIn) record.builtIn = true;
    db[key] = Array.isArray(db[key]) ? db[key] : [];
    if (existing){
      db[key] = db[key].map((item)=>item.id === existing.id ? record : item);
      return { ok: true, message: `${TEMPLATE_KIND_META[kind].label} updated.` };
    }
    db[key].unshift(record);
    return { ok: true, message: `${TEMPLATE_KIND_META[kind].label} created.` };
  }

  function templateSelectOptions(db, kind, selectedId){
    return getTemplatesByKind(db, kind)
      .map((item)=>`<option value="${item.id}" ${item.id === selectedId ? "selected" : ""}>${item.name}${item.builtIn ? " • Built-in" : ""}</option>`)
      .join("");
  }

  function clientSelectOptions(db, selectedId){
    const UI = window.MAM_UI;
    return db.clients
      .slice()
      .sort((a, b)=>a.companyName.localeCompare(b.companyName))
      .map((client)=>`<option value="${UI.esc(client.id)}" ${client.id === selectedId ? "selected" : ""}>${UI.esc(client.companyName)}</option>`)
      .join("");
  }

  function teamSelectOptions(db, selectedId){
    const UI = window.MAM_UI;
    return db.team
      .slice()
      .sort((a, b)=>a.name.localeCompare(b.name))
      .map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === selectedId ? "selected" : ""}>${UI.esc(member.name)} • ${UI.esc(member.role)}</option>`)
      .join("");
  }

  function getApplyTemplateForm(db, modalState){
    const UI = window.MAM_UI;
    const kind = String(modalState.templateKind || "campaign").trim();
    const items = getTemplatesByKind(db, kind);
    const defaultTemplate = modalState.id ? getTemplate(db, kind, modalState.id) : items[0];
    const activeOperatorId = String(db.settings?.activeOperatorId || db.team[0]?.id || "").trim();
    return {
      title: `Apply ${TEMPLATE_KIND_META[kind].label}`,
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Template</span><select class="select" name="templateId"><option value="">Select template</option>${templateSelectOptions(db, kind, defaultTemplate?.id || "")}</select></label>
            <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Select client</option>${clientSelectOptions(db, modalState.clientId || "")}</select></label>
          </div>
          ${kind === "campaign" ? `
            <div class="form-grid">
              <label class="field"><span class="field__label">Campaign Name</span><input class="input" name="campaignName" value="${UI.esc(modalState.campaignName || "")}" placeholder="Spring Growth Push" /></label>
              <label class="field"><span class="field__label">Campaign Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamSelectOptions(db, modalState.ownerId || activeOperatorId)}</select></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Reviewer</span><select class="select" name="reviewerId"><option value="">Unassigned</option>${teamSelectOptions(db, modalState.reviewerId || "")}</select></label>
              <label class="field"><span class="field__label">Service Type</span><select class="select" name="serviceType"><option value="">Use template default</option>${CATALOG.services.map((option)=>`<option value="${option}" ${option === modalState.serviceType ? "selected" : ""}>${option}</option>`).join("")}</select></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Start Date</span><input class="input" type="date" name="startDate" value="${modalState.startDate || dayOffset(0)}" /></label>
              <label class="field"><span class="field__label">Due Date</span><input class="input" type="date" name="dueDate" value="${modalState.dueDate || dayOffset(14)}" /></label>
            </div>
          ` : kind === "onboarding" ? `
            <div class="form-grid">
              <label class="field"><span class="field__label">Account Manager</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamSelectOptions(db, modalState.ownerId || activeOperatorId)}</select></label>
              <label class="field"><span class="field__label">Kickoff Date</span><input class="input" type="date" name="kickoffDate" value="${modalState.kickoffDate || dayOffset(3)}" /></label>
            </div>
          ` : kind === "event" ? `
            <div class="form-grid">
              <label class="field"><span class="field__label">Event Name</span><input class="input" name="eventName" value="${UI.esc(modalState.eventName || "")}" placeholder="Hospitality Expo Activation" /></label>
              <label class="field"><span class="field__label">Event Owner</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamSelectOptions(db, modalState.ownerId || activeOperatorId)}</select></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Setup Date</span><input class="input" type="date" name="setupDate" value="${modalState.setupDate || dayOffset(6)}" /></label>
              <label class="field"><span class="field__label">Event Date</span><input class="input" type="date" name="eventDate" value="${modalState.eventDate || dayOffset(7)}" /></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Venue</span><input class="input" name="venue" value="${UI.esc(modalState.venue || "")}" placeholder="Venue or venue status" /></label>
              <label class="field"><span class="field__label">Budget</span><input class="input" type="number" min="0" name="budget" value="${UI.esc(modalState.budget || 0)}" /></label>
            </div>
          ` : `
            <div class="form-grid">
              <label class="field"><span class="field__label">Task Title</span><input class="input" name="taskTitle" value="${UI.esc(modalState.taskTitle || "")}" placeholder="Review launch creative package" /></label>
              <label class="field"><span class="field__label">Assignee</span><select class="select" name="ownerId"><option value="">Unassigned</option>${teamSelectOptions(db, modalState.ownerId || activeOperatorId)}</select></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Reviewer</span><select class="select" name="reviewerId"><option value="">Unassigned</option>${teamSelectOptions(db, modalState.reviewerId || "")}</select></label>
              <label class="field"><span class="field__label">Due Date</span><input class="input" type="date" name="dueDate" value="${modalState.dueDate || dayOffset(2)}" /></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Linked Brief</span><select class="select" name="briefId"><option value="">Not linked</option>${db.briefs.map((brief)=>`<option value="${UI.esc(brief.id)}" ${brief.id === modalState.briefId ? "selected" : ""}>${UI.esc(brief.title)}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Linked Campaign</span><select class="select" name="campaignId"><option value="">Not linked</option>${db.campaigns.map((campaign)=>`<option value="${UI.esc(campaign.id)}" ${campaign.id === modalState.campaignId ? "selected" : ""}>${UI.esc(campaign.campaignName)}</option>`).join("")}</select></label>
            </div>
            <div class="form-grid">
              <label class="field"><span class="field__label">Linked Event</span><select class="select" name="eventId"><option value="">Not linked</option>${db.events.map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === modalState.eventId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`).join("")}</select></label>
              <label class="field"><span class="field__label">Linked Deliverable</span><select class="select" name="deliverableId"><option value="">Not linked</option>${db.deliverables.map((deliverable)=>`<option value="${UI.esc(deliverable.id)}" ${deliverable.id === modalState.deliverableId ? "selected" : ""}>${UI.esc(deliverable.title)}</option>`).join("")}</select></label>
            </div>
          `}
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Apply Template</button>
      `
    };
  }

  function cloneChecklistItems(labels, Storage){
    return templateChecklist(labels).map((item)=>Object.assign({}, item, { id: Storage.uid("check") }));
  }

  function cloneVendorItems(items, Storage){
    return templateVendors(items).map((item)=>Object.assign({}, item, { id: Storage.uid("vendor") }));
  }

  function applyTemplate(db, formData, modalState){
    const Storage = window.MAM_Storage;
    const Workflow = window.MAM_Workflow;
    const kind = String(modalState.templateKind || "campaign").trim();
    const template = getTemplate(db, kind, formData.templateId);
    const clientId = String(formData.clientId || "").trim();
    const client = Workflow.Relations.getClient(db, clientId);
    if (!template) return { ok: false, error: "Select a template to apply." };
    if (!client) return { ok: false, error: "Select a client before applying a template." };

    if (kind === "campaign"){
      const ownerId = String(formData.ownerId || client.accountManagerId || "").trim();
      const reviewerId = String(formData.reviewerId || "").trim();
      const briefId = Storage.uid("brief");
      const campaignId = Storage.uid("campaign");
      const campaignName = String(formData.campaignName || template.name).trim();
      db.briefs.unshift({
        id: briefId, title: `${campaignName} Brief`, clientId, type: template.briefType || "campaign",
        objective: template.defaultObjective || "Template-applied campaign objective.", targetAudience: "", keyMessage: "",
        requiredDeliverables: (template.deliverableTypes || []).slice(), channels: [], deadline: String(formData.dueDate || "").trim(),
        references: [], ownerId, approvalRequired: true, linkedCampaignId: campaignId, linkedEventId: "", linkedClientId: clientId,
        status: "draft", notes: `Generated from template: ${template.name}`, createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
      });
      db.campaigns.unshift({
        id: campaignId, clientId, briefId, campaignName, serviceType: String(formData.serviceType || template.defaultServiceType || client.primaryServiceCategory || "").trim(),
        campaignOwnerId: ownerId, reviewerId, objective: template.defaultObjective || "", channel: "", priority: "High",
        startDate: String(formData.startDate || "").trim(), dueDate: String(formData.dueDate || "").trim(), targetKPIs: template.targetKPIs || "",
        actualKPIs: "", plannedBudget: 0, blockers: [], requiredDeliverableIds: [], approvalRequired: true,
        launchChecklist: cloneChecklistItems(template.checklist, Storage), nextMilestone: "Complete template-generated setup", relatedInvoiceIds: [],
        reportDueDate: "", reportCompletedAt: "", notes: `Generated from template: ${template.name}`,
        statusSummary: "Template applied to create campaign execution package.", status: "planning", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
      });
      const deliverableIds = [];
      (template.deliverableTypes || []).forEach((deliverableType, index)=>{
        const deliverableId = Storage.uid("deliverable");
        deliverableIds.push(deliverableId);
        db.deliverables.unshift({
          id: deliverableId, title: `${campaignName} • ${deliverableType}`, clientId, campaignId, eventId: "", briefId, type: deliverableType,
          ownerId, reviewerId, dueDate: String(formData.dueDate || "").trim(), version: 1, reviewStatus: reviewerId ? "internal review required" : "",
          attachmentReference: "", notes: `Generated from template: ${template.name}`, submittedDate: "", finalDeliveryDate: "",
          approvalRequired: template.approvalMode !== "internal" || index === 0, latestApprovalId: "", revisionCount: 0, finalDeliveryProof: "",
          statusSummary: "Template-generated deliverable.", status: "draft", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
        });
      });
      db.campaigns[0].requiredDeliverableIds = deliverableIds.slice();
      (template.taskSequence || []).forEach((taskLabel, index)=>{
        db.tasks.unshift({
          id: Storage.uid("task"), title: taskLabel, type: "Operational", relatedType: "campaign", relatedId: campaignId, briefId, clientId, campaignId,
          eventId: "", deliverableId: "", assigneeId: ownerId, reviewerId, priority: index < 2 ? "High" : "Normal",
          dueDate: String(formData.startDate || formData.dueDate || "").trim(), checklist: [], blockers: [], completionProofNote: "",
          dependencies: [], comments: [], statusSummary: `Generated from template: ${template.name}`, status: "todo", notes: "",
          createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
        });
      });
      Workflow.Activity.addActivity(db, { module: "Templates", action: "Campaign template applied", entityType: "campaign", entityId: campaignId, entityLabel: campaignName, details: `${template.name} generated a brief, campaign, deliverables, and tasks.` });
      return { ok: true, message: `${template.name} applied. Campaign package generated.` };
    }

    if (kind === "onboarding"){
      const onboarding = db.onboarding.find((item)=>item.clientId === clientId);
      const record = onboarding || { id: Storage.uid("onboarding"), clientId, createdAt: Storage.nowISO() };
      record.serviceType = template.serviceType || client.primaryServiceCategory || "";
      record.packageType = template.packageType || record.packageType || "";
      record.engagementType = template.engagementType || client.billingModel || "";
      record.monthlyFee = Number(client.monthlyValue || 0);
      record.contractSigned = Boolean(record.contractSigned);
      record.kickoffDate = String(formData.kickoffDate || record.kickoffDate || "").trim();
      record.accountManagerId = String(formData.ownerId || client.accountManagerId || "").trim();
      const accessMap = new Map((record.requiredAccesses || []).map((item)=>[item.label, item]));
      (template.requiredAccesses || []).forEach((label)=>{ if (!accessMap.has(label)) accessMap.set(label, { id: Storage.uid("check"), label, done: false, required: true, note: "" }); });
      record.requiredAccesses = Array.from(accessMap.values());
      const assetMap = new Map((record.brandAssetsChecklist || []).map((item)=>[item.label, item]));
      (template.brandAssets || []).forEach((label)=>{ if (!assetMap.has(label)) assetMap.set(label, { id: Storage.uid("check"), label, done: false, required: true, note: "" }); });
      record.brandAssetsChecklist = Array.from(assetMap.values());
      record.goals = record.goals || template.goalsPrompt || "";
      record.targetKPIs = record.targetKPIs || "";
      record.reportingFrequency = record.reportingFrequency || template.reportingFrequency || "";
      record.communicationPreference = record.communicationPreference || template.communicationPreference || client.communicationPreference || "Email";
      record.onboardingNotes = [record.onboardingNotes, `Template applied: ${template.name}`].filter(Boolean).join("\n");
      record.completionStatus = record.completionStatus || "pending";
      record.status = record.completionStatus;
      record.notes = record.onboardingNotes;
      record.updatedAt = Storage.nowISO();
      if (!onboarding) db.onboarding.unshift(record);
      (template.kickoffTasks || []).forEach((taskLabel)=>{
        db.tasks.unshift({
          id: Storage.uid("task"), title: taskLabel, type: "Operational", relatedType: "client", relatedId: clientId, briefId: "", clientId,
          campaignId: "", eventId: "", deliverableId: "", assigneeId: record.accountManagerId, reviewerId: record.accountManagerId, priority: "High",
          dueDate: String(formData.kickoffDate || "").trim(), checklist: [], blockers: [], completionProofNote: "", dependencies: [], comments: [],
          statusSummary: `Generated from onboarding template: ${template.name}`, status: "todo", notes: "", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
        });
      });
      Workflow.Activity.addActivity(db, { module: "Templates", action: "Onboarding template applied", entityType: "onboarding", entityId: record.id, entityLabel: client.companyName, details: `${template.name} generated onboarding requirements and kickoff tasks.` });
      return { ok: true, message: `${template.name} applied to onboarding.` };
    }

    if (kind === "event"){
      const ownerId = String(formData.ownerId || client.accountManagerId || "").trim();
      const briefId = Storage.uid("brief");
      const eventId = Storage.uid("event");
      const eventName = String(formData.eventName || template.name).trim();
      db.briefs.unshift({
        id: briefId, title: `${eventName} Brief`, clientId, type: template.briefType || "event", objective: "Template-applied event objective.",
        targetAudience: "", keyMessage: "", requiredDeliverables: (template.deliverableTypes || []).slice(), channels: [], deadline: String(formData.eventDate || "").trim(),
        references: [], ownerId, approvalRequired: true, linkedCampaignId: "", linkedEventId: eventId, linkedClientId: clientId, status: "draft",
        notes: `Generated from template: ${template.name}`, createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
      });
      db.events.unshift({
        id: eventId, eventName, clientId, eventType: template.eventType || "Brand Activation", briefId, venue: String(formData.venue || "").trim(),
        eventDate: String(formData.eventDate || "").trim(), setupDate: String(formData.setupDate || "").trim(), ownerId, budget: Number(formData.budget || 0),
        vendorNeeds: cloneVendorItems(template.vendorNeeds, Storage), deliverableIds: [], approvalIds: [], timelineChecklist: cloneChecklistItems(template.checklist, Storage),
        postEventReportStatus: "pending", wrapUpNotes: "", status: "planning", notes: `Generated from template: ${template.name}`, createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
      });
      const eventDeliverableIds = [];
      (template.deliverableTypes || []).forEach((deliverableType)=>{
        const deliverableId = Storage.uid("deliverable");
        eventDeliverableIds.push(deliverableId);
        db.deliverables.unshift({
          id: deliverableId, title: `${eventName} • ${deliverableType}`, clientId, campaignId: "", eventId, briefId, type: deliverableType, ownerId, reviewerId: "",
          dueDate: String(formData.eventDate || "").trim(), version: 1, reviewStatus: "", attachmentReference: "", notes: `Generated from template: ${template.name}`,
          submittedDate: "", finalDeliveryDate: "", approvalRequired: true, latestApprovalId: "", revisionCount: 0, finalDeliveryProof: "",
          statusSummary: "Template-generated event deliverable.", status: "draft", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
        });
      });
      db.events[0].deliverableIds = eventDeliverableIds.slice();
      (template.taskSequence || []).forEach((taskLabel, index)=>{
        db.tasks.unshift({
          id: Storage.uid("task"), title: taskLabel, type: "Event Coordination", relatedType: "event", relatedId: eventId, briefId, clientId, campaignId: "",
          eventId, deliverableId: "", assigneeId: ownerId, reviewerId: "", priority: index < 2 ? "High" : "Normal",
          dueDate: String(formData.setupDate || formData.eventDate || "").trim(), checklist: [], blockers: [], completionProofNote: "", dependencies: [],
          comments: [], statusSummary: `Generated from event template: ${template.name}`, status: "todo", notes: "", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
        });
      });
      Workflow.Activity.addActivity(db, { module: "Templates", action: "Event template applied", entityType: "event", entityId: eventId, entityLabel: eventName, details: `${template.name} generated event setup, vendors, deliverables, and timeline tasks.` });
      return { ok: true, message: `${template.name} applied. Event workspace package generated.` };
    }

    const ownerId = String(formData.ownerId || client.accountManagerId || "").trim();
    const taskId = Storage.uid("task");
    db.tasks.unshift({
      id: taskId, title: String(formData.taskTitle || template.name).trim(), type: template.taskType || "Operational",
      relatedType: formData.deliverableId ? "deliverable" : formData.eventId ? "event" : formData.campaignId ? "campaign" : formData.briefId ? "brief" : "client",
      relatedId: String(formData.deliverableId || formData.eventId || formData.campaignId || formData.briefId || clientId).trim(),
      briefId: String(formData.briefId || "").trim(), clientId, campaignId: String(formData.campaignId || "").trim(), eventId: String(formData.eventId || "").trim(),
      deliverableId: String(formData.deliverableId || "").trim(), assigneeId: ownerId, reviewerId: String(formData.reviewerId || "").trim(),
      priority: template.priority || "Normal", dueDate: String(formData.dueDate || "").trim(), checklist: cloneChecklistItems(template.checklist, Storage),
      blockers: [], completionProofNote: "", dependencies: [], comments: [], statusSummary: template.statusSummary || `Generated from template: ${template.name}`,
      status: "todo", notes: "", createdAt: Storage.nowISO(), updatedAt: Storage.nowISO()
    });
    Workflow.Activity.addActivity(db, { module: "Templates", action: "Task template applied", entityType: "task", entityId: taskId, entityLabel: formData.taskTitle || template.name, details: `${template.name} generated a reusable execution task.` });
    return { ok: true, message: `${template.name} applied. Task generated.` };
  }

  function createSampleWorkspace(){
    const createdAt = isoOffset(-24, 10);
    const updatedAt = isoOffset(0, 9);
    const accountManager = {
      id: "team-amira",
      name: "Amira Nassar",
      role: "Account Manager",
      department: "Accounts",
      availabilityStatus: "Focused",
      colorTag: "#165d5d",
      email: "amira@agency.local",
      responsibilityAreas: ["Client communication", "Onboarding", "Follow-up discipline"],
      defaultTaskTypes: ["Client Follow-up", "Operational", "Reporting"],
      notes: "Owns strategic client communication and onboarding check-ins.",
      status: "active",
      createdAt,
      updatedAt
    };
    const strategist = {
      id: "team-yousef",
      name: "Yousef Darwish",
      role: "Strategist",
      department: "Strategy",
      availabilityStatus: "Available",
      colorTag: "#8b5e34",
      email: "yousef@agency.local",
      responsibilityAreas: ["Brief strategy", "Campaign planning", "KPI design"],
      defaultTaskTypes: ["Operational", "Creative", "Reporting"],
      notes: "Supports KPI definition, proposals, and campaign objectives.",
      status: "active",
      createdAt,
      updatedAt
    };
    const designer = {
      id: "team-lina",
      name: "Lina Harb",
      role: "Designer",
      department: "Creative",
      availabilityStatus: "Busy",
      colorTag: "#7a3e7d",
      email: "lina@agency.local",
      responsibilityAreas: ["Creative concepts", "Asset revisions", "Visual QA"],
      defaultTaskTypes: ["Creative", "Review"],
      notes: "Handles key visual systems and ad creative packages.",
      status: "active",
      createdAt,
      updatedAt
    };
    const reviewer = {
      id: "team-hadi",
      name: "Hadi Saab",
      role: "Reviewer",
      department: "Operations",
      availabilityStatus: "Focused",
      colorTag: "#4d6983",
      email: "hadi@agency.local",
      responsibilityAreas: ["Approvals", "Launch gating", "QA review"],
      defaultTaskTypes: ["Review", "Operational"],
      notes: "Internal quality gate for approvals and launch readiness.",
      status: "active",
      createdAt,
      updatedAt
    };
    const mediaBuyer = {
      id: "team-rana",
      name: "Rana El Khoury",
      role: "Media Buyer",
      department: "Media",
      availabilityStatus: "Available",
      colorTag: "#2f7f4f",
      email: "rana@agency.local",
      responsibilityAreas: ["Media spend", "Tracking audits", "Optimization"],
      defaultTaskTypes: ["Operational", "Reporting"],
      notes: "Tracks paid spend and monthly optimization cycles.",
      status: "active",
      createdAt,
      updatedAt
    };
    const eventCoordinator = {
      id: "team-malik",
      name: "Malik Azar",
      role: "Event Coordinator",
      department: "Events",
      availabilityStatus: "Busy",
      colorTag: "#9b4e1d",
      email: "malik@agency.local",
      responsibilityAreas: ["Vendor coordination", "Event readiness", "Live operations"],
      defaultTaskTypes: ["Event Coordination", "Operational"],
      notes: "Coordinates vendors, venue readiness, and live event timelines.",
      status: "active",
      createdAt,
      updatedAt
    };

    const convertedLeadId = "lead-bloom";
    const directLeadId = "lead-horizon";
    const clientBloomId = "client-bloom";
    const clientNorthId = "client-north";
    const onboardingBloomId = "onboard-bloom";
    const onboardingNorthId = "onboard-north";
    const briefBloomId = "brief-bloom";
    const briefNorthCampaignId = "brief-north-campaign";
    const briefNorthEventId = "brief-north-event";
    const campaignBloomId = "camp-bloom";
    const campaignNorthId = "camp-north";
    const deliverableBloomId = "deliv-bloom";
    const deliverableNorthId = "deliv-north";
    const approvalBloomId = "approval-bloom";
    const eventNorthId = "event-north";

    const db = {
      meta: {
        schemaVersion: "2.2.0",
        workspaceName: "North Star Agency",
        createdAt,
        updatedAt,
        initializedAt: createdAt,
        sampleWorkspace: true,
        seedMode: "sample",
        migrationHistory: []
      },
      settings: {
        theme: "light",
        currency: "USD",
        locale: "en-US",
        reportingDefaultDays: 30,
        activeOperatorId: accountManager.id
      },
      leads: [
        {
          id: convertedLeadId,
          leadName: "Bloom Atelier Expansion",
          companyName: "Bloom Atelier",
          contactPerson: "Maya Raad",
          email: "maya@bloomatelier.local",
          phone: "+961 70 000 111",
          source: "Referral",
          interestedService: "Brand Strategy",
          estimatedBudgetRange: "10,000 - 25,000",
          urgency: "High",
          meetingStatus: "completed",
          proposalState: "accepted",
          nextAction: "Convert to onboarding and confirm kickoff date.",
          assignedManagerId: accountManager.id,
          stage: "won",
          nextFollowUpDate: dayOffset(-4),
          probability: 100,
          notesHistory: [
            note("lead-note-1", "Initial discovery call completed. Expansion launch requires paid media and visual refresh.", accountManager.id, -18),
            note("lead-note-2", "Proposal accepted. Converting into active client with quarterly roadmap.", strategist.id, -16)
          ],
          lostReason: "",
          convertedClientId: clientBloomId,
          status: "won",
          notes: "Converted from lead into onboarding workflow.",
          createdAt: isoOffset(-21, 9),
          updatedAt: isoOffset(-16, 14)
        },
        {
          id: directLeadId,
          leadName: "Horizon Hospitality Expo",
          companyName: "Horizon Hospitality",
          contactPerson: "Kareem Taleb",
          email: "kareem@horizon.local",
          phone: "+971 55 222 1212",
          source: "Event Inquiry",
          interestedService: "Event Management",
          estimatedBudgetRange: "25,000+",
          urgency: "Critical",
          meetingStatus: "booked",
          proposalState: "sent",
          nextAction: "Follow up on proposal and confirm venue decision.",
          assignedManagerId: eventCoordinator.id,
          stage: "proposal sent",
          nextFollowUpDate: dayOffset(2),
          probability: 68,
          notesHistory: [
            note("lead-note-3", "Client needs a hospitality stand concept and venue partner shortlist.", eventCoordinator.id, -3)
          ],
          lostReason: "",
          convertedClientId: "",
          status: "open",
          notes: "Awaiting budget confirmation and final venue decision.",
          createdAt: isoOffset(-5, 10),
          updatedAt: isoOffset(-2, 12)
        }
      ],
      clients: [
        {
          id: clientBloomId,
          companyName: "Bloom Atelier",
          contactPerson: "Maya Raad",
          email: "maya@bloomatelier.local",
          phone: "+961 70 000 111",
          website: "https://bloomatelier.local",
          primaryServiceCategory: "Brand Strategy",
          billingModel: "Project",
          monthlyValue: 18500,
          contractRenewalDate: dayOffset(72),
          paymentStatusSummary: "1 invoice due in 10 days",
          accountManagerId: accountManager.id,
          clientStatus: "active",
          communicationPreference: "Weekly Call",
          clientHealthStatus: "Healthy",
          originLeadId: convertedLeadId,
          onboardingId: onboardingBloomId,
          internalNotesTimeline: [
            note("client-note-1", "Kickoff deck approved. The client wants premium retail experience visuals.", accountManager.id, -12)
          ],
          status: "active",
          notes: "High-trust relationship with fast review cycles.",
          createdAt: isoOffset(-16, 15),
          updatedAt: isoOffset(-1, 10)
        },
        {
          id: clientNorthId,
          companyName: "Northpoint Developments",
          contactPerson: "Leila Mansour",
          email: "leila@northpoint.local",
          phone: "+966 50 300 4444",
          website: "https://northpoint.local",
          primaryServiceCategory: "Performance Marketing",
          billingModel: "Retainer",
          monthlyValue: 7200,
          contractRenewalDate: dayOffset(44),
          paymentStatusSummary: "Retainer invoice overdue",
          accountManagerId: accountManager.id,
          clientStatus: "onboarding",
          communicationPreference: "Slack",
          clientHealthStatus: "Watch",
          originLeadId: "",
          onboardingId: onboardingNorthId,
          internalNotesTimeline: [
            note("client-note-2", "Accesses still missing for Meta and GA4. Launch should stay blocked.", accountManager.id, -2)
          ],
          status: "onboarding",
          notes: "Direct client, onboarded without legacy lead conversion.",
          createdAt: isoOffset(-8, 11),
          updatedAt: isoOffset(-1, 9)
        }
      ],
      onboarding: [
        {
          id: onboardingBloomId,
          clientId: clientBloomId,
          serviceType: "Brand Strategy",
          packageType: "Launch Sprint",
          engagementType: "Project",
          monthlyFee: 18500,
          contractSigned: true,
          kickoffDate: dayOffset(-14),
          accountManagerId: accountManager.id,
          requiredAccesses: [
            checklistItem("oa-1", "Brand audit files received", true, true),
            checklistItem("oa-2", "Decision-maker channel confirmed", true, true),
            checklistItem("oa-3", "Photo archive shared", true, true)
          ],
          brandAssetsChecklist: [
            checklistItem("ob-1", "Primary logo pack", true, true),
            checklistItem("ob-2", "Tone of voice brief", true, true),
            checklistItem("ob-3", "Store launch dates", true, true)
          ],
          goals: "Refresh visual identity and launch expansion announcement with consistent premium positioning.",
          targetKPIs: "Final creative system approved before launch week, launch deck delivered, paid campaign ready.",
          reportingFrequency: "Bi-weekly",
          communicationPreference: "Weekly Call",
          onboardingNotes: "Completed and signed off by both agency and client.",
          completionStatus: "completed",
          status: "completed",
          notes: "Launch-ready.",
          createdAt: isoOffset(-15, 10),
          updatedAt: isoOffset(-10, 16)
        },
        {
          id: onboardingNorthId,
          clientId: clientNorthId,
          serviceType: "Performance Marketing",
          packageType: "Monthly Growth",
          engagementType: "Retainer",
          monthlyFee: 7200,
          contractSigned: true,
          kickoffDate: dayOffset(3),
          accountManagerId: accountManager.id,
          requiredAccesses: [
            checklistItem("na-1", "Meta Ads account admin access", false, true, "Waiting on finance approval."),
            checklistItem("na-2", "GA4 property access", false, true),
            checklistItem("na-3", "CRM lead routing access", true, true)
          ],
          brandAssetsChecklist: [
            checklistItem("nb-1", "Current ads archive", true, true),
            checklistItem("nb-2", "Sales FAQ sheet", false, true),
            checklistItem("nb-3", "Updated brand guide", true, false)
          ],
          goals: "Stabilize CPL under target and formalize monthly reporting cadence.",
          targetKPIs: "Qualified lead volume, CPL, lead-to-visit rate.",
          reportingFrequency: "Monthly",
          communicationPreference: "Slack",
          onboardingNotes: "Kickoff blocked until access pack is complete.",
          completionStatus: "in progress",
          status: "in progress",
          notes: "Blocking checklist items still open.",
          createdAt: isoOffset(-7, 11),
          updatedAt: isoOffset(-1, 9)
        }
      ],
      briefs: [
        {
          id: briefBloomId,
          title: "Bloom Launch Narrative Brief",
          clientId: clientBloomId,
          type: "campaign",
          objective: "Translate the retail expansion into a premium launch story across video, social, and in-store assets.",
          targetAudience: "Style-conscious retail shoppers and launch event attendees.",
          keyMessage: "Bloom Atelier is opening a refined new chapter with elevated in-store experience.",
          requiredDeliverables: ["Hero launch video", "Countdown social set", "Launch event deck"],
          channels: ["Instagram", "Facebook", "In-store screens"],
          deadline: dayOffset(4),
          references: ["Brand refresh deck", "Store reveal storyboard"],
          ownerId: strategist.id,
          approvalRequired: true,
          linkedCampaignId: campaignBloomId,
          linkedEventId: "",
          linkedClientId: clientBloomId,
          status: "approved",
          notes: "Approved brief now drives launch asset production.",
          createdAt: isoOffset(-13, 10),
          updatedAt: isoOffset(-5, 11)
        },
        {
          id: briefNorthCampaignId,
          title: "Northpoint Lead Recovery Performance Brief",
          clientId: clientNorthId,
          type: "campaign",
          objective: "Restore paid lead flow once tracking and ad account access are unlocked.",
          targetAudience: "Property seekers comparing mid-market and premium units.",
          keyMessage: "Northpoint makes high-trust property decisions easier with clearer value messaging.",
          requiredDeliverables: ["Search ad copy matrix", "Offer angle sheet", "Reporting KPI baseline"],
          channels: ["Google Ads", "Meta Ads", "CRM nurture"],
          deadline: dayOffset(6),
          references: ["Last quarter CPL report", "Offer positioning workshop notes"],
          ownerId: strategist.id,
          approvalRequired: true,
          linkedCampaignId: campaignNorthId,
          linkedEventId: "",
          linkedClientId: clientNorthId,
          status: "internal review",
          notes: "Needs final access assumptions before moving active.",
          createdAt: isoOffset(-3, 10),
          updatedAt: isoOffset(-1, 9)
        },
        {
          id: briefNorthEventId,
          title: "Northpoint Investor Roadshow Event Brief",
          clientId: clientNorthId,
          type: "event",
          objective: "Prepare an investor-facing event with crisp stage visuals, a clean run-of-show, and sponsor-ready venue setup.",
          targetAudience: "Investors, partners, and invited decision-makers.",
          keyMessage: "Northpoint is ready for its next growth phase and can present it with confidence.",
          requiredDeliverables: ["Stage visuals", "Run-of-show deck", "Guest welcome signage"],
          channels: ["Venue", "Presentation", "Event collateral"],
          deadline: dayOffset(9),
          references: ["Venue measurements", "Investor deck outline"],
          ownerId: eventCoordinator.id,
          approvalRequired: true,
          linkedCampaignId: "",
          linkedEventId: eventNorthId,
          linkedClientId: clientNorthId,
          status: "client review",
          notes: "Creative production should stay gated until the stage visual direction is approved.",
          createdAt: isoOffset(-2, 10),
          updatedAt: isoOffset(-1, 12)
        }
      ],
      campaigns: [
        {
          id: campaignBloomId,
          clientId: clientBloomId,
          briefId: briefBloomId,
          campaignName: "Bloom Expansion Launch",
          serviceType: "Brand Strategy",
          campaignOwnerId: strategist.id,
          reviewerId: reviewer.id,
          objective: "Prepare launch assets and paid media pack for retail opening.",
          channel: "Instagram, Facebook, In-store",
          priority: "High",
          startDate: dayOffset(-10),
          dueDate: dayOffset(8),
          targetKPIs: "All launch assets approved before go-live, media plan approved, event deck ready.",
          actualKPIs: "Creative system delivered. Final video cut pending approval.",
          plannedBudget: 12500,
          status: "awaiting approval",
          blockers: [
            { id: "block-1", text: "Final video cut awaiting client sign-off.", critical: true, open: true }
          ],
          requiredDeliverableIds: [deliverableBloomId],
          approvalRequired: true,
          nextMilestone: "Approve hero video and confirm launch-day guest note.",
          launchChecklist: [
            checklistItem("cl-1", "Onboarding completed", true, true),
            checklistItem("cl-2", "Hero creative approved", false, true),
            checklistItem("cl-3", "Media budget entered", true, true),
            checklistItem("cl-4", "Report due date defined", true, true)
          ],
          reportDueDate: dayOffset(18),
          relatedInvoiceIds: ["invoice-1"],
          reportCompletedAt: "",
          notes: "Cannot move to scheduled until approval clears.",
          createdAt: isoOffset(-14, 9),
          updatedAt: isoOffset(-1, 16)
        },
        {
          id: campaignNorthId,
          clientId: clientNorthId,
          briefId: briefNorthCampaignId,
          campaignName: "Northpoint Lead Recovery",
          serviceType: "Performance Marketing",
          campaignOwnerId: mediaBuyer.id,
          reviewerId: reviewer.id,
          objective: "Recover lead volume across search and paid social once onboarding unlocks access.",
          channel: "Google Ads, Meta Ads",
          priority: "Critical",
          startDate: dayOffset(4),
          dueDate: dayOffset(34),
          targetKPIs: "Reduce CPL by 12 percent and restore weekly qualified leads.",
          actualKPIs: "Pending launch because onboarding is incomplete.",
          plannedBudget: 9000,
          status: "planning",
          blockers: [
            { id: "block-2", text: "Meta and GA4 access missing from onboarding.", critical: true, open: true }
          ],
          requiredDeliverableIds: [deliverableNorthId],
          approvalRequired: true,
          nextMilestone: "Unlock onboarding access and approve the search copy matrix.",
          launchChecklist: [
            checklistItem("cn-1", "Onboarding completed", false, true),
            checklistItem("cn-2", "Tracking audit finished", false, true),
            checklistItem("cn-3", "Ad copy approved", false, true)
          ],
          reportDueDate: dayOffset(39),
          relatedInvoiceIds: ["invoice-2"],
          reportCompletedAt: "",
          notes: "Launch blocked by onboarding.",
          createdAt: isoOffset(-4, 13),
          updatedAt: isoOffset(-1, 9)
        }
      ],
      deliverables: [
        {
          id: deliverableBloomId,
          title: "Launch Hero Video Cut",
          clientId: clientBloomId,
          campaignId: campaignBloomId,
          eventId: "",
          briefId: briefBloomId,
          type: "Video",
          ownerId: designer.id,
          dueDate: dayOffset(2),
          version: 3,
          status: "client review",
          reviewStatus: "pending client review",
          attachmentReference: "Local reference: bloom/video-cut-v3.mp4",
          notes: "This cut includes updated store reveal sequence.",
          submittedDate: dayOffset(-1),
          finalDeliveryDate: "",
          approvalRequired: true,
          latestApprovalId: approvalBloomId,
          revisionCount: 2,
          finalDeliveryProof: "",
          statusSummary: "Waiting on final client sign-off.",
          createdAt: isoOffset(-9, 15),
          updatedAt: isoOffset(-1, 16)
        },
        {
          id: deliverableNorthId,
          title: "Northpoint Search Ad Copy Matrix",
          clientId: clientNorthId,
          campaignId: campaignNorthId,
          eventId: "",
          briefId: briefNorthCampaignId,
          type: "Copy",
          ownerId: strategist.id,
          dueDate: dayOffset(6),
          version: 1,
          status: "draft",
          reviewStatus: "not submitted",
          attachmentReference: "Workspace note: copy-matrix-v1",
          notes: "Waiting on final product differentiators from client.",
          submittedDate: "",
          finalDeliveryDate: "",
          approvalRequired: true,
          latestApprovalId: "",
          revisionCount: 0,
          finalDeliveryProof: "",
          statusSummary: "Blocked until onboarding access and offer positioning are confirmed.",
          createdAt: isoOffset(-2, 10),
          updatedAt: isoOffset(-1, 10)
        }
      ],
      approvals: [
        {
          id: approvalBloomId,
          deliverableId: deliverableBloomId,
          versionNumber: 3,
          submittedById: designer.id,
          submittedDate: dayOffset(-1),
          reviewOwnerId: reviewer.id,
          status: "pending client review",
          reviewType: "client",
          comments: "Internal QA approved. Shared with Maya for final sign-off.",
          requestedChanges: "Keep alternate CTA ready in case store opening time changes.",
          approvedById: "",
          approvedDate: "",
          revisionCount: 2,
          finalNote: "Awaiting final client response.",
          proofReference: "Comment thread stored in workspace notes.",
          statusSummary: "Pending client review",
          createdAt: isoOffset(-1, 10),
          updatedAt: isoOffset(-1, 15)
        }
      ],
      contentItems: [
        {
          id: "content-1",
          campaignId: campaignBloomId,
          clientId: clientBloomId,
          title: "Countdown Reel",
          platform: "Instagram",
          scheduledDate: dayOffset(3),
          ownerId: designer.id,
          status: "ready",
          deliverableId: deliverableBloomId,
          notes: "Queued after approval finalization.",
          createdAt: isoOffset(-6, 10),
          updatedAt: isoOffset(-1, 10)
        },
        {
          id: "content-2",
          campaignId: campaignNorthId,
          clientId: clientNorthId,
          title: "Lead Nurture Email Draft",
          platform: "Email",
          scheduledDate: dayOffset(7),
          ownerId: strategist.id,
          status: "planned",
          deliverableId: deliverableNorthId,
          notes: "Ready once positioning matrix is approved.",
          createdAt: isoOffset(-1, 10),
          updatedAt: isoOffset(-1, 10)
        }
      ],
      tasks: [
        {
          id: "task-1",
          title: "Collect final opening timeline from retail ops",
          type: "Client Follow-up",
          relatedType: "campaign",
          relatedId: campaignBloomId,
          briefId: briefBloomId,
          clientId: clientBloomId,
          campaignId: campaignBloomId,
          eventId: "",
          deliverableId: "",
          assigneeId: accountManager.id,
          reviewerId: reviewer.id,
          priority: "High",
          dueDate: dayOffset(1),
          checklist: [
            checklistItem("task-1a", "Confirm opening hour", true, true),
            checklistItem("task-1b", "Confirm PR guest list note", false, true)
          ],
          blockers: [],
          status: "in progress",
          completionProofNote: "",
          dependencies: [],
          comments: [
            note("task-note-1", "Retail ops team asked for 24h buffer before final confirmation.", accountManager.id, -1)
          ],
          statusSummary: "Waiting for one more client response.",
          createdAt: isoOffset(-2, 9),
          updatedAt: isoOffset(-1, 14),
          notes: "Cannot close until final guest list note is confirmed."
        },
        {
          id: "task-2",
          title: "Prepare tracking audit checklist",
          type: "Operational",
          relatedType: "campaign",
          relatedId: campaignNorthId,
          briefId: briefNorthCampaignId,
          clientId: clientNorthId,
          campaignId: campaignNorthId,
          eventId: "",
          deliverableId: "",
          assigneeId: mediaBuyer.id,
          reviewerId: reviewer.id,
          priority: "Critical",
          dueDate: dayOffset(4),
          checklist: [
            checklistItem("task-2a", "Confirm GA4 property access", false, true),
            checklistItem("task-2b", "Confirm CRM destination", true, true)
          ],
          blockers: [
            { id: "task-block-1", text: "Waiting for onboarding access pack.", open: true }
          ],
          status: "blocked",
          completionProofNote: "",
          dependencies: [],
          comments: [],
          statusSummary: "Blocked by onboarding access.",
          createdAt: isoOffset(-2, 13),
          updatedAt: isoOffset(-1, 10),
          notes: "Should surface on dashboard as blocked."
        }
      ],
      assets: [
        {
          id: "asset-1",
          title: "Bloom Launch Key Visual",
          type: "Image",
          purpose: "Paid social hero asset",
          clientId: clientBloomId,
          campaignId: campaignBloomId,
          eventId: "",
          deliverableId: deliverableBloomId,
          version: 3,
          status: "ready for review",
          approvalState: "pending client review",
          usageNotes: "Use for reel cover, launch poster, and email header.",
          referenceLabel: "Local reference entry",
          referenceUrl: "workspace://bloom/key-visual-v3",
          metadataNotes: "Metadata-only tracking; binary file not stored in app.",
          createdAt: isoOffset(-8, 10),
          updatedAt: isoOffset(-1, 15)
        }
      ],
      events: [
        {
          id: eventNorthId,
          eventName: "Northpoint Investor Roadshow",
          clientId: clientNorthId,
          eventType: "Launch Event",
          briefId: briefNorthEventId,
          venue: "Bay Hall, Riyadh",
          eventDate: dayOffset(12),
          setupDate: dayOffset(11),
          ownerId: eventCoordinator.id,
          budget: 14000,
          vendorNeeds: [
            { id: "vendor-1", label: "LED wall vendor", status: "confirmed", note: "Deposit paid", cost: 4200 },
            { id: "vendor-2", label: "Hostess staffing", status: "pending", note: "Quote under review", cost: 1600 }
          ],
          deliverableIds: [],
          approvalIds: [],
          status: "vendor coordination",
          timelineChecklist: [
            checklistItem("event-check-1", "Venue confirmed", true, true),
            checklistItem("event-check-2", "Stage visuals approved", false, true),
            checklistItem("event-check-3", "Run-of-show locked", false, true)
          ],
          notes: "Event readiness should remain blocked until creative approvals clear.",
          postEventReportStatus: "pending",
          wrapUpNotes: "",
          createdAt: isoOffset(-3, 12),
          updatedAt: isoOffset(-1, 12)
        }
      ],
      invoices: [
        {
          id: "invoice-1",
          clientId: clientBloomId,
          campaignId: campaignBloomId,
          eventId: "",
          invoiceNumber: "INV-24018",
          dueDate: dayOffset(10),
          amount: 9500,
          paidAmount: 0,
          status: "sent",
          paymentNotes: "Second milestone invoice sent after strategy approval.",
          category: "Project",
          createdAt: isoOffset(-4, 10),
          updatedAt: isoOffset(-4, 10),
          notes: "Awaiting client finance processing."
        },
        {
          id: "invoice-2",
          clientId: clientNorthId,
          campaignId: campaignNorthId,
          eventId: eventNorthId,
          invoiceNumber: "INV-24019",
          dueDate: dayOffset(-2),
          amount: 7200,
          paidAmount: 0,
          status: "overdue",
          paymentNotes: "Retainer renewal not paid yet.",
          category: "Retainer",
          createdAt: isoOffset(-12, 9),
          updatedAt: isoOffset(-2, 10),
          notes: "Needs follow-up this week."
        }
      ],
      expenses: [
        {
          id: "expense-1",
          clientId: clientBloomId,
          campaignId: campaignBloomId,
          eventId: "",
          title: "Video color grade",
          amount: 850,
          date: dayOffset(-2),
          type: "Production",
          notes: "External post-production pass for final cut.",
          status: "recorded",
          createdAt: isoOffset(-2, 14),
          updatedAt: isoOffset(-2, 14)
        },
        {
          id: "expense-2",
          clientId: clientNorthId,
          campaignId: "",
          eventId: eventNorthId,
          title: "LED wall deposit",
          amount: 4200,
          date: dayOffset(-1),
          type: "Vendor",
          notes: "Paid to secure setup slot.",
          status: "recorded",
          createdAt: isoOffset(-1, 10),
          updatedAt: isoOffset(-1, 10)
        }
      ],
      team: [accountManager, strategist, designer, reviewer, mediaBuyer, eventCoordinator],
      prContacts: [
        {
          id: "pr-contact-1",
          name: "Rima Haddad",
          outlet: "Retail Voice Weekly",
          role: "Features Editor",
          email: "rima@retailvoice.local",
          phone: "+961 71 100 555",
          beat: "Retail launches and consumer brands",
          preferredChannel: "Email",
          linkedClientId: clientBloomId,
          notes: "Open to store-launch features when visuals and guest hook are ready.",
          status: "active",
          createdAt: isoOffset(-6, 11),
          updatedAt: isoOffset(-1, 10)
        },
        {
          id: "pr-contact-2",
          name: "Tariq Nabil",
          outlet: "Property Market Journal",
          role: "Contributor",
          email: "tariq@propertymarket.local",
          phone: "+966 50 777 3300",
          beat: "Investor updates and property launches",
          preferredChannel: "WhatsApp",
          linkedClientId: clientNorthId,
          notes: "Wants concise investor angle and venue-ready announcement timing.",
          status: "active",
          createdAt: isoOffset(-3, 9),
          updatedAt: isoOffset(-1, 12)
        }
      ],
      prOutreach: [
        {
          id: "pr-outreach-1",
          title: "Bloom expansion feature pitch",
          clientId: clientBloomId,
          briefId: briefBloomId,
          contactId: "pr-contact-1",
          ownerId: accountManager.id,
          pitchStatus: "follow-up due",
          coverageStatus: "pending",
          pitchDate: dayOffset(-2),
          followUpDate: dayOffset(1),
          outlet: "Retail Voice Weekly",
          notes: "Need final video still and launch quote before second follow-up.",
          linkedTaskId: "task-1",
          status: "follow-up due",
          createdAt: isoOffset(-2, 10),
          updatedAt: isoOffset(-1, 15)
        },
        {
          id: "pr-outreach-2",
          title: "Northpoint investor event media note",
          clientId: clientNorthId,
          briefId: briefNorthEventId,
          contactId: "pr-contact-2",
          ownerId: eventCoordinator.id,
          pitchStatus: "pitched",
          coverageStatus: "pending",
          pitchDate: dayOffset(-1),
          followUpDate: dayOffset(3),
          outlet: "Property Market Journal",
          notes: "Hold full confirmation until hostess staffing vendor is secured.",
          linkedTaskId: "",
          status: "pitched",
          createdAt: isoOffset(-1, 11),
          updatedAt: isoOffset(-1, 12)
        }
      ],
      reportSnapshots: [
        {
          id: "snapshot-1",
          title: "Weekly operations pulse",
          focus: "Operations health",
          generatedAt: isoOffset(-1, 18),
          summary: "One client still onboarding, one campaign waiting on client approval, one invoice overdue.",
          metrics: {
            activeClients: 1,
            onboardingPending: 1,
            pendingApprovals: 1,
            overdueInvoices: 1
          },
          createdAt: isoOffset(-1, 18),
          updatedAt: isoOffset(-1, 18),
          status: "saved",
          notes: "Sample snapshot"
        }
      ],
      activity: [
        {
          id: "activity-1",
          timestamp: isoOffset(-1, 15),
          module: "Approvals",
          action: "Approval requested",
          entityType: "approval",
          entityId: approvalBloomId,
          entityLabel: "Launch Hero Video Cut v3",
          details: "Video cut moved into client review.",
          status: "logged"
        },
        {
          id: "activity-2",
          timestamp: isoOffset(-1, 12),
          module: "Onboarding",
          action: "Onboarding updated",
          entityType: "onboarding",
          entityId: onboardingNorthId,
          entityLabel: "Northpoint Developments onboarding",
          details: "GA4 access remains outstanding.",
          status: "logged"
        },
        {
          id: "activity-3",
          timestamp: isoOffset(-1, 10),
          module: "Finance",
          action: "Invoice overdue",
          entityType: "invoice",
          entityId: "invoice-2",
          entityLabel: "INV-24019",
          details: "Retainer invoice is overdue and requires follow-up.",
          status: "logged"
        }
      ]
    };

    return db;
  }

  window.MAM_Templates = {
    catalog: CATALOG,
    templateKinds: TEMPLATE_KIND_META,
    starterTemplates,
    ensureTemplateCollections,
    getTemplateForm,
    saveTemplate,
    getApplyTemplateForm,
    applyTemplate,
    createSampleWorkspace
  };
})();
