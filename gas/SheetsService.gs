/**
 * Google Sheets 操作
 */

function getSheet(name) {
  const id = getSpreadsheetId();
  if (!id) throw new Error('SPREADSHEET_ID not set. Run: clasp run setSpreadsheetId');
  const ss = SpreadsheetApp.openById(id);
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    initSheetHeaders(sheet, name);
  }
  return sheet;
}

function initSheetHeaders(sheet, name) {
  const headers = {
    projects: ['id', 'title', 'description', 'createdAt', 'updatedAt'],
    boards: ['id', 'projectId', 'title', 'templateKey', 'createdAt', 'updatedAt'],
    lanes: ['id', 'boardId', 'title', 'order', 'createdAt'],
    cards: ['id', 'projectId', 'title', 'body', 'type', 'tags', 'outLinks', 'createdAt', 'updatedAt'],
    board_cards: ['id', 'boardId', 'laneId', 'cardId', 'order', 'createdAt', 'updatedAt']
  };
  const h = headers[name];
  if (h) {
    sheet.getRange(1, 1, 1, h.length).setValues([h]);
    sheet.getRange(1, 1, 1, h.length).setFontWeight('bold');
  }
}

function getDataRows(sheet) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data[0];
  return data.slice(1).map(function (row) {
    const obj = {};
    headers.forEach(function (h, i) {
      obj[h] = row[i] != null ? row[i] : '';
    });
    return obj;
  });
}

function findRowBy(sheet, colName, value) {
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return -1;
  const colIdx = data[0].indexOf(colName);
  if (colIdx < 0) return -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][colIdx]) === String(value)) return i + 1;
  }
  return -1;
}

function appendRow(sheet, headers, obj) {
  const row = headers.map(function (h) {
    return obj[h] != null ? obj[h] : '';
  });
  sheet.appendRow(row);
}

function updateRow(sheet, rowNum, headers, obj) {
  const row = headers.map(function (h) {
    return obj[h] != null ? obj[h] : '';
  });
  sheet.getRange(rowNum, 1, rowNum, headers.length).setValues([row]);
}

function deleteRow(sheet, rowNum) {
  sheet.deleteRow(rowNum);
}
