/* app.js - single app controller, routing, shared actions, first-run, import/export */
(function(){
  const UI = window.MAM_UI;
  const Storage = window.MAM_Storage;
  const Workflow = window.MAM_Workflow;
  const Timeline = window.MAM_Timeline;
  const Reports = window.MAM_Reports;
  const Templates = window.MAM_Templates;
  const Briefs = window.MAM_Briefs;
  const Brain = window.MAM_Brain;
  const Clients = window.MAM_Clients;
  const Campaigns = window.MAM_Campaigns;
  const Planner = window.MAM_Planner;
  const Tasks = window.MAM_Tasks;
  const Media = window.MAM_Media;
  const Workspaces = window.MAM_Workspaces;
  const Notifications = window.MAM_Notifications;

  const viewMeta = {
    dashboard: { title: "Dashboard", meta: "Agency command center with real workflow signals" },
    leads: { title: "Leads", meta: "Pipeline health, follow-up discipline, and conversion readiness" },
    onboarding: { title: "Onboarding", meta: "Operational activation gate for access, assets, goals, and kickoff readiness" },
    clients: { title: "Clients", meta: "Account command center across onboarding, work, finance, and notes" },
    briefs: { title: "Briefs", meta: "Brief-driven execution for campaigns, events, deliverables, and task planning" },
    marketing: { title: "Marketing Workspace", meta: "Campaign execution, readiness, approvals, planner control, and asset support" },
    campaigns: { title: "Campaigns", meta: "Operational campaign engine with launch controls" },
    planner: { title: "Planner", meta: "Content and publishing plan tied to campaigns and deliverables" },
    deliverables: { title: "Deliverables", meta: "Versioned outputs connected to campaigns, events, and approvals" },
    approvals: { title: "Approvals", meta: "Revision-aware internal and client review queue" },
    tasks: { title: "Tasks", meta: "Execution control with blockers, dependencies, and reviewer gates" },
    assets: { title: "Asset Library", meta: "Reference-based asset tracking without fake uploads" },
    events: { title: "Event Workspace", meta: "Event readiness, vendor coordination, approvals, budget control, and live-day planning" },
    pr: { title: "PR Workspace", meta: "Press outreach, follow-up control, outlet contacts, and coverage tracking" },
    finance: { title: "Finance Workspace", meta: "Invoices, costs, client payment risk, and follow-up control" },
    team: { title: "Team", meta: "Assignments, workload, approvals waiting, and blocked work by owner" },
    reports: { title: "Reports", meta: "Honest insight from stored data only" },
    activity: { title: "Activity Log", meta: "Audit trail of critical workspace actions" },
    timeline: { title: "Operations Timeline", meta: "Unified operational schedule across tasks, deliverables, approvals, campaigns, events, PR, onboarding, and invoices" },
    settings: { title: "Settings / Data", meta: "Workspace controls, import/export, reset, and backup safety" }
  };

  const entityViewMap = {
    lead: "leads",
    onboarding: "onboarding",
    client: "clients",
    brief: "briefs",
    campaign: "campaigns",
    deliverable: "deliverables",
    approval: "approvals",
    task: "tasks",
    event: "events",
    invoice: "finance",
    asset: "assets",
    team: "team",
    prContact: "pr",
    prOutreach: "pr"
  };

  const state = {
    db: Storage.load(),
    view: "dashboard",
    captureMode: "",
    filters: {
      leads: {},
      onboarding: {},
      clients: {},
      briefs: {},
      pr: {},
      campaigns: {},
      planner: {},
      deliverables: {},
      approvals: {},
      tasks: {},
      assets: {},
      finance: {},
      timeline: {}
    },
    modal: null
  };

  function persist(){
    state.db = Storage.save(state.db);
    updateWorkspaceSummary();
    updateNotifications();
  }

  function updateWorkspaceSummary(){
    const host = document.getElementById("workspaceSummary");
    if (!host) return;
    host.innerHTML = `
      <div class="workspace-card__label">Workspace</div>
      <div class="workspace-card__name">${UI.esc(state.db.meta.workspaceName)}</div>
      <div class="workspace-card__meta">
        ${UI.badge(state.db.meta.sampleWorkspace ? "Reference Data" : "Offline Data", state.db.meta.sampleWorkspace ? "primary" : "neutral")}
        ${UI.badge(`${state.db.clients.length} clients`, "neutral")}
        ${UI.badge(`${state.db.campaigns.length} campaigns`, "neutral")}
      </div>
      <div class="workspace-card__foot"><span>${state.db.meta.sampleWorkspace ? "Curated workflow data" : "Live offline workspace"}</span><span>Updated ${UI.esc(UI.fmtDateTime(state.db.meta.updatedAt))}</span></div>
    `;
  }

  function updateNotifications(){
    const count = Notifications.build(state.db).length;
    const badge = document.getElementById("notifCount");
    if (!badge) return;
    badge.textContent = String(count);
    badge.classList.toggle("is-zero", count === 0);
  }

  function applyTheme(){
    document.documentElement.setAttribute("data-theme", state.db.settings.theme === "dark" ? "dark" : "light");
  }

  function applyCapturePosition(mode){
    if (!mode) return;
    window.requestAnimationFrame(()=>{
      if (mode === "event-detail"){
        const target = Array.from(document.querySelectorAll(".section-head__title"))
          .find((node)=>node.textContent.trim() === "Timeline Checklist");
        if (target){
          target.scrollIntoView({ block: "start" });
          const card = document.querySelector(".panel__card, .modal__card");
          if (card){
            card.scrollTop = Math.max(0, card.scrollTop - 120);
          }
        }
      }
    });
  }

  function setView(view){
    state.view = view;
    document.querySelectorAll(".navbtn").forEach((button)=>{
      button.classList.toggle("is-active", button.dataset.view === view);
    });
    document.getElementById("viewTitle").textContent = viewMeta[view]?.title || "AgencyOS";
    document.getElementById("viewMeta").textContent = viewMeta[view]?.meta || "";
    render();
  }

  function renderSettingsView(){
    const backup = Storage.loadBackup();
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Workspace Settings</h2><p>Control workspace name, export/import, safe reset, and last-backup restore.</p></div></div>
        <div class="split-card">
          <div class="view-stack">
            <div class="section-card">
              <div class="section-head"><div><div class="section-head__title">Workspace Profile</div><div class="section-head__meta">These settings remain fully offline.</div></div></div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Workspace Name</span><input id="workspaceNameInput" class="input" value="${UI.esc(state.db.meta.workspaceName)}" /></label>
                <label class="field"><span class="field__label">Currency</span><select id="workspaceCurrency" class="select">${window.MAM_Templates.catalog.currencies.map((currency)=>`<option ${currency === state.db.settings.currency ? "selected" : ""}>${UI.esc(currency)}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Current Operator</span><select id="workspaceOperator" class="select"><option value="">No default operator</option>${state.db.team.map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === state.db.settings.activeOperatorId ? "selected" : ""}>${UI.esc(member.name)} • ${UI.esc(member.role)}</option>`).join("")}</select></label>
                <div class="field"><span class="field__label">Operator Usage</span><div class="small muted" style="padding-top:12px">Used for My Tasks, screenshot routing, and manager-friendly execution views. This does not create live accounts.</div></div>
              </div>
              <div class="toolbar" style="margin-top:10px">
                <div class="toolbar__left"><button class="btn btn--primary" type="button" data-action="save-settings">Save Workspace Settings</button></div>
              </div>
            </div>
            <div class="section-card">
              <div class="section-head"><div><div class="section-head__title">Data Safety</div><div class="section-head__meta">Export full workspace JSON and validate imports before applying them.</div></div></div>
              <div class="toolbar">
                <div class="toolbar__left">
                  <button class="btn btn--primary" type="button" data-action="export-data">Export Workspace JSON</button>
                  <button class="btn" type="button" data-action="import-data">Import Workspace JSON</button>
                </div>
              </div>
              <input id="importFile" class="file" type="file" accept="application/json" />
              <div class="small muted" style="margin-top:8px">Imports are validated and the current workspace is saved as a backup before replacement.</div>
            </div>
            <div class="section-card">
              <div class="section-head"><div><div class="section-head__title">Reusable Templates</div><div class="section-head__meta">Create reusable agency packages and apply them into real briefs, onboarding items, deliverables, events, and tasks.</div></div></div>
              <div class="metrics-grid">
                <div class="metric-card"><div class="metric-card__label">Campaign</div><div class="metric-card__value tabular">${state.db.campaignTemplates?.length || 0}</div><div class="metric-card__note">Generate brief-led campaign execution bundles.</div></div>
                <div class="metric-card"><div class="metric-card__label">Onboarding</div><div class="metric-card__value tabular">${state.db.onboardingTemplates?.length || 0}</div><div class="metric-card__note">Prefill access, asset, and kickoff structures.</div></div>
                <div class="metric-card"><div class="metric-card__label">Event</div><div class="metric-card__value tabular">${state.db.eventTemplates?.length || 0}</div><div class="metric-card__note">Create event readiness packages with vendors and tasks.</div></div>
                <div class="metric-card"><div class="metric-card__label">Task</div><div class="metric-card__value tabular">${state.db.taskTemplates?.length || 0}</div><div class="metric-card__note">Reusable checklists and review handoff tasks.</div></div>
              </div>
              <div class="table-actions" style="margin-top:10px">
                <button class="btn btn--sm" type="button" data-action="open-form" data-form="template" data-template-kind="campaign">Create Campaign Template</button>
                <button class="btn btn--sm" type="button" data-action="open-form" data-form="template" data-template-kind="onboarding">Create Onboarding Template</button>
                <button class="btn btn--sm" type="button" data-action="open-form" data-form="template" data-template-kind="event">Create Event Template</button>
                <button class="btn btn--sm" type="button" data-action="open-form" data-form="template" data-template-kind="task">Create Task Template</button>
              </div>
              <div class="list-card" style="margin-top:12px">
                ${[
                  ...(state.db.campaignTemplates || []),
                  ...(state.db.onboardingTemplates || []),
                  ...(state.db.eventTemplates || []),
                  ...(state.db.taskTemplates || [])
                ].slice(0, 12).map((item)=>`
                  <div class="list-card__item">
                    <div>
                      <div class="list-card__item-title">${UI.esc(item.name)}</div>
                      <div class="list-card__item-meta">${UI.esc(Templates.templateKinds[item.kind]?.label || item.kind)} • ${UI.esc(item.description || "No template description provided.")}</div>
                    </div>
                    <div class="table-actions">
                      ${UI.badge(item.builtIn ? "Built-in" : "Custom", item.builtIn ? "primary" : "neutral")}
                      <button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="${UI.esc(item.kind)}" data-id="${UI.esc(item.id)}">Apply Template</button>
                      <button class="btn btn--sm" type="button" data-action="open-form" data-form="template" data-template-kind="${UI.esc(item.kind)}" data-id="${UI.esc(item.id)}">Edit Template</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          </div>
          <div class="view-stack">
            <div class="section-card">
              <div class="section-head"><div><div class="section-head__title">Reset Workspace</div><div class="section-head__meta">Choose a clean start or reload the curated sample workspace.</div></div></div>
              <div class="toolbar">
                <div class="toolbar__left">
                  <button class="btn btn--danger" type="button" data-action="reset-workspace" data-seed="clean">Reset Clean</button>
                  <button class="btn" type="button" data-action="reset-workspace" data-seed="sample">Reset with Sample Workspace</button>
                </div>
              </div>
            </div>
            <div class="section-card">
              <div class="section-head"><div><div class="section-head__title">Last Backup</div><div class="section-head__meta">Created automatically before imports and resets.</div></div></div>
              ${backup ? `
                <div class="small muted">Backup workspace: ${UI.esc(backup.meta.workspaceName)} • ${UI.esc(UI.fmtDateTime(backup.meta.updatedAt))}</div>
                <div style="margin-top:10px"><button class="btn" type="button" data-action="restore-backup">Restore Backup</button></div>
              ` : `<div class="small muted">No backup saved yet.</div>`}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function render(){
    const root = document.getElementById("viewRoot");
    const htmlMap = {
      dashboard: Reports.renderDashboard(state.db, state),
      leads: Clients.renderLeadsView(state.db, state),
      onboarding: Clients.renderOnboardingView(state.db, state),
      clients: Clients.renderClientsView(state.db, state),
      briefs: Briefs.renderBriefsView(state.db, state),
      marketing: Workspaces.renderMarketingWorkspace(state.db, state),
      campaigns: Campaigns.renderCampaignsView(state.db, state),
      planner: Planner.renderPlannerView(state.db, state),
      deliverables: Campaigns.renderDeliverablesView(state.db, state),
      approvals: Campaigns.renderApprovalsView(state.db, state),
      tasks: Tasks.renderTasksView(state.db, state),
      assets: Media.renderAssetsView(state.db, state),
      events: Media.renderEventsView(state.db, state),
      pr: Workspaces.renderPrWorkspace(state.db, state),
      finance: Media.renderFinanceView(state.db, state),
      team: Tasks.renderTeamView(state.db, state),
      reports: Reports.renderReportsView(state.db, state),
      activity: Reports.renderActivityView(state.db, state),
      timeline: Timeline.renderTimelineView(state.db, state),
      settings: renderSettingsView()
    };
    root.innerHTML = htmlMap[state.view] || htmlMap.dashboard;
  }

  function firstRunModal(){
    if (state.db.meta.workspaceExperienceCompleted) return;
    UI.openModal({
      title: "Start Your Workspace",
      bodyHTML: `
        <div class="view-stack">
          <div class="empty-state">
            <div class="empty-state__eyebrow">First Run</div>
            <div class="empty-state__title">Choose how this workspace should start.</div>
            <div class="empty-state__text">You can begin with a clean workspace or load a curated sample workspace that demonstrates the full connected agency workflow.</div>
          </div>
          <label class="field">
            <span class="field__label">Workspace Name</span>
            <input id="firstRunWorkspaceName" class="input" value="${UI.esc(state.db.meta.workspaceName)}" />
          </label>
        </div>
      `,
      footerHTML: `
        <button class="btn" type="button" data-action="initialize-workspace" data-seed="sample">Start with Sample Workspace</button>
        <button class="btn btn--primary" type="button" data-action="initialize-workspace" data-seed="clean">Start Clean</button>
      `
    });
  }

  function openQuickActions(){
    UI.openPanel({
      title: "Quick Add",
      bodyHTML: `
        <div class="view-stack">
          <div class="small muted">Launch the most common operating records without leaving your current context.</div>
          <div class="quick-grid">
          <button class="quick-card" type="button" data-action="open-form" data-form="lead"><div class="quick-card__title">Lead</div><div class="quick-card__text">Capture a new inquiry and assign follow-up ownership.</div></button>
          <button class="quick-card" type="button" data-action="open-form" data-form="brief"><div class="quick-card__title">Brief</div><div class="quick-card__text">Define the objective, audience, message, and required deliverables.</div></button>
          <button class="quick-card" type="button" data-action="open-form" data-form="campaign"><div class="quick-card__title">Campaign</div><div class="quick-card__text">Create a campaign with readiness controls.</div></button>
          <button class="quick-card" type="button" data-action="open-form" data-form="deliverable"><div class="quick-card__title">Deliverable</div><div class="quick-card__text">Track versions, due dates, and approval routing.</div></button>
          <button class="quick-card" type="button" data-action="open-form" data-form="task"><div class="quick-card__title">Task</div><div class="quick-card__text">Create execution work with blockers and review gates.</div></button>
          <button class="quick-card" type="button" data-action="open-form" data-form="event"><div class="quick-card__title">Event</div><div class="quick-card__text">Plan event readiness, vendors, and linked finance.</div></button>
          <button class="quick-card" type="button" data-action="open-form" data-form="invoice"><div class="quick-card__title">Invoice</div><div class="quick-card__text">Track dues, payment status, and account risk from real records.</div></button>
          </div>
        </div>
      `
    });
  }

  function openQuickJump(){
    const search = document.getElementById("globalSearchInput");
    if (!search) return;
    UI.closePanel();
    if (document.body.classList.contains("has-drawer")){
      document.body.classList.remove("has-drawer");
      document.getElementById("sidebar").classList.remove("is-open");
    }
    search.focus();
    search.select();
    UI.toast("Quick Jump", "Search across leads, clients, briefs, campaigns, tasks, events, invoices, approvals, and PR records.");
  }

  function safeSearchDate(value){
    return value ? UI.fmtDate(value) : "No date";
  }

  function entitySummary(type, item){
    if (!item) return "";
    if (type === "lead") return `${item.companyName} • ${UI.labelize(item.stage)} • ${item.nextAction || "Next action missing"}`;
    if (type === "onboarding") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(item.completionStatus)} • ${Workflow.Progress.onboardingProgress(item).percent}% complete`;
    if (type === "client") return `${item.companyName} • ${UI.labelize(item.clientStatus)} • ${Workflow.Relations.teamName(state.db, item.accountManagerId)}`;
    if (type === "brief") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(item.status)} • ${Workflow.Progress.briefCompleteness(item).percent}% complete`;
    if (type === "campaign") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(item.status)} • ${Workflow.OperatingState.campaignOperatingState(state.db, item).nextAction}`;
    if (type === "deliverable") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(item.status)} • ${item.reviewStatus || "No review state"}`;
    if (type === "approval") return `${Workflow.Relations.deliverableTitle(state.db, item.deliverableId)} • ${UI.labelize(item.status)} • ${Workflow.Relations.teamName(state.db, item.reviewOwnerId)}`;
    if (type === "task") return `${Workflow.Relations.teamName(state.db, item.assigneeId)} • ${UI.labelize(item.status)} • ${item.statusSummary || item.notes || "Execution task"}`;
    if (type === "event") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(item.status)} • ${Workflow.OperatingState.eventOperatingState(state.db, item).nextAction}`;
    if (type === "invoice") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(Workflow.OperatingState.invoiceOperatingState(item).stage)} • Outstanding ${UI.fmtMoney(Math.max(0, Number(item.amount || 0) - Number(item.paidAmount || 0)), state.db.settings.currency)}`;
    if (type === "prContact") return `${item.outlet || "Outlet missing"} • ${UI.labelize(item.status)} • ${item.preferredChannel || "Channel missing"}`;
    if (type === "prOutreach") return `${Workflow.Relations.clientName(state.db, item.clientId)} • ${UI.labelize(item.pitchStatus)} • ${item.followUpDate ? safeSearchDate(item.followUpDate) : "No follow-up date"}`;
    return "";
  }

  function entityActionLabel(type){
    return {
      lead: "Follow Up Lead",
      onboarding: "Continue Onboarding",
      client: "Review Account",
      brief: "Review Brief",
      campaign: "Review Campaign",
      deliverable: "Review Deliverable",
      approval: "Review Now",
      task: "Review Task",
      event: "Plan Event",
      invoice: "Review Invoice",
      prContact: "Review Contact",
      prOutreach: "Review Outreach"
    }[type] || "View Details";
  }

  function searchSections(query){
    const q = String(query || "").toLowerCase().trim();
    const match = (value)=>String(value || "").toLowerCase().includes(q);
    if (!q) return [];
    return [
      {
        type: "lead",
        label: "Leads",
        rows: state.db.leads.filter((item)=>match(`${item.leadName} ${item.companyName} ${item.contactPerson} ${item.nextAction} ${item.interestedService}`))
      },
      {
        type: "onboarding",
        label: "Onboarding",
        rows: state.db.onboarding.filter((item)=>match(`${Workflow.Relations.clientName(state.db, item.clientId)} ${item.serviceType} ${item.goals} ${item.targetKPIs}`))
      },
      {
        type: "client",
        label: "Clients",
        rows: state.db.clients.filter((item)=>match(`${item.companyName} ${item.contactPerson} ${item.primaryServiceCategory} ${item.notes}`))
      },
      {
        type: "brief",
        label: "Briefs",
        rows: state.db.briefs.filter((item)=>match(`${item.title} ${item.objective} ${item.targetAudience} ${item.keyMessage} ${Workflow.Relations.clientName(state.db, item.clientId)}`))
      },
      {
        type: "campaign",
        label: "Campaigns",
        rows: state.db.campaigns.filter((item)=>match(`${item.campaignName} ${item.objective} ${item.channel} ${Workflow.Relations.clientName(state.db, item.clientId)}`))
      },
      {
        type: "deliverable",
        label: "Deliverables",
        rows: state.db.deliverables.filter((item)=>match(`${item.title} ${item.type} ${item.notes} ${Workflow.Relations.clientName(state.db, item.clientId)}`))
      },
      {
        type: "approval",
        label: "Approvals",
        rows: state.db.approvals.filter((item)=>match(`${Workflow.Relations.deliverableTitle(state.db, item.deliverableId)} ${item.comments} ${item.requestedChanges}`))
      },
      {
        type: "task",
        label: "Tasks",
        rows: state.db.tasks.filter((item)=>match(`${item.title} ${item.notes} ${item.statusSummary} ${Workflow.Relations.teamName(state.db, item.assigneeId)}`))
      },
      {
        type: "event",
        label: "Events",
        rows: state.db.events.filter((item)=>match(`${item.eventName} ${item.venue} ${item.notes} ${Workflow.Relations.clientName(state.db, item.clientId)}`))
      },
      {
        type: "invoice",
        label: "Invoices",
        rows: state.db.invoices.filter((item)=>match(`${item.invoiceNumber} ${item.notes} ${item.paymentNotes} ${Workflow.Relations.clientName(state.db, item.clientId)}`))
      },
      {
        type: "prContact",
        label: "Press Contacts",
        rows: state.db.prContacts.filter((item)=>match(`${item.name} ${item.outlet} ${item.beat} ${item.notes}`))
      },
      {
        type: "prOutreach",
        label: "PR Outreach",
        rows: state.db.prOutreach.filter((item)=>match(`${item.title} ${item.outlet} ${item.notes} ${Workflow.Relations.clientName(state.db, item.clientId)} ${Workflow.Relations.briefTitle(state.db, item.briefId)}`))
      }
    ].filter((section)=>section.rows.length);
  }

  function buildSearchResults(query){
    if (!String(query || "").trim()){
      UI.toast("Search", "Type a keyword to search across the workspace.");
      return;
    }
    const sections = searchSections(query);
    UI.openPanel({
      title: `Search Results • ${query}`,
      bodyHTML: sections.length ? `
        <div class="view-stack">
          ${sections.map((section)=>`
            <div class="section-card">
              <div class="section-head">
                <div>
                  <div class="section-head__title">${UI.esc(section.label)}</div>
                  <div class="section-head__meta">${section.rows.length} matching record${section.rows.length === 1 ? "" : "s"}</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="${UI.esc(entityViewMap[section.type])}">Review ${UI.esc(section.label)}</button>
              </div>
              <div class="view-stack">
                ${section.rows.slice(0, 8).map((item)=>`
                  <div class="alert-card recommendation-card">
                    <div class="section-head">
                      <div>
                        <div class="section-head__title">${UI.esc(item.title || item.name || item.companyName || item.eventName || item.invoiceNumber || item.campaignName || item.leadName)}</div>
                        <div class="section-head__meta">${UI.esc(entitySummary(section.type, item))}</div>
                      </div>
                      <button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="${UI.esc(section.type)}" data-id="${UI.esc(item.id)}">${UI.esc(entityActionLabel(section.type))}</button>
                    </div>
                  </div>
                `).join("")}
              </div>
            </div>
          `).join("")}
        </div>
      ` : UI.emptyState({ eyebrow: "Search", title: "No matching records", text: "Try a lead, brief, client, campaign, task, approval, event, invoice, or PR keyword." })
    });
  }

  function addOnboardingChecklistItem(clientId, section, labelText){
    const onboarding = Workflow.Relations.getOnboardingByClient(state.db, clientId);
    const client = Workflow.Relations.getClient(state.db, clientId);
    const cleanLabel = String(labelText || "").trim();
    if (!onboarding) return { ok: false, error: "Onboarding record not found." };
    if (!cleanLabel) return { ok: false, error: "Checklist label is required." };
    const key = section === "assets" ? "brandAssetsChecklist" : "requiredAccesses";
    onboarding[key] = onboarding[key] || [];
    if (!onboarding[key].some((item)=>item.label === cleanLabel)){
      onboarding[key].push({ id: Storage.uid("check"), label: cleanLabel, done: false, required: true, note: "" });
      onboarding.updatedAt = Storage.nowISO();
      Workflow.Activity.addActivity(state.db, {
        module: "Onboarding",
        action: "Checklist item added",
        entityType: "onboarding",
        entityId: onboarding.id,
        entityLabel: client?.companyName || "",
        details: `${cleanLabel} added to onboarding.`
      });
    }
    return { ok: true, message: "Onboarding checklist updated." };
  }

  function appendCampaignKpis(campaignId, text){
    const campaign = Workflow.Relations.getCampaign(state.db, campaignId);
    if (!campaign) return { ok: false, error: "Campaign not found." };
    if (!campaign.targetKPIs){
      campaign.targetKPIs = String(text || "").trim();
    } else if (!campaign.targetKPIs.includes(text)){
      campaign.targetKPIs += `\n${String(text || "").trim()}`;
    }
    campaign.updatedAt = Storage.nowISO();
    Workflow.Activity.addActivity(state.db, {
      module: "Campaigns",
      action: "KPI template added",
      entityType: "campaign",
      entityId: campaign.id,
      entityLabel: campaign.campaignName,
      details: "Campaign KPI template appended from Agency Brain."
    });
    return { ok: true, message: "Campaign KPI template added." };
  }

  function createSuggestedTask(payload){
    const data = Object.assign({}, payload || {});
    if (Array.isArray(data.checklist)) data.checklist = data.checklist.join("\n");
    if (Array.isArray(data.blockers)) data.blockers = data.blockers.join("\n");
    return Tasks.saveTask(state.db, data, {});
  }

  function runBrainAction(rawAction){
    const action = rawAction || {};
    if (action.type === "open-form"){
      openForm(action.form, {
        id: action.id || "",
        clientId: action.clientId || "",
        campaignId: action.campaignId || "",
        deliverableId: action.deliverableId || "",
        eventId: action.eventId || "",
        briefId: action.briefId || "",
        ownerId: action.ownerId || ""
      });
      return;
    }
    if (action.type === "open-entity"){
      openEntity(action.entityType, action.id);
      return;
    }
    if (action.type === "open-view"){
      UI.closePanel();
      setView(action.view || "dashboard");
      return;
    }
    const result = action.type === "create-task"
      ? createSuggestedTask(action.payload)
      : action.type === "add-onboarding-item"
        ? addOnboardingChecklistItem(action.clientId, action.section, action.labelText)
        : action.type === "append-brief-deliverable"
          ? Briefs.appendRequiredDeliverable(state.db, action.briefId, action.deliverableLabel)
          : action.type === "append-campaign-kpis"
            ? appendCampaignKpis(action.campaignId, action.text)
            : null;
    if (!result) return;
    if (!result.ok){
      UI.toast("Agency Brain", result.error || "The suggested action could not be completed.");
      return;
    }
    persist();
    render();
    UI.toast("Agency Brain", result.message || "Suggested action completed.");
  }

  function getFormConfig(formName, payload){
    const map = {
      lead: ()=>Clients.getLeadForm(state.db, payload),
      "lead-note": ()=>Clients.getLeadNoteForm(state.db, payload),
      client: ()=>Clients.getClientForm(state.db, payload),
      onboarding: ()=>Clients.getOnboardingForm(state.db, payload),
      brief: ()=>Briefs.getBriefForm(state.db, payload),
      campaign: ()=>Campaigns.getCampaignForm(state.db, payload),
      deliverable: ()=>Campaigns.getDeliverableForm(state.db, payload),
      approval: ()=>Campaigns.getApprovalForm(state.db, payload),
      planner: ()=>Planner.getPlannerForm(state.db, payload),
      task: ()=>Tasks.getTaskForm(state.db, payload),
      team: ()=>Tasks.getTeamForm(state.db, payload),
      asset: ()=>Media.getAssetForm(state.db, payload),
      event: ()=>Media.getEventForm(state.db, payload),
      invoice: ()=>Media.getInvoiceForm(state.db, payload),
      expense: ()=>Media.getExpenseForm(state.db, payload),
      "pr-contact": ()=>Workspaces.getPrContactForm(state.db, payload),
      "pr-outreach": ()=>Workspaces.getPrOutreachForm(state.db, payload),
      template: ()=>Templates.getTemplateForm(state.db, payload),
      "template-apply": ()=>Templates.getApplyTemplateForm(state.db, payload)
    };
    return map[formName] ? map[formName]() : null;
  }

  function openForm(formName, payload){
    state.modal = Object.assign({ form: formName }, payload || {});
    const config = getFormConfig(formName, state.modal);
    if (!config) return;
    UI.openModal(config);
  }

  function saveModal(){
    if (!state.modal) return;
    const form = document.getElementById("modalForm");
    if (!form) return;
    const data = UI.serializeForm(form);
    const actions = {
      lead: ()=>Clients.saveLead(state.db, data, state.modal),
      "lead-note": ()=>Clients.addLeadNote(state.db, state.modal.id, data),
      client: ()=>Clients.saveClient(state.db, data, state.modal),
      onboarding: ()=>Clients.saveOnboarding(state.db, data, state.modal),
      brief: ()=>Briefs.saveBrief(state.db, data, state.modal),
      campaign: ()=>Campaigns.saveCampaign(state.db, data, state.modal),
      deliverable: ()=>Campaigns.saveDeliverable(state.db, data, state.modal),
      approval: ()=>Campaigns.saveApproval(state.db, data, state.modal),
      planner: ()=>Planner.savePlannerItem(state.db, data, state.modal),
      task: ()=>Tasks.saveTask(state.db, data, state.modal),
      team: ()=>Tasks.saveTeamMember(state.db, data, state.modal),
      asset: ()=>Media.saveAsset(state.db, data, state.modal),
      event: ()=>Media.saveEvent(state.db, data, state.modal),
      invoice: ()=>Media.saveInvoice(state.db, data, state.modal),
      expense: ()=>Media.saveExpense(state.db, data, state.modal),
      "pr-contact": ()=>Workspaces.savePrContact(state.db, data, state.modal),
      "pr-outreach": ()=>Workspaces.savePrOutreach(state.db, data, state.modal),
      template: ()=>Templates.saveTemplate(state.db, data, state.modal),
      "template-apply": ()=>Templates.applyTemplate(state.db, data, state.modal)
    };
    const result = actions[state.modal.form] ? actions[state.modal.form]() : null;
    if (!result) return;
    if (!result.ok){
      UI.setFormError(result.error || "Could not save this record.");
      return;
    }
    persist();
    UI.closeModal();
    state.modal = null;
    render();
    UI.toast("Saved", result.message || "Workspace updated.");
    if (result.clientId){
      setView("clients");
    }
  }

  function openEntity(type, id){
    UI.closePanel();
    if (!type) return;
    if (type === "onboarding"){
      const onboarding = state.db.onboarding.find((item)=>item.id === id);
      openForm("onboarding", { clientId: onboarding?.clientId || "" });
      return;
    }
    if (["lead", "client", "campaign", "brief", "task"].includes(type)){
      openDetail(type, id);
      return;
    }
    const formMap = {
      deliverable: "deliverable",
      approval: "approval",
      event: "event",
      invoice: "invoice",
      asset: "asset",
      team: "team",
      prContact: "pr-contact",
      prOutreach: "pr-outreach"
    };
    if (formMap[type]){
      openForm(formMap[type], { id });
      return;
    }
    setView(entityViewMap[type] || "dashboard");
  }

  function openDetail(type, id){
    const map = {
      lead: ()=>Clients.renderLeadDetail(state.db, id),
      client: ()=>Clients.renderClientDetail(state.db, id),
      brief: ()=>Briefs.renderBriefDetail(state.db, id),
      campaign: ()=>Campaigns.renderCampaignDetail(state.db, id),
      task: ()=>Tasks.renderTaskDetail ? Tasks.renderTaskDetail(state.db, id) : null,
      team: ()=>Tasks.renderTeamDetail ? Tasks.renderTeamDetail(state.db, id) : null,
      event: ()=>Media.renderEventDetail ? Media.renderEventDetail(state.db, id) : null,
      invoice: ()=>Media.renderInvoiceDetail ? Media.renderInvoiceDetail(state.db, id) : null
    };
    if (!map[type]) return;
    const detail = map[type]();
    if (!detail) return;
    UI.openPanel(detail);
  }

  function runQaScenario(name){
    if (name !== "smoke") return null;
    const qaDb = Storage.createWorkspace("clean");
    qaDb.meta.workspaceExperienceCompleted = true;
    qaDb.meta.workspaceName = "QA Smoke Workspace";
    Templates.ensureTemplateCollections(qaDb);
    const results = [];
    const assert = (ok, step, detail)=>{
      results.push({ ok, step, detail });
    };

    Tasks.saveTeamMember(qaDb, { name: "QA Account Manager", role: "Account Manager", department: "Accounts", availabilityStatus: "Available", colorTag: "#165d5d", email: "qa-accounts@agency.local", notes: "" }, {});
    Tasks.saveTeamMember(qaDb, { name: "QA Reviewer", role: "Reviewer", department: "Operations", availabilityStatus: "Available", colorTag: "#8b5e34", email: "qa-review@agency.local", notes: "" }, {});
    const accountManagerId = qaDb.team[0]?.id || "";
    const reviewerId = qaDb.team[1]?.id || qaDb.team[0]?.id || "";

    const leadResult = Clients.saveLead(qaDb, {
      leadName: "QA Expansion",
      companyName: "QA Foods",
      contactPerson: "Mira Test",
      email: "mira@test.local",
      phone: "+961 70 000 999",
      source: "Referral",
      interestedService: "Paid Media",
      estimatedBudgetRange: "5,000 - 10,000",
      urgency: "High",
      assignedManagerId: accountManagerId,
      stage: "won",
      nextFollowUpDate: Storage.todayISO(),
      probability: 95,
      lostReason: "",
      notes: "QA lead ready for conversion."
    }, {});
    assert(leadResult.ok, "Create lead", leadResult.message || leadResult.error);

    const leadId = qaDb.leads[0]?.id;
    const convertResult = Clients.convertLead(qaDb, leadId);
    assert(convertResult.ok, "Convert lead", convertResult.message || convertResult.error);

    const clientId = convertResult.clientId;
    const blockedCampaign = Campaigns.saveCampaign(qaDb, {
      clientId,
      briefId: "",
      campaignName: "QA Launch Blocked",
      serviceType: "Paid Media",
      campaignOwnerId: accountManagerId,
      reviewerId,
      objective: "QA gate check",
      channel: "Meta Ads",
      priority: "High",
      startDate: Storage.todayISO(),
      dueDate: Storage.todayISO(),
      plannedBudget: 3200,
      nextMilestone: "Wait for onboarding",
      status: "scheduled",
      approvalRequired: true,
      launchChecklist: "[x] Onboarding completed\n[x] Required deliverables submitted\n[x] Approval path cleared\n[x] Report due date set",
      blockers: "",
      reportDueDate: Storage.todayISO(),
      reportCompletedAt: "",
      notes: "",
      statusSummary: ""
    }, {});
    assert(!blockedCampaign.ok, "Block campaign launch before onboarding", blockedCampaign.error || "Campaign launch should have been blocked.");

    const onboardingResult = Clients.saveOnboarding(qaDb, {
      serviceType: "Paid Media",
      packageType: "QA Retainer",
      engagementType: "Retainer",
      monthlyFee: 4500,
      contractSigned: true,
      kickoffDate: Storage.todayISO(),
      accountManagerId,
      requiredAccesses: "[x] Meta Ads access\n[x] GA4 access",
      brandAssetsChecklist: "[x] Logo pack\n[x] Brand guide",
      goals: "QA launch",
      targetKPIs: "QA KPI set",
      reportingFrequency: "Weekly",
      communicationPreference: "Email",
      onboardingNotes: "QA onboarding completed.",
      completionStatus: "completed"
    }, { clientId });
    assert(onboardingResult.ok, "Complete onboarding", onboardingResult.message || onboardingResult.error);

    const templateCreate = Templates.saveTemplate(qaDb, {
      kind: "task",
      name: "QA Review Template",
      description: "QA reusable review flow",
      taskType: "Review",
      priority: "High",
      checklist: "Confirm scope\nPrepare notes",
      statusSummary: "QA template task"
    }, { templateKind: "task" });
    assert(templateCreate.ok, "Create custom template", templateCreate.message || templateCreate.error);

    const templateApply = Templates.applyTemplate(qaDb, {
      templateId: qaDb.taskTemplates.find((item)=>item.name === "QA Review Template")?.id || "",
      clientId,
      taskTitle: "QA Template Task",
      ownerId: accountManagerId,
      reviewerId,
      dueDate: Storage.todayISO()
    }, { templateKind: "task" });
    assert(templateApply.ok, "Apply task template", templateApply.message || templateApply.error);

    const briefResult = Briefs.saveBrief(qaDb, {
      title: "QA Launch Brief",
      clientId,
      type: "campaign",
      objective: "Validate the brief gate before campaign launch.",
      targetAudience: "QA reviewers",
      keyMessage: "The workflow should enforce brief-driven execution.",
      requiredDeliverables: "Creative set\nLaunch checklist",
      channels: "Meta Ads",
      deadline: Storage.todayISO(),
      references: "workspace://qa/brief",
      notes: "QA brief",
      ownerId: accountManagerId,
      status: "approved",
      approvalRequired: true,
      campaignId: "",
      eventId: ""
    }, {});
    assert(briefResult.ok, "Create brief", briefResult.message || briefResult.error);
    const briefId = qaDb.briefs[0]?.id;

    const campaignCreate = Campaigns.saveCampaign(qaDb, {
      clientId,
      briefId,
      campaignName: "QA Launch",
      serviceType: "Paid Media",
      campaignOwnerId: accountManagerId,
      reviewerId,
      objective: "QA end-to-end validation",
      channel: "Meta Ads",
      priority: "High",
      startDate: Storage.todayISO(),
      dueDate: Storage.todayISO(),
      plannedBudget: 3200,
      nextMilestone: "Secure approval",
      status: "planning",
      approvalRequired: true,
      launchChecklist: "[x] Onboarding completed\nRequired deliverables submitted\nApproval path cleared\n[x] Report due date set",
      blockers: "",
      reportDueDate: Storage.todayISO(),
      reportCompletedAt: "",
      notes: "",
      statusSummary: ""
    }, {});
    assert(campaignCreate.ok, "Create campaign", campaignCreate.message || campaignCreate.error);

    const campaignId = qaDb.campaigns[0]?.id;
    const deliverableResult = Campaigns.saveDeliverable(qaDb, {
      title: "QA Creative Set",
      clientId,
      briefId,
      campaignId,
      eventId: "",
      type: "Ad Creative",
      ownerId: accountManagerId,
      dueDate: Storage.todayISO(),
      version: 1,
      status: "client review",
      reviewStatus: "pending client review",
      attachmentReference: "workspace://qa/creative-v1",
      notes: "QA deliverable",
      submittedDate: Storage.todayISO(),
      finalDeliveryDate: "",
      approvalRequired: true,
      statusSummary: "Queued for approval"
    }, {});
    assert(deliverableResult.ok, "Create deliverable", deliverableResult.message || deliverableResult.error);

    const deliverableId = qaDb.deliverables[0]?.id;
    const approvalChange = Campaigns.saveApproval(qaDb, {
      deliverableId,
      versionNumber: 1,
      submittedById: accountManagerId,
      submittedDate: Storage.todayISO(),
      reviewOwnerId: reviewerId,
      status: "changes requested",
      reviewType: "client",
      comments: "QA review pass one",
      requestedChanges: "Adjust CTA placement",
      approvedById: "",
      approvedDate: "",
      revisionCount: 0,
      finalNote: "",
      proofReference: "QA thread",
      statusSummary: "Changes requested"
    }, {});
    assert(approvalChange.ok, "Request changes on approval", approvalChange.message || approvalChange.error);

    const approvalId = qaDb.approvals[0]?.id;
    const approvalAccept = Campaigns.saveApproval(qaDb, {
      deliverableId,
      versionNumber: 2,
      submittedById: accountManagerId,
      submittedDate: Storage.todayISO(),
      reviewOwnerId: reviewerId,
      status: "approved",
      reviewType: "client",
      comments: "QA final pass",
      requestedChanges: "",
      approvedById: reviewerId,
      approvedDate: Storage.todayISO(),
      revisionCount: qaDb.approvals[0]?.revisionCount || 1,
      finalNote: "Approved",
      proofReference: "QA sign-off",
      statusSummary: "Approved"
    }, { id: approvalId });
    assert(approvalAccept.ok, "Approve deliverable", approvalAccept.message || approvalAccept.error);

    const scheduleCampaign = Campaigns.saveCampaign(qaDb, {
      clientId,
      briefId,
      campaignName: qaDb.campaigns[0].campaignName,
      serviceType: qaDb.campaigns[0].serviceType,
      campaignOwnerId: accountManagerId,
      reviewerId,
      objective: qaDb.campaigns[0].objective,
      channel: qaDb.campaigns[0].channel,
      priority: qaDb.campaigns[0].priority,
      startDate: qaDb.campaigns[0].startDate,
      dueDate: qaDb.campaigns[0].dueDate,
      plannedBudget: qaDb.campaigns[0].plannedBudget,
      nextMilestone: "Launch",
      status: "scheduled",
      approvalRequired: true,
      launchChecklist: "[x] Onboarding completed\n[x] Required deliverables submitted\n[x] Approval path cleared\n[x] Report due date set",
      blockers: "",
      reportDueDate: Storage.todayISO(),
      reportCompletedAt: "",
      notes: qaDb.campaigns[0].notes,
      statusSummary: "Ready for launch"
    }, { id: campaignId });
    assert(scheduleCampaign.ok, "Schedule campaign after approval", scheduleCampaign.message || scheduleCampaign.error);

    const blockedTask = Tasks.saveTask(qaDb, {
      title: "QA Task",
      type: "Operational",
      campaignId,
      eventId: "",
      deliverableId: "",
      assigneeId: accountManagerId,
      reviewerId,
      priority: "Normal",
      dueDate: Storage.todayISO(),
      checklist: "Draft report\nSend client note",
      blockers: "",
      dependencies: [],
      completionProofNote: "",
      statusSummary: "",
      status: "done",
      notes: ""
    }, {});
    assert(!blockedTask.ok, "Block task completion until checklist done", blockedTask.error || "Task should not complete with open checklist items.");

    const taskCreate = Tasks.saveTask(qaDb, {
      title: "QA Task",
      type: "Operational",
      campaignId,
      eventId: "",
      deliverableId: "",
      assigneeId: accountManagerId,
      reviewerId,
      priority: "Normal",
      dueDate: Storage.todayISO(),
      checklist: "Draft report\nSend client note",
      blockers: "",
      dependencies: [],
      completionProofNote: "",
      statusSummary: "",
      status: "todo",
      notes: ""
    }, {});
    assert(taskCreate.ok, "Create task", taskCreate.message || taskCreate.error);

    const taskId = qaDb.tasks[0]?.id;
    const taskDone = Tasks.saveTask(qaDb, {
      title: "QA Task",
      type: "Operational",
      campaignId,
      eventId: "",
      deliverableId: "",
      assigneeId: accountManagerId,
      reviewerId,
      priority: "Normal",
      dueDate: Storage.todayISO(),
      checklist: "[x] Draft report\n[x] Send client note",
      blockers: "",
      dependencies: [],
      completionProofNote: "QA proof attached",
      statusSummary: "Done after checklist",
      status: "done",
      notes: ""
    }, { id: taskId });
    assert(taskDone.ok, "Complete task after checklist", taskDone.message || taskDone.error);

    const blockedEvent = Media.saveEvent(qaDb, {
      eventName: "QA Event",
      clientId,
      briefId,
      eventType: "Launch Event",
      venue: "QA Hall",
      eventDate: Storage.todayISO(),
      setupDate: Storage.todayISO(),
      ownerId: accountManagerId,
      budget: 5000,
      vendorNeeds: "LED vendor",
      status: "ready",
      timelineChecklist: "Stage approved\nRun of show final",
      notes: "",
      postEventReportStatus: "pending"
    }, {});
    assert(!blockedEvent.ok, "Block event readiness until checklist and vendors are complete", blockedEvent.error || "Event should not become ready yet.");

    const eventCreate = Media.saveEvent(qaDb, {
      eventName: "QA Event",
      clientId,
      briefId,
      eventType: "Launch Event",
      venue: "QA Hall",
      eventDate: Storage.todayISO(),
      setupDate: Storage.todayISO(),
      ownerId: accountManagerId,
      budget: 5000,
      vendorNeeds: "LED vendor",
      status: "planning",
      timelineChecklist: "Stage approved\nRun of show final",
      notes: "",
      postEventReportStatus: "pending"
    }, {});
    assert(eventCreate.ok, "Create event", eventCreate.message || eventCreate.error);

    const eventId = qaDb.events[0]?.id;
    const eventDeliverable = Campaigns.saveDeliverable(qaDb, {
      title: "QA Event Asset",
      clientId,
      campaignId: "",
      eventId,
      briefId,
      type: "Event Asset",
      ownerId: reviewerId,
      dueDate: Storage.todayISO(),
      version: "v1",
      status: "approved",
      reviewStatus: "approved",
      attachmentRef: "QA event board",
      notes: "QA event deliverable",
      submittedDate: Storage.todayISO(),
      finalDeliveryDate: Storage.todayISO(),
      approvalRequired: false
    }, {});
    assert(eventDeliverable.ok, "Create event deliverable", eventDeliverable.message || eventDeliverable.error);

    const eventReady = Media.saveEvent(qaDb, {
      eventName: "QA Event",
      clientId,
      briefId,
      eventType: "Launch Event",
      venue: "QA Hall",
      eventDate: Storage.todayISO(),
      setupDate: Storage.todayISO(),
      ownerId: accountManagerId,
      budget: 5000,
      vendorNeeds: "[confirmed] LED vendor",
      status: "ready",
      timelineChecklist: "[x] Stage approved\n[x] Run of show final",
      notes: "",
      postEventReportStatus: "pending"
    }, { id: eventId });
    assert(eventReady.ok, "Move event to ready after checklist completion", eventReady.message || eventReady.error);

    const invoiceResult = Media.saveInvoice(qaDb, {
      clientId,
      campaignId,
      eventId,
      invoiceNumber: "QA-INV-001",
      dueDate: Storage.todayISO(),
      amount: 1200,
      paidAmount: 0,
      status: "sent",
      paymentNotes: "",
      category: "Project",
      notes: ""
    }, {});
    assert(invoiceResult.ok, "Create invoice", invoiceResult.message || invoiceResult.error);

    const expenseResult = Media.saveExpense(qaDb, {
      clientId,
      campaignId,
      eventId,
      title: "QA Media Spend",
      amount: 300,
      date: Storage.todayISO(),
      type: "Media Spend",
      notes: ""
    }, {});
    assert(expenseResult.ok, "Create expense", expenseResult.message || expenseResult.error);

    const prContactResult = Workspaces.savePrContact(qaDb, {
      name: "QA Press Desk",
      outlet: "QA Daily",
      role: "Editor",
      email: "press@qa.local",
      phone: "",
      beat: "Marketing",
      preferredChannel: "Email",
      linkedClientId: clientId,
      notes: "QA press contact",
      status: "active"
    }, {});
    assert(prContactResult.ok, "Create press contact", prContactResult.message || prContactResult.error);

    const prContactId = qaDb.prContacts[0]?.id;
    const prOutreachResult = Workspaces.savePrOutreach(qaDb, {
      title: "QA Product Story",
      clientId,
      briefId,
      contactId: prContactId,
      ownerId: accountManagerId,
      pitchStatus: "follow-up due",
      coverageStatus: "pending",
      pitchDate: Storage.todayISO(),
      followUpDate: Storage.todayISO(),
      outlet: "QA Daily",
      linkedTaskId: "",
      notes: "QA outreach record"
    }, {});
    assert(prOutreachResult.ok, "Create PR outreach", prOutreachResult.message || prOutreachResult.error);

    const timelineItems = Timeline.buildTimelineItems(qaDb);
    assert(timelineItems.length > 0, "Generate operations timeline items", `${timelineItems.length} real timeline records collected.`);

    const timelineRisks = Timeline.buildTimelineRisks(qaDb, timelineItems);
    assert(timelineRisks.length > 0, "Detect timeline conflicts", `${timelineRisks.length} rule-based timeline risks detected.`);

    const brainSignals = Brain.buildRecommendations(qaDb, { limit: 8 });
    assert(brainSignals.some((item)=>String(item.title || "").toLowerCase().includes("timeline") || String(item.summary || "").toLowerCase().includes("timeline") || String(item.why || "").toLowerCase().includes("timeline")), "Include timeline risks in Agency Brain", "Timeline-based recommendation reached the Agency Brain queue.");

    const snapshotResult = Reports.saveSnapshot(qaDb);
    assert(snapshotResult.ok, "Save report snapshot", snapshotResult.message || snapshotResult.error);

    const exportText = Storage.exportJSON(qaDb);
    const importCheck = Storage.validateImport(JSON.parse(exportText));
    assert(importCheck.ok, "Validate export/import round-trip", importCheck.ok ? "Workspace payload validates on re-import." : importCheck.error);

    return {
      passed: results.filter((item)=>item.ok).length,
      failed: results.filter((item)=>!item.ok).length,
      results
    };
  }

  function renderQaReport(report){
    return `
      <div class="view-stack">
        <div class="section-card">
          <div class="section-head">
            <div>
              <div class="section-head__title">QA Smoke Scenario</div>
              <div class="section-head__meta">${report.passed} passed • ${report.failed} failed</div>
            </div>
          </div>
          <div class="activity-feed">
            ${report.results.map((item)=>`
              <div class="activity-feed__item">
                <div class="activity-feed__dot" style="background:${item.ok ? 'var(--success)' : 'var(--danger)'}"></div>
                <div>
                  <div class="activity-feed__title">${UI.esc(item.step)}</div>
                  <div class="activity-feed__meta">${UI.esc(item.ok ? "PASS" : "FAIL")} • ${UI.esc(item.detail || "")}</div>
                </div>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  function exportData(){
    Storage.downloadText(
      `agency-workspace-${Storage.todayISO()}.json`,
      Storage.exportJSON(state.db),
      "application/json"
    );
    UI.toast("Export ready", "Workspace JSON downloaded.");
  }

  function importData(){
    const file = document.getElementById("importFile")?.files?.[0];
    if (!file){
      UI.toast("Import", "Choose a JSON file first.");
      return;
    }
    const reader = new FileReader();
    reader.onload = ()=>{
      const result = Storage.importJSON(String(reader.result || ""));
      if (!result.ok){
        UI.toast("Import failed", result.error || "Workspace file could not be imported.");
        return;
      }
      state.db = result.data;
      applyTheme();
      persist();
      render();
      UI.toast("Import complete", "Workspace imported successfully.");
    };
    reader.readAsText(file);
  }

  async function deleteRecord(entity, id){
    const handlers = {
      lead: ()=>Clients.deleteLead(state.db, id),
      client: ()=>Clients.deleteClient(state.db, id),
      brief: ()=>Briefs.deleteBrief(state.db, id),
      campaign: ()=>Campaigns.deleteCampaign(state.db, id),
      deliverable: ()=>Campaigns.deleteDeliverable(state.db, id),
      approval: ()=>Campaigns.deleteApproval(state.db, id),
      planner: ()=>Planner.deletePlannerItem(state.db, id),
      task: ()=>Tasks.deleteTask(state.db, id),
      team: ()=>Tasks.deleteTeamMember(state.db, id),
      asset: ()=>Media.deleteAsset(state.db, id),
      event: ()=>Media.deleteEvent(state.db, id),
      invoice: ()=>Media.deleteInvoice(state.db, id),
      expense: ()=>Media.deleteExpense(state.db, id),
      "pr-contact": ()=>Workspaces.deletePrContact(state.db, id),
      "pr-outreach": ()=>Workspaces.deletePrOutreach(state.db, id)
    };
    const ok = await UI.confirmDialog({
      title: "Confirm Delete",
      message: "This action cannot be undone. Continue?",
      confirmText: "Delete",
      danger: true
    });
    if (!ok) return;
    const result = handlers[entity] ? handlers[entity]() : null;
    if (!result) return;
    if (!result.ok){
      UI.toast("Delete blocked", result.error || "Could not delete this record.");
      return;
    }
    persist();
    render();
    UI.toast("Deleted", result.message || "Record removed.");
  }

  async function handleReset(seed){
    const ok = await UI.confirmDialog({
      title: seed === "sample" ? "Reset with Sample Workspace" : "Reset Workspace Clean",
      message: seed === "sample"
        ? "This replaces the current workspace with the curated sample data after making a backup."
        : "This replaces the current workspace with a clean offline workspace after making a backup.",
      confirmText: "Reset",
      danger: true
    });
    if (!ok) return;
    state.db = Storage.reset(seed);
    applyTheme();
    persist();
    render();
    UI.toast("Workspace reset", seed === "sample" ? "Sample workspace loaded." : "Clean workspace created.");
  }

  async function restoreBackup(){
    const backup = Storage.loadBackup();
    if (!backup){
      UI.toast("Backup", "No backup is available yet.");
      return;
    }
    const ok = await UI.confirmDialog({
      title: "Restore Backup",
      message: `Restore backup workspace "${backup.meta.workspaceName}"?`,
      confirmText: "Restore",
      danger: true
    });
    if (!ok) return;
    state.db = backup;
    persist();
    applyTheme();
    render();
    UI.toast("Backup restored", "Last saved backup is now active.");
  }

  document.addEventListener("click", async (event)=>{
    const nav = event.target.closest(".navbtn");
    if (nav?.dataset.view){
      setView(nav.dataset.view);
      if (document.body.classList.contains("has-drawer")){
        document.body.classList.remove("has-drawer");
        document.getElementById("sidebar").classList.remove("is-open");
      }
      return;
    }

    const target = event.target.closest("[data-action]");
    if (!target){
      if (event.target.closest("#quickActionBtn")){
        openQuickActions();
      }
      if (event.target.closest("#sidebarSearchBtn")){
        openQuickJump();
      }
      if (event.target.closest("#notifBtn")){
        UI.openPanel(Notifications.renderPanel(state.db));
      }
      if (event.target.closest("#themeToggle")){
        state.db.settings.theme = state.db.settings.theme === "dark" ? "light" : "dark";
        applyTheme();
        persist();
        UI.toast("Theme updated", `${UI.labelize(state.db.settings.theme)} mode active.`);
      }
      if (event.target.closest("#quickExport")){
        exportData();
      }
      if (event.target.closest("#mobileMenuBtn")){
        document.body.classList.toggle("has-drawer");
        document.getElementById("sidebar").classList.toggle("is-open");
      }
      return;
    }

    const action = target.dataset.action;
    if (action === "save-modal"){ saveModal(); return; }
    if (action === "go-view" && target.dataset.view){ UI.closePanel(); setView(target.dataset.view); return; }
    if (action === "set-filter"){
      const view = target.dataset.view || state.view;
      const key = target.dataset.key || "";
      const value = target.dataset.value || "";
      state.filters[view] = state.filters[view] || {};
      state.filters[view][key] = value;
      render();
      return;
    }
    if (action === "clear-filters"){
      const view = target.dataset.view || state.view;
      state.filters[view] = {};
      render();
      return;
    }
    if (action === "open-form"){
      openForm(target.dataset.form, {
        id: target.dataset.id || "",
        clientId: target.dataset.clientId || "",
        campaignId: target.dataset.campaignId || "",
        deliverableId: target.dataset.deliverableId || "",
        eventId: target.dataset.eventId || "",
        briefId: target.dataset.briefId || "",
        ownerId: target.dataset.ownerId || "",
        contactId: target.dataset.contactId || "",
        reviewerId: target.dataset.reviewerId || "",
        templateKind: target.dataset.templateKind || "",
        taskTitle: target.dataset.taskTitle || "",
        campaignName: target.dataset.campaignName || "",
        eventName: target.dataset.eventName || "",
        venue: target.dataset.venue || ""
      });
      return;
    }
    if (action === "open-detail"){ openDetail(target.dataset.detail, target.dataset.id); return; }
    if (action === "open-entity"){ openEntity(target.dataset.entityType, target.dataset.id); return; }
    if (action === "task-status"){
      const result = Tasks.updateTaskStatus(state.db, target.dataset.id, target.dataset.status);
      if (!result.ok){
        UI.toast("Task update blocked", result.error || "Task could not be moved.");
        return;
      }
      persist();
      render();
      UI.toast("Task updated", result.message);
      return;
    }
    if (action === "brain-action"){
      try {
        runBrainAction(JSON.parse(decodeURIComponent(target.dataset.brainAction || "")));
      } catch (error){
        UI.toast("Agency Brain", "That recommendation could not be opened.");
      }
      return;
    }
    if (action === "delete-record"){ deleteRecord(target.dataset.entity, target.dataset.id); return; }
    if (action === "convert-lead"){
      const result = Clients.convertLead(state.db, target.dataset.id);
      if (!result.ok){ UI.toast("Conversion blocked", result.error); return; }
      persist();
      render();
      UI.toast("Lead converted", result.message);
      setView("onboarding");
      openForm("onboarding", { clientId: result.clientId });
      return;
    }
    if (action === "planner-prev"){ Planner.prevMonth(); render(); return; }
    if (action === "planner-next"){ Planner.nextMonth(); render(); return; }
    if (action === "save-report-snapshot"){
      const result = Reports.saveSnapshot(state.db);
      persist();
      render();
      UI.toast("Snapshot saved", result.message);
      return;
    }
    if (action === "save-settings"){
      state.db.meta.workspaceName = String(document.getElementById("workspaceNameInput")?.value || state.db.meta.workspaceName).trim() || state.db.meta.workspaceName;
      state.db.settings.currency = String(document.getElementById("workspaceCurrency")?.value || state.db.settings.currency).trim();
      state.db.settings.activeOperatorId = String(document.getElementById("workspaceOperator")?.value || "").trim();
      persist();
      render();
      UI.toast("Workspace updated", "Workspace profile saved.");
      return;
    }
    if (action === "export-data"){ exportData(); return; }
    if (action === "import-data"){ importData(); return; }
    if (action === "reset-workspace"){ handleReset(target.dataset.seed || "clean"); return; }
    if (action === "restore-backup"){ restoreBackup(); return; }
    if (action === "initialize-workspace"){
      const name = String(document.getElementById("firstRunWorkspaceName")?.value || "New Agency Workspace").trim() || "New Agency Workspace";
      state.db = Storage.createWorkspace(target.dataset.seed || "clean");
      state.db.meta.workspaceName = name;
      state.db.meta.initializedAt = Storage.nowISO();
      state.db.meta.workspaceExperienceCompleted = true;
      state.db.meta.seedMode = target.dataset.seed || "clean";
      state.db.meta.sampleWorkspace = target.dataset.seed === "sample";
      persist();
      applyTheme();
      UI.closeModal();
      render();
      UI.toast("Workspace ready", target.dataset.seed === "sample" ? "Sample workspace loaded." : "Clean workspace created.");
      return;
    }
  });

  document.addEventListener("input", (event)=>{
    const input = event.target.closest("[data-change-filter]");
    if (!input) return;
    const view = input.dataset.filterView;
    const key = input.dataset.changeFilter;
    state.filters[view] = state.filters[view] || {};
    state.filters[view][key] = input.value;
    render();
  });

  document.addEventListener("change", (event)=>{
    const input = event.target.closest("[data-change-filter]");
    if (input){
      const view = input.dataset.filterView;
      const key = input.dataset.changeFilter;
      state.filters[view] = state.filters[view] || {};
      state.filters[view][key] = input.value;
      render();
      return;
    }
    const checkbox = event.target.closest("[data-boolean-filter]");
    if (checkbox){
      const view = checkbox.dataset.filterView;
      const key = checkbox.dataset.booleanFilter;
      state.filters[view] = state.filters[view] || {};
      state.filters[view][key] = checkbox.checked;
      render();
    }
  });

  document.getElementById("globalSearchBtn")?.addEventListener("click", ()=>buildSearchResults(document.getElementById("globalSearchInput").value));
  document.getElementById("globalSearchInput")?.addEventListener("keydown", (event)=>{
    if (event.key === "Enter"){
      event.preventDefault();
      buildSearchResults(document.getElementById("globalSearchInput").value);
    }
  });

  document.addEventListener("click", (event)=>{
    const sidebar = document.getElementById("sidebar");
    if (!document.body.classList.contains("has-drawer")) return;
    if (sidebar.contains(event.target) || event.target.closest("#mobileMenuBtn")) return;
    document.body.classList.remove("has-drawer");
    sidebar.classList.remove("is-open");
  });

  function boot(){
    const params = new URLSearchParams(window.location.search);
    const qaSeed = params.get("qaSeed");
    const qaView = params.get("qaView");
    const qaScenario = params.get("qaScenario");
    const qaTaskFocus = params.get("qaTaskFocus");
    const qaDetailType = params.get("qaDetailType");
    const qaDetailId = params.get("qaDetailId");
    const qaCapture = params.get("qaCapture");
    if (qaSeed === "sample" || qaSeed === "clean"){
      state.db = Storage.createWorkspace(qaSeed);
      state.db.meta.workspaceExperienceCompleted = true;
      state.db.meta.workspaceName = qaSeed === "sample" ? "North Star Agency" : "QA Clean Workspace";
      state.db.meta.initializedAt = Storage.nowISO();
      state.db.meta.sampleWorkspace = qaSeed === "sample";
      state.db.meta.seedMode = qaSeed;
    }
    state.captureMode = qaCapture || "";
    if (qaTaskFocus){
      state.filters.tasks = Object.assign({}, state.filters.tasks, { focus: qaTaskFocus });
    }
    persist();
    applyTheme();
    updateWorkspaceSummary();
    updateNotifications();
    setView(qaView && viewMeta[qaView] ? qaView : "dashboard");
    if (!qaScenario) firstRunModal();
    if (qaScenario){
      const report = runQaScenario(qaScenario);
      if (report){
        document.getElementById("viewTitle").textContent = "QA Smoke";
        document.getElementById("viewMeta").textContent = "Automated workflow validation running inside the offline app shell";
        document.getElementById("viewRoot").innerHTML = renderQaReport(report);
      }
    } else if (qaDetailType && qaDetailId){
      openDetail(qaDetailType, qaDetailId);
      applyCapturePosition(qaCapture);
    }
  }

  window.MAM_App = {
    getState: ()=>state,
    openEntity,
    openForm,
    setView,
    persist,
    render
  };

  boot();
})();
