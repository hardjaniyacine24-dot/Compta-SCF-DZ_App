
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { initDatabase } = require('./src/database/db');

let db;

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#f3f6fa',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  win.loadFile(path.join(__dirname, 'src/renderer/index.html'));
}

app.whenReady().then(() => {
  db = initDatabase();
  registerIpc();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

function registerIpc() {
  ipcMain.handle('app:version', () => app.getVersion());

  // =========================
  // المؤسسات
  // =========================

  ipcMain.handle('companies:list', () => {
    return db.prepare(
      'SELECT * FROM companies ORDER BY name'
    ).all();
  });

  ipcMain.handle('companies:add', (_, data) => {
    if (!data || !clean(data.name)) {
      throw new Error('Le nom de l’entreprise est obligatoire.');
    }

    return db.prepare(`
      INSERT INTO companies
      (name, nif, nis, rc, address, phone, created_at)
      VALUES
      (@name, @nif, @nis, @rc, @address, @phone, datetime('now'))
    `).run({
      name: clean(data.name),
      nif: clean(data.nif),
      nis: clean(data.nis),
      rc: clean(data.rc),
      address: clean(data.address),
      phone: clean(data.phone)
    });
  });

  // =========================
  // المخطط المحاسبي
  // =========================

  ipcMain.handle('accounts:list', () => {
    return db.prepare(`
      SELECT * FROM accounts
      ORDER BY account_number
    `).all();
  });

  // =========================
  // لوحة التحكم
  // =========================

  ipcMain.handle('dashboard:summary', () => ({
    companies: db.prepare(
      'SELECT COUNT(*) n FROM companies'
    ).get().n,

    accounts: db.prepare(
      'SELECT COUNT(*) n FROM accounts'
    ).get().n,

    entries: db.prepare(
      'SELECT COUNT(*) n FROM journal_entries'
    ).get().n
  }));

  // =========================
  // السنوات المالية
  // =========================

  ipcMain.handle('fiscal-years:list', (_, companyId) => {
    if (companyId === undefined || companyId === null || companyId === '') {
      return db.prepare(`
        SELECT
          f.*,
          c.name AS company_name
        FROM fiscal_years f
        LEFT JOIN companies c ON c.id = f.company_id
        ORDER BY f.start_date DESC
      `).all();
    }

    const id = validId(companyId);

    return db.prepare(`
      SELECT
        f.*,
        c.name AS company_name
      FROM fiscal_years f
      LEFT JOIN companies c ON c.id = f.company_id
      WHERE f.company_id = ?
      ORDER BY f.start_date DESC
    `).all(id);
  });

  ipcMain.handle('fiscal-years:add', (_, data) => {
    if (!data) {
      throw new Error('Données de l’exercice financier invalides.');
    }

    const companyId = validId(data.company_id);
    const label = clean(data.label);
    const startDate = clean(data.start_date);
    const endDate = clean(data.end_date);

    if (!label || !startDate || !endDate) {
      throw new Error(
        'Le libellé et les dates de l’exercice sont obligatoires.'
      );
    }

    if (!isValidDate(startDate) || !isValidDate(endDate)) {
      throw new Error('Date de l’exercice financier invalide.');
    }

    if (startDate > endDate) {
      throw new Error(
        'La date de début doit précéder la date de fin.'
      );
    }

    const addYearTransaction = db.transaction(() => {
      const company = db.prepare(
        'SELECT id FROM companies WHERE id = ?'
      ).get(companyId);

      if (!company) {
        throw new Error('Entreprise introuvable.');
      }

      const overlap = db.prepare(`
        SELECT id, label
        FROM fiscal_years
        WHERE company_id = ?
          AND start_date <= ?
          AND end_date >= ?
      `).get(companyId, endDate, startDate);

      if (overlap) {
        throw new Error(
          `Les dates chevauchent un exercice financier existant : ${overlap.label}.`
        );
      }

      const result = db.prepare(`
        INSERT INTO fiscal_years
        (company_id, label, start_date, end_date, closed)
        VALUES (?, ?, ?, ?, 0)
      `).run(companyId, label, startDate, endDate);

      return {
        success: true,
        id: Number(result.lastInsertRowid)
      };
    });

    return addYearTransaction();
  });

  ipcMain.handle('fiscal-years:close', (_, id) => {
    const yearId = validId(id);

    const closeTransaction = db.transaction(() => {
      const year = db.prepare(`
        SELECT *
        FROM fiscal_years
        WHERE id = ?
      `).get(yearId);

      if (!year) {
        throw new Error('Exercice financier introuvable.');
      }

      if (Number(year.closed) === 1) {
        throw new Error('Cet exercice financier est déjà clôturé.');
      }

      db.prepare(`
        UPDATE fiscal_years
        SET closed = 1
        WHERE id = ?
      `).run(yearId);

      return {
        success: true,
        id: yearId
      };
    });

    return closeTransaction();
  });

  // =========================
  // عرض القيود
  // =========================

  ipcMain.handle('journal:list', (_, filters = {}) => {
    let sql = `
      SELECT
        j.id,
        j.company_id,
        c.name AS company_name,
        j.entry_date,
        j.journal_code,
        j.reference,
        j.description,
        j.status,
        COALESCE(SUM(l.debit), 0) AS total_debit,
        COALESCE(SUM(l.credit), 0) AS total_credit
      FROM journal_entries j
      LEFT JOIN companies c ON c.id = j.company_id
      LEFT JOIN journal_lines l ON l.entry_id = j.id
    `;

    const conditions = [];
    const params = {};

    if (filters.company_id) {
      conditions.push('j.company_id = @company_id');
      params.company_id = validId(filters.company_id);
    }

    if (filters.from_date) {
      const date = clean(filters.from_date);

      if (!isValidDate(date)) {
        throw new Error('Date de début invalide.');
      }

      conditions.push('j.entry_date >= @from_date');
      params.from_date = date;
    }

    if (filters.to_date) {
      const date = clean(filters.to_date);

      if (!isValidDate(date)) {
        throw new Error('Date de fin invalide.');
      }

      conditions.push('j.entry_date <= @to_date');
      params.to_date = date;
    }

    if (filters.journal_code) {
      conditions.push('j.journal_code = @journal_code');
      params.journal_code = clean(filters.journal_code);
    }

    if (conditions.length) {
      sql += ' WHERE ' + conditions.join(' AND ');
    }

    sql += `
      GROUP BY j.id
      ORDER BY j.entry_date DESC, j.id DESC
    `;

    return db.prepare(sql).all(params);
  });

  // =========================
  // جلب تفاصيل قيد معين
  // =========================

  ipcMain.handle('journal:get', (_, id) => {
    const entryId = validId(id);

    const entry = db.prepare(`
      SELECT
        j.*,
        c.name AS company_name
      FROM journal_entries j
      LEFT JOIN companies c ON c.id = j.company_id
      WHERE j.id = ?
    `).get(entryId);

    if (!entry) {
      throw new Error('Écriture comptable introuvable.');
    }

    const lines = db.prepare(`
      SELECT
        l.*,
        a.account_number,
        a.label AS account_label
      FROM journal_lines l
      LEFT JOIN accounts a ON a.id = l.account_id
      WHERE l.entry_id = ?
      ORDER BY l.id
    `).all(entryId);

    return { ...entry, lines };
  });

  // =========================
  // إضافة قيد محاسبي
  // =========================

  ipcMain.handle('journal:add', (_, data) => {
    const validated = validateJournal(data);

    const saveTransaction = db.transaction(() => {
      // لا يسمح بإضافة قيد خارج سنة مالية مفتوحة
      assertOpenFiscalYear(
        validated.company_id,
        validated.entry_date
      );

      const result = db.prepare(`
        INSERT INTO journal_entries
        (company_id, entry_date, journal_code, reference, description)
        VALUES
        (@company_id, @entry_date, @journal_code, @reference, @description)
      `).run({
        company_id: validated.company_id,
        entry_date: validated.entry_date,
        journal_code: validated.journal_code,
        reference: validated.reference,
        description: validated.description
      });

      const entryId = Number(result.lastInsertRowid);

      const insertLine = db.prepare(`
        INSERT INTO journal_lines
        (entry_id, account_id, description, debit, credit)
        VALUES
        (@entry_id, @account_id, @description, @debit, @credit)
      `);

      for (const line of validated.lines) {
        insertLine.run({
          entry_id: entryId,
          account_id: line.account_id,
          description: line.description,
          debit: line.debit,
          credit: line.credit
        });
      }

      return {
        id: entryId,
        total_debit: validated.total_debit,
        total_credit: validated.total_credit
      };
    });

    return saveTransaction();
  });

  // =========================
  // تعديل قيد غير مرحّل
  // =========================

  ipcMain.handle('journal:update', (_, id, data) => {
    const entryId = validId(id);
    const validated = validateJournal(data);

    const updateTransaction = db.transaction(() => {
      const existing = db.prepare(`
        SELECT id, company_id, entry_date, status
        FROM journal_entries
        WHERE id = ?
      `).get(entryId);

      if (!existing) {
        throw new Error('Écriture comptable introuvable.');
      }

      if (existing.status !== 'DRAFT') {
        throw new Error(
          'Modification impossible : cette écriture est déjà comptabilisée.'
        );
      }

      // منع تعديل قيد موجود في سنة مغلقة أو غير محددة
      assertOpenFiscalYear(
        existing.company_id,
        existing.entry_date
      );

      // منع نقل القيد إلى سنة مغلقة أو خارج السنوات المالية
      assertOpenFiscalYear(
        validated.company_id,
        validated.entry_date
      );

      db.prepare(`
        UPDATE journal_entries
        SET
          company_id = @company_id,
          entry_date = @entry_date,
          journal_code = @journal_code,
          reference = @reference,
          description = @description
        WHERE id = @id
      `).run({
        id: entryId,
        company_id: validated.company_id,
        entry_date: validated.entry_date,
        journal_code: validated.journal_code,
        reference: validated.reference,
        description: validated.description
      });

      db.prepare(`
        DELETE FROM journal_lines
        WHERE entry_id = ?
      `).run(entryId);

      const insertLine = db.prepare(`
        INSERT INTO journal_lines
        (entry_id, account_id, description, debit, credit)
        VALUES
        (@entry_id, @account_id, @description, @debit, @credit)
      `);

      for (const line of validated.lines) {
        insertLine.run({
          entry_id: entryId,
          account_id: line.account_id,
          description: line.description,
          debit: line.debit,
          credit: line.credit
        });
      }

      return {
        id: entryId,
        total_debit: validated.total_debit,
        total_credit: validated.total_credit
      };
    });

    return updateTransaction();
  });

  // =========================
  // حذف قيد غير مرحّل
  // =========================

  ipcMain.handle('journal:delete', (_, id) => {
    const entryId = validId(id);

    const deleteTransaction = db.transaction(() => {
      const entry = db.prepare(`
        SELECT id, company_id, entry_date, status
        FROM journal_entries
        WHERE id = ?
      `).get(entryId);

      if (!entry) {
        throw new Error('Écriture comptable introuvable.');
      }

      if (entry.status !== 'DRAFT') {
        throw new Error(
          'Suppression impossible : cette écriture est déjà comptabilisée.'
        );
      }

      // لا يسمح بحذف مسودة تابعة لسنة مالية مغلقة
      assertOpenFiscalYear(
        entry.company_id,
        entry.entry_date
      );

      db.prepare(`
        DELETE FROM journal_lines
        WHERE entry_id = ?
      `).run(entryId);

      db.prepare(`
        DELETE FROM journal_entries
        WHERE id = ?
      `).run(entryId);

      return { success: true, id: entryId };
    });

    return deleteTransaction();
  });

  // =========================
  // ترحيل القيد المحاسبي
  // =========================

  ipcMain.handle('journal:post', (_, id) => {
    const entryId = validId(id);

    const postTransaction = db.transaction(() => {
      const entry = db.prepare(`
        SELECT *
        FROM journal_entries
        WHERE id = ?
      `).get(entryId);

      if (!entry) {
        throw new Error('Écriture comptable introuvable.');
      }

      if (entry.status !== 'DRAFT') {
        throw new Error(
          'Cette écriture a déjà été comptabilisée.'
        );
      }

      if (!isValidDate(entry.entry_date)) {
        throw new Error('La date de cette écriture est invalide.');
      }

      // التحقق من وجود سنة مالية مفتوحة
      const fiscalYear = assertOpenFiscalYear(
        entry.company_id,
        entry.entry_date
      );

      const totals = db.prepare(`
        SELECT
          COUNT(*) AS line_count,
          COALESCE(SUM(ROUND(debit * 100)), 0) AS debit_cents,
          COALESCE(SUM(ROUND(credit * 100)), 0) AS credit_cents
        FROM journal_lines
        WHERE entry_id = ?
      `).get(entryId);

      if (totals.line_count < 2) {
        throw new Error(
          'Une écriture doit contenir au moins deux lignes.'
        );
      }

      if (
        totals.debit_cents <= 0 ||
        totals.debit_cents !== totals.credit_cents
      ) {
        throw new Error(
          'Impossible de comptabiliser : l’écriture n’est pas équilibrée.'
        );
      }

      const invalidLine = db.prepare(`
        SELECT id
        FROM journal_lines
        WHERE entry_id = ?
          AND (
            (debit > 0 AND credit > 0)
            OR (debit = 0 AND credit = 0)
            OR debit < 0
            OR credit < 0
          )
        LIMIT 1
      `).get(entryId);

      if (invalidLine) {
        throw new Error(
          'Une ou plusieurs lignes de l’écriture sont invalides.'
        );
      }

      const result = db.prepare(`
        UPDATE journal_entries
        SET status = 'POSTED'
        WHERE id = ? AND status = 'DRAFT'
      `).run(entryId);

      if (result.changes !== 1) {
        throw new Error(
          'Le statut de cette écriture a changé. Veuillez actualiser.'
        );
      }

      return {
        success: true,
        id: entryId,
        fiscal_year_id: fiscalYear.id,
        status: 'POSTED'
      };
    });

    return postTransaction();
  });
}

// ==================================
// التحقق من وجود سنة مالية مفتوحة
// ==================================

function assertOpenFiscalYear(companyId, entryDate) {
  if (!isValidDate(entryDate)) {
    throw new Error('Date comptable invalide.');
  }

  const fiscalYear = db.prepare(`
    SELECT *
    FROM fiscal_years
    WHERE company_id = ?
      AND start_date <= ?
      AND end_date >= ?
    ORDER BY start_date DESC
    LIMIT 1
  `).get(companyId, entryDate, entryDate);

  if (!fiscalYear) {
    throw new Error(
      'Aucun exercice comptable ne couvre cette date. Créez d’abord un exercice financier.'
    );
  }

  if (Number(fiscalYear.closed) === 1) {
    throw new Error(
      'Opération impossible : l’exercice comptable correspondant est clôturé.'
    );
  }

  return fiscalYear;
}

// ==================================
// التحقق من بيانات القيد المحاسبي
// ==================================

function validateJournal(data) {
  if (!data || !Array.isArray(data.lines)) {
    throw new Error('Données du journal invalides.');
  }

  const companyId = validId(data.company_id);
  const entryDate = clean(data.entry_date);
  const journalCode = clean(data.journal_code);

  const company = db.prepare(
    'SELECT id FROM companies WHERE id = ?'
  ).get(companyId);

  if (!company) {
    throw new Error('Entreprise introuvable.');
  }

  if (!entryDate || !journalCode) {
    throw new Error(
      'La date et le code journal sont obligatoires.'
    );
  }

  if (!isValidDate(entryDate)) {
    throw new Error('Date invalide.');
  }

  if (data.lines.length < 2) {
    throw new Error(
      'Une écriture comptable doit contenir au moins deux lignes.'
    );
  }

  let totalDebitCents = 0;
  let totalCreditCents = 0;

  const lines = data.lines.map(line => {
    const accountId = validId(line.account_id);
    const debitValue = Number(line.debit || 0);
    const creditValue = Number(line.credit || 0);

    const account = db.prepare(
      'SELECT id FROM accounts WHERE id = ?'
    ).get(accountId);

    if (!account) {
      throw new Error('Compte comptable introuvable.');
    }

    if (
      !Number.isFinite(debitValue) ||
      !Number.isFinite(creditValue) ||
      debitValue < 0 ||
      creditValue < 0
    ) {
      throw new Error('Montant comptable invalide.');
    }

    const debitCents = Math.round(debitValue * 100);
    const creditCents = Math.round(creditValue * 100);

    if (
      (debitCents > 0 && creditCents > 0) ||
      (debitCents === 0 && creditCents === 0)
    ) {
      throw new Error(
        'Chaque ligne doit contenir un débit ou un crédit.'
      );
    }

    totalDebitCents += debitCents;
    totalCreditCents += creditCents;

    return {
      account_id: accountId,
      description: clean(line.description),
      debit: debitCents / 100,
      credit: creditCents / 100
    };
  });

  if (totalDebitCents === 0) {
    throw new Error(
      'Le montant total du mouvement doit être supérieur à zéro.'
    );
  }

  if (totalDebitCents !== totalCreditCents) {
    throw new Error(
      `Écriture non équilibrée. Débit: ${(totalDebitCents / 100).toFixed(2)} / Crédit: ${(totalCreditCents / 100).toFixed(2)}`
    );
  }

  return {
    company_id: companyId,
    entry_date: entryDate,
    journal_code: journalCode,
    reference: clean(data.reference),
    description: clean(data.description),
    lines,
    total_debit: totalDebitCents / 100,
    total_credit: totalCreditCents / 100
  };
}

// ==================================
// التحقق من صحة التاريخ
// ==================================

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// ==================================
// التحقق من رقم المعرف
// ==================================

function validId(id) {
  const value = Number(id);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error('Identifiant invalide.');
  }

  return value;
}

// ==================================
// تنظيف النصوص
// ==================================

function clean(value) {
  return String(value ?? '').trim().slice(0, 500);
}
