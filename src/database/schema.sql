CREATE TABLE IF NOT EXISTS companies (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 nif TEXT, nis TEXT, rc TEXT, address TEXT, phone TEXT,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS accounts (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 account_number TEXT NOT NULL UNIQUE,
 label TEXT NOT NULL,
 category TEXT NOT NULL,
 parent_id INTEGER REFERENCES accounts(id)
);
CREATE TABLE IF NOT EXISTS journal_entries (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 company_id INTEGER REFERENCES companies(id),
 entry_date TEXT NOT NULL,
 journal_code TEXT NOT NULL,
 reference TEXT,
 description TEXT,
 status TEXT NOT NULL DEFAULT 'DRAFT',
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS journal_lines (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 entry_id INTEGER NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
 account_id INTEGER NOT NULL REFERENCES accounts(id),
 description TEXT,
 debit REAL NOT NULL DEFAULT 0 CHECK(debit >= 0),
 credit REAL NOT NULL DEFAULT 0 CHECK(credit >= 0),
 CHECK(NOT (debit > 0 AND credit > 0))
);
CREATE TABLE IF NOT EXISTS partners (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 company_id INTEGER NOT NULL REFERENCES companies(id),
 partner_type TEXT NOT NULL,
 name TEXT NOT NULL,
 nif TEXT, address TEXT, phone TEXT
);
CREATE TABLE IF NOT EXISTS fiscal_years (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 company_id INTEGER NOT NULL REFERENCES companies(id),
 label TEXT NOT NULL,
 start_date TEXT NOT NULL,
 end_date TEXT NOT NULL,
 closed INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_entries_date ON journal_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_lines_entry ON journal_lines(entry_id);
