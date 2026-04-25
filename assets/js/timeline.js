/* timeline.js - unified operations timeline across modules */
(function(){
  const UI = window.MAM_UI;
  const Workflow = window.MAM_Workflow;

  function parseDate(value){
    return UI.parseDate(value);
  }

  function sortByDate(items){
    return items.slice().sort((a, b)=>{
      const left = parseDate(a.date)?.getTime() || 0;
      const right = parseDate(b.date)?.getTime() || 0;
      if (left !== right) return left - right;
      return String(a.title || "").localeCompare(String(b.title || ""));
    });
  }

  function labelTone(value){
    return ({
      overdue: "danger",
      blocked: "danger",
      "waiting approval": "warning",
      waiting: "warning",
      upcoming: "primary",
      completed: "success",
      paid: "success",
      unpaid: "warning",
      ready: "success"
    })[String(value || "").toLowerCase()] || "neutral";
  }

  function makeItem(payload){
    return Object.assign({
      id: "",
      type: "generic",
      title: "",
      clientId: "",
      clientName: "Internal",
      module: "",
      sourceId: "",
      date: "",
      status: "upcoming",
      ownerId: "",
      riskState: "upcoming",
      actionLabel: "Open",
      entityType: "",
      summary: "",
      secondaryDate: "",
      relatedDate: "",
      importance: 1
    }, payload || {});
  }

  function deliverableActionLabel(state){
    if (state.blocked && String(state.blockingReason || "").toLowerCase().includes("approval")) return "Review Approval";
    if (state.blocked && String(state.blockingReason || "").toLowerCase().includes("changes")) return "Resolve Revision";
    if (String(state.stage || "").toLowerCase() === "approved") return "Finalize Delivery";
    return "Open Deliverable";
  }

  function invoiceActionLabel(state){
    if (state.stage === "overdue") return "Review Invoice";
    if (state.stage === "paid") return "View Invoice";
    return "Mark as Paid";
  }

  function timelineStatus(item){
    const days = UI.daysUntil(item.date);
    if (item.type === "invoice" && item.status === "paid") return "paid";
    if (item.type === "invoice" && item.status === "unpaid" && days !== null && days < 0) return "overdue";
    if (item.riskState === "blocked") return "blocked";
    if (days !== null && days < 0 && !["paid", "completed", "archived"].includes(String(item.status || "").toLowerCase())) return "overdue";
    if (item.riskState === "waiting approval") return "waiting approval";
    if (["completed", "paid"].includes(String(item.status || "").toLowerCase())) return item.status;
    if (item.riskState === "ready") return "ready";
    return "upcoming";
  }

  function buildTaskItems(db){
    return db.tasks
      .filter((task)=>task.dueDate)
      .map((task)=>{
        const state = Workflow.OperatingState.taskOperatingState(db, task);
        const status = state.blocked ? "blocked" : task.status === "done" ? "completed" : task.status;
        return makeItem({
          id: `timeline-task-${task.id}`,
          type: "task",
          title: task.title,
          clientId: task.clientId,
          clientName: Workflow.Relations.clientName(db, task.clientId),
          module: "Tasks",
          sourceId: task.id,
          entityType: "task",
          date: task.dueDate,
          status,
          ownerId: task.assigneeId || task.reviewerId || "",
          riskState: state.blocked ? "blocked" : (task.status === "waiting review" ? "waiting approval" : "upcoming"),
          actionLabel: state.blocked ? "Resolve Blocker" : task.status === "waiting review" ? "Mark Ready for Review" : "Complete Task",
          summary: state.blockingReason || state.nextAction,
          importance: state.blocked ? 3 : (task.priority === "High" ? 2 : 1)
        });
      });
  }

  function buildDeliverableItems(db){
    return db.deliverables
      .filter((deliverable)=>deliverable.dueDate)
      .map((deliverable)=>{
        const state = Workflow.OperatingState.deliverableOperatingState(db, deliverable);
        return makeItem({
          id: `timeline-deliverable-${deliverable.id}`,
          type: "deliverable",
          title: `${deliverable.title} v${deliverable.version || 1}`,
          clientId: deliverable.clientId,
          clientName: Workflow.Relations.clientName(db, deliverable.clientId),
          module: "Deliverables",
          sourceId: deliverable.id,
          entityType: "deliverable",
          date: deliverable.dueDate,
          status: deliverable.finalDeliveryStatus === "delivered" ? "completed" : deliverable.status,
          ownerId: deliverable.ownerId || deliverable.reviewerId || "",
          riskState: state.blocked ? (String(state.blockingReason || "").toLowerCase().includes("approval") ? "waiting approval" : "blocked") : "upcoming",
          actionLabel: deliverableActionLabel(state),
          summary: state.blockingReason || state.nextAction,
          importance: state.blocked ? 3 : 2
        });
      });
  }

  function buildApprovalItems(db){
    return db.approvals
      .filter((approval)=>approval.submittedDate)
      .map((approval)=>{
        const deliverable = Workflow.Relations.getDeliverable(db, approval.deliverableId);
        const clientId = deliverable?.clientId || "";
        const status = String(approval.status || "").toLowerCase();
        return makeItem({
          id: `timeline-approval-${approval.id}`,
          type: "approval",
          title: `${Workflow.Relations.deliverableTitle(db, approval.deliverableId)} v${approval.versionNumber || 1}`,
          clientId,
          clientName: Workflow.Relations.clientName(db, clientId),
          module: "Approvals",
          sourceId: approval.id,
          entityType: "approval",
          date: approval.submittedDate,
          status: ["approved", "rejected"].includes(status) ? status : "pending",
          ownerId: approval.reviewOwnerId || "",
          riskState: status === "changes requested" ? "blocked" : (status === "approved" ? "ready" : "waiting approval"),
          actionLabel: status === "changes requested" ? "Request Changes" : (status === "approved" ? "View Approval" : "Review Approval"),
          summary: approval.requestedChanges || approval.comments || `${UI.labelize(status || "pending review")} in ${UI.labelize(approval.reviewType || "review")} queue.`,
          importance: status === "approved" ? 1 : 3,
          secondaryDate: approval.approvedDate || ""
        });
      });
  }

  function buildCampaignItems(db){
    const items = [];
    db.campaigns.forEach((campaign)=>{
      const state = Workflow.OperatingState.campaignOperatingState(db, campaign);
      const common = {
        clientId: campaign.clientId,
        clientName: Workflow.Relations.clientName(db, campaign.clientId),
        ownerId: state.ownerId || campaign.ownerId || campaign.reviewerId || "",
        entityType: "campaign",
        sourceId: campaign.id,
        importance: state.blocked ? 3 : 2
      };
      if (campaign.startDate){
        items.push(makeItem(Object.assign({}, common, {
          id: `timeline-campaign-start-${campaign.id}`,
          type: "campaign",
          title: `${campaign.campaignName} launch window`,
          module: "Marketing",
          date: campaign.startDate,
          status: state.blocked ? "blocked" : campaign.status,
          riskState: state.blocked ? (String(state.blockingReason || "").toLowerCase().includes("approval") ? "waiting approval" : "blocked") : "upcoming",
          actionLabel: state.blocked ? "Resolve Gate" : "Review Campaign",
          summary: state.blockingReason || state.nextAction,
          relatedDate: campaign.dueDate || ""
        })));
      }
      if (campaign.reportDueDate){
        items.push(makeItem(Object.assign({}, common, {
          id: `timeline-campaign-report-${campaign.id}`,
          type: "campaign",
          title: `${campaign.campaignName} report due`,
          module: "Marketing",
          date: campaign.reportDueDate,
          status: campaign.status === "completed" ? "completed" : "upcoming",
          riskState: campaign.status === "completed" ? "ready" : "upcoming",
          actionLabel: "Review Campaign",
          summary: campaign.status === "completed" ? "Campaign is completed and report timing is visible." : (campaign.nextMilestone || "Prepare reporting and milestone updates."),
          relatedDate: campaign.dueDate || ""
        })));
      }
    });
    return items;
  }

  function buildEventItems(db){
    const items = [];
    db.events.forEach((event)=>{
      const state = Workflow.OperatingState.eventOperatingState(db, event);
      const readiness = Workflow.Progress.eventReadiness(db, event);
      const summary = state.blocked
        ? `${state.blockingReason} ${readiness.blockerCount ? `(${readiness.blockerCount} blocker${readiness.blockerCount === 1 ? "" : "s"})` : ""}`.trim()
        : `Event ready: ${readiness.percent}%`;
      if (event.setupDate){
        items.push(makeItem({
          id: `timeline-event-setup-${event.id}`,
          type: "event",
          title: `${event.eventName} setup`,
          clientId: event.clientId,
          clientName: Workflow.Relations.clientName(db, event.clientId),
          module: "Events",
          sourceId: event.id,
          entityType: "event",
          date: event.setupDate,
          status: state.blocked ? "blocked" : "upcoming",
          ownerId: event.ownerId,
          riskState: state.blocked ? "blocked" : "upcoming",
          actionLabel: state.blocked ? "Continue Planning" : "Open Event Plan",
          summary,
          relatedDate: event.eventDate || "",
          importance: state.blocked ? 3 : 2
        }));
      }
      if (event.eventDate){
        items.push(makeItem({
          id: `timeline-event-live-${event.id}`,
          type: "event",
          title: event.eventName,
          clientId: event.clientId,
          clientName: Workflow.Relations.clientName(db, event.clientId),
          module: "Events",
          sourceId: event.id,
          entityType: "event",
          date: event.eventDate,
          status: state.blocked ? "blocked" : event.status,
          ownerId: event.ownerId,
          riskState: state.blocked ? "blocked" : (readiness.percent >= 100 ? "ready" : "upcoming"),
          actionLabel: state.blocked ? "Continue Planning" : "Open Event Plan",
          summary,
          importance: state.blocked ? 3 : 2
        }));
      }
    });
    return items;
  }

  function buildInvoiceItems(db){
    return db.invoices
      .filter((invoice)=>invoice.dueDate)
      .map((invoice)=>{
        const state = Workflow.OperatingState.invoiceOperatingState(invoice);
        return makeItem({
          id: `timeline-invoice-${invoice.id}`,
          type: "invoice",
          title: invoice.invoiceNumber || "Invoice",
          clientId: invoice.clientId,
          clientName: Workflow.Relations.clientName(db, invoice.clientId),
          module: "Finance",
          sourceId: invoice.id,
          entityType: "invoice",
          date: invoice.dueDate,
          status: state.stage === "overdue" ? "unpaid" : invoice.status,
          ownerId: "",
          riskState: state.stage === "overdue" ? "overdue" : (invoice.status === "paid" ? "ready" : "upcoming"),
          actionLabel: invoiceActionLabel(state),
          summary: state.blockingReason || state.nextAction,
          importance: state.stage === "overdue" ? 3 : 2
        });
      });
  }

  function buildPrItems(db){
    return db.prOutreach
      .filter((item)=>item.followUpDate)
      .map((item)=>{
        const days = UI.daysUntil(item.followUpDate);
        const pending = !["won", "lost", "coverage achieved"].includes(String(item.pitchStatus || "").toLowerCase());
        return makeItem({
          id: `timeline-pr-${item.id}`,
          type: "pr",
          title: item.subject || item.pitchAngle || "PR outreach follow-up",
          clientId: item.clientId,
          clientName: Workflow.Relations.clientName(db, item.clientId),
          module: "PR",
          sourceId: item.id,
          entityType: "prOutreach",
          date: item.followUpDate,
          status: pending ? (days !== null && days < 0 ? "overdue" : "upcoming") : "completed",
          ownerId: item.ownerId || "",
          riskState: pending ? (days !== null && days < 0 ? "overdue" : "upcoming") : "ready",
          actionLabel: "Follow Up PR",
          summary: item.notes || `${UI.labelize(item.pitchStatus || "pitch sent")} • ${item.briefId ? "Brief linked" : "Brief missing"}`,
          importance: days !== null && days < 0 ? 3 : 1
        });
      });
  }

  function buildOnboardingItems(db){
    return db.onboarding
      .filter((item)=>item.kickoffDate)
      .map((item)=>{
        const progress = Workflow.Progress.onboardingProgress(item);
        const missing = Workflow.Progress.onboardingMissingItems(item);
        return makeItem({
          id: `timeline-onboarding-${item.id}`,
          type: "onboarding",
          title: `${Workflow.Relations.clientName(db, item.clientId)} activation`,
          clientId: item.clientId,
          clientName: Workflow.Relations.clientName(db, item.clientId),
          module: "Onboarding",
          sourceId: item.id,
          entityType: "onboarding",
          date: item.kickoffDate,
          status: item.completionStatus === "completed" ? "completed" : "upcoming",
          ownerId: item.accountManagerId || "",
          riskState: item.completionStatus === "completed" ? "ready" : (missing.length ? "blocked" : "upcoming"),
          actionLabel: "Continue Onboarding",
          summary: item.completionStatus === "completed" ? "Activation checklist complete." : `${progress.percent}% complete • ${missing[0]?.label || "Checklist still open"}`,
          importance: missing.length ? 2 : 1
        });
      });
  }

  function buildTimelineItems(db){
    return sortByDate([
      ...buildTaskItems(db),
      ...buildDeliverableItems(db),
      ...buildApprovalItems(db),
      ...buildCampaignItems(db),
      ...buildEventItems(db),
      ...buildInvoiceItems(db),
      ...buildPrItems(db),
      ...buildOnboardingItems(db)
    ]).map((item)=>Object.assign({}, item, { timelineStatus: timelineStatus(item) }));
  }

  function ownerWorkloadRisks(db, items){
    const map = new Map();
    items.forEach((item)=>{
      if (!item.ownerId || !item.date) return;
      if (["completed", "paid", "archived", "approved", "rejected"].includes(String(item.timelineStatus || "").toLowerCase())) return;
      const key = `${item.ownerId}::${item.date}`;
      const entry = map.get(key) || { ownerId: item.ownerId, date: item.date, items: [] };
      entry.items.push(item);
      map.set(key, entry);
    });
    return Array.from(map.values())
      .filter((entry)=>entry.items.length >= 4)
      .map((entry)=>({
        id: `risk-owner-${entry.ownerId}-${entry.date}`,
        title: `${entry.items.length} items scheduled for ${Workflow.Relations.teamName(db, entry.ownerId)} on ${UI.fmtDate(entry.date)}`,
        reason: "Too many items are assigned to the same owner on one day, increasing handoff and deadline pressure.",
        affectedCount: entry.items.length,
        suggestedAction: "Review workload and reassign at least one item.",
        riskLevel: "high",
        ownerId: entry.ownerId,
        items: entry.items
      }));
  }

  function buildTimelineRisks(db, items){
    const risks = [];
    const activeItems = items.filter((item)=>!["completed", "paid", "approved", "rejected", "archived"].includes(String(item.timelineStatus || "").toLowerCase()));

    const overdueItems = activeItems.filter((item)=>item.timelineStatus === "overdue");
    if (overdueItems.length){
      risks.push({
        id: "risk-overdue",
        title: `${overdueItems.length} overdue timeline item${overdueItems.length === 1 ? "" : "s"}`,
        reason: "Overdue tasks, deliverables, invoices, PR follow-ups, or onboarding milestones are already late.",
        affectedCount: overdueItems.length,
        suggestedAction: "Open the timeline and resolve the overdue queue first.",
        riskLevel: "critical",
        ownerId: overdueItems[0]?.ownerId || "",
        items: overdueItems
      });
    }

    const dateGroups = {};
    activeItems.forEach((item)=>{
      if (!item.date) return;
      dateGroups[item.date] = dateGroups[item.date] || [];
      dateGroups[item.date].push(item);
    });
    Object.entries(dateGroups).forEach(([date, group])=>{
      const important = group.filter((item)=>Number(item.importance || 0) >= 2);
      if (important.length >= 4){
        risks.push({
          id: `risk-date-${date}`,
          title: `${important.length} important items scheduled on ${UI.fmtDate(date)}`,
          reason: "Multiple operational items are clustered on the same day and could create workload pressure or missed handoffs.",
          affectedCount: important.length,
          suggestedAction: "Review the date bucket and rebalance timing or ownership.",
          riskLevel: "high",
          ownerId: "",
          items: important
        });
      }
    });

    db.campaigns.forEach((campaign)=>{
      const state = Workflow.OperatingState.campaignOperatingState(db, campaign);
      const daysToLaunch = UI.daysUntil(campaign.startDate);
      const approvals = Workflow.Relations.listCampaignApprovals(db, campaign.id).filter((approval)=>!["approved", "rejected"].includes(String(approval.status || "").toLowerCase()));
      if (approvals.length && daysToLaunch !== null && daysToLaunch >= 0 && daysToLaunch <= 3){
        risks.push({
          id: `risk-campaign-approval-${campaign.id}`,
          title: "Approval pending before launch",
          reason: `${campaign.campaignName} launches ${daysToLaunch === 0 ? "today" : `in ${daysToLaunch} day${daysToLaunch === 1 ? "" : "s"}`} while approval is still pending.`,
          affectedCount: approvals.length,
          suggestedAction: state.blocked ? "Review the approval queue before launch." : "Confirm launch readiness and approval ownership.",
          riskLevel: "critical",
          ownerId: state.ownerId || campaign.ownerId || "",
          items: approvals.map((approval)=>items.find((item)=>item.sourceId === approval.id && item.type === "approval")).filter(Boolean)
        });
      }
    });

    db.events.forEach((event)=>{
      const readiness = Workflow.Progress.eventReadiness(db, event);
      const daysToEvent = UI.daysUntil(event.eventDate);
      if (!readiness.ready && daysToEvent !== null && daysToEvent >= 0 && daysToEvent <= 5){
        risks.push({
          id: `risk-event-${event.id}`,
          title: "Event readiness below target before live date",
          reason: `${event.eventName} is only ${readiness.percent}% ready with ${readiness.blockerCount} blocker${readiness.blockerCount === 1 ? "" : "s"} remaining.`,
          affectedCount: readiness.blockerCount,
          suggestedAction: "Open the event plan and clear the readiness blockers.",
          riskLevel: daysToEvent <= 2 ? "critical" : "high",
          ownerId: event.ownerId || "",
          items: items.filter((item)=>item.sourceId === event.id && item.type === "event")
        });
      }
    });

    db.invoices.forEach((invoice)=>{
      const state = Workflow.OperatingState.invoiceOperatingState(invoice);
      if (state.stage === "overdue"){
        risks.push({
          id: `risk-invoice-${invoice.id}`,
          title: "Overdue invoice requires follow-up",
          reason: `${invoice.invoiceNumber || "Invoice"} for ${Workflow.Relations.clientName(db, invoice.clientId)} is overdue and still unpaid.`,
          affectedCount: 1,
          suggestedAction: "Review the invoice and follow up payment immediately.",
          riskLevel: "high",
          ownerId: "",
          items: items.filter((item)=>item.sourceId === invoice.id && item.type === "invoice")
        });
      }
    });

    db.tasks.forEach((task)=>{
      const state = Workflow.OperatingState.taskOperatingState(db, task);
      if (!state.blocked) return;
      const linkedCampaign = task.campaignId ? Workflow.Relations.getCampaign(db, task.campaignId) : null;
      const linkedEvent = task.eventId ? Workflow.Relations.getEvent(db, task.eventId) : null;
      const deadline = linkedCampaign?.startDate || linkedEvent?.eventDate || "";
      const days = UI.daysUntil(deadline);
      if (deadline && days !== null && days >= 0 && days <= 5){
        risks.push({
          id: `risk-task-${task.id}`,
          title: "Blocked task is close to a launch or live date",
          reason: `${task.title} is blocked while the related ${linkedCampaign ? "campaign" : "event"} date is ${days === 0 ? "today" : `in ${days} day${days === 1 ? "" : "s"}`}.`,
          affectedCount: 1,
          suggestedAction: "Resolve the blocker or dependency before the linked date.",
          riskLevel: days <= 2 ? "critical" : "high",
          ownerId: task.assigneeId || task.reviewerId || "",
          items: items.filter((item)=>item.sourceId === task.id && item.type === "task")
        });
      }
    });

    return risks
      .concat(ownerWorkloadRisks(db, activeItems))
      .map((risk)=>Object.assign({}, risk, { sortDate: risk.items?.[0]?.date || "" }))
      .sort((a, b)=>{
        const left = ({ critical: 3, high: 2, medium: 1, low: 0 })[a.riskLevel] ?? 0;
        const right = ({ critical: 3, high: 2, medium: 1, low: 0 })[b.riskLevel] ?? 0;
        if (left !== right) return right - left;
        return String(a.sortDate || "").localeCompare(String(b.sortDate || ""));
      });
  }

  function bucketTitle(item){
    const days = UI.daysUntil(item.date);
    if (days === null) return "Scheduled";
    if (days < 0) return "Overdue";
    if (days === 0) return "Today";
    if (days <= 7) return "This Week";
    return "Upcoming";
  }

  function applyFilters(items, filters){
    const current = filters || {};
    return items.filter((item)=>{
      if (current.type && current.type !== "all" && item.type !== current.type) return false;
      if (current.clientId && item.clientId !== current.clientId) return false;
      if (current.risk && current.risk !== "all"){
        if (current.risk === "overdue" && item.timelineStatus !== "overdue") return false;
        if (current.risk === "blocked" && item.riskState !== "blocked" && item.timelineStatus !== "blocked") return false;
        if (current.risk === "waiting approval" && item.riskState !== "waiting approval" && item.timelineStatus !== "waiting approval") return false;
        if (current.risk === "upcoming" && item.timelineStatus === "overdue") return false;
      }
      return true;
    });
  }

  function groupItems(items){
    return items.reduce((acc, item)=>{
      const bucket = bucketTitle(item);
      acc[bucket] = acc[bucket] || [];
      acc[bucket].push(item);
      return acc;
    }, {});
  }

  function filterButton(view, key, value, label, current){
    const active = String(current || "all") === String(value);
    return `<button class="btn btn--sm ${active ? "btn--primary" : "btn--ghost"}" type="button" data-action="set-filter" data-view="${UI.esc(view)}" data-key="${UI.esc(key)}" data-value="${UI.esc(value)}">${UI.esc(label)}</button>`;
  }

  function timelineRow(db, item){
    const days = UI.daysUntil(item.date);
    return `
      <div class="timeline-row">
        <div class="timeline-row__date">
          <div class="timeline-row__day">${UI.esc(UI.fmtDate(item.date))}</div>
          <div class="timeline-row__when">${UI.esc(item.timelineStatus === "overdue" ? `${Math.abs(days || 0)}d late` : (days === 0 ? "Today" : days !== null ? `In ${days}d` : "Scheduled"))}</div>
        </div>
        <div class="timeline-row__body">
          <div class="timeline-row__head">
            <div>
              <div class="timeline-row__title">${UI.esc(item.title)}</div>
              <div class="timeline-row__meta">${UI.badge(UI.labelize(item.type), "neutral")} ${UI.badge(UI.labelize(item.timelineStatus), labelTone(item.timelineStatus))} ${UI.badge(item.clientName || "Internal", "neutral")}</div>
            </div>
            <div class="table-actions">
              <button class="btn btn--sm ${item.timelineStatus === "overdue" || item.riskState === "blocked" ? "btn--primary" : "btn--ghost"}" type="button" data-action="open-entity" data-entity-type="${UI.esc(item.entityType)}" data-id="${UI.esc(item.sourceId)}">${UI.esc(item.actionLabel)}</button>
            </div>
          </div>
          <div class="timeline-row__summary">${UI.esc(item.summary || "Timeline item linked to a real workspace record.")}</div>
          <div class="timeline-row__foot">
            <span>Module: ${UI.esc(item.module)}</span>
            <span>Owner: ${UI.esc(item.ownerId ? Workflow.Relations.teamName(db, item.ownerId) : "Manager action")}</span>
            ${item.relatedDate ? `<span>Related date: ${UI.esc(UI.fmtDate(item.relatedDate))}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }

  function renderRiskCard(db, risk){
    const primary = risk.items?.[0];
    return `
      <div class="alert-card recommendation-card timeline-risk-card">
        <div class="section-head">
          <div>
            <div class="section-head__title">${UI.esc(risk.title)}</div>
            <div class="section-head__meta">${UI.badge(`Risk ${UI.labelize(risk.riskLevel)}`, risk.riskLevel === "critical" ? "danger" : risk.riskLevel === "high" ? "warning" : "neutral")} ${UI.badge(`${risk.affectedCount} affected`, "neutral")}</div>
          </div>
          ${primary ? `<button class="btn btn--sm ${risk.riskLevel === "critical" ? "btn--primary" : "btn--ghost"}" type="button" data-action="open-entity" data-entity-type="${UI.esc(primary.entityType)}" data-id="${UI.esc(primary.sourceId)}">${UI.esc(primary.actionLabel || "Review")}</button>` : ""}
        </div>
        <div class="small">${UI.esc(risk.reason)}</div>
        <div class="small muted recommendation-card__next" style="margin-top:8px">Suggested action: ${UI.esc(risk.suggestedAction)}${risk.ownerId ? ` • Owner: ${UI.esc(Workflow.Relations.teamName(db, risk.ownerId))}` : ""}</div>
      </div>
    `;
  }

  function renderTimelineView(db, appState){
    const filters = appState?.filters?.timeline || {};
    const items = buildTimelineItems(db);
    const filtered = applyFilters(items, filters);
    const risks = buildTimelineRisks(db, items);
    const filteredRisks = (filters.risk && filters.risk !== "all")
      ? risks.filter((risk)=>String(risk.title + risk.reason).toLowerCase().includes(String(filters.risk).toLowerCase()) || String(risk.riskLevel).toLowerCase() === String(filters.risk).toLowerCase())
      : risks;
    const grouped = groupItems(filtered);
    const overdueCount = items.filter((item)=>item.timelineStatus === "overdue").length;
    const conflictCount = risks.length;
    const nextCritical = items
      .filter((item)=>!["completed", "paid", "approved", "rejected", "archived"].includes(String(item.timelineStatus || "").toLowerCase()))
      .sort((a, b)=>{
        const left = ({ overdue: 4, blocked: 3, "waiting approval": 2, upcoming: 1, ready: 0 })[a.timelineStatus] ?? 0;
        const right = ({ overdue: 4, blocked: 3, "waiting approval": 2, upcoming: 1, ready: 0 })[b.timelineStatus] ?? 0;
        if (left !== right) return right - left;
        return String(a.date || "").localeCompare(String(b.date || ""));
      })
      .slice(0, 3);

    if (!items.length){
      return UI.emptyState({
        eyebrow: "Operations Timeline",
        title: "No timeline records yet",
        text: "Tasks, campaigns, events, approvals, invoices, PR follow-ups, and onboarding dates appear here automatically once they exist in the workspace.",
        actions: [
          { label: "Create Task", form: "task" },
          { label: "Create Campaign", form: "campaign" },
          { label: "Create Event", form: "event" },
          { label: "Create Invoice", form: "invoice" }
        ]
      });
    }

    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Operations Timeline</h2>
            <p>Unified agency time view across tasks, deliverables, approvals, campaigns, events, invoices, PR follow-ups, and onboarding gates.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--primary" type="button" data-action="go-view" data-view="tasks">Open Task Console</button>
            <button class="btn btn--ghost" type="button" data-action="go-view" data-view="events">Open Event Workspace</button>
            <button class="btn btn--ghost" type="button" data-action="go-view" data-view="finance">Open Finance Workspace</button>
          </div>
        </div>

        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Visible Timeline Items</div><div class="metric-card__value tabular">${filtered.length}</div><div class="metric-card__note">Real dated records from connected modules.</div></div>
          <div class="metric-card"><div class="metric-card__label">Overdue</div><div class="metric-card__value tabular">${overdueCount}</div><div class="metric-card__note">Items already late and needing action.</div></div>
          <div class="metric-card"><div class="metric-card__label">Timeline Risks</div><div class="metric-card__value tabular">${conflictCount}</div><div class="metric-card__note">Rule-based conflicts and workload pressure.</div></div>
          <div class="metric-card"><div class="metric-card__label">Next Critical</div><div class="metric-card__value tabular">${nextCritical.length}</div><div class="metric-card__note">${UI.esc(nextCritical[0]?.title || "No urgent item right now.")}</div></div>
        </div>

        <div class="section-card">
          <div class="section-head">
            <div>
              <div class="section-head__title">Filters</div>
              <div class="section-head__meta">Focus the timeline by work type, client, or operational risk.</div>
            </div>
            <button class="btn btn--sm btn--ghost" type="button" data-action="clear-filters" data-view="timeline">Clear Filters</button>
          </div>
          <div class="filters-bar">
            <div class="filters-bar__left">
              ${filterButton("timeline", "type", "all", "All Types", filters.type || "all")}
              ${filterButton("timeline", "type", "task", "Tasks", filters.type || "all")}
              ${filterButton("timeline", "type", "deliverable", "Deliverables", filters.type || "all")}
              ${filterButton("timeline", "type", "approval", "Approvals", filters.type || "all")}
              ${filterButton("timeline", "type", "campaign", "Campaigns", filters.type || "all")}
              ${filterButton("timeline", "type", "event", "Events", filters.type || "all")}
              ${filterButton("timeline", "type", "invoice", "Invoices", filters.type || "all")}
              ${filterButton("timeline", "type", "pr", "PR", filters.type || "all")}
            </div>
          </div>
          <div class="filters-bar" style="margin-top:8px">
            <div class="filters-bar__left">
              ${filterButton("timeline", "risk", "all", "All Risk", filters.risk || "all")}
              ${filterButton("timeline", "risk", "overdue", "Overdue", filters.risk || "all")}
              ${filterButton("timeline", "risk", "blocked", "Blocked", filters.risk || "all")}
              ${filterButton("timeline", "risk", "waiting approval", "Waiting Approval", filters.risk || "all")}
              ${filterButton("timeline", "risk", "upcoming", "Upcoming", filters.risk || "all")}
            </div>
            <div class="filters-bar__right">
              <label class="field field--compact">
                <span class="field__label">Client</span>
                <select class="select" data-change-filter="clientId" data-filter-view="timeline">
                  <option value="">All clients</option>
                  ${db.clients.map((client)=>`<option value="${UI.esc(client.id)}" ${client.id === filters.clientId ? "selected" : ""}>${UI.esc(client.companyName)}</option>`).join("")}
                </select>
              </label>
            </div>
          </div>
        </div>

        <div class="section-card">
          <div class="section-head">
            <div>
              <div class="section-head__title">Timeline Risks</div>
              <div class="section-head__meta">Rule-based workload, launch, readiness, and payment conflicts drawn from the real workspace state.</div>
            </div>
          </div>
          ${filteredRisks.length
            ? `<div class="recommendation-list recommendation-list--compact">${filteredRisks.slice(0, 6).map((risk)=>renderRiskCard(db, risk)).join("")}</div>`
            : `<div class="small muted">No timeline conflicts match the current filters.</div>`}
        </div>

        <div class="view-stack">
          ${Object.keys(grouped).length
            ? Object.entries(grouped).map(([bucket, rows])=>`
              <div class="section-card">
                <div class="section-head">
                  <div>
                    <div class="section-head__title">${UI.esc(bucket)}</div>
                    <div class="section-head__meta">${rows.length} scheduled item${rows.length === 1 ? "" : "s"} in this time bucket.</div>
                  </div>
                </div>
                <div class="timeline-list">
                  ${rows.map((item)=>timelineRow(db, item)).join("")}
                </div>
              </div>
            `).join("")
            : UI.emptyState({
              eyebrow: "Operations Timeline",
              title: "No items match the current filters",
              text: "Try another type, risk state, or client filter to reveal the connected time-based work in the workspace."
            })}
        </div>
      </div>
    `;
  }

  function renderDashboardCard(db){
    const items = buildTimelineItems(db);
    const risks = buildTimelineRisks(db, items);
    const critical = items
      .filter((item)=>!["completed", "paid", "approved", "rejected", "archived"].includes(String(item.timelineStatus || "").toLowerCase()))
      .sort((a, b)=>{
        const left = ({ overdue: 4, blocked: 3, "waiting approval": 2, upcoming: 1, ready: 0 })[a.timelineStatus] ?? 0;
        const right = ({ overdue: 4, blocked: 3, "waiting approval": 2, upcoming: 1, ready: 0 })[b.timelineStatus] ?? 0;
        if (left !== right) return right - left;
        return String(a.date || "").localeCompare(String(b.date || ""));
      })
      .slice(0, 3);
    return `
      <div class="section-card">
        <div class="section-head">
          <div>
            <div class="section-head__title">Operations Timeline</div>
            <div class="section-head__meta">The next critical deadlines and timing conflicts across the whole workspace.</div>
          </div>
          <button class="btn btn--sm" type="button" data-action="go-view" data-view="timeline">Open Timeline</button>
        </div>
        <div class="notice-strip ${items.some((item)=>item.timelineStatus === "overdue") ? "notice-strip--warning" : ""}">
          <strong>${items.filter((item)=>item.timelineStatus === "overdue").length} overdue</strong>
          <span>${risks.length} conflict${risks.length === 1 ? "" : "s"} detected</span>
        </div>
        <div class="list-card" style="margin-top:10px">
          ${critical.length ? critical.map((item)=>`
            <div class="list-card__item">
              <div>
                <div class="list-card__item-title">${UI.esc(item.title)}</div>
                <div class="list-card__item-meta">${UI.esc(item.clientName)} • ${UI.esc(UI.fmtDate(item.date))} • ${UI.esc(item.summary || item.module)}</div>
              </div>
              <div class="table-actions">
                ${UI.badge(UI.labelize(item.timelineStatus), labelTone(item.timelineStatus))}
                <button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="${UI.esc(item.entityType)}" data-id="${UI.esc(item.sourceId)}">${UI.esc(item.actionLabel)}</button>
              </div>
            </div>
          `).join("") : `<div class="small muted">No critical timeline items are active right now.</div>`}
        </div>
      </div>
    `;
  }

  window.MAM_Timeline = {
    buildTimelineItems,
    buildTimelineRisks,
    renderTimelineView,
    renderDashboardCard
  };
})();
