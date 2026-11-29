// dsh-approval-human host half - intentionally empty.
// All work happens in the browser half (lib/client.js), which takes over the
// approval composer slot and re-renders the official PendingApproval card in
// plain language. Host side already publishes everything we need (toolName,
// callId, reason) on the uiSession pendingInteraction projection.

function apply() {}

export { apply };
