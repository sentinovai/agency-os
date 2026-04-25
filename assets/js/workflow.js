/* workflow.js - validation, relationships, workflow gates, metrics, activity */
(function(){
  const Storage = window.MAM_Storage;
  const UI = window.MAM_UI;

  function required(value, label){
    return String(value || "").trim() ? null : `${label} is required.`;
  }

  function email(value, label){
    if (!value) return null;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim()) ? null : `${label} must be a valid email address.`;
  }

  function nonNegative(value, label){
    return Number(value || 0) >= 0 ? null : `${label} cannot be negative.`;
  }

  function dateOrder(start, end, labels){
    if (!start || !end) return null;
    const startDate = UI.parseDate(start);
    const endDate = UI.parseDate(end);
    if (!startDate || !endDate) return null;
    return endDate >= startDate ? null : `${labels?.end || "End date"} must be on or after ${labels?.start || "start date"}.`;
  }

  function clampProbability(value){
    const numeric = Number(value || 0);
    if (Number.isNaN(numeric)) return 0;
    return Math.max(0, Math.min(100, Math.round(numeric)));
  }

  function lookupById(list, id){
    return (list || []).find((item)=>item.id === id) || null;
  }

  function getTeamMember(db, id){
    return lookupById(db.team, id);
  }

  function getClient(db, id){
    return lookupById(db.clients, id);
  }

  function getLead(db, id){
    return lookupById(db.leads, id);
  }

  function getCampaign(db, id){
    return lookupById(db.campaigns, id);
  }

  function getDeliverable(db, id){
    return lookupById(db.deliverables, id);
  }

  function getApproval(db, id){
    return lookupById(db.approvals, id);
  }

  function getTask(db, id){
    return lookupById(db.tasks, id);
  }

  function getEvent(db, id){
    return lookupById(db.events, id);
  }

  function getOnboardingByClient(db, clientId){
    return db.onboarding.find((item)=>item.clientId === clientId) || null;
  }

  function getBrief(db, id){
    return lookupById(db.briefs, id);
  }

  function teamName(db, id){
    return getTeamMember(db, id)?.name || "Unassigned";
  }

  function clientName(db, id){
    return getClient(db, id)?.companyName || "Unknown client";
  }

  function campaignName(db, id){
    return getCampaign(db, id)?.campaignName || "Unknown campaign";
  }

  function deliverableTitle(db, id){
    return getDeliverable(db, id)?.title || "Unknown deliverable";
  }

  function eventName(db, id){
    return getEvent(db, id)?.eventName || "Unknown event";
  }

  function briefTitle(db, id){
    return getBrief(db, id)?.title || "No brief linked";
  }

  function listCampaignDeliverables(db, campaignId){
    return db.deliverables.filter((item)=>item.campaignId === campaignId);
  }

  function listCampaignApprovals(db, campaignId){
    const deliverableIds = listCampaignDeliverables(db, campaignId).map((item)=>item.id);
    return db.approvals.filter((item)=>deliverableIds.includes(item.deliverableId));
  }

  function listClientCampaigns(db, clientId){
    return db.campaigns.filter((item)=>item.clientId === clientId);
  }

  function listClientDeliverables(db, clientId){
    return db.deliverables.filter((item)=>item.clientId === clientId);
  }

  function listClientApprovals(db, clientId){
    const deliverableIds = listClientDeliverables(db, clientId).map((item)=>item.id);
    return db.approvals.filter((item)=>deliverableIds.includes(item.deliverableId));
  }

  function listClientInvoices(db, clientId){
    return db.invoices.filter((item)=>item.clientId === clientId);
  }

  function listClientEvents(db, clientId){
    return db.events.filter((item)=>item.clientId === clientId);
  }

  function listClientTasks(db, clientId){
    return db.tasks.filter((item)=>item.clientId === clientId);
  }

  function listBriefCampaigns(db, briefId){
    return db.campaigns.filter((item)=>item.briefId === briefId);
  }

  function listBriefEvents(db, briefId){
    return db.events.filter((item)=>item.briefId === briefId);
  }

  function listBriefDeliverables(db, briefId){
    return db.deliverables.filter((item)=>item.briefId === briefId);
  }

  function listBriefTasks(db, briefId){
    return db.tasks.filter((item)=>item.briefId === briefId);
  }

  function checklistProgress(items){
    const list = Array.isArray(items) ? items : [];
    const total = list.length;
    const requiredTotal = list.filter((item)=>item.required !== false).length;
    const done = list.filter((item)=>item.done).length;
    const requiredDone = list.filter((item)=>item.required !== false && item.done).length;
    return {
      total,
      done,
      pending: Math.max(0, total - done),
      percent: total ? Math.round((done / total) * 100) : 0,
      requiredTotal,
      requiredDone,
      isComplete: requiredTotal ? requiredDone === requiredTotal : total === done
    };
  }

  function onboardingProgress(onboarding){
    if (!onboarding) return { total: 0, done: 0, percent: 0, isComplete: false };
    const access = checklistProgress(onboarding.requiredAccesses);
    const brand = checklistProgress(onboarding.brandAssetsChecklist);
    const total = access.requiredTotal + brand.requiredTotal + 2;
    let done = access.requiredDone + brand.requiredDone;
    if (onboarding.contractSigned) done += 1;
    if (onboarding.kickoffDate) done += 1;
    return {
      total,
      done,
      percent: total ? Math.round((done / total) * 100) : 0,
      isComplete: done >= total && onboarding.completionStatus === "completed"
    };
  }

  function onboardingMissingItems(onboarding){
    if (!onboarding){
      return [{ section: "record", label: "Create onboarding record" }];
    }
    const items = [];
    if (!onboarding.contractSigned){
      items.push({ section: "commercial", label: "Contract signed" });
    }
    if (!onboarding.kickoffDate){
      items.push({ section: "commercial", label: "Kickoff date scheduled" });
    }
    (onboarding.requiredAccesses || [])
      .filter((item)=>item.required !== false && !item.done)
      .forEach((item)=>items.push({ section: "access", label: item.label }));
    (onboarding.brandAssetsChecklist || [])
      .filter((item)=>item.required !== false && !item.done)
      .forEach((item)=>items.push({ section: "assets", label: item.label }));
    if (!String(onboarding.goals || "").trim()){
      items.push({ section: "strategy", label: "Goals and objectives" });
    }
    if (!String(onboarding.targetKPIs || "").trim()){
      items.push({ section: "strategy", label: "Target KPIs" });
    }
    return items;
  }

  function briefCompleteness(brief){
    if (!brief){
      return { total: 0, done: 0, percent: 0, isComplete: false, missing: ["Create a brief"] };
    }
    const checks = [
      { key: "title", ok: Boolean(String(brief.title || "").trim()), label: "Title" },
      { key: "objective", ok: Boolean(String(brief.objective || "").trim()), label: "Objective" },
      { key: "targetAudience", ok: Boolean(String(brief.targetAudience || "").trim()), label: "Target audience" },
      { key: "keyMessage", ok: Boolean(String(brief.keyMessage || "").trim()), label: "Key message" },
      { key: "deliverables", ok: Array.isArray(brief.requiredDeliverables) && brief.requiredDeliverables.length > 0, label: "Required deliverables" },
      { key: "channels", ok: Array.isArray(brief.channels) && brief.channels.length > 0, label: "Channels" },
      { key: "deadline", ok: Boolean(String(brief.deadline || "").trim()), label: "Deadline" },
      { key: "owner", ok: Boolean(String(brief.ownerId || "").trim()), label: "Owner" }
    ];
    const done = checks.filter((item)=>item.ok).length;
    return {
      total: checks.length,
      done,
      percent: checks.length ? Math.round((done / checks.length) * 100) : 0,
      isComplete: done === checks.length,
      missing: checks.filter((item)=>!item.ok).map((item)=>item.label)
    };
  }

  function isOnboardingComplete(db, clientId){
    const onboarding = getOnboardingByClient(db, clientId);
    if (!onboarding) return false;
    const progress = onboardingProgress(onboarding);
    return progress.isComplete;
  }

  function leadPipelineIntelligence(lead){
    const warnings = [];
    const nextFollowUpDays = UI.daysUntil(lead.nextFollowUpDate);
    if (nextFollowUpDays !== null && nextFollowUpDays < 0 && !["won", "lost"].includes(lead.stage)){
      warnings.push("Follow-up overdue");
    }
    if (!String(lead.nextAction || "").trim() && !["won", "lost"].includes(lead.stage)){
      warnings.push("Next action missing");
    }
    const createdDate = UI.parseDate(lead.createdAt);
    if (createdDate && !["won", "lost"].includes(lead.stage)){
      const ageDays = Math.floor((Date.now() - createdDate.getTime()) / 86400000);
      if (ageDays >= 14){
        warnings.push("Lead is stale");
      }
    }
    if (String(lead.stage || "").toLowerCase() === "proposal sent" && !String(lead.proposalState || "").trim()){
      warnings.push("Proposal follow-up missing");
    }
    return {
      warnings,
      isAtRisk: warnings.length > 0
    };
  }

  function getCampaignActualSpend(db, campaignId){
    return db.expenses
      .filter((item)=>item.campaignId === campaignId)
      .reduce((sum, item)=>sum + Number(item.amount || 0), 0);
  }

  function getEventActualSpend(db, eventId){
    return db.expenses
      .filter((item)=>item.eventId === eventId)
      .reduce((sum, item)=>sum + Number(item.amount || 0), 0);
  }

  function getOutstandingAmount(invoice){
    return Math.max(0, Number(invoice.amount || 0) - Number(invoice.paidAmount || 0));
  }

  function hasOpenCriticalBlocker(blockers){
    return (blockers || []).some((item)=>item.open !== false && item.critical);
  }

  function deliverableHasApprovedFlow(db, deliverableId){
    const approvals = db.approvals
      .filter((item)=>item.deliverableId === deliverableId)
      .sort((a, b)=>Number(b.versionNumber || 0) - Number(a.versionNumber || 0));
    if (!approvals.length) return false;
    return approvals[0].status === "approved";
  }

  function campaignReadiness(db, campaign){
    const onboardingComplete = isOnboardingComplete(db, campaign.clientId);
    const brief = getBrief(db, campaign.briefId);
    const briefStatus = String(brief?.status || "").toLowerCase();
    const briefReady = Boolean(brief) && ["approved", "active"].includes(briefStatus) && briefCompleteness(brief).isComplete;
    const checklist = checklistProgress(campaign.launchChecklist);
    const deliverables = listCampaignDeliverables(db, campaign.id);
    const requiredDeliverablesReady = !campaign.requiredDeliverableIds.length || campaign.requiredDeliverableIds.every((id)=>{
      const deliverable = getDeliverable(db, id);
      if (!deliverable) return false;
      if (!deliverable.approvalRequired) return ["approved", "delivered"].includes(deliverable.status);
      return deliverableHasApprovedFlow(db, id);
    });
    const openCriticalBlockers = hasOpenCriticalBlocker(campaign.blockers);
    const pendingRevisions = listCampaignApprovals(db, campaign.id).some((approval)=>approval.status === "changes requested");
    return {
      onboardingComplete,
      briefReady,
      checklistComplete: checklist.isComplete,
      requiredDeliverablesReady,
      openCriticalBlockers,
      pendingRevisions,
      launchAllowed: onboardingComplete && briefReady && checklist.isComplete && requiredDeliverablesReady && !openCriticalBlockers && !pendingRevisions
    };
  }

  function campaignCanMoveToStatus(db, campaign, nextStatus){
    if (!campaign) return { ok: false, error: "Campaign not found." };
    const current = String(campaign.status || "").toLowerCase();
    const next = String(nextStatus || "").toLowerCase();
    const readiness = campaignReadiness(db, campaign);

    if (["scheduled", "running"].includes(next) && !readiness.launchAllowed){
      if (!readiness.onboardingComplete) return { ok: false, error: "Campaign cannot launch until onboarding is fully completed." };
      if (!readiness.briefReady) return { ok: false, error: "Campaign cannot launch until a complete approved brief is linked." };
      if (!readiness.requiredDeliverablesReady) return { ok: false, error: "Campaign cannot launch until required deliverables are approved." };
      if (!readiness.checklistComplete) return { ok: false, error: "Campaign cannot launch until the launch checklist is complete." };
      if (readiness.openCriticalBlockers) return { ok: false, error: "Campaign cannot launch while critical blockers are still open." };
      if (readiness.pendingRevisions) return { ok: false, error: "Campaign cannot launch while approvals still have requested changes." };
    }

    if (next === "completed"){
      if (!readiness.briefReady) return { ok: false, error: "Campaign cannot be completed without a complete approved brief in its history." };
      if (!campaign.reportDueDate) return { ok: false, error: "Campaign cannot be completed until a report due date is set." };
      if (!campaign.reportCompletedAt) return { ok: false, error: "Campaign cannot be completed until reporting is marked as complete." };
      if (hasOpenCriticalBlocker(campaign.blockers)) return { ok: false, error: "Campaign cannot be completed while critical blockers remain unresolved." };
      const unresolvedDeliverables = listCampaignDeliverables(db, campaign.id)
        .filter((item)=>!["approved", "delivered", "archived"].includes(item.status));
      if (unresolvedDeliverables.length){
        return { ok: false, error: "Campaign cannot be completed while deliverables still require work or approval." };
      }
    }

    if (["production", "awaiting approval", "approved", "scheduled", "running", "completed"].includes(next) && !campaign.briefId){
      return { ok: false, error: "Link a brief before moving this campaign into production or launch stages." };
    }

    if (current === next) return { ok: true };
    return { ok: true };
  }

  function eventReadiness(db, event){
    if (!event){
      return {
        checklistComplete: false,
        approvalsReady: false,
        openVendorGaps: true,
        briefReady: false,
        deliverablesReady: false,
        deliverableCount: 0,
        pendingVendorItems: [],
        blockers: ["Event record is missing."],
        blockerCount: 1,
        done: 0,
        total: 5,
        percent: 0,
        score: 0,
        ready: false
      };
    }
    const checklist = checklistProgress(event.timelineChecklist);
    const approvalIds = Array.isArray(event.approvalIds) ? event.approvalIds : [];
    const approvalsReady = !approvalIds.length || approvalIds.every((id)=>getApproval(db, id)?.status === "approved");
    const pendingVendorItems = (event.vendorNeeds || []).filter((item)=>String(item.status || "").toLowerCase() === "pending");
    const openVendorGaps = pendingVendorItems.length > 0;
    const brief = getBrief(db, event.briefId);
    const briefReady = Boolean(brief) && ["approved", "active"].includes(String(brief.status || "").toLowerCase()) && briefCompleteness(brief).isComplete;
    const deliverables = db.deliverables.filter((item)=>item.eventId === event.id);
    const deliverablesReady = deliverables.length > 0 && deliverables.every((deliverable)=>{
      if (deliverable.approvalRequired){
        return deliverableHasApprovedFlow(db, deliverable.id);
      }
      return ["approved", "delivered", "archived"].includes(String(deliverable.status || "").toLowerCase());
    });
    const readinessChecks = [
      briefReady,
      checklist.isComplete,
      !openVendorGaps,
      deliverablesReady,
      approvalsReady
    ];
    const done = readinessChecks.filter(Boolean).length;
    const total = readinessChecks.length;
    const percent = total ? Math.round((done / total) * 100) : 0;
    const blockers = [];
    if (!event.briefId){
      blockers.push("Event brief is missing.");
    } else if (!briefReady){
      blockers.push("Event brief is incomplete or not approved.");
    }
    if (!deliverables.length){
      blockers.push("No event deliverables are linked.");
    } else if (!deliverablesReady){
      blockers.push("Event deliverables are not fully approved or delivered.");
    }
    if (openVendorGaps){
      blockers.push(`${pendingVendorItems.length} vendor item${pendingVendorItems.length === 1 ? " is" : "s are"} still pending.`);
    }
    if (!checklist.isComplete){
      blockers.push(`${checklist.pending} readiness checklist item${checklist.pending === 1 ? " is" : "s are"} still incomplete.`);
    }
    if (!approvalsReady){
      blockers.push("Required approvals are still pending.");
    }
    return {
      checklistComplete: checklist.isComplete,
      approvalsReady,
      openVendorGaps,
      briefReady,
      deliverablesReady,
      deliverableCount: deliverables.length,
      pendingVendorItems,
      blockers,
      blockerCount: blockers.length,
      done,
      total,
      percent,
      score: percent,
      ready: blockers.length === 0
    };
  }

  function eventCanMoveToStatus(db, event, nextStatus){
    if (!event) return { ok: false, error: "Event not found." };
    const next = String(nextStatus || "").toLowerCase();
    const readiness = eventReadiness(db, event);
    if (["creative production", "awaiting approval", "ready", "live", "completed"].includes(next) && !event.briefId){
      return { ok: false, error: "Link an approved event brief before moving this event into production or live stages." };
    }
    if (["ready", "live"].includes(next)){
      if (!readiness.briefReady) return { ok: false, error: "Event cannot move forward until its brief is complete and approved." };
      if (!readiness.checklistComplete) return { ok: false, error: "Event cannot move forward until the readiness checklist is complete." };
      if (!readiness.approvalsReady) return { ok: false, error: "Event cannot move forward until required approvals are approved." };
      if (!readiness.deliverablesReady) return { ok: false, error: "Event cannot move forward until required deliverables are linked and ready." };
      if (readiness.openVendorGaps) return { ok: false, error: "Event cannot move forward while vendor items are still pending." };
    }
    if (next === "completed" && event.postEventReportStatus !== "completed"){
      return { ok: false, error: "Event cannot be completed until the post-event report status is marked completed." };
    }
    return { ok: true };
  }

  function taskCanMoveToStatus(db, task, nextStatus){
    if (!task) return { ok: false, error: "Task not found." };
    const next = String(nextStatus || "").toLowerCase();
    const checklist = checklistProgress(task.checklist);
    const hasOpenBlockers = (task.blockers || []).some((item)=>item.open !== false);
    if (next === "done"){
      if (!checklist.isComplete && task.checklist.length){
        return { ok: false, error: "Task cannot be marked done until every required checklist item is complete." };
      }
      if (hasOpenBlockers){
        return { ok: false, error: "Task cannot be marked done while blockers are still open." };
      }
      const unresolvedDependencies = (task.dependencies || []).filter((id)=>getTask(db, id)?.status !== "done");
      if (unresolvedDependencies.length){
        return { ok: false, error: "Task cannot be marked done until all dependencies are complete." };
      }
    }
    if (next === "waiting review" && !task.reviewerId){
      return { ok: false, error: "Assign a reviewer before moving a task into waiting review." };
    }
    if (next === "blocked" && !hasOpenBlockers){
      return { ok: false, error: "Add an open blocker before marking a task as blocked." };
    }
    return { ok: true };
  }

  function leadCanMoveToStage(lead, nextStage, extra){
    const next = String(nextStage || "").toLowerCase();
    if (next === "won"){
      if (!lead.companyName || !lead.contactPerson) return { ok: false, error: "Won leads need both company and contact person before conversion." };
    }
    if (next === "lost" && !String(extra?.lostReason || lead.lostReason || "").trim()){
      return { ok: false, error: "Lost leads require a lost reason." };
    }
    return { ok: true };
  }

  function canConvertLead(db, lead){
    if (!lead) return { ok: false, error: "Lead not found." };
    if (lead.stage !== "won") return { ok: false, error: "Only won leads can be converted into clients." };
    if (lead.convertedClientId) return { ok: false, error: "This lead has already been converted." };
    return { ok: true };
  }

  function addActivity(db, payload){
    const entry = {
      id: Storage.uid("activity"),
      timestamp: Storage.nowISO(),
      module: String(payload.module || "Workspace"),
      action: String(payload.action || "Updated"),
      entityType: String(payload.entityType || ""),
      entityId: String(payload.entityId || ""),
      entityLabel: String(payload.entityLabel || ""),
      details: String(payload.details || ""),
      status: "logged"
    };
    db.activity.unshift(entry);
    db.activity = db.activity.slice(0, 200);
    return entry;
  }

  function workloadSummary(db){
    return db.team.map((member)=>({
      teamId: member.id,
      name: member.name,
      openTasks: db.tasks.filter((task)=>task.assigneeId === member.id && task.status !== "done").length,
      completedTasks: db.tasks.filter((task)=>task.assigneeId === member.id && task.status === "done").length,
      overdueTasks: db.tasks.filter((task)=>{
        const days = UI.daysUntil(task.dueDate);
        return task.assigneeId === member.id && days !== null && days < 0 && task.status !== "done";
      }).length,
      blockedTasks: db.tasks.filter((task)=>task.assigneeId === member.id && task.status === "blocked").length,
      approvalsWaiting: db.approvals.filter((approval)=>approval.reviewOwnerId === member.id && approval.status !== "approved").length,
      campaignsOwned: db.campaigns.filter((campaign)=>campaign.campaignOwnerId === member.id).length,
      eventsOwned: db.events.filter((event)=>event.ownerId === member.id).length,
      briefsOwned: db.briefs.filter((brief)=>brief.ownerId === member.id).length
    }));
  }

  function overdueFollowUps(db){
    return db.leads.filter((lead)=>{
      const days = UI.daysUntil(lead.nextFollowUpDate);
      return days !== null && days < 0 && !["won", "lost"].includes(lead.stage);
    });
  }

  function dashboardMetrics(db){
    const activeClients = db.clients.filter((client)=>client.clientStatus === "active").length;
    const onboardingPending = db.onboarding.filter((item)=>item.completionStatus !== "completed").length;
    const campaignsNeedingApproval = db.campaigns.filter((campaign)=>campaign.status === "awaiting approval").length;
    const campaignsRunning = db.campaigns.filter((campaign)=>campaign.status === "running").length;
    const overdueDeliverables = db.deliverables.filter((deliverable)=>{
      const days = UI.daysUntil(deliverable.dueDate);
      return days !== null && days < 0 && !["approved", "delivered", "archived"].includes(deliverable.status);
    }).length;
    const approvalsWaiting = db.approvals.filter((approval)=>!["approved", "rejected"].includes(approval.status)).length;
    const eventsApproaching = db.events.filter((event)=>{
      const days = UI.daysUntil(event.eventDate);
      return days !== null && days >= 0 && days <= 14 && !["completed", "archived"].includes(event.status);
    }).length;
    const unpaidInvoices = db.invoices.reduce((sum, invoice)=>sum + getOutstandingAmount(invoice), 0);
    const blockedTasks = db.tasks.filter((task)=>task.status === "blocked").length;
    const leadAlerts = overdueFollowUps(db).length;
    return {
      activeClients,
      onboardingPending,
      campaignsNeedingApproval,
      campaignsRunning,
      overdueDeliverables,
      approvalsWaiting,
      eventsApproaching,
      unpaidInvoices,
      blockedTasks,
      leadAlerts
    };
  }

  function financeSummary(db){
    const revenue = db.invoices.filter((invoice)=>invoice.status === "paid")
      .reduce((sum, invoice)=>sum + Number(invoice.paidAmount || invoice.amount || 0), 0);
    const outstanding = db.invoices
      .filter((invoice)=>invoice.status !== "cancelled")
      .reduce((sum, invoice)=>sum + getOutstandingAmount(invoice), 0);
    const overdueCount = db.invoices.filter((invoice)=>{
      const days = UI.daysUntil(invoice.dueDate);
      return invoice.status !== "paid" && invoice.status !== "cancelled" && getOutstandingAmount(invoice) > 0 && days !== null && days < 0;
    }).length;
    const upcomingDue = db.invoices.filter((invoice)=>{
      const days = UI.daysUntil(invoice.dueDate);
      return invoice.status !== "paid" && invoice.status !== "cancelled" && days !== null && days >= 0 && days <= 7;
    });
    const spend = db.expenses.reduce((sum, expense)=>sum + Number(expense.amount || 0), 0);
    const marginEstimate = revenue ? revenue - spend : null;
    const paymentRiskClients = db.clients.map((client)=>({
      client,
      overdueInvoices: listClientInvoices(db, client.id).filter((invoice)=>{
        const days = UI.daysUntil(invoice.dueDate);
        return invoice.status !== "paid" && invoice.status !== "cancelled" && getOutstandingAmount(invoice) > 0 && days !== null && days < 0;
      }).length,
      outstanding: listClientInvoices(db, client.id).reduce((sum, invoice)=>sum + getOutstandingAmount(invoice), 0)
    })).filter((item)=>item.overdueInvoices || item.outstanding);
    return {
      revenue,
      outstanding,
      overdueCount,
      upcomingDueCount: upcomingDue.length,
      upcomingDueTotal: upcomingDue.reduce((sum, invoice)=>sum + getOutstandingAmount(invoice), 0),
      spend,
      marginEstimate,
      paymentRiskClients
    };
  }

  function reportMetrics(db){
    const finance = financeSummary(db);
    const workload = workloadSummary(db);
    return {
      finance,
      workload,
      overdueTasks: db.tasks.filter((task)=>{
        const days = UI.daysUntil(task.dueDate);
        return days !== null && days < 0 && task.status !== "done";
      }),
      pendingApprovals: db.approvals.filter((approval)=>!["approved", "rejected"].includes(approval.status)),
      eventReadiness: db.events.map((event)=>({
        event,
        readiness: eventReadiness(db, event)
      })),
      clientHealth: db.clients.map((client)=>({
        client,
        campaigns: listClientCampaigns(db, client.id).length,
        deliverables: listClientDeliverables(db, client.id).filter((item)=>!["approved", "delivered", "archived"].includes(item.status)).length,
        approvals: listClientApprovals(db, client.id).filter((item)=>!["approved", "rejected"].includes(item.status)).length,
        overdueInvoices: listClientInvoices(db, client.id).filter((invoice)=>invoice.status === "overdue").length
      }))
    };
  }

  function clientOperatingState(db, client){
    const onboarding = getOnboardingByClient(db, client.id);
    const missingItems = onboardingMissingItems(onboarding);
    return {
      stage: client.clientStatus,
      blocked: client.clientStatus !== "active",
      blockingReason: missingItems.length ? `${missingItems[0].label} is still incomplete.` : "",
      nextAction: missingItems.length ? `Complete ${missingItems[0].label}.` : "Review account health and delivery load.",
      ownerId: onboarding?.accountManagerId || client.accountManagerId || ""
    };
  }

  function campaignOperatingState(db, campaign){
    const readiness = campaignReadiness(db, campaign);
    const brief = getBrief(db, campaign.briefId);
    const openApproval = listCampaignApprovals(db, campaign.id).find((approval)=>!["approved", "rejected"].includes(approval.status));
    let blockingReason = "";
    let nextAction = "";
    if (!readiness.onboardingComplete){
      const onboarding = getOnboardingByClient(db, campaign.clientId);
      const missing = onboardingMissingItems(onboarding);
      blockingReason = "Onboarding is incomplete.";
      nextAction = missing.length ? `Complete ${missing[0].label}.` : "Continue onboarding.";
    } else if (!campaign.briefId){
      blockingReason = "Brief is missing.";
      nextAction = "Link a brief before production.";
    } else if (!readiness.briefReady){
      const completeness = briefCompleteness(brief);
      blockingReason = "Brief is not approved or complete.";
      nextAction = completeness.missing.length ? `Complete ${completeness.missing[0]}.` : "Approve the brief.";
    } else if (!readiness.requiredDeliverablesReady){
      blockingReason = "Required deliverables are not approved yet.";
      nextAction = openApproval ? "Review the waiting approval." : "Submit the required deliverable for review.";
    } else if (!readiness.checklistComplete){
      blockingReason = "Launch checklist is incomplete.";
      const item = (campaign.launchChecklist || []).find((entry)=>!entry.done);
      nextAction = item ? `Complete ${item.label}.` : "Finish the launch checklist.";
    } else if (readiness.openCriticalBlockers){
      const blocker = (campaign.blockers || []).find((entry)=>entry.open !== false && entry.critical);
      blockingReason = blocker ? blocker.text : "Critical blocker is still open.";
      nextAction = "Resolve blocker before launch.";
    } else if (readiness.pendingRevisions){
      blockingReason = "Revision cycle is still open.";
      nextAction = "Resolve requested changes before launch.";
    }
    return {
      stage: campaign.status,
      blocked: !readiness.launchAllowed,
      blockingReason,
      nextAction: nextAction || (readiness.launchAllowed ? "Campaign can move to scheduled or running." : "Review readiness."),
      ownerId: campaign.campaignOwnerId || campaign.reviewerId || ""
    };
  }

  function deliverableOperatingState(db, deliverable){
    const latestApproval = getApproval(db, deliverable.latestApprovalId);
    let blockingReason = "";
    let nextAction = "";
    if (deliverable.briefId){
      const brief = getBrief(db, deliverable.briefId);
      if (!brief || !["approved", "active"].includes(String(brief.status || "").toLowerCase())){
        blockingReason = "Brief approval is missing.";
        nextAction = "Approve the linked brief before final delivery.";
      }
    }
    if (!blockingReason && deliverable.approvalRequired && !latestApproval){
      blockingReason = "Approval record is missing.";
      nextAction = "Create an approval step for this version.";
    } else if (!blockingReason && latestApproval?.status === "changes requested"){
      blockingReason = "Requested changes are still open.";
      nextAction = "Resolve revisions before final delivery.";
    } else if (!blockingReason && deliverable.approvalRequired && latestApproval && latestApproval.status !== "approved"){
      blockingReason = "Approval is still pending.";
      nextAction = "Review now and decide on this version.";
    }
    return {
      stage: deliverable.status,
      blocked: Boolean(blockingReason),
      blockingReason,
      nextAction: nextAction || "Deliverable is ready for the next production step.",
      ownerId: deliverable.ownerId || latestApproval?.reviewOwnerId || ""
    };
  }

  function taskOperatingState(db, task){
    const rule = taskCanMoveToStatus(db, task, task.status);
    const blocker = (task.blockers || []).find((item)=>item.open !== false);
    const dependency = (task.dependencies || []).find((id)=>getTask(db, id)?.status !== "done");
    return {
      stage: task.status,
      blocked: task.status === "blocked" || Boolean(blocker) || Boolean(dependency),
      blockingReason: task.status === "blocked"
        ? (blocker?.text || "Task is blocked.")
        : dependency
          ? "A dependency is still incomplete."
          : (rule.ok ? "" : rule.error || ""),
      nextAction: dependency
        ? "Complete the dependency first."
        : blocker
          ? "Resolve the blocker."
          : task.status === "waiting review"
            ? "Reviewer action is required."
            : "Continue execution.",
      ownerId: task.assigneeId || task.reviewerId || ""
    };
  }

  function eventOperatingState(db, event){
    const readiness = eventReadiness(db, event);
    const pendingVendor = readiness.pendingVendorItems?.[0];
    const checklistItem = (event.timelineChecklist || []).find((item)=>!item.done);
    const deliverables = db.deliverables.filter((item)=>item.eventId === event.id);
    const pendingDeliverable = deliverables.find((deliverable)=>{
      if (deliverable.approvalRequired){
        return !deliverableHasApprovedFlow(db, deliverable.id);
      }
      return !["approved", "delivered", "archived"].includes(String(deliverable.status || "").toLowerCase());
    });
    return {
      stage: event.status,
      blocked: !readiness.ready,
      blockingReason: !event.briefId
        ? "Event brief is missing."
        : !readiness.briefReady
          ? "Event brief is incomplete or not approved."
          : pendingVendor
            ? `${pendingVendor.label} is still pending.`
            : !deliverables.length
              ? "Event deliverables are missing."
              : pendingDeliverable
                ? `${pendingDeliverable.title} is not ready for live execution.`
            : checklistItem
              ? `${checklistItem.label} is still incomplete.`
              : !readiness.approvalsReady
                ? "Required approvals are still pending."
                : "",
      nextAction: !event.briefId
        ? "Create or link the event brief."
        : pendingVendor
          ? `Confirm ${pendingVendor.label}.`
          : !deliverables.length
            ? "Add the required event deliverables."
            : pendingDeliverable
              ? `Advance ${pendingDeliverable.title} through review.`
          : checklistItem
            ? `Complete ${checklistItem.label}.`
            : !readiness.approvalsReady
              ? "Clear approvals before ready/live."
              : "Event can move forward.",
      ownerId: event.ownerId || ""
    };
  }

  function invoiceOperatingState(invoice){
    const days = UI.daysUntil(invoice.dueDate);
    const outstanding = getOutstandingAmount(invoice);
    const isOverdue = invoice.status !== "paid" && invoice.status !== "cancelled" && outstanding > 0 && days !== null && days < 0;
    return {
      stage: isOverdue ? "overdue" : invoice.status,
      blocked: isOverdue,
      blockingReason: isOverdue ? "Invoice is overdue and creates account risk." : "",
      nextAction: invoice.status === "paid"
        ? "Payment is complete."
        : isOverdue
          ? "Follow up the overdue payment."
          : days !== null && days <= 7
            ? "Prepare payment follow-up before the due date."
            : outstanding
              ? "Track outstanding balance."
              : "Review invoice state.",
      ownerId: ""
    };
  }

  window.MAM_Workflow = {
    Validation: {
      required,
      email,
      nonNegative,
      dateOrder,
      clampProbability
    },
    Relations: {
      getTeamMember,
      getClient,
      getLead,
      getCampaign,
      getBrief,
      getDeliverable,
      getApproval,
      getTask,
      getEvent,
      getOnboardingByClient,
      teamName,
      clientName,
      campaignName,
      deliverableTitle,
      eventName,
      briefTitle,
      listCampaignDeliverables,
      listCampaignApprovals,
      listClientCampaigns,
      listClientDeliverables,
      listClientApprovals,
      listClientInvoices,
      listClientEvents,
      listClientTasks,
      listBriefCampaigns,
      listBriefDeliverables,
      listBriefEvents,
      listBriefTasks
    },
    Progress: {
      checklistProgress,
      onboardingProgress,
      onboardingMissingItems,
      briefCompleteness,
      campaignReadiness,
      eventReadiness
    },
    Rules: {
      campaignCanMoveToStatus,
      eventCanMoveToStatus,
      taskCanMoveToStatus,
      leadCanMoveToStage,
      canConvertLead,
      isOnboardingComplete
    },
    Metrics: {
      dashboardMetrics,
      financeSummary,
      reportMetrics,
      workloadSummary,
      getCampaignActualSpend,
      getEventActualSpend,
      overdueFollowUps,
      leadPipelineIntelligence
    },
    OperatingState: {
      clientOperatingState,
      campaignOperatingState,
      deliverableOperatingState,
      taskOperatingState,
      eventOperatingState,
      invoiceOperatingState
    },
    Activity: {
      addActivity
    }
  };
})();
