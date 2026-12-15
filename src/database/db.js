const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

function initDatabase() {
  const dir = path.join(app.getPath('userData'), 'data');
  fs.mkdirSync(dir, { recursive: true });
  const db = new Database(path.join(dir, 'compta-scf.sqlite'));
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schema);
  seedAccounts(db);
  return db;
}
function seedAccounts(db) {
  const count = db.prepare('SELECT COUNT(*) n FROM accounts').get().n;
  if (count) return;
  const rows = [
    ['10','Capital, réserves et assimilés','CAPITAUX'],
    ['20','Immobilisations incorporelles','ACTIF'],
    ['21','Immobilisations corporelles','ACTIF'],
    ['30','Stocks','ACTIF'],
    ['40','Fournisseurs et comptes rattachés','PASSIF'],
    ['41','Clients et comptes rattachés','ACTIF'],
    ['44','État, collectivités publiques','TIERS'],
    ['45','Groupe et associés','TIERS'],
    ['47','Comptes transitoires ou d’attente','TIERS'],
    ['51','Banques, établissements financiers','TRESORERIE'],
    ['53','Caisse','TRESORERIE'],
    ['60','Achats consommés','CHARGES'],
    ['70','Ventes de marchandises et produits','PRODUITS']
  ];
  const insert = db.prepare('INSERT INTO accounts(account_number,label,category) VALUES(?,?,?)');
  const tx = db.transaction(items => items.forEach(x => insert.run(...x)));
  tx(rows);
}
module.exports = { initDatabase };
