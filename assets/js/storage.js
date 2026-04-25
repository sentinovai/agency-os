/* storage.js - versioned workspace persistence, migration, import/export */
(function(){
  const DB_NS = "AGENCY_OS_DB_V2";
  const BACKUP_NS = "AGENCY_OS_DB_BACKUP_V2";
  const SCHEMA_VERSION = "2.4.0";

  function nowISO(){
    return new Date().toISOString();
  }

  function todayISO(){
    return nowISO().slice(0, 10);
  }

  function uid(prefix){
    const value = (window.crypto && typeof window.crypto.randomUUID === "function")
      ? window.crypto.randomUUID()
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    return prefix ? `${prefix}-${value}` : value;
  }

  function clone(value){
    if (typeof structuredClone === "function"){
      return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value));
  }

  function safeParse(text){
    try {
      return JSON.parse(text);
    } catch (error) {
      return null;
    }
  }

  function createEmptyWorkspace(){
    const stamp = nowISO();
    return {
      meta: {
        schemaVersion: SCHEMA_VERSION,
        workspaceName: "New Agency Workspace",
        createdAt: stamp,
        updatedAt: stamp,
        initializedAt: "",
        sampleWorkspace: false,
        seedMode: "clean",
        workspaceExperienceCompleted: false,
        migrationHistory: []
      },
      settings: {
        theme: "light",
        currency: "USD",
        locale: "en-US",
        reportingDefaultDays: 30,
        activeOperatorId: ""
      },
      leads: [],
      clients: [],
      onboarding: [],
      briefs: [],
      campaigns: [],
      deliverables: [],
      approvals: [],
      contentItems: [],
      tasks: [],
      assets: [],
      events: [],
      invoices: [],
      expenses: [],
      team: [],
      prContacts: [],
      prOutreach: [],
      campaignTemplates: [],
      onboardingTemplates: [],
      eventTemplates: [],
      taskTemplates: [],
      reportSnapshots: [],
      activity: []
    };
  }

  function createWorkspace(seedMode){
    if (seedMode === "sample" && window.MAM_Templates && typeof window.MAM_Templates.createSampleWorkspace === "function"){
      const sample = clone(window.MAM_Templates.createSampleWorkspace());
      sample.meta.schemaVersion = SCHEMA_VERSION;
      sample.meta.workspaceExperienceCompleted = true;
      return sample;
    }
    return createEmptyWorkspace();
  }

  function ensureArray(db, key){
    if (!Array.isArray(db[key])) db[key] = [];
    return db[key];
  }

  function ensureChecklist(items){
    if (!Array.isArray(items)) return [];
    return items.map((item, index)=>({
      id: item.id || uid(`check-${index}`),
      label: String(item.label || item.title || `Checklist item ${index + 1}`).trim(),
      done: Boolean(item.done),
      required: item.required !== false,
      note: String(item.note || "").trim()
    }));
  }

  function ensureNotes(items){
    if (!Array.isArray(items)) return [];
    return items.map((item, index)=>({
      id: item.id || uid(`note-${index}`),
      body: String(item.body || item.text || "").trim(),
      authorId: String(item.authorId || "").trim(),
      createdAt: item.createdAt || nowISO(),
      updatedAt: item.updatedAt || item.createdAt || nowISO()
    })).filter((item)=>item.body);
  }

  function ensureTimelineItems(items){
    return ensureNotes(items);
  }

  function ensureBlockers(items){
    if (!Array.isArray(items)) return [];
    return items.map((item, index)=>({
      id: item.id || uid(`blocker-${index}`),
      text: String(item.text || item.label || "").trim(),
      critical: Boolean(item.critical),
      open: item.open !== false
    })).filter((item)=>item.text);
  }

  function ensureComments(items){
    return ensureNotes(items);
  }

  function ensureVendorNeeds(items){
    if (!Array.isArray(items)) return [];
    return items.map((item, index)=>({
      id: item.id || uid(`vendor-${index}`),
      category: String(item.category || "Vendor").trim(),
      label: String(item.label || "").trim(),
      status: String(item.status || "pending").trim(),
      requiredBy: String(item.requiredBy || "").trim(),
      note: String(item.note || "").trim(),
      cost: Number(item.cost || 0)
    })).filter((item)=>item.label);
  }

  function stampRecord(item, defaults){
    return Object.assign(
      {
        id: uid("record"),
        createdAt: nowISO(),
        updatedAt: nowISO(),
        status: "active",
        notes: ""
      },
      defaults || {},
      item || {}
    );
  }

  function normalizeDb(candidate){
    const db = clone(candidate || createEmptyWorkspace());
    db.meta = Object.assign({}, createEmptyWorkspace().meta, db.meta || {});
    db.meta.schemaVersion = SCHEMA_VERSION;
    db.meta.updatedAt = nowISO();
    db.settings = Object.assign({}, createEmptyWorkspace().settings, db.settings || {});

    ensureArray(db, "leads");
    ensureArray(db, "clients");
    ensureArray(db, "onboarding");
    ensureArray(db, "briefs");
    ensureArray(db, "campaigns");
    ensureArray(db, "deliverables");
    ensureArray(db, "approvals");
    ensureArray(db, "contentItems");
    ensureArray(db, "tasks");
    ensureArray(db, "assets");
    ensureArray(db, "events");
    ensureArray(db, "invoices");
    ensureArray(db, "expenses");
    ensureArray(db, "team");
    ensureArray(db, "prContacts");
    ensureArray(db, "prOutreach");
    ensureArray(db, "campaignTemplates");
    ensureArray(db, "onboardingTemplates");
    ensureArray(db, "eventTemplates");
    ensureArray(db, "taskTemplates");
    ensureArray(db, "reportSnapshots");
    ensureArray(db, "activity");
    if (!String(db.settings.activeOperatorId || "").trim() && db.team[0]?.id){
      db.settings.activeOperatorId = db.team[0].id;
    }

    db.leads = db.leads.map((item)=>stampRecord(item, {
      id: item.id || uid("lead"),
      leadName: String(item.leadName || "").trim(),
      companyName: String(item.companyName || "").trim(),
      contactPerson: String(item.contactPerson || "").trim(),
      email: String(item.email || "").trim(),
      phone: String(item.phone || "").trim(),
      source: String(item.source || "").trim(),
      interestedService: String(item.interestedService || "").trim(),
      estimatedBudgetRange: String(item.estimatedBudgetRange || "").trim(),
      urgency: String(item.urgency || "Normal").trim(),
      meetingStatus: String(item.meetingStatus || "").trim(),
      proposalState: String(item.proposalState || "").trim(),
      nextAction: String(item.nextAction || "").trim(),
      assignedManagerId: String(item.assignedManagerId || "").trim(),
      stage: String(item.stage || "new").trim(),
      nextFollowUpDate: String(item.nextFollowUpDate || "").trim(),
      probability: Number(item.probability || 0),
      notesHistory: ensureNotes(item.notesHistory),
      lostReason: String(item.lostReason || "").trim(),
      convertedClientId: String(item.convertedClientId || "").trim(),
      status: String(item.status || item.stage || "new").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.clients = db.clients.map((item)=>stampRecord(item, {
      id: item.id || uid("client"),
      companyName: String(item.companyName || "").trim(),
      contactPerson: String(item.contactPerson || "").trim(),
      email: String(item.email || "").trim(),
      phone: String(item.phone || "").trim(),
      website: String(item.website || "").trim(),
      primaryServiceCategory: String(item.primaryServiceCategory || "").trim(),
      billingModel: String(item.billingModel || "").trim(),
      monthlyValue: Number(item.monthlyValue || 0),
      contractRenewalDate: String(item.contractRenewalDate || "").trim(),
      paymentStatusSummary: String(item.paymentStatusSummary || "").trim(),
      accountManagerId: String(item.accountManagerId || "").trim(),
      communicationPreference: String(item.communicationPreference || "").trim(),
      clientHealthStatus: String(item.clientHealthStatus || "Watch").trim(),
      originLeadId: String(item.originLeadId || "").trim(),
      onboardingId: String(item.onboardingId || "").trim(),
      clientStatus: String(item.clientStatus || item.status || "onboarding").trim(),
      internalNotesTimeline: ensureTimelineItems(item.internalNotesTimeline),
      notes: String(item.notes || "").trim(),
      status: String(item.status || item.clientStatus || "active").trim()
    }));

    db.onboarding = db.onboarding.map((item)=>stampRecord(item, {
      id: item.id || uid("onboarding"),
      clientId: String(item.clientId || "").trim(),
      serviceType: String(item.serviceType || "").trim(),
      packageType: String(item.packageType || "").trim(),
      engagementType: String(item.engagementType || "").trim(),
      monthlyFee: Number(item.monthlyFee || 0),
      contractSigned: Boolean(item.contractSigned),
      kickoffDate: String(item.kickoffDate || "").trim(),
      accountManagerId: String(item.accountManagerId || "").trim(),
      requiredAccesses: ensureChecklist(item.requiredAccesses),
      brandAssetsChecklist: ensureChecklist(item.brandAssetsChecklist),
      goals: String(item.goals || "").trim(),
      targetKPIs: String(item.targetKPIs || "").trim(),
      reportingFrequency: String(item.reportingFrequency || "").trim(),
      communicationPreference: String(item.communicationPreference || "").trim(),
      onboardingNotes: String(item.onboardingNotes || "").trim(),
      completionStatus: String(item.completionStatus || item.status || "pending").trim(),
      status: String(item.status || item.completionStatus || "pending").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.briefs = db.briefs.map((item)=>stampRecord(item, {
      id: item.id || uid("brief"),
      title: String(item.title || "").trim(),
      clientId: String(item.clientId || item.linkedClientId || "").trim(),
      type: String(item.type || "campaign").trim(),
      objective: String(item.objective || "").trim(),
      targetAudience: String(item.targetAudience || "").trim(),
      keyMessage: String(item.keyMessage || "").trim(),
      requiredDeliverables: Array.isArray(item.requiredDeliverables)
        ? item.requiredDeliverables.map((entry)=>String(entry || "").trim()).filter(Boolean)
        : String(item.requiredDeliverables || "").split(/\r?\n/).map((entry)=>entry.trim()).filter(Boolean),
      channels: Array.isArray(item.channels)
        ? item.channels.map((entry)=>String(entry || "").trim()).filter(Boolean)
        : String(item.channels || "").split(/\r?\n/).map((entry)=>entry.trim()).filter(Boolean),
      deadline: String(item.deadline || "").trim(),
      references: Array.isArray(item.references)
        ? item.references.map((entry)=>String(entry || "").trim()).filter(Boolean)
        : String(item.references || "").split(/\r?\n/).map((entry)=>entry.trim()).filter(Boolean),
      ownerId: String(item.ownerId || "").trim(),
      approvalRequired: item.approvalRequired !== false,
      linkedCampaignId: String(item.linkedCampaignId || item.campaignId || "").trim(),
      linkedEventId: String(item.linkedEventId || item.eventId || "").trim(),
      linkedClientId: String(item.linkedClientId || item.clientId || "").trim(),
      status: String(item.status || "draft").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.campaigns = db.campaigns.map((item)=>stampRecord(item, {
      id: item.id || uid("campaign"),
      clientId: String(item.clientId || "").trim(),
      briefId: String(item.briefId || "").trim(),
      campaignName: String(item.campaignName || "").trim(),
      serviceType: String(item.serviceType || "").trim(),
      campaignOwnerId: String(item.campaignOwnerId || "").trim(),
      reviewerId: String(item.reviewerId || "").trim(),
      objective: String(item.objective || "").trim(),
      channel: String(item.channel || "").trim(),
      priority: String(item.priority || "Normal").trim(),
      startDate: String(item.startDate || "").trim(),
      dueDate: String(item.dueDate || "").trim(),
      targetKPIs: String(item.targetKPIs || "").trim(),
      actualKPIs: String(item.actualKPIs || "").trim(),
      plannedBudget: Number(item.plannedBudget || 0),
      blockers: ensureBlockers(item.blockers),
      requiredDeliverableIds: Array.isArray(item.requiredDeliverableIds) ? item.requiredDeliverableIds.map(String) : [],
      approvalRequired: item.approvalRequired !== false,
      launchChecklist: ensureChecklist(item.launchChecklist),
      nextMilestone: String(item.nextMilestone || "").trim(),
      relatedInvoiceIds: Array.isArray(item.relatedInvoiceIds) ? item.relatedInvoiceIds.map(String) : [],
      reportDueDate: String(item.reportDueDate || "").trim(),
      reportCompletedAt: String(item.reportCompletedAt || "").trim(),
      notes: String(item.notes || "").trim(),
      statusSummary: String(item.statusSummary || "").trim(),
      status: String(item.status || "draft").trim()
    }));

    db.deliverables = db.deliverables.map((item)=>stampRecord(item, {
      id: item.id || uid("deliverable"),
      title: String(item.title || "").trim(),
      clientId: String(item.clientId || "").trim(),
      campaignId: String(item.campaignId || "").trim(),
      eventId: String(item.eventId || "").trim(),
      briefId: String(item.briefId || "").trim(),
      type: String(item.type || "").trim(),
      ownerId: String(item.ownerId || "").trim(),
      dueDate: String(item.dueDate || "").trim(),
      version: Number(item.version || 1),
      reviewStatus: String(item.reviewStatus || "").trim(),
      attachmentReference: String(item.attachmentReference || "").trim(),
      notes: String(item.notes || "").trim(),
      submittedDate: String(item.submittedDate || "").trim(),
      finalDeliveryDate: String(item.finalDeliveryDate || "").trim(),
      approvalRequired: item.approvalRequired !== false,
      latestApprovalId: String(item.latestApprovalId || "").trim(),
      revisionCount: Number(item.revisionCount || 0),
      finalDeliveryProof: String(item.finalDeliveryProof || "").trim(),
      statusSummary: String(item.statusSummary || "").trim(),
      status: String(item.status || "draft").trim()
    }));

    db.approvals = db.approvals.map((item)=>stampRecord(item, {
      id: item.id || uid("approval"),
      deliverableId: String(item.deliverableId || "").trim(),
      versionNumber: Number(item.versionNumber || 1),
      submittedById: String(item.submittedById || "").trim(),
      submittedDate: String(item.submittedDate || "").trim(),
      reviewOwnerId: String(item.reviewOwnerId || "").trim(),
      reviewType: String(item.reviewType || "internal").trim(),
      comments: String(item.comments || "").trim(),
      requestedChanges: String(item.requestedChanges || "").trim(),
      approvedById: String(item.approvedById || "").trim(),
      approvedDate: String(item.approvedDate || "").trim(),
      revisionCount: Number(item.revisionCount || 0),
      finalNote: String(item.finalNote || "").trim(),
      proofReference: String(item.proofReference || "").trim(),
      statusSummary: String(item.statusSummary || "").trim(),
      status: String(item.status || "pending internal review").trim()
    }));

    db.contentItems = db.contentItems.map((item)=>stampRecord(item, {
      id: item.id || uid("content"),
      campaignId: String(item.campaignId || "").trim(),
      clientId: String(item.clientId || "").trim(),
      title: String(item.title || "").trim(),
      platform: String(item.platform || "").trim(),
      scheduledDate: String(item.scheduledDate || "").trim(),
      ownerId: String(item.ownerId || "").trim(),
      deliverableId: String(item.deliverableId || "").trim(),
      status: String(item.status || "planned").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.tasks = db.tasks.map((item)=>stampRecord(item, {
      id: item.id || uid("task"),
      title: String(item.title || "").trim(),
      type: String(item.type || "").trim(),
      relatedType: String(item.relatedType || "").trim(),
      relatedId: String(item.relatedId || "").trim(),
      briefId: String(item.briefId || "").trim(),
      clientId: String(item.clientId || "").trim(),
      campaignId: String(item.campaignId || "").trim(),
      eventId: String(item.eventId || "").trim(),
      deliverableId: String(item.deliverableId || "").trim(),
      assigneeId: String(item.assigneeId || "").trim(),
      reviewerId: String(item.reviewerId || "").trim(),
      priority: String(item.priority || "Normal").trim(),
      dueDate: String(item.dueDate || "").trim(),
      checklist: ensureChecklist(item.checklist),
      blockers: ensureBlockers(item.blockers),
      completionProofNote: String(item.completionProofNote || "").trim(),
      dependencies: Array.isArray(item.dependencies) ? item.dependencies.map(String) : [],
      comments: ensureComments(item.comments),
      statusSummary: String(item.statusSummary || "").trim(),
      status: String(item.status || "todo").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.assets = db.assets.map((item)=>stampRecord(item, {
      id: item.id || uid("asset"),
      title: String(item.title || "").trim(),
      type: String(item.type || "").trim(),
      purpose: String(item.purpose || "").trim(),
      clientId: String(item.clientId || "").trim(),
      campaignId: String(item.campaignId || "").trim(),
      eventId: String(item.eventId || "").trim(),
      deliverableId: String(item.deliverableId || "").trim(),
      version: Number(item.version || 1),
      approvalState: String(item.approvalState || "").trim(),
      usageNotes: String(item.usageNotes || "").trim(),
      referenceLabel: String(item.referenceLabel || "").trim(),
      referenceUrl: String(item.referenceUrl || "").trim(),
      metadataNotes: String(item.metadataNotes || "").trim(),
      status: String(item.status || "draft").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.events = db.events.map((item)=>stampRecord(item, {
      id: item.id || uid("event"),
      eventName: String(item.eventName || "").trim(),
      clientId: String(item.clientId || "").trim(),
      eventType: String(item.eventType || "").trim(),
      briefId: String(item.briefId || "").trim(),
      venue: String(item.venue || "").trim(),
      eventDate: String(item.eventDate || "").trim(),
      setupDate: String(item.setupDate || "").trim(),
      ownerId: String(item.ownerId || "").trim(),
      budget: Number(item.budget || 0),
      vendorNeeds: ensureVendorNeeds(item.vendorNeeds),
      deliverableIds: Array.isArray(item.deliverableIds) ? item.deliverableIds.map(String) : [],
      approvalIds: Array.isArray(item.approvalIds) ? item.approvalIds.map(String) : [],
      timelineChecklist: ensureChecklist(item.timelineChecklist),
      postEventReportStatus: String(item.postEventReportStatus || "pending").trim(),
      wrapUpNotes: String(item.wrapUpNotes || "").trim(),
      status: String(item.status || "inquiry").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.invoices = db.invoices.map((item)=>stampRecord(item, {
      id: item.id || uid("invoice"),
      clientId: String(item.clientId || "").trim(),
      campaignId: String(item.campaignId || "").trim(),
      eventId: String(item.eventId || "").trim(),
      invoiceNumber: String(item.invoiceNumber || "").trim(),
      dueDate: String(item.dueDate || "").trim(),
      amount: Number(item.amount || 0),
      paidAmount: Number(item.paidAmount || 0),
      paymentNotes: String(item.paymentNotes || "").trim(),
      category: String(item.category || "").trim(),
      notes: String(item.notes || "").trim(),
      status: String(item.status || "draft").trim()
    }));

    db.expenses = db.expenses.map((item)=>stampRecord(item, {
      id: item.id || uid("expense"),
      clientId: String(item.clientId || "").trim(),
      campaignId: String(item.campaignId || "").trim(),
      eventId: String(item.eventId || "").trim(),
      title: String(item.title || "").trim(),
      amount: Number(item.amount || 0),
      date: String(item.date || "").trim(),
      type: String(item.type || "").trim(),
      notes: String(item.notes || "").trim(),
      status: String(item.status || "recorded").trim()
    }));

    db.team = db.team.map((item)=>stampRecord(item, {
      id: item.id || uid("team"),
      name: String(item.name || "").trim(),
      role: String(item.role || "").trim(),
      department: String(item.department || "").trim(),
      availabilityStatus: String(item.availabilityStatus || "Available").trim(),
      colorTag: String(item.colorTag || "#165d5d").trim(),
      responsibilityAreas: Array.isArray(item.responsibilityAreas)
        ? item.responsibilityAreas.map((entry)=>String(entry || "").trim()).filter(Boolean)
        : String(item.responsibilityAreas || "").split(/\r?\n/).map((entry)=>entry.trim()).filter(Boolean),
      defaultTaskTypes: Array.isArray(item.defaultTaskTypes)
        ? item.defaultTaskTypes.map((entry)=>String(entry || "").trim()).filter(Boolean)
        : String(item.defaultTaskTypes || "").split(/\r?\n/).map((entry)=>entry.trim()).filter(Boolean),
      email: String(item.email || "").trim(),
      notes: String(item.notes || "").trim(),
      status: String(item.status || "active").trim()
    }));

    db.prContacts = db.prContacts.map((item)=>stampRecord(item, {
      id: item.id || uid("pr-contact"),
      name: String(item.name || "").trim(),
      outlet: String(item.outlet || "").trim(),
      role: String(item.role || "").trim(),
      email: String(item.email || "").trim(),
      phone: String(item.phone || "").trim(),
      beat: String(item.beat || "").trim(),
      preferredChannel: String(item.preferredChannel || "").trim(),
      linkedClientId: String(item.linkedClientId || item.clientId || "").trim(),
      notes: String(item.notes || "").trim(),
      status: String(item.status || "active").trim()
    }));

    db.prOutreach = db.prOutreach.map((item)=>stampRecord(item, {
      id: item.id || uid("pr-outreach"),
      title: String(item.title || "").trim(),
      clientId: String(item.clientId || "").trim(),
      briefId: String(item.briefId || "").trim(),
      contactId: String(item.contactId || "").trim(),
      ownerId: String(item.ownerId || "").trim(),
      pitchStatus: String(item.pitchStatus || "draft").trim(),
      coverageStatus: String(item.coverageStatus || "not secured").trim(),
      pitchDate: String(item.pitchDate || "").trim(),
      followUpDate: String(item.followUpDate || "").trim(),
      outlet: String(item.outlet || "").trim(),
      notes: String(item.notes || "").trim(),
      linkedTaskId: String(item.linkedTaskId || "").trim(),
      status: String(item.status || item.pitchStatus || "draft").trim()
    }));

    db.campaignTemplates = db.campaignTemplates.map((item)=>stampRecord(item, {
      id: item.id || uid("campaign-template"),
      kind: "campaign",
      builtIn: Boolean(item.builtIn),
      name: String(item.name || "").trim(),
      description: String(item.description || "").trim(),
      briefType: String(item.briefType || "campaign").trim(),
      defaultServiceType: String(item.defaultServiceType || "").trim(),
      defaultObjective: String(item.defaultObjective || "").trim(),
      deliverableTypes: Array.isArray(item.deliverableTypes) ? item.deliverableTypes.map(String).filter(Boolean) : [],
      checklist: Array.isArray(item.checklist) ? item.checklist.map(String).filter(Boolean) : [],
      taskSequence: Array.isArray(item.taskSequence) ? item.taskSequence.map(String).filter(Boolean) : [],
      targetKPIs: String(item.targetKPIs || "").trim(),
      approvalMode: String(item.approvalMode || "client").trim(),
      status: String(item.status || "active").trim()
    }));

    db.onboardingTemplates = db.onboardingTemplates.map((item)=>stampRecord(item, {
      id: item.id || uid("onboarding-template"),
      kind: "onboarding",
      builtIn: Boolean(item.builtIn),
      name: String(item.name || "").trim(),
      description: String(item.description || "").trim(),
      serviceType: String(item.serviceType || "").trim(),
      packageType: String(item.packageType || "").trim(),
      engagementType: String(item.engagementType || "Retainer").trim(),
      requiredAccesses: Array.isArray(item.requiredAccesses) ? item.requiredAccesses.map(String).filter(Boolean) : [],
      brandAssets: Array.isArray(item.brandAssets) ? item.brandAssets.map(String).filter(Boolean) : [],
      kickoffTasks: Array.isArray(item.kickoffTasks) ? item.kickoffTasks.map(String).filter(Boolean) : [],
      reportingFrequency: String(item.reportingFrequency || "").trim(),
      communicationPreference: String(item.communicationPreference || "Email").trim(),
      goalsPrompt: String(item.goalsPrompt || "").trim(),
      status: String(item.status || "active").trim()
    }));

    db.eventTemplates = db.eventTemplates.map((item)=>stampRecord(item, {
      id: item.id || uid("event-template"),
      kind: "event",
      builtIn: Boolean(item.builtIn),
      name: String(item.name || "").trim(),
      description: String(item.description || "").trim(),
      briefType: String(item.briefType || "event").trim(),
      eventType: String(item.eventType || "Brand Activation").trim(),
      deliverableTypes: Array.isArray(item.deliverableTypes) ? item.deliverableTypes.map(String).filter(Boolean) : [],
      checklist: Array.isArray(item.checklist) ? item.checklist.map(String).filter(Boolean) : [],
      taskSequence: Array.isArray(item.taskSequence) ? item.taskSequence.map(String).filter(Boolean) : [],
      vendorNeeds: ensureVendorNeeds(item.vendorNeeds),
      status: String(item.status || "active").trim()
    }));

    db.taskTemplates = db.taskTemplates.map((item)=>stampRecord(item, {
      id: item.id || uid("task-template"),
      kind: "task",
      builtIn: Boolean(item.builtIn),
      name: String(item.name || "").trim(),
      description: String(item.description || "").trim(),
      taskType: String(item.taskType || "Operational").trim(),
      priority: String(item.priority || "Normal").trim(),
      checklist: Array.isArray(item.checklist) ? item.checklist.map(String).filter(Boolean) : [],
      statusSummary: String(item.statusSummary || "").trim(),
      status: String(item.status || "active").trim()
    }));

    db.reportSnapshots = db.reportSnapshots.map((item)=>stampRecord(item, {
      id: item.id || uid("snapshot"),
      title: String(item.title || "").trim(),
      focus: String(item.focus || "").trim(),
      generatedAt: String(item.generatedAt || nowISO()).trim(),
      summary: String(item.summary || "").trim(),
      metrics: typeof item.metrics === "object" && item.metrics ? item.metrics : {},
      status: String(item.status || "saved").trim(),
      notes: String(item.notes || "").trim()
    }));

    db.activity = db.activity.map((item)=>({
      id: item.id || uid("activity"),
      timestamp: item.timestamp || nowISO(),
      module: String(item.module || "").trim(),
      action: String(item.action || "").trim(),
      entityType: String(item.entityType || "").trim(),
      entityId: String(item.entityId || "").trim(),
      entityLabel: String(item.entityLabel || "").trim(),
      details: String(item.details || "").trim(),
      status: String(item.status || "logged").trim()
    }));

    if (window.MAM_Templates?.ensureTemplateCollections){
      window.MAM_Templates.ensureTemplateCollections(db);
    }
    return db;
  }

  function createTeamFromLegacy(legacy){
    const names = new Set();
    (legacy.tasks || []).forEach((task)=>{
      if (task.owner) names.add(String(task.owner).trim());
    });
    const team = Array.from(names)
      .filter(Boolean)
      .map((name, index)=>({
        id: uid(`team${index + 1}`),
        name,
        role: "Team Member",
        department: "Operations",
        availabilityStatus: "Available",
        colorTag: "#165d5d",
        email: "",
        notes: "Migrated from legacy workspace owner field.",
        status: "active",
        createdAt: nowISO(),
        updatedAt: nowISO()
      }));
    return team;
  }

  function buildOnboardingFromClient(clientId){
    return {
      id: uid("onboarding"),
      clientId,
      serviceType: "",
      packageType: "",
      engagementType: "",
      monthlyFee: 0,
      contractSigned: true,
      kickoffDate: "",
      accountManagerId: "",
      requiredAccesses: [
        { id: uid("check"), label: "Legacy workspace migration completed", done: true, required: true, note: "" }
      ],
      brandAssetsChecklist: [
        { id: uid("check"), label: "Legacy client record imported", done: true, required: true, note: "" }
      ],
      goals: "",
      targetKPIs: "",
      reportingFrequency: "",
      communicationPreference: "",
      onboardingNotes: "Created automatically during migration from legacy workspace.",
      completionStatus: "completed",
      status: "completed",
      notes: "Migration-generated onboarding record.",
      createdAt: nowISO(),
      updatedAt: nowISO()
    };
  }

  function mapLegacyStatus(status){
    const value = String(status || "").toLowerCase();
    if (value === "active") return "running";
    if (value === "planned") return "planning";
    if (value === "paused") return "paused";
    if (value === "completed") return "completed";
    return "draft";
  }

  function migrateLegacy(legacy){
    const db = createEmptyWorkspace();
    const stamp = nowISO();
    const team = createTeamFromLegacy(legacy);
    const ownerLookup = new Map(team.map((member)=>[member.name.toLowerCase(), member.id]));

    const clientOnboardingMap = new Map();
    db.team = team;

    db.clients = (legacy.clients || []).map((client)=>{
      const id = client.id || uid("client");
      const onboarding = buildOnboardingFromClient(id);
      clientOnboardingMap.set(id, onboarding.id);
      db.onboarding.push(onboarding);
      return {
        id,
        companyName: String(client.company || "").trim(),
        contactPerson: String(client.contact || "").trim(),
        email: String(client.email || "").trim(),
        phone: "",
        website: String(client.website || "").trim(),
        primaryServiceCategory: String(client.industry || "").trim(),
        billingModel: "",
        monthlyValue: 0,
        contractRenewalDate: "",
        paymentStatusSummary: "",
        accountManagerId: "",
        communicationPreference: "",
        clientHealthStatus: "Watch",
        originLeadId: "",
        onboardingId: onboarding.id,
        clientStatus: "active",
        internalNotesTimeline: client.notes ? [{ id: uid("note"), body: String(client.notes), authorId: "", createdAt: stamp, updatedAt: stamp }] : [],
        notes: "Migrated from legacy workspace.",
        status: "active",
        createdAt: client.createdAt || stamp,
        updatedAt: client.updatedAt || stamp
      };
    });

    db.campaigns = (legacy.campaigns || []).map((campaign)=>({
      id: campaign.id || uid("campaign"),
      clientId: String(campaign.clientId || "").trim(),
      campaignName: String(campaign.name || "").trim(),
      serviceType: "",
      campaignOwnerId: "",
      reviewerId: "",
      objective: String(campaign.objective || "").trim(),
      channel: Array.isArray(campaign.platforms) ? campaign.platforms.join(", ") : "",
      priority: "Normal",
      startDate: String(campaign.startDate || "").trim(),
      dueDate: String(campaign.endDate || "").trim(),
      targetKPIs: "",
      actualKPIs: "",
      plannedBudget: Number(campaign.budget || 0),
      blockers: [],
      requiredDeliverableIds: [],
      approvalRequired: false,
      launchChecklist: [
        { id: uid("check"), label: "Legacy migration review complete", done: true, required: true, note: "" }
      ],
      reportDueDate: "",
      reportCompletedAt: "",
      notes: "Migrated from legacy workspace.",
      statusSummary: "",
      status: mapLegacyStatus(campaign.status),
      createdAt: campaign.createdAt || stamp,
      updatedAt: campaign.updatedAt || stamp
    }));

    db.tasks = (legacy.tasks || []).map((task)=>({
      id: task.id || uid("task"),
      title: String(task.title || "").trim(),
      type: "Operational",
      relatedType: "campaign",
      relatedId: String(task.campaignId || "").trim(),
      clientId: db.campaigns.find((campaign)=>campaign.id === task.campaignId)?.clientId || "",
      campaignId: String(task.campaignId || "").trim(),
      eventId: "",
      deliverableId: "",
      assigneeId: ownerLookup.get(String(task.owner || "").toLowerCase()) || "",
      reviewerId: "",
      priority: "Normal",
      dueDate: String(task.dueDate || "").trim(),
      checklist: [],
      blockers: [],
      completionProofNote: "",
      dependencies: [],
      comments: task.notes ? [{ id: uid("note"), body: String(task.notes), authorId: "", createdAt: stamp, updatedAt: stamp }] : [],
      statusSummary: "",
      status: task.status === "done" ? "done" : task.status === "in_progress" ? "in progress" : "todo",
      notes: "Migrated from legacy workspace.",
      createdAt: task.createdAt || stamp,
      updatedAt: task.updatedAt || stamp
    }));

    db.contentItems = (legacy.posts || []).map((post)=>({
      id: post.id || uid("content"),
      campaignId: String(post.campaignId || "").trim(),
      clientId: db.campaigns.find((campaign)=>campaign.id === post.campaignId)?.clientId || "",
      title: String(post.caption || post.platform || "Planned content").trim().slice(0, 60),
      platform: String(post.platform || "").trim(),
      scheduledDate: String(post.publishDate || "").trim(),
      ownerId: "",
      deliverableId: "",
      status: post.status === "published" ? "published" : "planned",
      notes: String(post.caption || "").trim(),
      createdAt: post.createdAt || stamp,
      updatedAt: post.updatedAt || stamp
    }));

    db.assets = (legacy.media || []).map((asset)=>({
      id: asset.id || uid("asset"),
      title: String(asset.title || "").trim(),
      type: String(asset.type || "Reference").trim(),
      purpose: "",
      clientId: db.campaigns.find((campaign)=>campaign.id === asset.campaignId)?.clientId || "",
      campaignId: String(asset.campaignId || "").trim(),
      eventId: "",
      deliverableId: "",
      version: 1,
      approvalState: "",
      usageNotes: String(asset.notes || "").trim(),
      referenceLabel: "Migrated reference",
      referenceUrl: String(asset.url || "").trim(),
      metadataNotes: "Migrated from legacy media library.",
      status: "approved",
      notes: "Migrated from legacy workspace.",
      createdAt: asset.createdAt || stamp,
      updatedAt: asset.updatedAt || stamp
    }));

    db.meta.workspaceName = "Agency Workspace";
    db.meta.initializedAt = stamp;
    db.meta.workspaceExperienceCompleted = true;
    db.meta.migrationHistory.push({
      id: uid("migration"),
      migratedAt: stamp,
      fromVersion: legacy?.meta?.version || "legacy",
      toVersion: SCHEMA_VERSION,
      summary: "Migrated legacy clients, campaigns, tasks, posts, and media into the new agency workspace schema."
    });
    db.activity.push({
      id: uid("activity"),
      timestamp: stamp,
      module: "Workspace",
      action: "Migration completed",
      entityType: "workspace",
      entityId: "workspace",
      entityLabel: db.meta.workspaceName,
      details: "Legacy workspace data was upgraded into the agency operating system schema.",
      status: "logged"
    });

    return normalizeDb(db);
  }

  function looksLikeLegacy(candidate){
    return candidate &&
      typeof candidate === "object" &&
      Array.isArray(candidate.clients) &&
      Array.isArray(candidate.campaigns) &&
      Array.isArray(candidate.tasks) &&
      Array.isArray(candidate.media) &&
      !Array.isArray(candidate.onboarding);
  }

  function load(){
    const raw = localStorage.getItem(DB_NS);
    if (!raw) return createEmptyWorkspace();
    const parsed = safeParse(raw);
    if (!parsed) return createEmptyWorkspace();
    if (looksLikeLegacy(parsed)) return migrateLegacy(parsed);
    return normalizeDb(parsed);
  }

  function save(db){
    const normalized = normalizeDb(db);
    normalized.meta.updatedAt = nowISO();
    localStorage.setItem(DB_NS, JSON.stringify(normalized));
    return normalized;
  }

  function createBackup(db){
    localStorage.setItem(BACKUP_NS, JSON.stringify(db));
  }

  function loadBackup(){
    const raw = localStorage.getItem(BACKUP_NS);
    const parsed = safeParse(raw);
    if (!parsed) return null;
    return looksLikeLegacy(parsed) ? migrateLegacy(parsed) : normalizeDb(parsed);
  }

  function exportJSON(db){
    return JSON.stringify(normalizeDb(db), null, 2);
  }

  function validateImport(candidate){
    if (!candidate || typeof candidate !== "object"){
      return { ok: false, error: "Invalid JSON workspace." };
    }
    try {
      const migrated = looksLikeLegacy(candidate) ? migrateLegacy(candidate) : normalizeDb(candidate);
      return { ok: true, data: migrated };
    } catch (error) {
      return { ok: false, error: "The file could not be migrated safely." };
    }
  }

  function importJSON(text){
    const parsed = safeParse(text);
    const validation = validateImport(parsed);
    if (!validation.ok) return validation;
    const current = load();
    createBackup(current);
    const nextDb = normalizeDb(validation.data);
    nextDb.meta.workspaceExperienceCompleted = true;
    save(nextDb);
    return { ok: true, data: nextDb };
  }

  function reset(seedMode){
    const current = load();
    createBackup(current);
    const nextDb = createWorkspace(seedMode || "clean");
    nextDb.meta.initializedAt = nowISO();
    nextDb.meta.seedMode = seedMode || "clean";
    nextDb.meta.workspaceExperienceCompleted = true;
    save(nextDb);
    return nextDb;
  }

  function markWorkspaceReady(db, options){
    const nextDb = normalizeDb(db);
    nextDb.meta.initializedAt = nextDb.meta.initializedAt || nowISO();
    nextDb.meta.workspaceExperienceCompleted = true;
    nextDb.meta.seedMode = options?.seedMode || nextDb.meta.seedMode || "clean";
    if (options?.workspaceName){
      nextDb.meta.workspaceName = String(options.workspaceName).trim();
    }
    return save(nextDb);
  }

  function downloadText(filename, text, mimeType){
    const blob = new Blob([text], { type: mimeType || "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 300);
  }

  window.MAM_Storage = {
    DB_NS,
    BACKUP_NS,
    SCHEMA_VERSION,
    uid,
    nowISO,
    todayISO,
    clone,
    createWorkspace,
    createEmptyWorkspace,
    normalizeDb,
    validateImport,
    exportJSON,
    importJSON,
    load,
    save,
    reset,
    loadBackup,
    createBackup,
    markWorkspaceReady,
    downloadText
  };
})();
