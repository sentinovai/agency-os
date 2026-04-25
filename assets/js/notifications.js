/* notifications.js - computed workspace alerts */
(function(){
  const UI = window.MAM_UI;
  const Workflow = window.MAM_Workflow;

  function build(db){
    const items = [];
    Workflow.Metrics.overdueFollowUps(db).forEach((lead)=>{
      items.push({
        severity: "warning",
        title: `Lead follow-up overdue • ${lead.companyName}`,
        detail: `${lead.contactPerson} is still in ${UI.labelize(lead.stage)} with an overdue next action date.`,
        view: "leads"
      });
    });

    db.approvals.filter((approval)=>!["approved", "rejected"].includes(approval.status)).forEach((approval)=>{
      items.push({
        severity: approval.status === "changes requested" ? "danger" : "primary",
        title: `Approval waiting • ${Workflow.Relations.deliverableTitle(db, approval.deliverableId)}`,
        detail: `${UI.labelize(approval.status)} with ${Workflow.Relations.teamName(db, approval.reviewOwnerId)}.`,
        view: "approvals"
      });
    });

    db.tasks.filter((task)=>task.status === "blocked").forEach((task)=>{
      items.push({
        severity: "danger",
        title: `Blocked task • ${task.title}`,
        detail: task.statusSummary || task.notes || "Task is blocked and needs intervention.",
        view: "tasks"
      });
    });

    db.invoices.filter((invoice)=>invoice.status === "overdue").forEach((invoice)=>{
      items.push({
        severity: "warning",
        title: `Invoice overdue • ${invoice.invoiceNumber}`,
        detail: `${Workflow.Relations.clientName(db, invoice.clientId)} still has an overdue balance.`,
        view: "finance"
      });
    });

    db.events.forEach((event)=>{
      const readiness = Workflow.Progress.eventReadiness(db, event);
      const days = UI.daysUntil(event.eventDate);
      if (days !== null && days >= 0 && days <= 14 && !readiness.ready){
        items.push({
          severity: "warning",
          title: `Event not ready • ${event.eventName}`,
          detail: `Event is in ${UI.labelize(event.status)} and still has open readiness items.`,
          view: "events"
        });
      }
    });

    return items.slice(0, 30);
  }

  function renderPanel(db){
    const items = build(db);
    const labelFor = (item)=>{
      if (item.view === "approvals") return "Review Queue";
      if (item.view === "tasks") return "Resolve Blocker";
      if (item.view === "finance") return "Review Overdue";
      if (item.view === "events") return "Continue Planning";
      if (item.view === "leads") return "Follow Up Lead";
      return "View Details";
    };
    return {
      title: "Workspace Alerts",
      bodyHTML: items.length ? `
        <div class="view-stack">
          ${items.map((item)=>`
            <div class="alert-card" style="padding:16px; border-radius:22px;">
              <div class="section-head">
                <div>
                  <div class="section-head__title">${UI.esc(item.title)}</div>
                  <div class="section-head__meta">${UI.esc(item.detail)}</div>
                </div>
                <button class="btn btn--sm" type="button" data-action="go-view" data-view="${UI.esc(item.view)}">${UI.esc(labelFor(item))}</button>
              </div>
            </div>
          `).join("")}
        </div>
      ` : UI.emptyState({
        eyebrow: "Alerts",
        title: "No active alerts",
        text: "Overdue follow-ups, blocked work, approval queues, and overdue invoices will appear here automatically."
      })
    };
  }

  window.MAM_Notifications = {
    build,
    renderPanel
  };
})();
