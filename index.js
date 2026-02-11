require("dotenv").config();

const KEY = process.env.TRELLO_KEY;
const TOKEN = process.env.TRELLO_TOKEN;

const FIELD_NAME = process.env.FIELD_NAME || "CNPJ";
const DRY_RUN = (process.env.DRY_RUN || "false").toLowerCase() === "true";
const ONLY_OPEN_BOARDS = (process.env.ONLY_OPEN_BOARDS || "true").toLowerCase() === "true";

if (!KEY || !TOKEN) {
  console.error("Defina TRELLO_KEY e TRELLO_TOKEN nas variáveis de ambiente.");
  process.exit(1);
}

const base = "https://api.trello.com/1";

function withAuth(url) {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}key=${KEY}&token=${TOKEN}`;
}

async function trelloGet(path) {
  const res = await fetch(withAuth(`${base}${path}`));
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status} ${await res.text()}`);
  return res.json();
}

async function trelloPost(path, body) {
  const res = await fetch(withAuth(`${base}${path}`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`POST ${path} -> ${res.status} ${await res.text()}`);
  return res.json();
}

async function trelloPut(path, body) {
  const res = await fetch(withAuth(`${base}${path}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`PUT ${path} -> ${res.status} ${await res.text()}`);
  return res.json();
}

function pickOldNumberField(fields) {
  return fields.find((f) => f.name === FIELD_NAME && f.type === "number") || null;
}

function pickNewTextField(fields) {
  return fields.find((f) => f.name === FIELD_NAME && f.type === "text") || null;
}

function getNumberValueFromCard(card, fieldId) {
  const item = (card.customFieldItems || []).find((x) => x.idCustomField === fieldId);
  if (!item?.value?.number) return null;
  const v = String(item.value.number).trim();
  return v.length ? v : null;
}

async function setTextCustomField(cardId, fieldId, text) {
  return trelloPut(`/card/${cardId}/customField/${fieldId}/item`, {
    value: { text },
  });
}

async function ensureTextField(boardId, existingTextField) {
  if (existingTextField) return existingTextField;

  if (DRY_RUN) {
    console.log(`DRY_RUN: criaria campo texto "${FIELD_NAME}" no board ${boardId}`);
    return { id: "DRY_RUN_NEW_FIELD_ID" };
  }

  const created = await trelloPost(`/customFields`, {
    idModel: boardId,
    modelType: "board",
    name: FIELD_NAME,
    type: "text",
    pos: "bottom",
  });

  return created;
}

async function migrateBoard(board) {
  const boardId = board.id;
  console.log(`\n=== Board: ${board.name} (${boardId}) ===`);

  let fields;
  try {
    fields = await trelloGet(`/boards/${boardId}/customFields`);
  } catch (e) {
    console.log(`Pulando: sem permissão para ler custom fields. (${e.message})`);
    return { migrated: 0, skipped: 0, boards: 1, status: "no_access" };
  }

  const oldField = pickOldNumberField(fields);
  if (!oldField) {
    console.log(`Sem campo "${FIELD_NAME}" do tipo number. Nada a fazer.`);
    return { migrated: 0, skipped: 0, boards: 1, status: "no_old_field" };
  }

  let textField = pickNewTextField(fields);
  textField = await ensureTextField(boardId, textField);

  const cards = await trelloGet(`/boards/${boardId}/cards?customFieldItems=true&fields=name,closed`);
  const openCards = cards.filter((c) => !c.closed);

  let migrated = 0;
  let skipped = 0;

  for (const card of openCards) {
    const cnpj = getNumberValueFromCard(card, oldField.id);
    if (!cnpj) {
      skipped++;
      continue;
    }

    if (DRY_RUN) {
      migrated++;
      console.log(`DRY_RUN: migraria "${cnpj}" -> ${card.name}`);
      continue;
    }

    try {
      await setTextCustomField(card.id, textField.id, cnpj);
      migrated++;
      console.log(`OK: ${card.name} -> ${cnpj}`);
    } catch (e) {
      console.log(`ERRO: ${card.name}: ${e.message}`);
    }
  }

  console.log(`Resumo board: migrados=${migrated} ignorados_sem_cnpj=${skipped}`);
  return { migrated, skipped, boards: 1, status: "ok" };
}

async function run() {
  const boards = await trelloGet(`/members/me/boards?fields=name,closed`);
  const filtered = ONLY_OPEN_BOARDS ? boards.filter((b) => !b.closed) : boards;

  console.log(`Boards encontrados: ${filtered.length}`);
  console.log(`Campo alvo: "${FIELD_NAME}" | DRY_RUN=${DRY_RUN} | ONLY_OPEN_BOARDS=${ONLY_OPEN_BOARDS}`);

  let totalMigrated = 0;
  let totalSkipped = 0;
  let totalBoards = 0;

  for (const board of filtered) {
    const r = await migrateBoard(board);
    totalBoards += r.boards;
    totalMigrated += r.migrated;
    totalSkipped += r.skipped;
  }

  console.log(`\n==== FINAL ====`);
  console.log(`Boards processados: ${totalBoards}`);
  console.log(`Total migrados: ${totalMigrated}`);
  console.log(`Total ignorados (sem CNPJ): ${totalSkipped}`);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
