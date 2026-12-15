// Import and recovery share one D1 reservation per authenticated user, including
// across credentials/companies. These are capacity limits, not job ownership.
// Job CAS, ACL checks, rate limits and the persisted Drive ID remain mandatory.
import {SecurityError} from "../r7/security.mjs";

const MAX_ACTIVE = 2;
const LEASE_SECONDS = 300;
const NETWORK_BUDGET_MS = 120_000;
const busy = () => new SecurityError("document_import_busy", 409);

export function createDocumentLimiter() {
 // One instance on the Worker entry point. Keep only opaque tickets, never
 // promises, streams, user IDs or request objects from another invocation.
 const active = new Map();
 return async function withDocumentCapacity(db, userId, run) {
  const now = Date.now();
  for (const [id, expires] of active) if (expires <= now) active.delete(id);
  if (active.size >= MAX_ACTIVE) throw busy();

  const ticket = crypto.randomUUID();
  const lease = await db.prepare(`
   INSERT INTO pncp_document_slots(usuario_id, ticket, expira)
   VALUES(?, ?, unixepoch() + ?)
   ON CONFLICT(usuario_id) DO UPDATE SET ticket=excluded.ticket, expira=excluded.expira
   WHERE pncp_document_slots.expira <= unixepoch()
   RETURNING ticket`).bind(userId, ticket, LEASE_SECONDS).first();
  if (lease?.ticket !== ticket) throw busy();

  try {
   // D1 yielded. Recheck and take the local slot without another await.
   if (active.size >= MAX_ACTIVE) throw busy();
   active.set(ticket, Date.now() + LEASE_SECONDS * 1000);
   const deadline = now + NETWORK_BUDGET_MS;
   const controller = new AbortController();
   const timer = setTimeout(() => controller.abort(), Math.max(0, deadline - Date.now()));
   function checkDeadline() {
    if (controller.signal.aborted || Date.now() >= deadline)
     throw new SecurityError("document_import_timeout", 503);
   }
   try {
    checkDeadline();
    return await run(checkDeadline, controller.signal, deadline);
   } finally {
    clearTimeout(timer);
   }
  } finally {
   active.delete(ticket);
   // Never release a replacement lease. If cleanup fails, allow TTL recovery
   // without changing the outcome of a possibly committed import.
   try {
    await db.prepare("DELETE FROM pncp_document_slots WHERE usuario_id=? AND ticket=?")
     .bind(userId, ticket).run();
   } catch {
    console.warn("document_slot_cleanup_failed");
   }
  }
 };
}
