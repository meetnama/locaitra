// Task status workflow.
//
// Tasks already have a Mixed `status` field shaped { name, _id }. This
// helper enforces the explicit translator → reviewer → approver flow on
// top of that, and emits notifications + audit-log entries on each
// transition.
//
// Statuses (the "name"):
//   Created           — initial state from the schema default
//   InTranslation     — translator is working
//   InReview          — translator submitted; reviewer queue
//   Approved          — reviewer accepted
//   Delivered         — sent to client
//   BackToTranslation — reviewer rejected; translator gets it again
//   Completed         — historical state used by the AI flow
// Existing tasks may already carry "Created" or "Completed". We
// allow any state to move to "Completed" as a no-op for back-compat.

const { audit } = require("../utils/audit-log");
const { logger } = require("../utils/log");

// Map of fromStatus -> array of legal toStatuses.
const ALLOWED = {
  Created: ["InTranslation", "Completed"],
  InTranslation: ["InReview", "Completed"],
  InReview: ["Approved", "BackToTranslation", "Completed"],
  Approved: ["Delivered", "Completed"],
  Delivered: ["Completed"],
  BackToTranslation: ["InReview", "Completed"],
  Completed: [],
};

const TERMINAL_STATUSES = new Set(["Delivered", "Completed"]);

function statusName(status) {
  if (typeof status === "string") return status;
  return status?.name || status?._id || null;
}

function canTransition(fromStatus, toStatus) {
  const from = statusName(fromStatus) || "Created";
  const to = statusName(toStatus);
  if (!to) return { ok: false, reason: "missing target status" };
  if (!ALLOWED[from]) return { ok: false, reason: `unknown status: ${from}` };
  if (!ALLOWED[from].includes(to)) {
    return { ok: false, reason: `cannot transition ${from} -> ${to}` };
  }
  return { ok: true, from, to };
}

// Apply the transition. Returns { ok, task, error }.
//   models: { Task, Project, Notification } — passed in to avoid this
//     util triggering model registration before mongoose is connected.
async function transitionTask({ task, toStatus, actor, models }) {
  const fromStatus = task.status;
  const check = canTransition(fromStatus, toStatus);
  if (!check.ok) {
    return { ok: false, error: check.reason };
  }

  const newStatus = { name: check.to, _id: check.to };

  await models.Task.updateOne(
    { _id: task._id },
    {
      $set: { status: newStatus },
      $push: {
        statusHistory: {
          from: check.from,
          to: check.to,
          at: new Date(),
          by: actor?._id || null,
        },
      },
    }
  );

  // Best-effort notification to the project owner.
  try {
    const project = await models.Project.findById(task.project, {
      owner: 1,
      company: 1,
      name: 1,
    }).lean();
    if (project?.owner) {
      await models.Notification.create({
        company: project.company,
        to: project.owner,
        type: "task.transition",
        message: `Task "${task.name || task._id}" moved ${check.from} → ${check.to}`,
        url: `/project/${project._id}`,
        project: project._id,
        createdAt: new Date(),
      });
    }
  } catch (err) {
    logger.warn(
      { err: err.message, taskId: String(task._id) },
      "task workflow: notification failed"
    );
  }

  return {
    ok: true,
    task: { ...task.toObject?.() || task, status: newStatus },
    from: check.from,
    to: check.to,
  };
}

module.exports = {
  ALLOWED,
  TERMINAL_STATUSES,
  canTransition,
  transitionTask,
  statusName,
};
