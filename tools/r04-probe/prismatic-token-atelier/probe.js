// Test instrument for R-04. Isolated test world only.
const ID = "prismatic-token-atelier";
let lastHudToken = null;

const log = (label, data) => console.log(`PTA-PROBE ${label} ${JSON.stringify(data)}`);
const who = () => ({ clientId: game.user.id, role: game.user.role, time: new Date().toISOString() });

Hooks.on("renderTokenHUD", (app) => { lastHudToken = app.object.document; });

// Run on the OTHER client to see whether the change arrived.
Hooks.on("updateToken", (doc, changes, options, userId) => {
  if (!JSON.stringify(changes).includes(ID)) return;
  log("received", { ...who(), tokenUuid: doc.uuid, fromUser: userId, changes: changes.flags });
});

async function attempt(action, uuid) {
  const doc = uuid ? await fromUuid(uuid) : lastHudToken;
  if (!doc) return log(action, { ...who(), error: "no token: open a Token HUD or pass a token UUID" });
  const eventId = `${game.user.id}-${Date.now()}`;
  const entry = { ...who(), ruleId: "r04-probe", eventId, tokenUuid: doc.uuid, linked: doc.actorLink, isOwner: doc.isOwner };
  try {
    if (action === "write") await doc.setFlag(ID, "probe", { eventId, by: game.user.id });
    if (action === "unset") await doc.unsetFlag(ID, "probe");
    entry.ok = true;
  } catch (err) {
    entry.ok = false;
    entry.error = err.message;
  }
  entry.flagAfter = doc.getFlag(ID, "probe") ?? null;
  log(action, entry);
  return entry;
}

Hooks.once("ready", () => {
  globalThis.ptaProbe = {
    write: (uuid) => attempt("write", uuid),
    read: (uuid) => attempt("read", uuid),
    unset: (uuid) => attempt("unset", uuid)
  };
  log("ready", who());
});
