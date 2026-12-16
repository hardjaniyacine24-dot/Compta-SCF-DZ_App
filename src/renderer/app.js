
const titles = {
  dashboard: 'Tableau de bord',
  companies: 'Entreprises',
  accounts: 'Plan comptable',
  journal: 'Journal',
  statements: 'États financiers',
  assets: 'Immobilisations',
  inventory: 'Stocks',
  purchases: 'Achats',
  sales: 'Ventes',
  employees: 'Employés',
  payroll: 'Paie',
  closing: 'Clôture',
  'fiscal-years': 'Exercices comptables',
  analysis: 'Analyse',
  taxes: 'Fiscalité',
  imports: 'Import/Export',
  realestate: 'Immobilier',
  partners: 'Partenaires',
  settings: 'Paramètres'
};

const content = document.getElementById('content');
const pageTitle = document.getElementById('page-title');

async function initializeApp() {
  try {
    const version = await window.compta.version();
    document.getElementById('version').textContent = 'Version ' + version;

    document.getElementById('nav').addEventListener('click', e => {
      const button = e.target.closest('button[data-page]');
      if (!button) return;

      document.querySelectorAll('nav button').forEach(item => {
        item.classList.toggle('active', item === button);
      });

      showPage(button.dataset.page);
    });

    await showPage('dashboard');
  } catch (error) {
    showError('Erreur au démarrage du programme', error);
  }
}

async function showPage(page) {
  pageTitle.textContent = titles[page] || page;
  content.innerHTML = '<div class="panel">Chargement...</div>';

  try {
    if (page === 'dashboard') {
      const s = await window.compta.dashboard.summary();

      content.innerHTML = `
        <div class="grid">
          <div class="card">
            <div class="muted">Entreprises</div>
            <div class="metric">${s.companies}</div>
          </div>
          <div class="card">
            <div class="muted">Comptes SCF</div>
            <div class="metric">${s.accounts}</div>
          </div>
          <div class="card">
            <div class="muted">Écritures comptables</div>
            <div class="metric">${s.entries}</div>
          </div>
        </div>
        <div class="panel">
          <h2>Bienvenue dans Compta SCF DZ</h2>
          <p class="muted">
            Logiciel de gestion comptable selon le référentiel SCF algérien.
          </p>
        </div>
      `;
    } else if (page === 'companies') {
      await showCompanies();
    } else if (page === 'accounts') {
      await showAccounts();
    } else if (page === 'journal') {
      await showJournal();
    } else if (page === 'fiscal-years') {
      await showFiscalYears();
    } else {
      content.innerHTML = `
        <div class="panel">
          <h2>${esc(titles[page] || page)}</h2>
          <div class="notice">
            Module prévu dans l'architecture M1–M7.
            Les opérations métier de ce module doivent être développées
            et testées avant toute utilisation comptable réelle.
          </div>
        </div>
      `;
    }
  } catch (error) {
    showError('Erreur lors du chargement de la page', error);
  }
}

// ENTREPRISES
async function showCompanies() {
  const rows = await window.compta.companies.list();

  content.innerHTML = `
    <div class="panel">
      <h2>Ajouter une entreprise</h2>
      <form id="company-form">
        <div class="formrow">
          <input name="name" placeholder="Raison sociale *" required>
          <input name="nif" placeholder="NIF">
          <input name="nis" placeholder="NIS">
          <input name="rc" placeholder="Registre de commerce">
          <input name="address" placeholder="Adresse">
          <input name="phone" placeholder="Téléphone">
          <button class="btn" type="submit">Enregistrer</button>
        </div>
      </form>
    </div>

    <div class="panel">
      <h2>Entreprises enregistrées</h2>
      <table>
        <thead>
          <tr>
            <th>Raison sociale</th>
            <th>NIF</th>
            <th>NIS</th>
            <th>RC</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${esc(r.name)}</td>
              <td>${esc(r.nif)}</td>
              <td>${esc(r.nis)}</td>
              <td>${esc(r.rc)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  document.getElementById('company-form').addEventListener('submit', async e => {
    e.preventDefault();

    try {
      const data = Object.fromEntries(new FormData(e.target));
      await window.compta.companies.add(data);
      await showCompanies();
    } catch (error) {
      showError('Erreur lors de l’enregistrement', error);
    }
  });
}

// PLAN COMPTABLE
async function showAccounts() {
  const rows = await window.compta.accounts.list();

  content.innerHTML = `
    <div class="panel">
      <h2>Plan comptable initial</h2>
      <table>
        <thead>
          <tr>
            <th>Numéro</th>
            <th>Intitulé</th>
            <th>Catégorie</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `
            <tr>
              <td>${esc(r.account_number)}</td>
              <td>${esc(r.label)}</td>
              <td>${esc(r.category)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      ${rows.length === 0
        ? '<p class="muted">Aucun compte comptable enregistré.</p>'
        : ''}
    </div>
  `;
}

// EXERCICES COMPTABLES
async function showFiscalYears() {
  const [companies, years] = await Promise.all([
    window.compta.companies.list(),
    window.compta.fiscalYears.list()
  ]);

  content.innerHTML = `
    <div class="panel">
      <h2>Créer un exercice comptable</h2>

      ${companies.length === 0
        ? '<div class="notice">Veuillez d’abord enregistrer une entreprise dans le module Entreprises.</div>'
        : `
          <form id="fiscal-year-form">
            <div class="formrow">
              <select name="company_id" required>
                <option value="">Choisir une entreprise</option>
                ${companies.map(company => `
                  <option value="${company.id}">${esc(company.name)}</option>
                `).join('')}
              </select>

              <input
                name="label"
                placeholder="Libellé de l'exercice (ex : Exercice 2026)"
                required
              >

              <label>
                Date de début
                <input type="date" name="start_date" required>
              </label>

              <label>
                Date de fin
                <input type="date" name="end_date" required>
              </label>

              <button type="submit" class="btn">
                Créer l'exercice
              </button>
            </div>
          </form>
        `}
    </div>

    <div class="panel">
      <h2>Exercices comptables enregistrés</h2>

      <div style="overflow-x:auto">
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Entreprise</th>
              <th>Exercice</th>
              <th>Date de début</th>
              <th>Date de fin</th>
              <th>Statut</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${years.map(year => {
              const closed = Number(year.closed) === 1;

              return `
                <tr>
                  <td>${year.id}</td>
                  <td>${esc(year.company_name)}</td>
                  <td>${esc(year.label)}</td>
                  <td>${esc(year.start_date)}</td>
                  <td>${esc(year.end_date)}</td>
                  <td>${closed ? 'Clôturé' : 'Ouvert'}</td>
                  <td>
                    ${closed
                      ? '<span class="muted">Aucune action</span>'
                      : `
                        <button
                          type="button"
                          class="btn fiscal-year-close"
                          data-id="${year.id}"
                          data-label="${esc(year.label)}"
                        >
                          Clôturer
                        </button>
                      `}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>

        ${years.length === 0
          ? '<p class="muted">Aucun exercice comptable enregistré.</p>'
          : ''}
      </div>
    </div>

    <div class="notice">
      Attention : la clôture d'un exercice est une opération importante.
      Vérifiez les écritures et les états comptables avant de confirmer.
    </div>
  `;

  const form = document.getElementById('fiscal-year-form');

  if (form) {
    form.addEventListener('submit', async e => {
      e.preventDefault();

      const data = Object.fromEntries(new FormData(form));

      if (data.start_date > data.end_date) {
        alert('La date de début doit être antérieure ou égale à la date de fin.');
        return;
      }

      try {
        const button = form.querySelector('button[type="submit"]');
        button.disabled = true;
        button.textContent = 'Enregistrement...';

        await window.compta.fiscalYears.add(data);

        alert('Exercice comptable créé avec succès.');
        await showFiscalYears();
      } catch (error) {
        showError('Erreur lors de la création de l’exercice', error);
      }
    });
  }

  content.querySelectorAll('.fiscal-year-close').forEach(button => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.id);
      const label = button.dataset.label;

      if (!confirm(
        `Voulez-vous vraiment clôturer l'exercice "${label}" ? Cette opération doit être vérifiée avant confirmation.`
      )) {
        return;
      }

      try {
        button.disabled = true;
        await window.compta.fiscalYears.close(id);

        alert('Exercice clôturé avec succès.');
        await showFiscalYears();
      } catch (error) {
        showError('Erreur lors de la clôture de l’exercice', error);
      }
    });
  });
}

// JOURNAL COMPTABLE
async function showJournal(editId = null) {
  const [companies, accounts, entries] = await Promise.all([
    window.compta.companies.list(),
    window.compta.accounts.list(),
    window.compta.journal.list({})
  ]);

  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');

  let editingEntry = null;

  if (editId !== null) {
    editingEntry = await window.compta.journal.get(editId);

    if (editingEntry.status !== 'DRAFT') {
      throw new Error('Ce mouvement est déjà comptabilisé et ne peut pas être modifié.');
    }
  }

  const editing = Boolean(editingEntry);

  content.innerHTML = `
    <div class="panel">
      <h2>${editing ? 'Modifier le mouvement comptable #' + editId : 'Nouveau mouvement comptable'}</h2>

      ${companies.length === 0
        ? '<div class="notice">Veuillez d’abord enregistrer une entreprise dans le module Entreprises.</div>'
        : accounts.length === 0
          ? '<div class="notice">Le plan comptable est vide. Aucun compte disponible.</div>'
          : `
        <form id="journal-form">
          <div class="formrow">
            <select name="company_id" required>
              <option value="">Choisir une entreprise</option>
              ${companies.map(c => `
                <option value="${c.id}" ${editingEntry && Number(editingEntry.company_id) === Number(c.id) ? 'selected' : ''}>
                  ${esc(c.name)}
                </option>
              `).join('')}
            </select>

            <input type="date" name="entry_date"
              value="${esc(editingEntry?.entry_date || today)}" required>

            <select name="journal_code" required>
              <option value="">Code journal</option>
              ${[
                ['AC', 'AC - Achats'],
                ['VE', 'VE - Ventes'],
                ['BQ', 'BQ - Banque'],
                ['CA', 'CA - Caisse'],
                ['OD', 'OD - Opérations diverses'],
                ['AN', 'AN - À nouveaux']
              ].map(([code, label]) => `
                <option value="${code}" ${editingEntry?.journal_code === code ? 'selected' : ''}>
                  ${label}
                </option>
              `).join('')}
            </select>

            <input name="reference" placeholder="Référence"
              value="${esc(editingEntry?.reference || '')}">
          </div>

          <div class="formrow">
            <input name="description" placeholder="Libellé général du mouvement"
              value="${esc(editingEntry?.description || '')}" style="flex:1">
          </div>

          <h3>Lignes comptables</h3>

          <div style="overflow-x:auto">
            <table>
              <thead>
                <tr>
                  <th>Compte</th>
                  <th>Libellé</th>
                  <th>Débit</th>
                  <th>Crédit</th>
                  <th></th>
                </tr>
              </thead>
              <tbody id="journal-lines"></tbody>
            </table>
          </div>

          <div class="formrow">
            <button type="button" class="btn" id="add-line">
              + Ajouter une ligne
            </button>
          </div>

          <div class="panel">
            <div class="grid">
              <div>
                <div class="muted">Total débit</div>
                <div class="metric" id="total-debit">0.00</div>
              </div>
              <div>
                <div class="muted">Total crédit</div>
                <div class="metric" id="total-credit">0.00</div>
              </div>
              <div>
                <div class="muted">Différence</div>
                <div class="metric" id="balance-difference">0.00</div>
              </div>
            </div>
            <p id="balance-status" class="notice">
              Saisissez les lignes du mouvement.
            </p>
          </div>

          <button type="submit" class="btn" id="save-journal">
            ${editing ? 'Enregistrer les modifications' : 'Enregistrer le mouvement'}
          </button>

          ${editing ? `
            <button type="button" class="btn" id="cancel-edit">
              Annuler la modification
            </button>
          ` : ''}
        </form>
      `}
    </div>

    <div class="panel">
      <h2>Journal des écritures enregistrées</h2>
      <div style="overflow-x:auto">
        <table>
          <thead>
            <tr>
              <th>N°</th>
              <th>Date</th>
              <th>Entreprise</th>
              <th>Journal</th>
              <th>Référence</th>
              <th>Débit</th>
              <th>Crédit</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${entries.map(entry => {
              const draft = entry.status === 'DRAFT';

              return `
                <tr>
                  <td>${entry.id}</td>
                  <td>${esc(entry.entry_date)}</td>
                  <td>${esc(entry.company_name)}</td>
                  <td>${esc(entry.journal_code)}</td>
                  <td>${esc(entry.reference)}</td>
                  <td>${formatMoney(entry.total_debit)}</td>
                  <td>${formatMoney(entry.total_credit)}</td>
                  <td>${draft ? 'Brouillon' : 'Comptabilisé'}</td>
                  <td>
                    <button type="button" class="btn journal-details" data-id="${entry.id}">
                      Détails
                    </button>
                    ${draft ? `
                      <button type="button" class="btn journal-edit" data-id="${entry.id}">
                        Modifier
                      </button>
                      <button type="button" class="btn journal-delete" data-id="${entry.id}">
                        Supprimer
                      </button>
                      <button type="button" class="btn journal-post" data-id="${entry.id}">
                        Comptabiliser
                      </button>
                    ` : ''}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>

        ${entries.length === 0
          ? '<p class="muted">Aucune écriture enregistrée.</p>'
          : ''}
      </div>
    </div>

    <div id="journal-details-container"></div>
  `;

  if (companies.length === 0 || accounts.length === 0) return;

  const linesBody = document.getElementById('journal-lines');

  function addJournalLine(line = {}) {
    const row = document.createElement('tr');

    row.innerHTML = `
      <td>
        <select class="line-account" required>
          <option value="">Compte</option>
          ${accounts.map(a => `
            <option value="${a.id}" ${Number(line.account_id) === Number(a.id) ? 'selected' : ''}>
              ${esc(a.account_number)} - ${esc(a.label)}
            </option>
          `).join('')}
        </select>
      </td>
      <td>
        <input class="line-description" placeholder="Libellé"
          value="${esc(line.description || '')}">
      </td>
      <td>
        <input class="line-debit" type="number" min="0" step="0.01"
          value="${line.debit ?? 0}">
      </td>
      <td>
        <input class="line-credit" type="number" min="0" step="0.01"
          value="${line.credit ?? 0}">
      </td>
      <td>
        <button type="button" class="remove-line" title="Supprimer">X</button>
      </td>
    `;

    linesBody.appendChild(row);
    updateTotals();
  }

  function updateTotals() {
    let debitCents = 0;
    let creditCents = 0;
    let invalidAmount = false;
    let invalidLine = false;

    linesBody.querySelectorAll('tr').forEach(row => {
      const debitInput = row.querySelector('.line-debit');
      const creditInput = row.querySelector('.line-credit');

      if (debitInput.value.trim() === '' || creditInput.value.trim() === '') {
        invalidAmount = true;
        return;
      }

      const debitValue = Number(debitInput.value);
      const creditValue = Number(creditInput.value);

      if (
        !Number.isFinite(debitValue) ||
        !Number.isFinite(creditValue) ||
        debitValue < 0 ||
        creditValue < 0
      ) {
        invalidAmount = true;
        return;
      }

      const d = Math.round(debitValue * 100);
      const c = Math.round(creditValue * 100);

      if ((d > 0 && c > 0) || (d === 0 && c === 0)) {
        invalidLine = true;
      }

      debitCents += d;
      creditCents += c;
    });

    const differenceCents = debitCents - creditCents;
    const balanced =
      !invalidAmount &&
      !invalidLine &&
      differenceCents === 0 &&
      debitCents > 0 &&
      linesBody.children.length >= 2;

    document.getElementById('total-debit').textContent =
      formatMoney(debitCents / 100);

    document.getElementById('total-credit').textContent =
      formatMoney(creditCents / 100);

    document.getElementById('balance-difference').textContent =
      formatMoney(Math.abs(differenceCents) / 100);

    const status = document.getElementById('balance-status');

    status.textContent = invalidAmount
      ? 'Montant invalide. Vérifiez les valeurs saisies.'
      : invalidLine
        ? 'Chaque ligne doit contenir un débit ou un crédit.'
        : balanced
          ? 'Écriture équilibrée.'
          : 'Écriture non équilibrée. Vérifiez le débit et le crédit.';

    status.style.color = balanced ? '#168f83' : '#c0392b';

    document.getElementById('save-journal').disabled = !balanced;
  }

  document.getElementById('add-line').addEventListener('click', () => {
    addJournalLine();
  });

  linesBody.addEventListener('input', updateTotals);
  linesBody.addEventListener('change', updateTotals);

  linesBody.addEventListener('click', e => {
    if (e.target.classList.contains('remove-line')) {
      e.target.closest('tr').remove();
      updateTotals();
    }
  });

  if (editingEntry) {
    editingEntry.lines.forEach(line => addJournalLine(line));
  } else {
    addJournalLine();
    addJournalLine();
  }

  updateTotals();

  document.getElementById('journal-form').addEventListener('submit', async e => {
    e.preventDefault();

    const form = e.target;
    const saveButton = document.getElementById('save-journal');

    const lines = Array.from(linesBody.querySelectorAll('tr')).map(row => ({
      account_id: row.querySelector('.line-account').value,
      description: row.querySelector('.line-description').value,
      debit: row.querySelector('.line-debit').value,
      credit: row.querySelector('.line-credit').value
    }));

    const data = {
      company_id: form.elements.company_id.value,
      entry_date: form.elements.entry_date.value,
      journal_code: form.elements.journal_code.value,
      reference: form.elements.reference.value,
      description: form.elements.description.value,
      lines
    };

    try {
      saveButton.disabled = true;
      saveButton.textContent = 'Enregistrement...';

      if (editing) {
        await window.compta.journal.update(editId, data);
        alert('Modifications enregistrées avec succès.');
      } else {
        await window.compta.journal.add(data);
        alert('Écriture comptable enregistrée avec succès.');
      }

      await showJournal();

    } catch (error) {
      showError('Erreur lors de l’enregistrement du journal', error);
    }
  });

  if (editing) {
    document.getElementById('cancel-edit').addEventListener('click', async () => {
      await showJournal();
    });
  }

  // عرض تفاصيل القيد
  content.querySelectorAll('.journal-details').forEach(button => {
    button.addEventListener('click', async () => {
      await showJournalDetails(button.dataset.id);
    });
  });

  // تعديل القيد
  content.querySelectorAll('.journal-edit').forEach(button => {
    button.addEventListener('click', async () => {
      try {
        await showJournal(Number(button.dataset.id));
      } catch (error) {
        showError('Impossible de modifier ce mouvement', error);
      }
    });
  });

  // حذف القيد
  content.querySelectorAll('.journal-delete').forEach(button => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.id);

      if (!confirm(
        `Voulez-vous vraiment supprimer l'écriture comptable n° ${id} ? Cette opération est irréversible.`
      )) {
        return;
      }

      try {
        await window.compta.journal.delete(id);
        alert('Écriture supprimée avec succès.');
        await showJournal();
      } catch (error) {
        showError('Erreur lors de la suppression', error);
      }
    });
  });

  // ترحيل القيد المحاسبي
  content.querySelectorAll('.journal-post').forEach(button => {
    button.addEventListener('click', async () => {
      const id = Number(button.dataset.id);

      if (!confirm(
        `Voulez-vous comptabiliser définitivement l'écriture n° ${id} ?`
      )) {
        return;
      }

      try {
        button.disabled = true;
        button.textContent = 'Comptabilisation...';

        await window.compta.journal.post(id);

        alert('Écriture comptabilisée avec succès.');
        await showJournal();
      } catch (error) {
        button.disabled = false;
        button.textContent = 'Comptabiliser';
        showError('Erreur lors de la comptabilisation', error);
      }
    });
  });
}

// تفاصيل القيد
async function showJournalDetails(id) {
  try {
    const entry = await window.compta.journal.get(Number(id));
    const container = document.getElementById('journal-details-container');

    if (!container) return;

    container.innerHTML = `
      <div class="panel">
        <h2>Détails de l'écriture n° ${entry.id}</h2>

        <p><strong>Entreprise :</strong> ${esc(entry.company_name)}</p>
        <p><strong>Date :</strong> ${esc(entry.entry_date)}</p>
        <p><strong>Journal :</strong> ${esc(entry.journal_code)}</p>
        <p><strong>Référence :</strong> ${esc(entry.reference)}</p>
        <p><strong>Description :</strong> ${esc(entry.description)}</p>
        <p><strong>Statut :</strong> ${entry.status === 'DRAFT' ? 'Brouillon' : 'Comptabilisé'}</p>

        <div style="overflow-x:auto">
          <table>
            <thead>
              <tr>
                <th>Compte</th>
                <th>Intitulé</th>
                <th>Libellé</th>
                <th>Débit</th>
                <th>Crédit</th>
              </tr>
            </thead>
            <tbody>
              ${entry.lines.map(line => `
                <tr>
                  <td>${esc(line.account_number)}</td>
                  <td>${esc(line.account_label)}</td>
                  <td>${esc(line.description)}</td>
                  <td>${formatMoney(line.debit)}</td>
                  <td>${formatMoney(line.credit)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>

        <button type="button" class="btn" id="close-journal-details">
          Fermer les détails
        </button>
      </div>
    `;

    document.getElementById('close-journal-details').addEventListener('click', () => {
      container.innerHTML = '';
    });

  } catch (error) {
    showError('Erreur lors du chargement des détails', error);
  }
}

function formatMoney(value) {
  return Number(value || 0).toLocaleString('fr-FR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function showError(message, error) {
  console.error(message, error);

  const details = error?.message || String(error);

  content.innerHTML = `
    <div class="panel">
      <h2 style="color:#c0392b">${esc(message)}</h2>
      <div class="notice">
        <strong>Détails de l'erreur :</strong>
        <p>${esc(details)}</p>
      </div>
    </div>
  `;
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}

initializeApp();
