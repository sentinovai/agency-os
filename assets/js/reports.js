/* reports.js - dashboard, reporting, snapshots, activity */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Timeline = window.MAM_Timeline;
  const Brain = window.MAM_Brain;
  const Catalog = window.MAM_Templates.catalog;

  function dashboardCard(label, value, note, view, actionLabel){
    return `
      <button class="metric-card metric-card--link" type="button" data-action="go-view" data-view="${UI.esc(view)}">
        <div class="metric-card__label">${UI.esc(label)}</div>
        <div class="metric-card__value tabular">${value}</div>
        <div class="metric-card__note">${UI.esc(note)}</div>
        <div class="metric-card__note" style="margin-top:8px; color:var(--text-strong)">${UI.esc(actionLabel || "Open module")}</div>
      </button>
    `;
  }

  function recentActivity(db){
    return db.activity.slice(0, 10);
  }

  function openButton(label, type, id){
    if (!type || !id) return "";
    return `<button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="${UI.esc(type)}" data-id="${UI.esc(id)}">${UI.esc(label)}</button>`;
  }

  function workspaceTile(title, eyebrow, text, stats, view, actionLabel){
    return `
      <div class="workspace-tile">
        <div class="workspace-tile__eyebrow">${UI.esc(eyebrow)}</div>
        <div class="workspace-tile__title">${UI.esc(title)}</div>
        <div class="workspace-tile__text">${UI.esc(text)}</div>
        <div class="workspace-tile__stats">
          ${stats.map((item)=>UI.badge(item.label, item.tone || "neutral")).join("")}
        </div>
        <div class="workspace-tile__actions">
          <button class="btn btn--sm" type="button" data-action="go-view" data-view="${UI.esc(view)}">${UI.esc(actionLabel || "Open Workspace")}</button>
        </div>
      </div>
    `;
  }

  function renderListRows(rows, emptyText, formatter){
    return rows.length
      ? `<div class="signal-card__list">${rows.map(formatter).join("")}</div>`
      : `<div class="small muted">${UI.esc(emptyText)}</div>`;
  }

  function renderDashboard(db, appState){
    const metrics = Workflow.Metrics.dashboardMetrics(db);
    const finance = Workflow.Metrics.financeSummary(db);
    const workload = Workflow.Metrics.workloadSummary(db);
    const captureMode = String(appState?.captureMode || "");
    const recent = recentActivity(db);
    const overdueLeads = Workflow.Metrics.overdueFollowUps(db).slice(0, 4);
    const onboardingPending = db.onboarding
      .filter((item)=>item.completionStatus !== "completed")
      .slice(0, 4);
    const blockedCampaigns = db.campaigns
      .map((campaign)=>({ campaign, state: Workflow.OperatingState.campaignOperatingState(db, campaign) }))
      .filter((item)=>item.state.blocked)
      .slice(0, 4);
    const waitingApprovals = db.approvals
      .filter((approval)=>!["approved", "rejected"].includes(approval.status))
      .slice(0, 4);
    const blockedTasks = db.tasks.filter((task)=>task.status === "blocked").slice(0, 4);
    const upcomingEvents = db.events
      .map((event)=>({ event, state: Workflow.OperatingState.eventOperatingState(db, event), days: UI.daysUntil(event.eventDate) }))
      .filter((item)=>item.days !== null && item.days >= 0 && item.days <= 14)
      .slice(0, 4);
    const readinessRisks = db.events.filter((event)=>Workflow.OperatingState.eventOperatingState(db, event).blocked);
    const pendingVendors = db.events.reduce((sum, event)=>sum + (event.vendorNeeds || []).filter((item)=>String(item.status || "").toLowerCase() === "pending").length, 0);
    const paymentRisk = finance.paymentRiskClients.slice(0, 4);
    const overloadedMembers = workload
      .filter((item)=>item.openTasks >= 4 || item.blockedTasks || item.approvalsWaiting)
      .slice(0, 5);
    const activeOutreach = db.prOutreach.filter((item)=>!["won", "lost"].includes(String(item.pitchStatus || "").toLowerCase()));
    const overduePrFollowUps = db.prOutreach.filter((item)=>{
      const days = UI.daysUntil(item.followUpDate);
      return days !== null && days < 0 && !["won", "lost"].includes(String(item.pitchStatus || "").toLowerCase());
    });
    const timelinePanel = Timeline ? Timeline.renderDashboardCard(db) : "";
    const brainPanel = Brain ? Brain.renderDashboardPanel(db) : "";
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Agency Command Center</h2>
            <p>Run the workspace by urgent next actions, visible gates, approvals waiting, payment risk, and role ownership instead of passive summaries.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--primary" type="button" data-action="open-form" data-form="lead">Add Lead</button>
            <button class="btn btn--ghost" type="button" data-action="open-form" data-form="brief">Create Brief</button>
            <button class="btn btn--ghost" type="button" data-action="open-form" data-form="campaign">Create Campaign</button>
            <button class="btn btn--ghost" type="button" data-action="open-form" data-form="invoice">Create Invoice</button>
          </div>
        </div>

        ${captureMode === "brain" ? brainPanel : ""}

        <div class="notice-strip ${db.meta.sampleWorkspace ? "" : "notice-strip--success"}">
          <strong>${UI.esc(db.meta.workspaceName)}</strong>
          ${db.meta.sampleWorkspace
            ? " is running with the curated reference workspace so connected operations are visible immediately."
            : " is operating in clean offline workspace mode with local persistence and JSON backup support."}
        </div>

        <div class="section-card workspace-access-panel">
          <div class="section-head">
            <div>
              <div class="section-head__title">Workspaces</div>
              <div class="section-head__meta">Execution areas for marketing, events, PR, and finance sit alongside the shared engine instead of hiding behind the dashboard.</div>
            </div>
          </div>
          <div class="workspace-tiles">
            ${workspaceTile("Marketing Workspace", "Workspace", "Campaign control with launch gates, deliverables, approvals, planner visibility, and spend context.", [
              { label: `${db.campaigns.filter((campaign)=>!["completed", "archived"].includes(campaign.status)).length} active campaigns` },
              { label: `${blockedCampaigns.length} blocked launches`, tone: blockedCampaigns.length ? "danger" : "neutral" },
              { label: `${waitingApprovals.length} approvals waiting`, tone: waitingApprovals.length ? "warning" : "neutral" }
            ], "marketing", "Open Marketing")}
            ${workspaceTile("Event Workspace", "Workspace", "Event planning with readiness scoring, vendor coordination, deliverables, approvals, budgets, and live-date control.", [
              { label: `${upcomingEvents.length} upcoming events` },
              { label: `${readinessRisks.length} readiness risks`, tone: readinessRisks.length ? "danger" : "neutral" },
              { label: `${pendingVendors} vendor gaps`, tone: pendingVendors ? "warning" : "neutral" }
            ], "events", "Plan Events")}
            ${workspaceTile("PR Workspace", "Workspace", "Press contacts, outreach tracking, follow-up recovery, brief linkage, and coverage status in one offline flow.", [
              { label: `${activeOutreach.length} active outreach` },
              { label: `${overduePrFollowUps.length} overdue follow-ups`, tone: overduePrFollowUps.length ? "warning" : "neutral" },
              { label: `${db.prContacts.filter((item)=>item.status !== "archived").length} press contacts` }
            ], "pr", "Manage PR")}
            ${workspaceTile("Finance Workspace", "Workspace", "Invoice follow-up, cost control, client payment risk, and real outstanding balances from stored records only.", [
              { label: `${finance.overdueCount} overdue invoices`, tone: finance.overdueCount ? "danger" : "neutral" },
              { label: `${UI.fmtMoney(finance.outstanding, db.settings.currency)} outstanding` },
              { label: `${db.expenses.length} cost entries` }
            ], "finance", "Review Finance")}
          </div>
        </div>

        <div class="metrics-grid metrics-grid--wide">
          ${dashboardCard("Active Clients", metrics.activeClients, "Accounts fully through onboarding and ready for delivery.", "clients", "Review Accounts")}
          ${dashboardCard("Leads Requiring Follow-up", metrics.leadAlerts, "Overdue or stale pipeline items need manager action.", "leads", "Follow Up Leads")}
          ${dashboardCard("Onboarding Pending", metrics.onboardingPending, "Launch stays blocked until activation items are complete.", "onboarding", "Continue Onboarding")}
          ${dashboardCard("Campaign Gates Open", blockedCampaigns.length, "Campaigns with a visible blocker, dependency, or missing readiness requirement.", "campaigns", "Resolve Campaign Gates")}
          ${dashboardCard("Approvals Waiting", metrics.approvalsWaiting, "Internal and client reviews still blocking work.", "approvals", "Review Approvals")}
          ${dashboardCard("Deliverables Overdue", metrics.overdueDeliverables, "Late outputs still waiting for review or delivery.", "deliverables", "Review Deliverables")}
          ${dashboardCard("Event Risks", upcomingEvents.filter((item)=>item.state.blocked).length, "Approaching events that are not yet ready.", "events", "Plan Events")}
          ${dashboardCard("Outstanding Invoices", UI.fmtMoney(metrics.unpaidInvoices, db.settings.currency), "Real unpaid balance from entered invoice records.", "finance", "Review Finance")}
        </div>

        <div class="dashboard-grid">
          <div class="view-stack">
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Urgent Next Actions</div>
                  <div class="section-head__meta">The most immediate operational items across intake, activation, delivery, and finance.</div>
                </div>
                <button class="btn btn--ghost btn--sm" type="button" data-action="go-view" data-view="dashboard">Reload Signals</button>
              </div>
              ${renderListRows(overdueLeads, "No overdue lead follow-ups right now.", (lead)=>{
                const intelligence = Workflow.Metrics.leadPipelineIntelligence(lead);
                return `
                  <div class="signal-card__row">
                    <div>
                      <div class="signal-card__row-title">${UI.esc(lead.companyName)}</div>
                      <div class="signal-card__row-meta">${UI.esc(intelligence.warnings.join(" • ") || "Lead requires review")} • ${UI.esc(Workflow.Relations.teamName(db, lead.assignedManagerId))}</div>
                    </div>
                    ${openButton("Follow Up Lead", "lead", lead.id)}
                  </div>
                `;
              })}
              ${renderListRows(onboardingPending, "No onboarding items are pending right now.", (item)=>{
                const client = Workflow.Relations.getClient(db, item.clientId);
                const missing = Workflow.Progress.onboardingMissingItems(item);
                return `
                  <div class="signal-card__row">
                    <div>
                      <div class="signal-card__row-title">${UI.esc(client?.companyName || "Client")}</div>
                      <div class="signal-card__row-meta">${UI.esc(missing[0]?.label || "Operational checklist still incomplete")} • ${UI.esc(Workflow.Relations.teamName(db, item.accountManagerId))}</div>
                    </div>
                    ${openButton("Continue Onboarding", "onboarding", item.id)}
                  </div>
                `;
              })}
              ${renderListRows(paymentRisk, "No payment risk is active right now.", (item)=>`
                <div class="signal-card__row">
                  <div>
                    <div class="signal-card__row-title">${UI.esc(item.client.companyName)}</div>
                    <div class="signal-card__row-meta">${item.overdueInvoices} overdue invoice${item.overdueInvoices === 1 ? "" : "s"} • Outstanding ${UI.fmtMoney(item.outstanding, db.settings.currency)}</div>
                  </div>
                  ${openButton("Review Invoice", "invoice", Workflow.Relations.listClientInvoices(db, item.client.id).find((invoice)=>Workflow.OperatingState.invoiceOperatingState(invoice).stage === "overdue")?.id || Workflow.Relations.listClientInvoices(db, item.client.id)[0]?.id || "")}
                </div>
              `)}
            </div>

            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Visible Workflow Gates</div>
                  <div class="section-head__meta">The system shows what is blocked, why it is blocked, who owns the next move, and what should happen next.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="campaigns">Review Campaigns</button>
              </div>
              ${renderListRows(blockedCampaigns, "No campaign gates are blocking launch right now.", (item)=>`
                <div class="signal-card__row">
                  <div>
                    <div class="signal-card__row-title">${UI.esc(item.campaign.campaignName)}</div>
                    <div class="signal-card__row-meta">${UI.esc(item.state.blockingReason)} • Owner: ${UI.esc(Workflow.Relations.teamName(db, item.state.ownerId))}</div>
                  </div>
                  ${item.campaign.briefId ? openButton("View Dependency", "campaign", item.campaign.id) : openButton("Create Campaign Brief", "campaign", item.campaign.id)}
                </div>
              `)}
              ${renderListRows(blockedTasks, "No blocked tasks right now.", (task)=>{
                const state = Workflow.OperatingState.taskOperatingState(db, task);
                return `
                  <div class="signal-card__row">
                    <div>
                      <div class="signal-card__row-title">${UI.esc(task.title)}</div>
                      <div class="signal-card__row-meta">${UI.esc(state.blockingReason || state.nextAction)} • ${UI.esc(Workflow.Relations.teamName(db, task.assigneeId))}</div>
                    </div>
                    ${openButton("Resolve Blocker", "task", task.id)}
                  </div>
                `;
              })}
              ${renderListRows(upcomingEvents.filter((item)=>item.state.blocked), "No event readiness risks detected right now.", (item)=>`
                <div class="signal-card__row">
                  <div>
                    <div class="signal-card__row-title">${UI.esc(item.event.eventName)}</div>
                    <div class="signal-card__row-meta">${UI.esc(item.state.blockingReason)} • Owner: ${UI.esc(Workflow.Relations.teamName(db, item.state.ownerId))}</div>
                  </div>
                  ${openButton("Continue Planning", "event", item.event.id)}
                </div>
              `)}
            </div>
          </div>

          <div class="view-stack">
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Approvals Waiting</div>
                  <div class="section-head__meta">Review queues that still block delivery, launch, or final handoff.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="approvals">Review Queue</button>
              </div>
              ${renderListRows(waitingApprovals, "No approvals are waiting right now.", (approval)=>`
                <div class="signal-card__row">
                  <div>
                    <div class="signal-card__row-title">${UI.esc(Workflow.Relations.deliverableTitle(db, approval.deliverableId))} v${approval.versionNumber}</div>
                    <div class="signal-card__row-meta">${UI.esc(UI.labelize(approval.status))} • ${UI.esc(Workflow.Relations.teamName(db, approval.reviewOwnerId))}</div>
                  </div>
                  ${openButton(approval.status === "changes requested" ? "Request Changes" : "Review Now", "approval", approval.id)}
                </div>
              `)}
            </div>

            ${timelinePanel}

            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Team Load Imbalance</div>
                  <div class="section-head__meta">Actionable workload signals by owner instead of decorative counts.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="team">Manage Team</button>
              </div>
              ${overloadedMembers.length ? `
                <div class="health-bars">
                  ${overloadedMembers.map((item)=>UI.renderProgress(item.name, item.openTasks + item.blockedTasks, Math.max(1, item.openTasks + item.blockedTasks + item.approvalsWaiting + item.campaignsOwned + item.eventsOwned))).join("")}
                </div>
                <div class="list-card">
                  ${overloadedMembers.map((item)=>`
                    <div class="list-card__item">
                      <div>
                        <div class="list-card__item-title">${UI.esc(item.name)}</div>
                        <div class="list-card__item-meta">${item.openTasks} open • ${item.blockedTasks} blocked • ${item.approvalsWaiting} approvals waiting • ${item.eventsOwned} active events</div>
                      </div>
                      ${openButton("Manage Load", "team", item.teamId)}
                    </div>
                  `).join("")}
                </div>
              ` : `<div class="small muted">The current team workload is balanced enough that no one stands out as overloaded.</div>`}
            </div>

            ${captureMode === "brain" ? "" : brainPanel}

            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Recent Significant Activity</div>
                  <div class="section-head__meta">Real audit history with direct record access.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="activity">Review Activity</button>
              </div>
              <div class="activity-feed">
                ${recent.length ? recent.map((entry)=>`
                  <div class="activity-feed__item">
                    <div class="activity-feed__dot"></div>
                    <div style="width:100%">
                      <div class="activity-feed__title">${UI.esc(entry.action)}</div>
                      <div class="activity-feed__meta">${UI.esc(entry.module)} • ${UI.esc(entry.entityLabel || entry.entityType)} • ${UI.esc(UI.fmtDateTime(entry.timestamp))}</div>
                      <div class="small muted">${UI.esc(entry.details || "")}</div>
                      <div class="toolbar" style="margin-top:8px">
                        <div class="toolbar__left">
                          ${entry.entityId && entityRecordType(entry) ? openButton(activityActionLabel(entry), entityRecordType(entry), entry.entityId) : ""}
                        </div>
                      </div>
                    </div>
                  </div>
                `).join("") : `<div class="small muted">No activity logged yet.</div>`}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function buildReportSummary(db){
    const report = Workflow.Metrics.reportMetrics(db);
    const finance = report.finance;
    return {
      report,
      headline: {
        activeClients: db.clients.filter((client)=>client.clientStatus === "active").length,
        onboardingPending: db.onboarding.filter((item)=>item.completionStatus !== "completed").length,
        pendingApprovals: report.pendingApprovals.length,
        overdueTasks: report.overdueTasks.length,
        overdueInvoices: db.invoices.filter((invoice)=>invoice.status === "overdue").length,
        revenue: finance.revenue,
        outstanding: finance.outstanding,
        spend: finance.spend
      }
    };
  }

  function saveSnapshot(db){
    const summary = buildReportSummary(db).headline;
    db.reportSnapshots.unshift({
      id: Storage.uid("snapshot"),
      title: "Workspace Pulse Snapshot",
      focus: "Operational summary",
      generatedAt: Storage.nowISO(),
      summary: `${summary.activeClients} active clients, ${summary.pendingApprovals} pending approvals, ${summary.overdueInvoices} overdue invoices.`,
      metrics: summary,
      status: "saved",
      notes: "",
      createdAt: Storage.nowISO(),
      updatedAt: Storage.nowISO()
    });
    Workflow.Activity.addActivity(db, {
      module: "Reports",
      action: "Snapshot saved",
      entityType: "snapshot",
      entityId: db.reportSnapshots[0].id,
      entityLabel: db.reportSnapshots[0].title,
      details: db.reportSnapshots[0].summary
    });
    return { ok: true, message: "Report snapshot saved." };
  }

  function stageRows(db){
    return Catalog.leadStages.map((stage)=>({
      stage,
      count: db.leads.filter((lead)=>lead.stage === stage).length
    }));
  }

  function entityRecordType(entry){
    if (!entry?.entityType) return "";
    const map = {
      lead: "lead",
      client: "client",
      onboarding: "onboarding",
      brief: "brief",
      campaign: "campaign",
      deliverable: "deliverable",
      approval: "approval",
      task: "task",
      event: "event",
      invoice: "invoice",
      team: "team",
      asset: "asset"
    };
    return map[entry.entityType] || "";
  }

  function activityActionLabel(entry){
    return {
      lead: "Review Lead",
      client: "Review Account",
      onboarding: "Continue Onboarding",
      brief: "Review Brief",
      campaign: "Review Campaign",
      deliverable: "Review Deliverable",
      approval: "Review Now",
      task: "Review Task",
      event: "Plan Event",
      invoice: "Review Invoice",
      team: "View Workload",
      asset: "Review Asset"
    }[entry.entityType] || "View Details";
  }

  function renderReportsView(db){
    const summary = buildReportSummary(db);
    const report = summary.report;
    const blockedCampaigns = db.campaigns
      .map((campaign)=>({ campaign, state: Workflow.OperatingState.campaignOperatingState(db, campaign) }))
      .filter((item)=>item.state.blocked)
      .slice(0, 8);
    const onboardingItems = db.onboarding
      .filter((item)=>item.completionStatus !== "completed")
      .slice(0, 8);
    const workload = report.workload.slice(0, 8);
    const paymentRisk = report.finance.paymentRiskClients.slice(0, 8);
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Reports & Health</h2>
            <p>Honest reporting across intake, onboarding, delivery, approvals, events, finance, and workload using stored records only.</p>
          </div>
          <div class="module-head__actions">
            <button class="btn btn--primary" type="button" data-action="save-report-snapshot">Save Snapshot</button>
          </div>
        </div>

        <div class="report-layout">
          <div class="report-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Operational Scoreboard</div>
                <div class="section-head__meta">No fake intelligence, no estimated numbers unless clearly labeled.</div>
              </div>
            </div>
            <div class="report-kpis">
              <div class="report-kpi"><div class="report-kpi__label">Active Clients</div><div class="report-kpi__value">${summary.headline.activeClients}</div></div>
              <div class="report-kpi"><div class="report-kpi__label">Onboarding Pending</div><div class="report-kpi__value">${summary.headline.onboardingPending}</div></div>
              <div class="report-kpi"><div class="report-kpi__label">Pending Approvals</div><div class="report-kpi__value">${summary.headline.pendingApprovals}</div></div>
              <div class="report-kpi"><div class="report-kpi__label">Overdue Tasks</div><div class="report-kpi__value">${summary.headline.overdueTasks}</div></div>
              <div class="report-kpi"><div class="report-kpi__label">Revenue</div><div class="report-kpi__value">${UI.fmtMoney(summary.headline.revenue, db.settings.currency)}</div></div>
              <div class="report-kpi"><div class="report-kpi__label">Outstanding</div><div class="report-kpi__value">${UI.fmtMoney(summary.headline.outstanding, db.settings.currency)}</div></div>
            </div>
            <div class="divider"></div>
            <div class="section-head">
              <div>
                <div class="section-head__title">Leads Pipeline Health</div>
                <div class="section-head__meta">Use this to inspect stage distribution and intake risk.</div>
              </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="leads">Review Leads</button>
            </div>
            <div class="snapshot-list">
              ${stageRows(db).map((item)=>`
                <div class="snapshot-list__item">
                  <div class="snapshot-list__title">${UI.esc(UI.labelize(item.stage))}</div>
                  <div class="snapshot-list__meta">${item.count} lead${item.count === 1 ? "" : "s"} in this stage</div>
                </div>
              `).join("")}
            </div>
          </div>

          <div class="report-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Saved Snapshots</div>
                <div class="section-head__meta">Point-in-time operating summaries for review meetings and handover.</div>
              </div>
            </div>
            <div class="snapshot-list">
              ${db.reportSnapshots.length ? db.reportSnapshots.slice(0, 8).map((snapshot)=>`
                <div class="snapshot-list__item">
                  <div class="snapshot-list__title">${UI.esc(snapshot.title)}</div>
                  <div class="snapshot-list__meta">${UI.esc(UI.fmtDateTime(snapshot.generatedAt))} • ${UI.esc(snapshot.summary)}</div>
                </div>
              `).join("") : `<div class="small muted">No snapshots saved yet.</div>`}
            </div>
          </div>
        </div>

        <div class="dashboard-grid">
          <div class="view-stack">
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Onboarding Completion</div>
                  <div class="section-head__meta">Clients stay operationally blocked until activation items are complete.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="onboarding">Review Onboarding</button>
              </div>
              ${renderListRows(onboardingItems, "All onboarding records are complete.", (item)=>{
                const client = Workflow.Relations.getClient(db, item.clientId);
                const progress = Workflow.Progress.onboardingProgress(item);
                const missing = Workflow.Progress.onboardingMissingItems(item);
                return `
                  <div class="signal-card__row">
                    <div>
                      <div class="signal-card__row-title">${UI.esc(client?.companyName || "Client")}</div>
                      <div class="signal-card__row-meta">${progress.percent}% complete • ${UI.esc(missing[0]?.label || "Checklist still open")}</div>
                    </div>
                    ${openButton("Continue Onboarding", "onboarding", item.id)}
                  </div>
                `;
              })}
            </div>

            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Campaign Health</div>
                  <div class="section-head__meta">Blocked campaigns surface their next required action and owner.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="campaigns">Review Campaigns</button>
              </div>
              ${renderListRows(blockedCampaigns, "No blocked campaigns right now.", (item)=>`
                <div class="signal-card__row">
                  <div>
                    <div class="signal-card__row-title">${UI.esc(item.campaign.campaignName)}</div>
                    <div class="signal-card__row-meta">${UI.esc(item.state.blockingReason)} • ${UI.esc(item.state.nextAction)}</div>
                  </div>
                  ${openButton("Review Campaign", "campaign", item.campaign.id)}
                </div>
              `)}
            </div>
          </div>

          <div class="view-stack">
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Invoice / Payment Status</div>
                  <div class="section-head__meta">Payment exposure and overdue balance come only from real invoice records.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="finance">Review Finance</button>
              </div>
              ${renderListRows(paymentRisk, "No client payment risk is active right now.", (item)=>{
                const invoice = Workflow.Relations.listClientInvoices(db, item.client.id).find((entry)=>entry.status === "overdue") || Workflow.Relations.listClientInvoices(db, item.client.id)[0];
                return `
                  <div class="signal-card__row">
                    <div>
                      <div class="signal-card__row-title">${UI.esc(item.client.companyName)}</div>
                      <div class="signal-card__row-meta">${item.overdueInvoices} overdue • Outstanding ${UI.fmtMoney(item.outstanding, db.settings.currency)}</div>
                    </div>
                    ${invoice ? openButton("Review Invoice", "invoice", invoice.id) : ""}
                  </div>
                `;
              })}
            </div>

            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">Workload Summary</div>
                  <div class="section-head__meta">Open work, blocked work, approvals waiting, and completed tasks by owner.</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="team">Review Team</button>
              </div>
              ${workload.length ? `
                <div class="list-card">
                  ${workload.map((item)=>`
                    <div class="list-card__item">
                      <div>
                        <div class="list-card__item-title">${UI.esc(item.name)}</div>
                        <div class="list-card__item-meta">${item.openTasks} open • ${item.blockedTasks} blocked • ${item.approvalsWaiting} approvals • ${item.completedTasks} completed</div>
                      </div>
                      ${openButton("View Workload", "team", item.teamId)}
                    </div>
                  `).join("")}
                </div>
              ` : `<div class="small muted">No team members recorded yet.</div>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderActivityView(db){
    return `
      <div class="view-stack">
        <div class="module-head">
          <div class="module-head__copy">
            <h2>Activity Log</h2>
            <p>Audit trail for lead movement, onboarding progress, brief approval, campaign stage changes, approvals, tasks, events, and invoice state changes.</p>
          </div>
        </div>
        <div class="section-card">
          <div class="activity-feed">
            ${db.activity.length ? db.activity.map((entry)=>`
              <div class="activity-feed__item">
                <div class="activity-feed__dot"></div>
                <div style="width:100%">
                  <div class="activity-feed__title">${UI.esc(entry.action)}</div>
                  <div class="activity-feed__meta">${UI.esc(entry.module)} • ${UI.esc(entry.entityLabel || entry.entityType)} • ${UI.esc(UI.fmtDateTime(entry.timestamp))}</div>
                  <div class="small muted">${UI.esc(entry.details || "")}</div>
                  <div class="toolbar" style="margin-top:8px">
                    <div class="toolbar__left">
                      ${entry.entityId && entityRecordType(entry) ? openButton(activityActionLabel(entry), entityRecordType(entry), entry.entityId) : ""}
                    </div>
                  </div>
                </div>
              </div>
            `).join("") : `<div class="small muted">No activity logged yet.</div>`}
          </div>
        </div>
      </div>
    `;
  }

  window.MAM_Reports = {
    renderDashboard,
    renderReportsView,
    renderActivityView,
    saveSnapshot
  };
})();
