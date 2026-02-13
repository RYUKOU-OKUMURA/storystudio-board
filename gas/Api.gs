/**
 * API ルーティング・CORS・各アクション
 */

function doGet(e) {
  return handleRequest(e, 'GET', e?.parameter?.action || '');
}

function doPost(e) {
  let body = {};
  try {
    body = e?.postData?.contents ? JSON.parse(e.postData.contents) : {};
  } catch (err) {
    return jsonResponse({ ok: false, error: 'Invalid JSON body' }, 400);
  }
  const action = body.action || '';
  return handleRequest(e, 'POST', action, body);
}

function handleRequest(e, method, action, body) {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  };

  if (e?.parameter?.requestMethod === 'OPTIONS') {
    return ContentService.createTextOutput('')
      .setMimeType(ContentService.MimeType.TEXT)
      .setHeaders(corsHeaders);
  }

  let result;
  try {
    result = route(action, method, body || {}, e?.parameter || {});
  } catch (err) {
    Logger.log('API Error: ' + err.message + '\n' + err.stack);
    result = { ok: false, error: err.message || 'Internal error' };
  }

  const output = ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
  Object.keys(corsHeaders).forEach(function (k) {
    output.setHeader(k, corsHeaders[k]);
  });
  return output;
}

function jsonResponse(obj, status) {
  const output = ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
  output.setHeader('Access-Control-Allow-Origin', '*');
  return output;
}

function route(action, method, body, params) {
  if (method === 'GET') {
    switch (action) {
      case 'listProjects':
        return { ok: true, data: listProjects() };
      case 'listBoards':
        return { ok: true, data: listBoards(params.projectId) };
      case 'listLanes':
        return { ok: true, data: listLanes(params.boardId) };
      case 'listCards':
        return { ok: true, data: listCards(params.projectId, params.search) };
      case 'getCard': {
        const card = getCard(params.cardId);
        if (!card) return { ok: false, error: 'Card not found' };
        return { ok: true, data: card };
      }
      case 'listBoardCards':
        return { ok: true, data: listBoardCards(params.boardId) };
      default:
        return { ok: false, error: 'Unknown action: ' + action };
    }
  }

  if (method === 'POST') {
    switch (action) {
      case 'createProject': {
        const r = createProject(body);
        if (r.ok === false) return r;
        return { ok: true, data: r };
      }
      case 'deleteProject':
        deleteProject(body.projectId);
        return { ok: true };
      case 'createBoard': {
        const r = createBoard(body);
        if (r.ok === false) return r;
        return { ok: true, data: r };
      }
      case 'deleteBoard':
        deleteBoard(body.boardId);
        return { ok: true };
      case 'createCard': {
        const r = createCard(body);
        if (r.ok === false) return r;
        return { ok: true, data: r };
      }
      case 'updateCard': {
        const r = updateCard(body);
        if (r.ok === false) return r;
        return { ok: true, data: r };
      }
      case 'deleteCard':
        deleteCard(body.cardId);
        return { ok: true };
      case 'upsertBoardCard': {
        const r = upsertBoardCard(body);
        if (r.ok === false) return r;
        return { ok: true, data: r };
      }
      case 'deleteBoardCard':
        deleteBoardCard(body.boardCardId);
        return { ok: true };
      default:
        return { ok: false, error: 'Unknown action: ' + action };
    }
  }

  return { ok: false, error: 'Method not allowed' };
}

// --- READ ---

function listProjects() {
  const sheet = getSheet('projects');
  return getDataRows(sheet);
}

function listBoards(projectId) {
  if (!projectId) return [];
  const sheet = getSheet('boards');
  const rows = getDataRows(sheet);
  return rows.filter(function (r) { return r.projectId === projectId; });
}

function listLanes(boardId) {
  if (!boardId) return [];
  const sheet = getSheet('lanes');
  const rows = getDataRows(sheet);
  return rows.filter(function (r) { return r.boardId === boardId; }).sort(function (a, b) {
    return (Number(a.order) || 0) - (Number(b.order) || 0);
  });
}

function listCards(projectId, search) {
  if (!projectId) return [];
  const sheet = getSheet('cards');
  const rows = getDataRows(sheet);
  let filtered = rows.filter(function (r) { return r.projectId === projectId; });
  if (search && search.toString().trim()) {
    const q = search.toString().trim().toLowerCase();
    filtered = filtered.filter(function (r) {
      const title = (r.title || '').toLowerCase();
      const body = (r.body || '').toLowerCase();
      return title.indexOf(q) >= 0 || body.indexOf(q) >= 0;
    });
  }
  return filtered.map(function (r) {
    return { id: r.id, title: r.title, type: r.type, tags: r.tags, updatedAt: r.updatedAt };
  });
}

function getCard(cardId) {
  if (!cardId) return null;
  const sheet = getSheet('cards');
  const rowNum = findRowBy(sheet, 'id', cardId);
  if (rowNum < 0) return null;
  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const row = data[rowNum - 1];
  const obj = {};
  headers.forEach(function (h, i) { obj[h] = row[i] != null ? row[i] : ''; });
  obj.inLinks = getInLinks(sheet, obj.projectId, obj.title, cardId);
  return obj;
}

function getInLinks(cardsSheet, projectId, cardTitle, excludeCardId) {
  const rows = getDataRows(cardsSheet);
  const result = [];
  rows.forEach(function (r) {
    if (r.id === excludeCardId) return;
    if (r.projectId !== projectId) return;
    let outLinks = [];
    try {
      outLinks = JSON.parse(r.outLinks || '[]');
    } catch (e) {}
    if (outLinks.indexOf(cardTitle) >= 0) {
      result.push({ id: r.id, title: r.title });
    }
  });
  return result;
}

function listBoardCards(boardId) {
  if (!boardId) return [];
  const lanes = listLanes(boardId);
  const laneOrderMap = {};
  lanes.forEach(function (l, i) { laneOrderMap[l.id] = i; });
  const sheet = getSheet('board_cards');
  const rows = getDataRows(sheet);
  return rows
    .filter(function (r) { return r.boardId === boardId; })
    .sort(function (a, b) {
      const la = laneOrderMap[a.laneId] ?? 999;
      const lb = laneOrderMap[b.laneId] ?? 999;
      if (la !== lb) return la - lb;
      return (Number(a.order) || 0) - (Number(b.order) || 0);
    });
}

// --- WRITE ---

function createProject(body) {
  const title = body.title || '';
  if (!title.trim()) return { ok: false, error: 'title is required' };
  const id = Utilities.getUuid();
  const now = new Date().toISOString();
  const obj = {
    id: id,
    title: title.trim(),
    description: (body.description || '').toString(),
    createdAt: now,
    updatedAt: now
  };
  const sheet = getSheet('projects');
  const headers = ['id', 'title', 'description', 'createdAt', 'updatedAt'];
  appendRow(sheet, headers, obj);
  return obj;
}

function deleteProject(projectId) {
  if (!projectId) return;
  const sheet = getSheet('projects');
  let rowNum = findRowBy(sheet, 'id', projectId);
  while (rowNum >= 0) {
    deleteRow(sheet, rowNum);
    rowNum = findRowBy(sheet, 'id', projectId);
  }
  // boards, lanes, cards, board_cards の関連削除（簡易：boards のみ）
  const boardsSheet = getSheet('boards');
  let br = findRowBy(boardsSheet, 'projectId', projectId);
  while (br >= 0) {
    const boardId = boardsSheet.getRange(br, 1).getValue();
    deleteBoard(boardId);
    br = findRowBy(boardsSheet, 'projectId', projectId);
  }
}

function createBoard(body) {
  const projectId = body.projectId || '';
  const title = body.title || '';
  const templateKey = body.templateKey || 'youtube-script-v1';
  if (!projectId || !title.trim()) return { ok: false, error: 'projectId and title are required' };

  const id = Utilities.getUuid();
  const now = new Date().toISOString();
  const obj = {
    id: id,
    projectId: projectId,
    title: title.trim(),
    templateKey: templateKey,
    createdAt: now,
    updatedAt: now
  };
  const sheet = getSheet('boards');
  const headers = ['id', 'projectId', 'title', 'templateKey', 'createdAt', 'updatedAt'];
  appendRow(sheet, headers, obj);

  // lanes 自動生成
  const lanes = TEMPLATES[templateKey] || TEMPLATES['youtube-script-v1'];
  const lanesSheet = getSheet('lanes');
  const laneHeaders = ['id', 'boardId', 'title', 'order', 'createdAt'];
  lanes.forEach(function (lane) {
    appendRow(lanesSheet, laneHeaders, {
      id: Utilities.getUuid(),
      boardId: id,
      title: lane.title,
      order: lane.order,
      createdAt: now
    });
  });

  return obj;
}

function deleteBoard(boardId) {
  if (!boardId) return;
  const boardsSheet = getSheet('boards');
  const rowNum = findRowBy(boardsSheet, 'id', boardId);
  if (rowNum >= 0) deleteRow(boardsSheet, rowNum);

  const lanesSheet = getSheet('lanes');
  let lr = findRowBy(lanesSheet, 'boardId', boardId);
  while (lr >= 0) {
    deleteRow(lanesSheet, lr);
    lr = findRowBy(lanesSheet, 'boardId', boardId);
  }

  const bcSheet = getSheet('board_cards');
  let bcr = findRowBy(bcSheet, 'boardId', boardId);
  while (bcr >= 0) {
    deleteRow(bcSheet, bcr);
    bcr = findRowBy(bcSheet, 'boardId', boardId);
  }
}

function parseOutLinks(body) {
  if (!body || typeof body !== 'string') return '[]';
  const re = /\[\[([^\]]+)\]\]/g;
  const matches = [];
  let m;
  while ((m = re.exec(body)) !== null) {
    const name = m[1].trim();
    if (name && matches.indexOf(name) < 0) matches.push(name);
  }
  return JSON.stringify(matches);
}

function createCard(body) {
  const projectId = body.projectId || '';
  const title = (body.title || '').trim();
  if (!projectId || !title) return { ok: false, error: 'projectId and title are required' };

  const cardsSheet = getSheet('cards');
  const rows = getDataRows(cardsSheet);
  const dup = rows.find(function (r) {
    return r.projectId === projectId && String(r.title).trim() === title;
  });
  if (dup) return { ok: false, error: '同じプロジェクト内に同名のカードが既に存在します' };

  const id = Utilities.getUuid();
  const now = new Date().toISOString();
  const bodyText = (body.body || '').toString();
  const outLinks = parseOutLinks(bodyText);
  const obj = {
    id: id,
    projectId: projectId,
    title: title,
    body: bodyText,
    type: (body.type || 'idea').toString(),
    tags: (body.tags || '').toString(),
    outLinks: outLinks,
    createdAt: now,
    updatedAt: now
  };
  const headers = ['id', 'projectId', 'title', 'body', 'type', 'tags', 'outLinks', 'createdAt', 'updatedAt'];
  appendRow(cardsSheet, headers, obj);
  return obj;
}

function updateCard(body) {
  const cardId = body.cardId || '';
  if (!cardId) return { ok: false, error: 'cardId is required' };

  const sheet = getSheet('cards');
  const rowNum = findRowBy(sheet, 'id', cardId);
  if (rowNum < 0) return { ok: false, error: 'Card not found' };

  const data = sheet.getDataRange().getValues();
  const headers = data[0];
  const row = data[rowNum - 1];
  const current = {};
  headers.forEach(function (h, i) { current[h] = row[i]; });

  const title = (body.title != null ? body.title : current.title).toString().trim();
  if (!title) return { ok: false, error: 'title is required' };

  const rows = getDataRows(sheet);
  const dup = rows.find(function (r) {
    return r.id !== cardId && r.projectId === current.projectId && String(r.title).trim() === title;
  });
  if (dup) return { ok: false, error: '同じプロジェクト内に同名のカードが既に存在します' };

  const bodyText = (body.body != null ? body.body : current.body).toString();
  const outLinks = parseOutLinks(bodyText);
  const now = new Date().toISOString();
  const obj = {
    id: cardId,
    projectId: current.projectId,
    title: title,
    body: bodyText,
    type: (body.type != null ? body.type : current.type).toString(),
    tags: (body.tags != null ? body.tags : current.tags).toString(),
    outLinks: outLinks,
    createdAt: current.createdAt,
    updatedAt: now
  };
  updateRow(sheet, rowNum, headers, obj);
  return obj;
}

function deleteCard(cardId) {
  if (!cardId) return;
  const sheet = getSheet('cards');
  const rowNum = findRowBy(sheet, 'id', cardId);
  if (rowNum >= 0) deleteRow(sheet, rowNum);

  const bcSheet = getSheet('board_cards');
  let r = findRowBy(bcSheet, 'cardId', cardId);
  while (r >= 0) {
    deleteRow(bcSheet, r);
    r = findRowBy(bcSheet, 'cardId', cardId);
  }
}

function upsertBoardCard(body) {
  const boardId = body.boardId || '';
  const laneId = body.laneId || '';
  const cardId = body.cardId || '';
  const order = Number(body.order) ?? 0;
  if (!boardId || !laneId || !cardId) return { ok: false, error: 'boardId, laneId, cardId are required' };

  const sheet = getSheet('board_cards');
  const rows = getDataRows(sheet);
  const existing = rows.find(function (r) {
    return r.boardId === boardId && r.laneId === laneId && r.cardId === cardId;
  });

  const now = new Date().toISOString();
  const headers = ['id', 'boardId', 'laneId', 'cardId', 'order', 'createdAt', 'updatedAt'];

  if (existing) {
    const rowNum = findRowBy(sheet, 'id', existing.id);
    const obj = {
      id: existing.id,
      boardId: boardId,
      laneId: laneId,
      cardId: cardId,
      order: order,
      createdAt: existing.createdAt,
      updatedAt: now
    };
    updateRow(sheet, rowNum, headers, obj);
    return obj;
  }

  const id = Utilities.getUuid();
  const obj = {
    id: id,
    boardId: boardId,
    laneId: laneId,
    cardId: cardId,
    order: order,
    createdAt: now,
    updatedAt: now
  };
  appendRow(sheet, headers, obj);
  return obj;
}

function deleteBoardCard(boardCardId) {
  if (!boardCardId) return;
  const sheet = getSheet('board_cards');
  const rowNum = findRowBy(sheet, 'id', boardCardId);
  if (rowNum >= 0) deleteRow(sheet, rowNum);
}
