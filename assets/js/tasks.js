/* tasks.js - execution control and team workload */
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

  function briefOptions(db, selectedId){
    return db.briefs
      .slice()
      .sort((a, b)=>a.title.localeCompare(b.title))
      .map((brief)=>`<option value="${UI.esc(brief.id)}" ${brief.id === selectedId ? "selected" : ""}>${UI.esc(brief.title)} • ${UI.esc(Workflow.Relations.clientName(db, brief.clientId))}</option>`)
      .join("");
  }

  function mergeChecklist(existing, value){
    const lines = String(value || "").split(/\r?\n/).map((line)=>line.trim()).filter(Boolean).map((line)=>({
      label: line.replace(/^\[(x|done)\]\s*/i, "").trim(),
      done: /^\[(x|done)\]\s*/i.test(line)
    })).filter((line)=>line.label);
    return (existing || [])
      .filter((item)=>lines.some((line)=>line.label === item.label))
      .map((item)=>{
        const match = lines.find((line)=>line.label === item.label);
        return { id: item.id, label: item.label, done: match ? match.done : item.done, required: true, note: item.note || "" };
      })
      .concat(lines.filter((line)=>!(existing || []).some((item)=>item.label === line.label)).map((line)=>({
        id: Storage.uid("check"),
        label: line.label,
        done: line.done,
        required: true,
        note: ""
      })));
  }

  function mergeBlockers(existing, value){
    const lines = String(value || "").split(/\r?\n/).map((line)=>line.trim()).filter(Boolean).map((line)=>({
      text: line.replace(/^\[(resolved|closed)\]\s*/i, "").trim(),
      open: !/^\[(resolved|closed)\]\s*/i.test(line)
    })).filter((line)=>line.text);
    return (existing || [])
      .filter((item)=>lines.some((line)=>line.text === item.text))
      .map((item)=>{
        const match = lines.find((line)=>line.text === item.text);
        return { id: item.id, text: item.text, open: match ? match.open : item.open !== false };
      })
      .concat(lines.filter((line)=>!(existing || []).some((item)=>item.text === line.text)).map((line)=>({
        id: Storage.uid("blocker"),
        text: line.text,
        open: line.open
      })));
  }

  function checklistToLines(items){
    return (items || []).map((item)=>`${item.done ? "[x] " : ""}${item.label}`).join("\n");
  }

  function blockersToLines(items){
    return (items || []).map((item)=>`${item.open === false ? "[resolved] " : ""}${item.text}`).join("\n");
  }

  function teamOptions(db, selectedId){
    return db.team
      .slice()
      .sort((a, b)=>a.name.localeCompare(b.name))
      .map((member)=>`<option value="${UI.esc(member.id)}" ${member.id === selectedId ? "selected" : ""}>${UI.esc(member.name)} • ${UI.esc(member.role)}</option>`)
      .join("");
  }

  function taskOptions(db, selectedValues){
    const selected = Array.isArray(selectedValues) ? selectedValues : [];
    return db.tasks
      .slice()
      .sort((a, b)=>a.title.localeCompare(b.title))
      .map((task)=>`<option value="${UI.esc(task.id)}" ${selected.includes(task.id) ? "selected" : ""}>${UI.esc(task.title)}</option>`)
      .join("");
  }

  function currentOperatorId(db){
    return String(db.settings?.activeOperatorId || db.team[0]?.id || "").trim();
  }

  function buildTaskRecord(db, formData, existing){
    const client = Workflow.Relations.getClient(db, formData.clientId);
    const brief = Workflow.Relations.getBrief(db, formData.briefId);
    const campaign = Workflow.Relations.getCampaign(db, formData.campaignId);
    const event = Workflow.Relations.getEvent(db, formData.eventId);
    const deliverable = Workflow.Relations.getDeliverable(db, formData.deliverableId);
    const relatedType = deliverable ? "deliverable" : event ? "event" : campaign ? "campaign" : brief ? "brief" : client ? "client" : "";
    const relatedId = deliverable?.id || event?.id || campaign?.id || brief?.id || client?.id || "";
    const clientId = deliverable?.clientId || event?.clientId || campaign?.clientId || brief?.clientId || client?.id || existing?.clientId || "";
    return {
      id: existing?.id || Storage.uid("task"),
      title: String(formData.title || "").trim(),
      type: String(formData.type || "Operational").trim(),
      relatedType,
      relatedId,
      clientId,
      briefId: String(formData.briefId || "").trim(),
      campaignId: String(formData.campaignId || "").trim(),
      eventId: String(formData.eventId || "").trim(),
      deliverableId: String(formData.deliverableId || "").trim(),
      assigneeId: String(formData.assigneeId || "").trim(),
      reviewerId: String(formData.reviewerId || "").trim(),
      priority: String(formData.priority || "Normal").trim(),
      dueDate: String(formData.dueDate || "").trim(),
      checklist: mergeChecklist(existing?.checklist, formData.checklist),
      blockers: mergeBlockers(existing?.blockers, formData.blockers),
      completionProofNote: String(formData.completionProofNote || "").trim(),
      dependencies: Array.isArray(formData.dependencies) ? formData.dependencies : (formData.dependencies ? [formData.dependencies] : []),
      comments: existing?.comments || [],
      statusSummary: String(formData.statusSummary || "").trim(),
      status: String(formData.status || "todo").trim(),
      notes: String(formData.notes || "").trim(),
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function validateTask(db, task, existing){
    const workflowCheck = Workflow.Rules.taskCanMoveToStatus(db, Object.assign({}, existing || {}, task), task.status);
    return [
      Workflow.Validation.required(task.title, "Task title"),
      Workflow.Validation.required(task.dueDate, "Due date"),
      task.relatedId ? null : "Link the task to a client, brief, campaign, event, or deliverable.",
      workflowCheck.error
    ].filter(Boolean)[0] || null;
  }

  function getTaskForm(db, modalState){
    const task = modalState.id ? Workflow.Relations.getTask(db, modalState.id) : null;
    const item = task || {
      title: "",
      type: Catalog.taskTypes[0],
      clientId: modalState.clientId || "",
      briefId: modalState.briefId || "",
      campaignId: modalState.campaignId || "",
      eventId: modalState.eventId || "",
      deliverableId: modalState.deliverableId || "",
      assigneeId: modalState.ownerId || db.team[0]?.id || "",
      reviewerId: db.team.find((member)=>member.role === "Reviewer")?.id || "",
      priority: "Normal",
      dueDate: Storage.todayISO(),
      checklist: [],
      blockers: [],
      completionProofNote: "",
      dependencies: [],
      statusSummary: "",
      status: "todo",
      notes: ""
    };
    return {
      title: task ? "Edit Task" : "Add Task",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <div class="form-section">
              <div class="form-section__title">Execution Context</div>
              <label class="field"><span class="field__label">Task Title</span><input class="input" name="title" value="${UI.esc(item.title)}" /></label>
              <div class="form-grid">
                <label class="field"><span class="field__label">Type</span><select class="select" name="type">${Catalog.taskTypes.map((option)=>`<option ${option === item.type ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Priority</span><select class="select" name="priority">${Catalog.priorities.map((option)=>`<option ${option === item.priority ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Client</span><select class="select" name="clientId"><option value="">Not linked</option>${clientOptions(db, item.clientId)}</select></label>
                <label class="field"><span class="field__label">Brief</span><select class="select" name="briefId"><option value="">Not linked</option>${briefOptions(db, item.briefId)}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Campaign</span><select class="select" name="campaignId"><option value="">Not linked</option>${db.campaigns.map((campaign)=>`<option value="${UI.esc(campaign.id)}" ${campaign.id === item.campaignId ? "selected" : ""}>${UI.esc(campaign.campaignName)}</option>`).join("")}</select></label>
                <label class="field"><span class="field__label">Event</span><select class="select" name="eventId"><option value="">Not linked</option>${db.events.map((event)=>`<option value="${UI.esc(event.id)}" ${event.id === item.eventId ? "selected" : ""}>${UI.esc(event.eventName)}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Deliverable</span><select class="select" name="deliverableId"><option value="">Not linked</option>${db.deliverables.map((deliverable)=>`<option value="${UI.esc(deliverable.id)}" ${deliverable.id === item.deliverableId ? "selected" : ""}>${UI.esc(deliverable.title)}</option>`).join("")}</select></label>
            </div>
            <div class="form-section">
              <div class="form-section__title">Ownership & Rules</div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Assignee</span><select class="select" name="assigneeId"><option value="">Unassigned</option>${teamOptions(db, item.assigneeId)}</select></label>
                <label class="field"><span class="field__label">Reviewer</span><select class="select" name="reviewerId"><option value="">Unassigned</option>${teamOptions(db, item.reviewerId)}</select></label>
              </div>
              <div class="form-grid">
                <label class="field"><span class="field__label">Due Date</span><input class="input" type="date" name="dueDate" value="${UI.esc(item.dueDate)}" /></label>
                <label class="field"><span class="field__label">Status</span><select class="select" name="status">${Catalog.taskStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === item.status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select></label>
              </div>
              <label class="field"><span class="field__label">Checklist</span><textarea name="checklist">${UI.esc(checklistToLines(item.checklist || []))}</textarea></label>
              <label class="field"><span class="field__label">Blockers</span><textarea name="blockers">${UI.esc(blockersToLines(item.blockers || []))}</textarea></label>
              <label class="field"><span class="field__label">Dependencies</span><select class="select" multiple name="dependencies">${taskOptions(db, item.dependencies)}</select></label>
            </div>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Completion Proof Note</span><textarea name="completionProofNote">${UI.esc(item.completionProofNote)}</textarea></label>
            <label class="field"><span class="field__label">Status Summary</span><textarea name="statusSummary">${UI.esc(item.statusSummary)}</textarea></label>
          </div>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Task</button>
      `
    };
  }

  function saveTask(db, formData, modalState){
    const existing = modalState.id ? Workflow.Relations.getTask(db, modalState.id) : null;
    const record = buildTaskRecord(db, formData, existing);
    const error = validateTask(db, record, existing);
    if (error) return { ok: false, error };
    if (existing){
      db.tasks = db.tasks.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Tasks", action: "Task updated", entityType: "task", entityId: record.id, entityLabel: record.title, details: `Task status is ${record.status}.` });
      return { ok: true, message: "Task updated." };
    }
    db.tasks.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Tasks", action: "Task created", entityType: "task", entityId: record.id, entityLabel: record.title, details: "Task created in execution layer." });
    return { ok: true, message: "Task created." };
  }

  function deleteTask(db, id){
    const task = Workflow.Relations.getTask(db, id);
    db.tasks = db.tasks.filter((item)=>item.id !== id);
    db.tasks.forEach((item)=>{
      item.dependencies = (item.dependencies || []).filter((dependency)=>dependency !== id);
    });
    Workflow.Activity.addActivity(db, { module: "Tasks", action: "Task deleted", entityType: "task", entityId: id, entityLabel: task?.title || "", details: "Task removed from execution layer." });
    return { ok: true, message: "Task deleted." };
  }

  function updateTaskStatus(db, id, nextStatus){
    const existing = Workflow.Relations.getTask(db, id);
    if (!existing) return { ok: false, error: "Task not found." };
    const candidate = Object.assign({}, existing, {
      status: String(nextStatus || existing.status).trim(),
      updatedAt: Storage.nowISO()
    });
    const error = Workflow.Rules.taskCanMoveToStatus(db, candidate, candidate.status).error;
    if (error) return { ok: false, error };
    db.tasks = db.tasks.map((item)=>item.id === id ? candidate : item);
    Workflow.Activity.addActivity(db, {
      module: "Tasks",
      action: "Task status changed",
      entityType: "task",
      entityId: candidate.id,
      entityLabel: candidate.title,
      details: `Task moved to ${candidate.status}.`
    });
    return { ok: true, message: `Task moved to ${UI.labelize(candidate.status)}.` };
  }

  function buildTeamRecord(formData, existing){
    return {
      id: existing?.id || Storage.uid("team"),
      name: String(formData.name || "").trim(),
      role: String(formData.role || "").trim(),
      department: String(formData.department || "").trim(),
      availabilityStatus: String(formData.availabilityStatus || "Available").trim(),
      colorTag: String(formData.colorTag || "#165d5d").trim(),
      responsibilityAreas: String(formData.responsibilityAreas || "").split(/\r?\n|,/).map((item)=>item.trim()).filter(Boolean),
      defaultTaskTypes: Array.isArray(formData.defaultTaskTypes) ? formData.defaultTaskTypes : (formData.defaultTaskTypes ? [formData.defaultTaskTypes] : []),
      email: String(formData.email || "").trim(),
      notes: String(formData.notes || "").trim(),
      status: "active",
      createdAt: existing?.createdAt || Storage.nowISO(),
      updatedAt: Storage.nowISO()
    };
  }

  function getTeamForm(db, modalState){
    const member = modalState.id ? db.team.find((item)=>item.id === modalState.id) : null;
    const item = member || {
      name: "",
      role: Catalog.teamRoles[0],
      department: Catalog.departments[0],
      availabilityStatus: "Available",
      colorTag: "#165d5d",
      responsibilityAreas: [],
      defaultTaskTypes: [],
      email: "",
      notes: ""
    };
    return {
      title: member ? "Edit Team Member" : "Add Team Member",
      bodyHTML: `
        <form id="modalForm" class="view-stack">
          <div class="form-grid">
            <label class="field"><span class="field__label">Name</span><input class="input" name="name" value="${UI.esc(item.name)}" /></label>
            <label class="field"><span class="field__label">Role</span><select class="select" name="role">${Catalog.teamRoles.map((option)=>`<option ${option === item.role ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Department</span><select class="select" name="department">${Catalog.departments.map((option)=>`<option ${option === item.department ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
            <label class="field"><span class="field__label">Availability</span><select class="select" name="availabilityStatus">${Catalog.availabilityStatuses.map((option)=>`<option ${option === item.availabilityStatus ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Color Tag</span><input class="input" name="colorTag" value="${UI.esc(item.colorTag)}" /></label>
            <label class="field"><span class="field__label">Email</span><input class="input" name="email" value="${UI.esc(item.email)}" /></label>
          </div>
          <div class="form-grid">
            <label class="field"><span class="field__label">Responsibility Areas</span><textarea name="responsibilityAreas" placeholder="Campaign delivery&#10;Client communication&#10;Approvals">${UI.esc((item.responsibilityAreas || []).join("\n"))}</textarea></label>
            <label class="field"><span class="field__label">Default Task Types</span><select class="select" multiple name="defaultTaskTypes">${Catalog.taskTypes.map((option)=>`<option value="${UI.esc(option)}" ${(item.defaultTaskTypes || []).includes(option) ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></label>
          </div>
          <label class="field"><span class="field__label">Notes</span><textarea name="notes">${UI.esc(item.notes)}</textarea></label>
          <div id="formError" class="form-error" style="display:none"></div>
        </form>
      `,
      footerHTML: `
        <button class="btn btn--ghost" type="button" data-action="modal-close">Cancel</button>
        <button class="btn btn--primary" type="button" data-action="save-modal">Save Team Member</button>
      `
    };
  }

  function saveTeamMember(db, formData, modalState){
    const existing = modalState.id ? db.team.find((item)=>item.id === modalState.id) : null;
    const record = buildTeamRecord(formData, existing);
    const error = Workflow.Validation.required(record.name, "Team member name") || Workflow.Validation.email(record.email, "Email");
    if (error) return { ok: false, error };
    if (existing){
      db.team = db.team.map((item)=>item.id === existing.id ? record : item);
      Workflow.Activity.addActivity(db, { module: "Team", action: "Team member updated", entityType: "team", entityId: record.id, entityLabel: record.name, details: `Availability is ${record.availabilityStatus}.` });
      return { ok: true, message: "Team member updated." };
    }
    db.team.unshift(record);
    Workflow.Activity.addActivity(db, { module: "Team", action: "Team member added", entityType: "team", entityId: record.id, entityLabel: record.name, details: `Role is ${record.role}.` });
    return { ok: true, message: "Team member added." };
  }

  function deleteTeamMember(db, id){
    if (db.tasks.some((task)=>task.assigneeId === id || task.reviewerId === id) || db.campaigns.some((campaign)=>campaign.campaignOwnerId === id || campaign.reviewerId === id)){
      return { ok: false, error: "Team member cannot be deleted while tasks or campaigns are still assigned. Reassign the work first." };
    }
    const member = db.team.find((item)=>item.id === id);
    db.team = db.team.filter((item)=>item.id !== id);
    Workflow.Activity.addActivity(db, { module: "Team", action: "Team member removed", entityType: "team", entityId: id, entityLabel: member?.name || "", details: "Removed from workspace team list." });
    return { ok: true, message: "Team member removed." };
  }

  function taskRelatedMeta(db, task){
    if (task.deliverableId) return { type: "deliverable", label: Workflow.Relations.deliverableTitle(db, task.deliverableId) };
    if (task.eventId) return { type: "event", label: Workflow.Relations.eventName(db, task.eventId) };
    if (task.campaignId) return { type: "campaign", label: Workflow.Relations.campaignName(db, task.campaignId) };
    if (task.briefId) return { type: "brief", label: Workflow.Relations.briefTitle(db, task.briefId) };
    if (task.clientId) return { type: "client", label: Workflow.Relations.clientName(db, task.clientId) };
    return { type: task.relatedType || "", label: "Linked work missing" };
  }

  function renderTasksView(db, viewState){
    const filters = viewState.filters.tasks || {};
    const query = String(filters.query || "").toLowerCase().trim();
    const status = String(filters.status || "");
    const assigneeId = String(filters.assigneeId || "");
    const priority = String(filters.priority || "");
    const relatedType = String(filters.relatedType || "");
    const focus = String(filters.focus || "");
    const activeOperator = currentOperatorId(db);
    const rows = db.tasks.filter((task)=>{
      if (status && task.status !== status) return false;
      if (assigneeId && task.assigneeId !== assigneeId) return false;
      if (priority && task.priority !== priority) return false;
      if (relatedType && (task.relatedType || "") !== relatedType) return false;
      const days = UI.daysUntil(task.dueDate);
      if (focus === "mine"){
        if (!activeOperator) return false;
        if (task.assigneeId !== activeOperator && task.reviewerId !== activeOperator) return false;
      }
      if (focus === "blocked" && !Workflow.OperatingState.taskOperatingState(db, task).blocked) return false;
      if (focus === "waiting review" && task.status !== "waiting review") return false;
      if (focus === "overdue" && !(days !== null && days < 0 && task.status !== "done")) return false;
      if (!query) return true;
      return `${task.title} ${task.notes} ${Workflow.Relations.campaignName(db, task.campaignId)} ${Workflow.Relations.eventName(db, task.eventId)}`.toLowerCase().includes(query);
    }).sort((a, b)=>(a.dueDate || "").localeCompare(b.dueDate || ""));
    const blockedCount = db.tasks.filter((task)=>Workflow.OperatingState.taskOperatingState(db, task).blocked).length;
    const reviewCount = db.tasks.filter((task)=>task.status === "waiting review").length;
    const overdueCount = db.tasks.filter((task)=>{const days=UI.daysUntil(task.dueDate);return days!==null&&days<0&&task.status!=="done";}).length;
    const myCount = activeOperator ? db.tasks.filter((task)=>task.assigneeId === activeOperator || task.reviewerId === activeOperator).length : 0;
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Tasks & Execution</h2><p>Execution control with dependencies, reviewer gates, checklist enforcement, blockers, and proof notes.</p></div><div class="module-head__actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="template-apply" data-template-kind="task">Apply Task Template</button><button class="btn btn--primary" type="button" data-action="open-form" data-form="task">Add Task</button></div></div>
        <div class="notice-strip ${blockedCount || overdueCount ? "notice-strip--warning" : ""}">
          <strong>Execution console:</strong>
          ${blockedCount
            ? `${blockedCount} task${blockedCount === 1 ? " is" : "s are"} blocked and need dependency or owner action.`
            : reviewCount
              ? `${reviewCount} task${reviewCount === 1 ? " is" : "s are"} waiting on reviewer action.`
              : "Execution queue is currently moving without urgent blocker pressure."}
        </div>
        <div class="metrics-grid">
          <div class="metric-card"><div class="metric-card__label">Blocked Tasks</div><div class="metric-card__value tabular">${blockedCount}</div><div class="metric-card__note">Blocked work is surfaced across dashboard and team view.</div></div>
          <div class="metric-card"><div class="metric-card__label">Waiting Review</div><div class="metric-card__value tabular">${reviewCount}</div><div class="metric-card__note">Reviewer action required.</div></div>
          <div class="metric-card"><div class="metric-card__label">Overdue</div><div class="metric-card__value tabular">${overdueCount}</div><div class="metric-card__note">Due dates are tracked honestly from stored data.</div></div>
          <div class="metric-card"><div class="metric-card__label">${activeOperator ? "My Queue" : "Done"}</div><div class="metric-card__value tabular">${activeOperator ? myCount : db.tasks.filter((task)=>task.status === "done").length}</div><div class="metric-card__note">${activeOperator ? `${Workflow.Relations.teamName(db, activeOperator)} owns or reviews these tasks.` : "Done only when checklist and blockers allow it."}</div></div>
        </div>
        <div class="table-shell">
          <div class="filters-bar"><div class="filters-bar__left"><button class="btn btn--sm ${!focus ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="tasks" data-key="focus" data-value="">All Tasks</button><button class="btn btn--sm ${focus === "mine" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="tasks" data-key="focus" data-value="mine">My Tasks</button><button class="btn btn--sm ${focus === "blocked" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="tasks" data-key="focus" data-value="blocked">Blocked</button><button class="btn btn--sm ${focus === "waiting review" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="tasks" data-key="focus" data-value="waiting review">Awaiting Review</button><button class="btn btn--sm ${focus === "overdue" ? "btn--primary" : ""}" type="button" data-action="set-filter" data-view="tasks" data-key="focus" data-value="overdue">Overdue</button></div><div class="filters-bar__right"><button class="btn btn--sm btn--ghost" type="button" data-action="clear-filters" data-view="tasks">Reset Filters</button></div></div>
          <div class="filters-bar"><div class="filters-bar__left"><input class="input input--sm" value="${UI.esc(filters.query || "")}" data-change-filter="query" data-filter-view="tasks" placeholder="Search tasks..." /><select class="select select--sm" data-change-filter="status" data-filter-view="tasks"><option value="">All statuses</option>${Catalog.taskStatuses.map((option)=>`<option value="${UI.esc(option)}" ${option === status ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select><select class="select select--sm" data-change-filter="assigneeId" data-filter-view="tasks"><option value="">All owners</option>${teamOptions(db, assigneeId)}</select><select class="select select--sm" data-change-filter="relatedType" data-filter-view="tasks"><option value="">All linked modules</option>${["client","brief","campaign","event","deliverable"].map((option)=>`<option value="${UI.esc(option)}" ${option === relatedType ? "selected" : ""}>${UI.esc(UI.labelize(option))}</option>`).join("")}</select><select class="select select--sm" data-change-filter="priority" data-filter-view="tasks"><option value="">All priorities</option>${Catalog.priorities.map((option)=>`<option value="${UI.esc(option)}" ${option === priority ? "selected" : ""}>${UI.esc(option)}</option>`).join("")}</select></div><div class="filters-bar__right small muted">${rows.length} task${rows.length === 1 ? "" : "s"}</div></div>
          ${rows.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Task</th><th>Linked Work</th><th>Owner</th><th>Due</th><th>Next Action</th><th>Status</th><th></th></tr></thead><tbody>${rows.map((task)=>{const days=UI.daysUntil(task.dueDate);const meta=days===null?"No due date":days<0?`${Math.abs(days)}d overdue`:days===0?"Due today":`In ${days}d`;const state=Workflow.OperatingState.taskOperatingState(db, task);const linked=taskRelatedMeta(db, task);const readyForReview = !state.blocked && ["todo","in progress"].includes(task.status) && task.reviewerId;return `<tr><td><div class="data-table__title">${UI.esc(task.title)}</div><div class="data-table__sub">${UI.esc(task.type)} • ${UI.esc(task.statusSummary || task.notes || "No execution summary added")}</div></td><td><div>${UI.esc(linked.label)}</div><div class="data-table__sub">${UI.esc(UI.labelize(linked.type || "unlinked"))} • ${UI.esc(Workflow.Relations.clientName(db, task.clientId))}</div></td><td><div>${UI.esc(Workflow.Relations.teamName(db, task.assigneeId))}</div><div class="data-table__sub">Reviewer: ${UI.esc(Workflow.Relations.teamName(db, task.reviewerId))}</div></td><td><div>${UI.esc(UI.fmtDate(task.dueDate))}</div><div class="data-table__sub">${UI.esc(meta)}</div></td><td><div>${UI.esc(state.nextAction || "Review task state")}</div><div class="data-table__sub">${UI.esc(state.blockingReason || `${task.dependencies.length} dependencies tracked`)}</div></td><td>${UI.badge(state.blocked ? "Blocked" : UI.labelize(task.status), state.blocked ? "danger" : undefined)}</td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="task" data-id="${UI.esc(task.id)}">${state.blocked ? "View Dependency" : "Review Task"}</button>${state.blocked ? `<button class="btn btn--sm" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">Resolve Blocker</button>` : readyForReview ? `<button class="btn btn--sm" type="button" data-action="task-status" data-id="${UI.esc(task.id)}" data-status="waiting review">Mark Ready for Review</button>` : `<button class="btn btn--sm" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">Update Task</button>`}<button class="btn btn--sm btn--ghost" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">Reassign</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="task" data-id="${UI.esc(task.id)}">Delete</button></div></td></tr>`;}).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Tasks", title:"No tasks yet", text:"Add tasks to manage execution, review queues, dependencies, and linked work ownership." })}
        </div>
      </div>
    `;
  }

  function renderTaskDetail(db, taskId){
    const task = Workflow.Relations.getTask(db, taskId);
    if (!task) return null;
    const linked = taskRelatedMeta(db, task);
    const state = Workflow.OperatingState.taskOperatingState(db, task);
    return {
      title: task.title,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Status</div><div class="detail-card__value">${UI.esc(UI.labelize(task.status))}</div><div class="detail-card__note">${UI.esc(state.nextAction || "Review task state")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Linked Work</div><div class="detail-card__value">${UI.esc(linked.label)}</div><div class="detail-card__note">${UI.esc(UI.labelize(linked.type || "unlinked"))}</div></div>
            <div class="detail-card"><div class="detail-card__label">Owner</div><div class="detail-card__value">${UI.esc(Workflow.Relations.teamName(db, task.assigneeId))}</div><div class="detail-card__note">Reviewer: ${UI.esc(Workflow.Relations.teamName(db, task.reviewerId))}</div></div>
            <div class="detail-card"><div class="detail-card__label">Due Date</div><div class="detail-card__value">${UI.esc(UI.fmtDate(task.dueDate))}</div><div class="detail-card__note">${UI.esc(task.priority)} priority</div></div>
          </div>
          <div class="notice-strip ${state.blocked ? "notice-strip--warning" : ""}">
            <strong>Workflow state:</strong>
            ${UI.esc(state.blockingReason || "No active execution blocker on this task.")}
          </div>
          <div class="split-card">
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Checklist</div><div class="section-head__meta">Done status depends on this checklist being complete.</div></div></div>${UI.renderChecklist(task.checklist)}</div>
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Dependencies & Blockers</div><div class="section-head__meta">Open blockers and incomplete dependencies stop execution.</div></div></div><div class="list-card">${(task.blockers || []).length ? task.blockers.map((blocker)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(blocker.text)}</div><div class="list-card__item-meta">${blocker.open === false ? "Resolved blocker" : "Open blocker"}</div></div><div>${UI.badge(blocker.open === false ? "Resolved" : "Open", blocker.open === false ? "success" : "warning")}</div></div>`).join("") : `<div class="small muted">No blockers recorded.</div>`}${(task.dependencies || []).length ? task.dependencies.map((dependencyId)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(Workflow.Relations.getTask(db, dependencyId)?.title || "Dependency missing")}</div><div class="list-card__item-meta">Dependency must be done before this task can close.</div></div></div>`).join("") : `<div class="small muted">No task dependencies recorded.</div>`}</div></div>
          </div>
          <div class="section-card">
            <div class="section-head"><div><div class="section-head__title">Execution Notes</div><div class="section-head__meta">Internal context, proof notes, and recorded task updates.</div></div></div>
            <div class="list-card">
              <div class="list-card__item"><div><div class="list-card__item-title">Status Summary</div><div class="list-card__item-meta">${UI.esc(task.statusSummary || "No status summary recorded yet.")}</div></div></div>
              <div class="list-card__item"><div><div class="list-card__item-title">Completion Proof</div><div class="list-card__item-meta">${UI.esc(task.completionProofNote || "No completion proof note recorded.")}</div></div></div>
              <div class="list-card__item"><div><div class="list-card__item-title">Notes</div><div class="list-card__item-meta">${UI.esc(task.notes || "No notes recorded.")}</div></div></div>
            </div>
            <div class="table-actions">
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">${state.blocked ? "Resolve Blocker" : "Update Task"}</button>
              ${!state.blocked && ["todo", "in progress"].includes(task.status) && task.reviewerId ? `<button class="btn btn--sm" type="button" data-action="task-status" data-id="${UI.esc(task.id)}" data-status="waiting review">Mark Ready for Review</button>` : ""}
              ${linked.type && linked.type !== "unlinked" ? `<button class="btn btn--sm" type="button" data-action="open-entity" data-entity-type="${UI.esc(linked.type)}" data-id="${UI.esc(task[`${linked.type}Id`] || task.relatedId)}">Open Related Record</button>` : ""}
              <button class="btn btn--sm btn--ghost" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">Reassign</button>
            </div>
          </div>
        </div>
      `
    };
  }

  function renderTeamDetail(db, memberId){
    const member = db.team.find((item)=>item.id === memberId);
    const tasks = db.tasks.filter((task)=>task.assigneeId === memberId || task.reviewerId === memberId);
    const approvals = db.approvals.filter((approval)=>approval.reviewOwnerId === memberId);
    const campaigns = db.campaigns.filter((campaign)=>campaign.campaignOwnerId === memberId || campaign.reviewerId === memberId);
    const events = db.events.filter((event)=>event.ownerId === memberId);
    const briefs = db.briefs.filter((brief)=>brief.ownerId === memberId);
    const blockedTasks = tasks.filter((task)=>Workflow.OperatingState.taskOperatingState(db, task).blocked);
    const overdueTasks = tasks.filter((task)=>{ const days = UI.daysUntil(task.dueDate); return days !== null && days < 0 && task.status !== "done"; });
    return {
      title: member.name,
      bodyHTML: `
        <div class="view-stack">
          <div class="detail-grid">
            <div class="detail-card"><div class="detail-card__label">Role</div><div class="detail-card__value">${UI.esc(member.role)}</div><div class="detail-card__note">${UI.esc(member.department)}</div></div>
            <div class="detail-card"><div class="detail-card__label">Availability</div><div class="detail-card__value">${UI.esc(member.availabilityStatus)}</div><div class="detail-card__note">${UI.esc(member.email || "No email recorded")}</div></div>
            <div class="detail-card"><div class="detail-card__label">Blocked Work</div><div class="detail-card__value">${blockedTasks.length}</div><div class="detail-card__note">${overdueTasks.length} overdue items need manager action.</div></div>
            <div class="detail-card"><div class="detail-card__label">Approvals Waiting</div><div class="detail-card__value">${approvals.filter((approval)=>!["approved", "rejected"].includes(approval.status)).length}</div><div class="detail-card__note">${campaigns.length} campaigns • ${events.length} events • ${briefs.length} briefs under this owner</div></div>
          </div>
          <div class="notice-strip ${blockedTasks.length || overdueTasks.length ? "notice-strip--warning" : ""}">
            <strong>Manager control:</strong>
            ${blockedTasks.length
              ? `${UI.esc(member.name)} has blocked execution that should be reassigned or cleared before more work is added.`
              : overdueTasks.length
                ? `${UI.esc(member.name)} has overdue work that should be re-prioritized before new deadlines are assigned.`
                : `${UI.esc(member.name)} is currently operating without urgent workload risks.`}
          </div>
          <div class="section-card">
            <div class="section-head">
              <div>
                <div class="section-head__title">Responsibility Areas</div>
                <div class="section-head__meta">Offline team structure with assignment ownership, not fake live users.</div>
              </div>
            </div>
            <div class="list-card">${(member.responsibilityAreas || []).length ? (member.responsibilityAreas || []).map((item)=>`<div class="list-card__item"><div class="list-card__item-title">${UI.esc(item)}</div></div>`).join("") : `<div class="small muted">No responsibility areas recorded yet.</div>`}</div>
            <div class="table-actions">
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="task" data-owner-id="${UI.esc(member.id)}">Assign Task</button>
              <button class="btn btn--sm" type="button" data-action="open-form" data-form="team" data-id="${UI.esc(member.id)}">Update Team Profile</button>
            </div>
          </div>
          <div class="split-card">
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Assigned Tasks</div><div class="section-head__meta">Use these to reassign work, move status, or clear blockers.</div></div></div><div class="list-card">${tasks.length ? tasks.map((task)=>{const state = Workflow.OperatingState.taskOperatingState(db, task);const readyForReview = !state.blocked && ["todo","in progress"].includes(task.status) && task.reviewerId;return `<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(task.title)}</div><div class="list-card__item-meta">${UI.esc(state.nextAction || task.statusSummary || "Review task state")}</div></div><div class="table-actions">${UI.badge(state.blocked ? "Blocked" : UI.labelize(task.status), state.blocked ? "danger" : undefined)}${state.blocked ? `<button class="btn btn--sm" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">Resolve Blocker</button>` : readyForReview ? `<button class="btn btn--sm" type="button" data-action="task-status" data-id="${UI.esc(task.id)}" data-status="waiting review">Ready for Review</button>` : `<button class="btn btn--sm btn--ghost" type="button" data-action="open-form" data-form="task" data-id="${UI.esc(task.id)}">Reassign Task</button>`}</div></div>`;}).join("") : `<div class="small muted">No tasks assigned yet.</div>`}</div></div>
            <div class="section-card"><div class="section-head"><div><div class="section-head__title">Review Queue</div><div class="section-head__meta">Approvals and assigned work waiting on this person.</div></div></div><div class="list-card">${approvals.length ? approvals.map((approval)=>`<div class="list-card__item"><div><div class="list-card__item-title">${UI.esc(Workflow.Relations.deliverableTitle(db, approval.deliverableId))}</div><div class="list-card__item-meta">${UI.esc(UI.labelize(approval.status))} • ${UI.esc(UI.labelize(approval.reviewType))}</div></div><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-form" data-form="approval" data-id="${UI.esc(approval.id)}">${approval.status === "changes requested" ? "Resolve Revision" : approval.status === "approved" ? "View Approval" : "Review Now"}</button></div></div>`).join("") : `<div class="small muted">No approvals assigned.</div>`}</div></div>
          </div>
        </div>
      `
    };
  }

  function renderTeamView(db){
    const workload = Workflow.Metrics.workloadSummary(db);
    return `
      <div class="view-stack">
        <div class="module-head"><div class="module-head__copy"><h2>Team & Workload</h2><p>Lightweight team operations for assignment, workload visibility, review queues, and blocked work ownership.</p></div><div class="module-head__actions"><button class="btn btn--primary" type="button" data-action="open-form" data-form="team">Add Team Member</button></div></div>
        <div class="table-shell">
          ${db.team.length ? `<div class="responsive-list"><table class="data-table"><thead><tr><th>Team Member</th><th>Role</th><th>Availability</th><th>Workload</th><th>Manager Signal</th><th></th></tr></thead><tbody>${db.team.map((member)=>{const summary=workload.find((item)=>item.teamId===member.id);const nextAction = summary?.blockedTasks ? "Resolve blocked work" : summary?.approvalsWaiting ? "Clear review queue" : summary?.overdueTasks ? "Recover overdue work" : "Keep balanced";return `<tr><td><div class="data-table__title">${UI.esc(member.name)}</div><div class="data-table__sub">${UI.esc(member.email || "No email recorded")}</div></td><td><div>${UI.esc(member.role)}</div><div class="data-table__sub">${UI.esc(member.department)}</div></td><td>${UI.badge(member.availabilityStatus, member.availabilityStatus === "Available" ? "success" : member.availabilityStatus === "Busy" ? "danger" : "primary")}</td><td><div>${summary?.openTasks || 0} open tasks</div><div class="data-table__sub">${summary?.blockedTasks || 0} blocked • ${summary?.approvalsWaiting || 0} approvals • ${summary?.campaignsOwned || 0} campaigns</div></td><td><div>${UI.esc(nextAction)}</div><div class="data-table__sub">${UI.esc((member.responsibilityAreas || []).slice(0,2).join(" • ") || "No responsibility areas recorded")}</div></td><td><div class="table-actions"><button class="btn btn--sm" type="button" data-action="open-detail" data-detail="team" data-id="${UI.esc(member.id)}">View Workload</button><button class="btn btn--sm" type="button" data-action="open-form" data-form="team" data-id="${UI.esc(member.id)}">Edit Profile</button><button class="btn btn--sm btn--danger" type="button" data-action="delete-record" data-entity="team" data-id="${UI.esc(member.id)}">Delete</button></div></td></tr>`;}).join("")}</tbody></table></div>` : UI.emptyState({ eyebrow:"Team", title:"No team members yet", text:"Add team members to assign campaigns, tasks, approvals, and event ownership." })}
        </div>
      </div>
    `;
  }

  window.MAM_Tasks = {
    renderTasksView,
    renderTaskDetail,
    renderTeamView,
    renderTeamDetail,
    getTaskForm,
    saveTask,
    deleteTask,
    updateTaskStatus,
    getTeamForm,
    saveTeamMember,
    deleteTeamMember
  };
})();
