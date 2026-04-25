/* brain.js - offline strategy and execution guidance */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Timeline = window.MAM_Timeline;

  const DELIVERABLE_TEMPLATES = {
    campaign: ["Creative concept set", "Channel copy pack", "Launch report outline"],
    event: ["Stage visuals", "Run-of-show deck", "Venue signage"],
    brand: ["Brand messaging board", "Identity presentation", "Asset checklist"],
    content: ["Content calendar", "Copy batch", "Approval matrix"],
    ad: ["Ad creative", "Copy variants", "Tracking checklist"],
    "landing page": ["Wireframe", "Copy draft", "QA checklist"],
    social: ["Post set", "Story sequence", "Caption bank"],
    proposal: ["Proposal deck", "Pricing sheet", "Scope summary"]
  };

  const TASK_TEMPLATES = {
    Video: ["Review latest cut", "Confirm captions", "Prepare approval notes"],
    Copy: ["Validate messaging points", "Check compliance note", "Prepare review summary"],
    "Ad Creative": ["Confirm sizes", "Check CTA", "Queue approval request"],
    "Social Post": ["Check caption", "Check asset crop", "Schedule review"],
    "Event Asset": ["Confirm venue specs", "Check print sizes", "Review onsite usage"],
    default: ["Confirm scope", "Prepare review notes", "Route to reviewer"]
  };

  const KPI_TEMPLATES = {
    "Performance Marketing": "Qualified leads, CPL, conversion rate, landing page CVR",
    "Paid Media": "Reach, CTR, CPC, qualified conversions",
    "Brand Strategy": "Approval cycle completion, launch asset readiness, brand consistency sign-off",
    "Event Management": "Attendance target, vendor readiness, post-event report completion",
    default: "Delivery milestones, approval turnaround, outcome KPI"
  };

  const ROLE_HINTS = {
    campaign: "Strategist, account manager, designer, reviewer",
    event: "Event coordinator, account manager, reviewer",
    content: "Strategist, copywriter, designer, reviewer",
    default: "Account manager, strategist, reviewer"
  };

  function encodeAction(action){
    return UI.esc(encodeURIComponent(JSON.stringify(action)));
  }

  function severityWeight(value){
    return ({ danger: 3, warning: 2, primary: 1, neutral: 0 })[value] ?? 0;
  }

  function riskWeight(value){
    return ({ critical: 3, high: 2, medium: 1, low: 0 })[value] ?? 0;
  }

  function makeRecommendation(payload){
    return Object.assign({
      severity: "primary",
      riskLevel: "medium",
      urgencyScore: 0,
      scope: "workspace",
      entityType: "",
      entityId: "",
      ownerId: "",
      stage: "",
      title: "",
      summary: "",
      why: "",
      nextStep: "",
      action: null
    }, payload || {});
  }

  function push(recommendations, payload){
    recommendations.push(makeRecommendation(payload));
  }

  function recommendationScore(rec){
    return (severityWeight(rec.severity) * 100)
      + (riskWeight(rec.riskLevel) * 30)
      + Number(rec.urgencyScore || 0);
  }

  function getDeliverableSuggestions(brief){
    return DELIVERABLE_TEMPLATES[brief?.type] || DELIVERABLE_TEMPLATES.default || [];
  }

  function getTaskChecklist(type){
    return TASK_TEMPLATES[type] || TASK_TEMPLATES.default;
  }

  function getKpiTemplate(campaign){
    return KPI_TEMPLATES[campaign?.serviceType] || KPI_TEMPLATES.default;
  }

  function scopedMatch(scope, entityType, entityId){
    if (!scope || !scope.entityType || !scope.entityId) return true;
    return scope.entityType === entityType && scope.entityId === entityId;
  }

  function buildRecommendations(db, scope){
    const recommendations = [];

    db.leads.forEach((lead)=>{
      if (!scopedMatch(scope, "lead", lead.id)) return;
      const intelligence = Workflow.Metrics.leadPipelineIntelligence(lead);
      if (intelligence.warnings.length){
        push(recommendations, {
          severity: intelligence.warnings.includes("Follow-up overdue") ? "danger" : "warning",
          scope: "lead",
          entityType: "lead",
          entityId: lead.id,
          ownerId: lead.assignedManagerId,
          stage: lead.stage,
          title: `Follow up ${lead.companyName}`,
          summary: `${intelligence.warnings.join(" • ")}`,
          why: `This appears because the lead is in ${UI.labelize(lead.stage)} and the workspace sees a pipeline risk.`,
          nextStep: lead.nextAction || "Log the next follow-up and update the pipeline state.",
          action: {
            type: "open-form",
            label: "Create follow-up",
            form: "lead-note",
            id: lead.id
          }
        });
      }
    });

    db.onboarding.forEach((onboarding)=>{
      if (!scopedMatch(scope, "onboarding", onboarding.id) && !scopedMatch(scope, "client", onboarding.clientId)) return;
      const missing = Workflow.Progress.onboardingMissingItems(onboarding);
      const client = Workflow.Relations.getClient(db, onboarding.clientId);
      if (missing.length){
        const first = missing[0];
        push(recommendations, {
          severity: ["access", "assets"].includes(first.section) ? "danger" : "warning",
          scope: "onboarding",
          entityType: "onboarding",
          entityId: onboarding.id,
          ownerId: onboarding.accountManagerId || client?.accountManagerId || "",
          stage: onboarding.completionStatus,
          title: `Finish onboarding for ${client?.companyName || "client"}`,
          summary: `${missing.length} critical onboarding item${missing.length === 1 ? "" : "s"} are still open.`,
          why: "This appears because incomplete onboarding blocks campaign launch and client activation.",
          nextStep: `Complete ${first.label}.`,
          action: {
            type: "create-task",
            label: "Complete Onboarding Step",
            payload: {
              title: `Resolve onboarding requirement: ${first.label}`,
              type: "Operational",
              clientId: onboarding.clientId,
              assigneeId: onboarding.accountManagerId || client?.accountManagerId || "",
              reviewerId: client?.accountManagerId || "",
              priority: "High",
              dueDate: onboarding.kickoffDate || Storage.todayISO(),
              checklist: [first.label],
              notes: `Created from Agency Brain because onboarding is incomplete for ${client?.companyName || "client"}.`,
              statusSummary: "Created from onboarding gap.",
              relatedType: "client"
            }
          }
        });
        if (["access", "assets"].includes(first.section)){
          push(recommendations, {
            severity: "primary",
            scope: "onboarding",
            entityType: "onboarding",
            entityId: onboarding.id,
            ownerId: onboarding.accountManagerId || "",
            stage: onboarding.completionStatus,
            title: `Add the missing onboarding line item`,
            summary: first.label,
            why: "This appears because the onboarding gate is missing a required checklist item.",
            nextStep: `Add ${first.label} to the onboarding checklist.`,
            action: {
              type: "add-onboarding-item",
              label: "Add missing checklist item",
              clientId: onboarding.clientId,
              section: first.section,
              labelText: first.label
            }
          });
        }
      }
    });

    db.clients.forEach((client)=>{
      if (!scopedMatch(scope, "client", client.id)) return;
      const invoices = Workflow.Relations.listClientInvoices(db, client.id);
      const overdue = invoices.filter((invoice)=>Workflow.OperatingState.invoiceOperatingState(invoice).stage === "overdue");
      const outstanding = invoices.reduce((sum, invoice)=>sum + Math.max(0, Number(invoice.amount || 0) - Number(invoice.paidAmount || 0)), 0);
      if (overdue.length){
        push(recommendations, {
          severity: "danger",
          riskLevel: "critical",
          urgencyScore: 70,
          scope: "client",
          entityType: "client",
          entityId: client.id,
          ownerId: client.accountManagerId,
          stage: client.clientStatus,
          title: `Client payment risk for ${client.companyName}`,
          summary: `${overdue.length} overdue invoice${overdue.length === 1 ? "" : "s"} • ${UI.fmtMoney(outstanding, db.settings.currency)} outstanding`,
          why: "This appears because overdue invoices and unpaid balances increase renewal and delivery risk for the account.",
          nextStep: "Review payment follow-up and confirm the owner for collection.",
          action: {
            type: "open-detail",
            label: "Review Account",
            detail: "client",
            id: client.id
          }
        });
      }
    });

    if (Timeline){
      const timelineItems = Timeline.buildTimelineItems(db);
      const timelineRisks = Timeline.buildTimelineRisks(db, timelineItems).slice(0, 5);
      timelineRisks.forEach((risk)=>{
        const primary = risk.items?.[0];
        if (!primary) return;
        push(recommendations, {
          severity: risk.riskLevel === "critical" ? "danger" : "warning",
          riskLevel: risk.riskLevel === "critical" ? "critical" : "high",
          urgencyScore: risk.riskLevel === "critical" ? 85 : 62,
          scope: "timeline",
          entityType: primary.entityType,
          entityId: primary.sourceId,
          ownerId: risk.ownerId || primary.ownerId || "",
          stage: primary.timelineStatus || primary.status,
          title: `Timeline risk: ${risk.title}`,
          summary: risk.reason,
          why: "This appears because the Operations Timeline detected a cross-module timing conflict from real workspace records.",
          nextStep: risk.suggestedAction,
          action: {
            type: "open-entity",
            label: primary.actionLabel || "Open Timeline Item",
            entityType: primary.entityType,
            id: primary.sourceId
          }
        });
      });
    }

    db.briefs.forEach((brief)=>{
      if (!scopedMatch(scope, "brief", brief.id)) return;
      const completeness = Workflow.Progress.briefCompleteness(brief);
      if (!completeness.isComplete){
        push(recommendations, {
          severity: "warning",
          scope: "brief",
          entityType: "brief",
          entityId: brief.id,
          ownerId: brief.ownerId,
          stage: brief.status,
          title: `Complete the brief for ${brief.title}`,
          summary: completeness.missing.join(" • "),
          why: "This appears because briefs should define the objective, audience, message, owner, channels, and deliverables before execution.",
          nextStep: completeness.missing[0] ? `Complete ${completeness.missing[0]}.` : "Finish the remaining brief fields.",
          action: {
            type: "open-form",
            label: "Review Brief",
            form: "brief",
            id: brief.id
          }
        });
      }
      const suggestions = getDeliverableSuggestions(brief)
        .filter((label)=>!(brief.requiredDeliverables || []).includes(label));
      if (suggestions.length){
        push(recommendations, {
          severity: "primary",
          scope: "brief",
          entityType: "brief",
          entityId: brief.id,
          ownerId: brief.ownerId,
          stage: brief.status,
          title: `Add a deliverable template to ${brief.title}`,
          summary: suggestions[0],
          why: `This appears because ${UI.labelize(brief.type)} briefs usually require ${suggestions[0].toLowerCase()}.`,
          nextStep: "Add the missing deliverable to the brief requirements.",
          action: {
            type: "append-brief-deliverable",
            label: "Add deliverable template",
            briefId: brief.id,
            deliverableLabel: suggestions[0]
          }
        });
      }
      if (!brief.ownerId){
        push(recommendations, {
          severity: "warning",
          scope: "brief",
          entityType: "brief",
          entityId: brief.id,
          ownerId: "",
          stage: brief.status,
          title: `Assign a brief owner`,
          summary: ROLE_HINTS[brief.type] || ROLE_HINTS.default,
          why: "This appears because a brief should have a clear internal owner before production starts.",
          nextStep: "Assign the owner who will guide the work.",
          action: {
            type: "open-form",
            label: "Assign owner",
            form: "brief",
            id: brief.id
          }
        });
      }
    });

    db.campaigns.forEach((campaign)=>{
      if (!scopedMatch(scope, "campaign", campaign.id)) return;
      const state = Workflow.OperatingState.campaignOperatingState(db, campaign);
      if (state.blocked){
        push(recommendations, {
          severity: "danger",
          riskLevel: "critical",
          urgencyScore: 80,
          scope: "campaign",
          entityType: "campaign",
          entityId: campaign.id,
          ownerId: state.ownerId,
          stage: campaign.status,
          title: `Resolve campaign blocker for ${campaign.campaignName}`,
          summary: state.blockingReason,
          why: "This appears because the campaign cannot safely move to scheduled or running while the gate is open.",
          nextStep: state.nextAction,
          action: {
            type: campaign.briefId ? "open-entity" : "open-form",
            label: campaign.briefId ? "View Dependency" : "Create Campaign Brief",
            entityType: campaign.briefId ? "campaign" : "",
            id: campaign.briefId ? campaign.id : "",
            form: campaign.briefId ? "" : "brief",
            clientId: campaign.clientId,
            briefId: campaign.briefId || ""
          }
        });
      }
      if (!String(campaign.targetKPIs || "").trim()){
        push(recommendations, {
          severity: "primary",
          riskLevel: "medium",
          urgencyScore: 22,
          scope: "campaign",
          entityType: "campaign",
          entityId: campaign.id,
          ownerId: campaign.campaignOwnerId,
          stage: campaign.status,
          title: `Add KPIs for ${campaign.campaignName}`,
          summary: getKpiTemplate(campaign),
          why: "This appears because campaigns should define target KPIs before launch and reporting.",
          nextStep: "Add a KPI baseline to the campaign.",
          action: {
            type: "append-campaign-kpis",
            label: "Add KPI template",
            campaignId: campaign.id,
            text: getKpiTemplate(campaign)
          }
        });
      }
    });

    db.deliverables.forEach((deliverable)=>{
      if (!scopedMatch(scope, "deliverable", deliverable.id)) return;
      const state = Workflow.OperatingState.deliverableOperatingState(db, deliverable);
      if (state.blocked){
        push(recommendations, {
          severity: state.blockingReason.includes("changes") ? "danger" : "warning",
          riskLevel: state.blockingReason.includes("changes") ? "high" : "medium",
          urgencyScore: UI.daysUntil(deliverable.dueDate) < 0 ? 65 : 40,
          scope: "deliverable",
          entityType: "deliverable",
          entityId: deliverable.id,
          ownerId: state.ownerId,
          stage: deliverable.status,
          title: `Clear the gate on ${deliverable.title}`,
          summary: state.blockingReason,
          why: "This appears because this deliverable cannot safely move into final delivery yet.",
          nextStep: state.nextAction,
          action: {
            type: deliverable.approvalRequired && !deliverable.latestApprovalId ? "open-form" : "create-task",
            label: deliverable.approvalRequired && !deliverable.latestApprovalId ? "Add Missing Approval Step" : "Resolve Revision",
            form: deliverable.approvalRequired && !deliverable.latestApprovalId ? "approval" : "",
            deliverableId: deliverable.id,
            payload: deliverable.approvalRequired && !deliverable.latestApprovalId ? null : {
              title: `Resolve revisions for ${deliverable.title}`,
              type: "Review",
              clientId: deliverable.clientId,
              campaignId: deliverable.campaignId,
              eventId: deliverable.eventId,
              deliverableId: deliverable.id,
              briefId: deliverable.briefId || "",
              assigneeId: deliverable.ownerId || "",
              reviewerId: "",
              priority: "High",
              dueDate: deliverable.dueDate || Storage.todayISO(),
              checklist: getTaskChecklist(deliverable.type),
              notes: `Created from Agency Brain because ${state.blockingReason.toLowerCase()}`,
              statusSummary: "Created from deliverable guidance."
            }
          }
        });
      }
      if ((deliverable.revisionCount || 0) >= 2 && !["approved", "delivered", "archived"].includes(deliverable.status)){
        push(recommendations, {
          severity: "warning",
          riskLevel: "high",
          urgencyScore: 48,
          scope: "deliverable",
          entityType: "deliverable",
          entityId: deliverable.id,
          ownerId: deliverable.ownerId,
          stage: deliverable.status,
          title: `Revision cycle is growing on ${deliverable.title}`,
          summary: `Version ${deliverable.version} • ${deliverable.revisionCount} revision rounds • ${deliverable.reviewStatus || "Review state missing"}`,
          why: "This appears because repeated revision rounds often delay final delivery, campaign launch, or event readiness.",
          nextStep: "Clarify requested changes, confirm owner, and move the next version into review.",
          action: {
            type: "open-form",
            label: "Resolve Revision",
            form: "deliverable",
            id: deliverable.id
          }
        });
      }
    });

    db.events.forEach((event)=>{
      if (!scopedMatch(scope, "event", event.id)) return;
      const state = Workflow.OperatingState.eventOperatingState(db, event);
      if (state.blocked){
        push(recommendations, {
          severity: "danger",
          riskLevel: "critical",
          urgencyScore: Math.max(35, 90 - Workflow.Progress.eventReadiness(db, event).percent),
          scope: "event",
          entityType: "event",
          entityId: event.id,
          ownerId: state.ownerId,
          stage: event.status,
          title: `Unblock ${event.eventName}`,
          summary: state.blockingReason,
          why: "This appears because ready/live stages are gated by brief quality, checklist completion, approvals, and vendor confirmation.",
          nextStep: state.nextAction,
          action: {
            type: "open-detail",
            label: event.briefId ? "Continue Event Plan" : "Create Event Brief",
            detail: "event",
            id: event.id
          }
        });
      }
    });

    db.prOutreach.forEach((item)=>{
      if (!scopedMatch(scope, "prOutreach", item.id)) return;
      const days = UI.daysUntil(item.followUpDate);
      const missingBrief = !item.briefId;
      if ((days !== null && days < 0) || missingBrief){
        push(recommendations, {
          severity: days !== null && days < 0 ? "warning" : "primary",
          riskLevel: days !== null && days < 0 ? "high" : "medium",
          urgencyScore: days !== null && days < 0 ? 55 : 24,
          scope: "pr",
          entityType: "prOutreach",
          entityId: item.id,
          ownerId: item.ownerId,
          stage: item.pitchStatus,
          title: `Recover PR outreach for ${item.title}`,
          summary: missingBrief ? "Outreach is not linked to a brief." : `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue for follow-up.`,
          why: "This appears because PR follow-up timing and brief quality directly affect pitch momentum and coverage outcomes.",
          nextStep: missingBrief ? "Link or create the supporting PR brief." : "Plan the next follow-up and log the expected response path.",
          action: {
            type: "open-entity",
            label: missingBrief ? "Open Brief Flow" : "Plan Follow-Up",
            entityType: "prOutreach",
            id: item.id
          }
        });
      }
    });

    db.invoices.forEach((invoice)=>{
      if (!scopedMatch(scope, "invoice", invoice.id)) return;
      const state = Workflow.OperatingState.invoiceOperatingState(invoice);
      if (invoice.status === "overdue" || state.nextAction.startsWith("Prepare payment")){
        push(recommendations, {
          severity: invoice.status === "overdue" ? "danger" : "warning",
          riskLevel: invoice.status === "overdue" ? "critical" : "medium",
          urgencyScore: invoice.status === "overdue" ? 72 : 36,
          scope: "invoice",
          entityType: "invoice",
          entityId: invoice.id,
          ownerId: "",
          stage: invoice.status,
          title: `Review ${invoice.invoiceNumber}`,
          summary: state.blockingReason || state.nextAction,
          why: "This appears because invoice status and due dates are part of the operational risk model.",
          nextStep: state.nextAction,
          action: {
            type: "open-entity",
            label: invoice.status === "overdue" ? "Follow up payment" : "Review invoice",
            entityType: "invoice",
            id: invoice.id
          }
        });
      }
    });

    Workflow.Metrics.workloadSummary(db).forEach((member)=>{
      if (!scopedMatch(scope, "team", member.teamId)) return;
      if (member.blockedTasks || member.overdueTasks || member.approvalsWaiting >= 2){
        push(recommendations, {
          severity: member.blockedTasks || member.overdueTasks ? "warning" : "primary",
          riskLevel: member.blockedTasks ? "high" : member.overdueTasks ? "medium" : "low",
          urgencyScore: (member.blockedTasks * 18) + (member.overdueTasks * 12) + (member.approvalsWaiting * 8),
          scope: "team",
          entityType: "team",
          entityId: member.teamId,
          ownerId: member.teamId,
          stage: "workload",
          title: `Review ${member.name}'s queue`,
          summary: `${member.openTasks} open • ${member.overdueTasks} overdue • ${member.blockedTasks} blocked • ${member.approvalsWaiting} approvals`,
          why: "This appears because the workspace sees a workload imbalance or blocked review queue.",
          nextStep: "Check ownership, blocked work, and reviewer load.",
          action: {
            type: "open-view",
            label: "View Workload",
            view: "team"
          }
        });
      }
    });

    return recommendations
      .sort((a, b)=>recommendationScore(b) - recommendationScore(a) || a.title.localeCompare(b.title))
      .slice(0, scope?.limit || 24);
  }

  function renderRecommendation(rec, options){
    const compact = options?.compact;
    const owner = rec.ownerId ? Workflow.Relations.teamName(window.MAM_App.getState().db, rec.ownerId) : "Manager action";
    return `
      <div class="alert-card recommendation-card ${compact ? "recommendation-card--compact" : ""}">
        <div class="section-head">
          <div>
            <div class="section-head__title">${UI.esc(rec.title)}</div>
            <div class="section-head__meta">${UI.badge(UI.labelize(rec.severity), rec.severity)} ${UI.badge(`Risk ${UI.labelize(rec.riskLevel)}`, rec.riskLevel === "critical" ? "danger" : rec.riskLevel === "high" ? "warning" : "neutral")} ${rec.stage ? UI.badge(UI.labelize(rec.stage), "neutral") : ""}</div>
          </div>
          ${rec.action ? `<button class="btn btn--sm ${rec.severity === "danger" ? "btn--primary" : "btn--ghost"}" type="button" data-action="brain-action" data-brain-action="${encodeAction(rec.action)}">${UI.esc(rec.action.label || "Take Action")}</button>` : ""}
        </div>
        <div class="small" style="margin-top:6px">${UI.esc(rec.summary)}</div>
        <div class="small muted recommendation-card__why">Why this suggestion appears: ${UI.esc(rec.why)}</div>
        <div class="small muted recommendation-card__next">Priority score: ${UI.esc(String(rec.urgencyScore || 0))} • Responsible owner: ${UI.esc(owner)} • Next action: ${UI.esc(rec.nextStep)}</div>
      </div>
    `;
  }

  function renderEmpty(title, text){
    return `
      <div class="section-card">
        <div class="section-head"><div><div class="section-head__title">${UI.esc(title)}</div><div class="section-head__meta">${UI.esc(text)}</div></div></div>
        <div class="small muted">No recommendations are active right now.</div>
      </div>
    `;
  }

  function renderDashboardPanel(db){
    const items = buildRecommendations(db, { limit: 5 });
    return items.length ? `
      <div class="section-card brain-panel">
        <div class="section-head">
          <div>
            <div class="section-head__title">Agency Brain</div>
            <div class="section-head__meta brain-panel__meta">Compact offline guidance generated from workflow rules, briefs, assignments, checklists, and finance records.</div>
          </div>
          <button class="btn btn--sm btn--ghost" type="button" data-action="go-view" data-view="reports">View All Signals</button>
        </div>
        <div class="recommendation-list recommendation-list--compact">
          ${items.map((item)=>renderRecommendation(item, { compact: true })).join("")}
        </div>
      </div>
    ` : renderEmpty("Agency Brain", "The workspace has no active workflow risks or missing next-step guidance.");
  }

  function renderEntityPanel(db, entityType, entityId, options){
    const scope = typeof entityType === "object" && entityType
      ? Object.assign({}, entityType)
      : { entityType, entityId, limit: options?.compact ? 4 : 8 };
    if (!scope.limit){
      scope.limit = options?.compact ? 4 : 8;
    }
    const items = buildRecommendations(db, scope);
    return `
      <div class="section-card">
        <div class="section-head">
          <div>
            <div class="section-head__title">Agency Brain</div>
            <div class="section-head__meta">Context-aware guidance for this record only.</div>
          </div>
        </div>
        ${items.length ? `<div class="recommendation-list">${items.map((item)=>renderRecommendation(item)).join("")}</div>` : `<div class="small muted">No active recommendations for this record right now.</div>`}
      </div>
    `;
  }

  window.MAM_Brain = {
    buildRecommendations,
    renderDashboardPanel,
    renderEntityPanel,
    getTaskChecklist,
    getDeliverableSuggestions,
    getKpiTemplate
  };
})();
