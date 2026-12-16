
-- =====================================================
-- Compta SCF DZ
-- Database Schema - Optimized M1
-- Structure preserved | Performance indexes added
-- =====================================================

-- 1. COMPANIES
CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    nif TEXT,
    nis TEXT,
    rc TEXT,
    address TEXT,
    phone TEXT,
    created_at TEXT NOT NULL
);

-- 2. ACCOUNTS
CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_number TEXT NOT NULL UNIQUE,
    label TEXT NOT NULL,
    category TEXT NOT NULL,
    parent_id INTEGER REFERENCES accounts(id)
);

-- 3. JOURNAL ENTRIES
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

-- 4. JOURNAL LINES
CREATE TABLE IF NOT EXISTS journal_lines (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entry_id INTEGER NOT NULL
        REFERENCES journal_entries(id) ON DELETE CASCADE,
    account_id INTEGER NOT NULL REFERENCES accounts(id),
    description TEXT,
    debit REAL NOT NULL DEFAULT 0 CHECK(debit >= 0),
    credit REAL NOT NULL DEFAULT 0 CHECK(credit >= 0),
    CHECK(NOT (debit > 0 AND credit > 0))
);

-- 5. PARTNERS
CREATE TABLE IF NOT EXISTS partners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL REFERENCES companies(id),
    partner_type TEXT NOT NULL,
    name TEXT NOT NULL,
    nif TEXT,
    address TEXT,
    phone TEXT
);

-- 6. FISCAL YEARS
CREATE TABLE IF NOT EXISTS fiscal_years (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    company_id INTEGER NOT NULL REFERENCES companies(id),
    label TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    closed INTEGER NOT NULL DEFAULT 0
);

-- =====================================================
-- PERFORMANCE INDEXES
-- =====================================================

-- Companies
CREATE INDEX IF NOT EXISTS idx_companies_name
ON companies(name);

-- Accounts
CREATE INDEX IF NOT EXISTS idx_accounts_category
ON accounts(category);

CREATE INDEX IF NOT EXISTS idx_accounts_parent
ON accounts(parent_id);

-- Journal entries
-- Existing index preserved
CREATE INDEX IF NOT EXISTS idx_entries_date
ON journal_entries(entry_date);

CREATE INDEX IF NOT EXISTS idx_entries_company_date
ON journal_entries(company_id, entry_date);

CREATE INDEX IF NOT EXISTS idx_entries_company_status_date
ON journal_entries(company_id, status, entry_date);

CREATE INDEX IF NOT EXISTS idx_entries_company_journal_date
ON journal_entries(company_id, journal_code, entry_date);

-- Journal lines
-- Existing index preserved
CREATE INDEX IF NOT EXISTS idx_lines_entry
ON journal_lines(entry_id);

CREATE INDEX IF NOT EXISTS idx_lines_account
ON journal_lines(account_id);

-- Partners
CREATE INDEX IF NOT EXISTS idx_partners_company_type_name
ON partners(company_id, partner_type, name);

-- Fiscal years
CREATE INDEX IF NOT EXISTS idx_fy_company_dates
ON fiscal_years(company_id, start_date, end_date);

-- =====================================================
-- END OF OPTIMIZED SCHEMA
-- =====================================================
