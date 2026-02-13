/**
 * 設定・定数
 * スプレッドシートIDは clasp の ScriptProperties またはここで設定
 */

const TEMPLATES = {
  'youtube-script-v1': [
    { title: 'Hook', order: 1 },
    { title: 'Problem', order: 2 },
    { title: 'Promise', order: 3 },
    { title: 'Steps', order: 4 },
    { title: 'Proof', order: 5 },
    { title: 'Objection', order: 6 },
    { title: 'Summary', order: 7 },
    { title: 'CTA', order: 8 },
    { title: 'B-roll', order: 9 }
  ]
};

/** スプレッドシートID（ScriptProperties から取得、なければ空で手動設定必要） */
function getSpreadsheetId() {
  const id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (id) return id;
  return '';
}

/** 初回セットアップ: clasp run setSpreadsheetId で実行。スプレッドシートIDを引数で渡す */
function setSpreadsheetId() {
  const id = 'YOUR_SPREADSHEET_ID'; // 実行前にここを実際のIDに変更
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', id);
  Logger.log('SPREADSHEET_ID set to: ' + id);
}
