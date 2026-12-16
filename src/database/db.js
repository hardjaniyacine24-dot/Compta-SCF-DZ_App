
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const CURRENT_DB_VERSION = 1;

function initDatabase() {
  const dir = path.join(app.getPath('userData'), 'data');

  fs.mkdirSync(dir, { recursive: true });

  const dbPath = path.join(dir, 'compta-scf.sqlite');
  const schemaPath = path.join(__dirname, 'schema.sql');

  if (!fs.existsSync(schemaPath)) {
    throw new Error(`Fichier schema.sql introuvable : ${schemaPath}`);
  }

  const db = new Database(dbPath);

  try {
    db.pragma('foreign_keys = ON');
    db.pragma('journal_mode = WAL');
    db.pragma('synchronous = NORMAL');
    db.pragma('busy_timeout = 5000');

    const schema = fs.readFileSync(schemaPath, 'utf8');

    const initialize = db.transaction(() => {
      // Création des tables et index sans supprimer les données existantes.
      db.exec(schema);

      // Gestion de la version de la base de données.
      runMigrations(db);

      // Ajout des comptes initiaux manquants.
      seedAccounts(db);
    });

    initialize();

    return db;

  } catch (error) {
    try {
      db.close();
    } catch (_) {
      // Ignore une éventuelle erreur de fermeture.
    }

    throw new Error(
      `Erreur lors de l'initialisation de la base de données : ${error.message}`
    );
  }
}

function runMigrations(db) {
  const currentVersion = Number(
    db.pragma('user_version', { simple: true })
  );

  if (currentVersion > CURRENT_DB_VERSION) {
    throw new Error(
      `La base de données est plus récente que cette version du programme. Version détectée : ${currentVersion}`
    );
  }

  let version = currentVersion;

  // Version 1 : adoption du système de versionnement.
  // Les tables existantes sont conservées.
  if (version < 1) {
    db.pragma('user_version = 1');
    version = 1;
  }

  if (version !== CURRENT_DB_VERSION) {
    throw new Error(
      `Version de base de données non prise en charge : ${version}`
    );
  }
}

function seedAccounts(db) {
  const rows = [
    ['10', 'Capital, réserves et assimilés', 'CAPITAUX'],
    ['20', 'Immobilisations incorporelles', 'ACTIF'],
    ['21', 'Immobilisations corporelles', 'ACTIF'],
    ['30', 'Stocks', 'ACTIF'],
    ['40', 'Fournisseurs et comptes rattachés', 'PASSIF'],
    ['41', 'Clients et comptes rattachés', 'ACTIF'],
    ['44', 'État, collectivités publiques', 'TIERS'],
    ['45', 'Groupe et associés', 'TIERS'],
    ['47', 'Comptes transitoires ou d’attente', 'TIERS'],
    ['51', 'Banques, établissements financiers', 'TRESORERIE'],
    ['53', 'Caisse', 'TRESORERIE'],
    ['60', 'Achats consommés', 'CHARGES'],
    ['70', 'Ventes de marchandises et produits', 'PRODUITS']
  ];

  const insert = db.prepare(`
    INSERT OR IGNORE INTO accounts (
      account_number,
      label,
      category
    )
    VALUES (?, ?, ?)
  `);

  const insertAccounts = db.transaction(items => {
    for (const account of items) {
      insert.run(...account);
    }
  });

  insertAccounts(rows);
}

module.exports = {
  initDatabase
};
