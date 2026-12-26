export async function resolveSender(client, id) {
  if (typeof id !== "string") return null;
  if (/^\d{8,16}@c\.us$/.test(id)) return id;
  if (!/^\d+@lid$/.test(id) || typeof client.getContactLidAndPhone !== "function") return null;
  const mappings = await client.getContactLidAndPhone([id]);
  const match = Array.isArray(mappings) ? mappings.find((x) => x.lid === id) : null;
  return typeof match?.pn === "string" && /^\d{8,16}@c\.us$/.test(match.pn) ? match.pn : null;
}
/** Valida tipo, remetente e ID. Não decide autorização. */
export async function normalizeIncoming(client, m) {
  if (m.fromMe || m.type !== "chat" || typeof m.body !== "string" || !m.body.trim() || m.body.length > 4000)
    return { reason: "ignored-type" };
  const from = await resolveSender(client, m.from);
  if (!from) return { reason: "unresolved-sender" };
  const id = typeof m.id?._serialized === "string" ? m.id._serialized : "";
  return { from, body: m.body, id };
}

export async function authorizeIncoming({ reason, from, body, id }, config, receive, report) {
  try {
    if (reason) return report(reason);
    if (!config.active) return report("inactive");
    if (!config.contacts.includes("personal:" + from)) return report("unauthorized");
    if (!id) return report("missing-id");
    report("accepted");
    await receive("personal", from, body, id);
  } catch {
    report("receive-error");
  }
}

export async function handleIncoming(client, m, config, receive, report) {
  try {
    await authorizeIncoming(await normalizeIncoming(client, m), config, receive, report);
  } catch {
    report("receive-error");
  }
}
