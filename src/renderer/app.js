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

// EXERCICES COMPTABLES
async function showFiscalYears() {
  const companies = await window.compta.companies.list();

  content.innerHTML = `
    <div class="panel">
      <h2>Créer un exercice comptable</h2>
      ${companies.length === 0
        ? '<div class="notice">Veuillez d’abord enregistrer une entreprise.</div>'
        : `
          <form id="fiscal-year-form">
            <div class="formrow">
              <select name="company_id" required>
                <option value="">Choisir une entreprise</option>
                ${companies.map(c => `
                  <option value="${Number(c.id)}">${esc(c.name)}</option>
                `).join('')}
              </select>
              <input name="label" placeholder="Libellé de l'exercice" required>
              <input type="date" name="start_date" required>
              <input type="date" name="end_date" required>
              <button class="btn" type="submit">Créer l'exercice</button>
            </div>
          </form>
        `}
    </div>

    <div class="panel">
      <h2>Exercices enregistrés</h2>
      <div class="formrow">
        <select id="fiscal-year-filter">
          <option value="">Choisir une entreprise</option>
          ${companies.map(c => `
            <option value="${Number(c.id)}">${esc(c.name)}</option>
          `).join('')}
        </select>
      </div>
      <div id="fiscal-year-list">
        <div class="notice">Sélectionnez une entreprise pour afficher ses exercices.</div>
      </div>
    </div>
  `;

  if (companies.length === 0) return;

  const form = document.getElementById('fiscal-year-form');
  const filter = document.getElementById('fiscal-year-filter');
  const list = document.getElementById('fiscal-year-list');

  async function loadFiscalYears(companyId) {
    if (!companyId) {
      list.innerHTML = '<div class="notice">Choisissez une entreprise.</div>';
      return;
    }

    try {
      const rows = await window.compta.fiscalYears.list(Number(companyId));

      list.innerHTML = `
        <div style="overflow-x:auto">
          <table>
            <thead>
              <tr>
                <th>Libellé</th>
                <th>Date de début</th>
                <th>Date de fin</th>
                <th>État</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map(year => `
                <tr>
                  <td>${esc(year.label)}</td>
                  <td>${esc(year.start_date)}</td>
                  <td>${esc(year.end_date)}</td>
                  <td>${Number(year.closed) ? 'Clôturé' : 'Ouvert'}</td>
                  <td>
                    ${Number(year.closed)
                      ? '—'
                      : `<button type="button" class="btn close-fiscal-year" data-id="${Number(year.id)}">Clôturer</button>`}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${rows.length === 0
            ? '<p class="muted">Aucun exercice enregistré.</p>'
            : ''}
        </div>
      `;

      list.querySelectorAll('.close-fiscal-year').forEach(button => {
        button.addEventListener('click', async () => {
          if (!confirm('Voulez-vous vraiment clôturer cet exercice comptable ?')) {
            return;
          }

          try {
            await window.compta.fiscalYears.close(Number(button.dataset.id));
            alert('Exercice clôturé avec succès.');
            await loadFiscalYears(companyId);
          } catch (error) {
            showError('Erreur lors de la clôture de l’exercice', error);
          }
        });
      });
    } catch (error) {
      showError('Erreur lors du chargement des exercices', error);
    }
  }

  filter.addEventListener('change', () => loadFiscalYears(filter.value));

  form.addEventListener('submit', async e => {
    e.preventDefault();

    const data = Object.fromEntries(new FormData(form));
    if (data.end_date <= data.start_date) {
      alert('La date de fin doit être postérieure à la date de début.');
      return;
    }

    try {
      await window.compta.fiscalYears.add({
        company_id: Number(data.company_id),
        label: data.label.trim(),
        start_date: data.start_date,
        end_date: data.end_date
      });

      alert('Exercice comptable créé avec succès.');
      form.reset();
      filter.value = data.company_id;
      await loadFiscalYears(data.company_id);
    } catch (error) {
      showError('Erreur lors de la création de l’exercice', error);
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

// JOURNAL COMPTABLE
async function showJournal() {
  const [companies, accounts, entries] = await Promise.all([
    window.compta.companies.list(),
    window.compta.accounts.list(),
    window.compta.journal.list({})
  ]);

  // Utiliser la date locale de l'ordinateur, sans conversion UTC
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');

  content.innerHTML = `
    <div class="panel">
      <h2>Nouveau mouvement comptable</h2>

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
                <option value="${c.id}">${esc(c.name)}</option>
              `).join('')}
            </select>

            <input type="date" name="entry_date" value="${today}" required>

            <select name="journal_code" required>
              <option value="">Code journal</option>
              <option value="AC">AC - Achats</option>
              <option value="VE">VE - Ventes</option>
              <option value="BQ">BQ - Banque</option>
              <option value="CA">CA - Caisse</option>
              <option value="OD">OD - Opérations diverses</option>
              <option value="AN">AN - À nouveaux</option>
            </select>

            <input name="reference" placeholder="Référence">
          </div>

          <div class="formrow">
            <input name="description" placeholder="Libellé général du mouvement" style="flex:1">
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
            Enregistrer le mouvement
          </button>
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
            </tr>
          </thead>
          <tbody>
            ${entries.map(entry => `
              <tr>
                <td>${entry.id}</td>
                <td>${esc(entry.entry_date)}</td>
                <td>${esc(entry.company_name)}</td>
                <td>${esc(entry.journal_code)}</td>
                <td>${esc(entry.reference)}</td>
                <td>${formatMoney(entry.total_debit)}</td>
                <td>${formatMoney(entry.total_credit)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        ${entries.length === 0
          ? '<p class="muted">Aucune écriture enregistrée.</p>'
          : ''}
      </div>
    </div>
  `;

  if (companies.length === 0 || accounts.length === 0) return;

  const linesBody = document.getElementById('journal-lines');

  function addJournalLine() {
    const row = document.createElement('tr');

    row.innerHTML = `
      <td>
        <select class="line-account" required>
          <option value="">Compte</option>
          ${accounts.map(a => `
            <option value="${a.id}">
              ${esc(a.account_number)} - ${esc(a.label)}
            </option>
          `).join('')}
        </select>
      </td>
      <td>
        <input class="line-description" placeholder="Libellé">
      </td>
      <td>
        <input class="line-debit" type="number" min="0" step="0.01" value="0">
      </td>
      <td>
        <input class="line-credit" type="number" min="0" step="0.01" value="0">
      </td>
      <td>
        <button type="button" class="remove-line" title="Supprimer">X</button>
      </td>
    `;

    linesBody.appendChild(row);
    updateTotals();
  }

  // Calcul des totaux en centimes pour éviter les erreurs de précision
  function updateTotals() {
    let debitCents = 0;
    let creditCents = 0;
    let invalidAmount = false;

    linesBody.querySelectorAll('tr').forEach(row => {
      const debitValue = Number(
        row.querySelector('.line-debit').value || 0
      );
      const creditValue = Number(
        row.querySelector('.line-credit').value || 0
      );

      if (
        !Number.isFinite(debitValue) ||
        !Number.isFinite(creditValue) ||
        debitValue < 0 ||
        creditValue < 0
      ) {
        invalidAmount = true;
        return;
      }

      debitCents += Math.round(debitValue * 100);
      creditCents += Math.round(creditValue * 100);
    });

    const differenceCents = debitCents - creditCents;
    const balanced = !invalidAmount && differenceCents === 0;

    document.getElementById('total-debit').textContent =
      formatMoney(debitCents / 100);

    document.getElementById('total-credit').textContent =
      formatMoney(creditCents / 100);

    document.getElementById('balance-difference').textContent =
      formatMoney(Math.abs(differenceCents) / 100);

    const status = document.getElementById('balance-status');

    status.textContent = invalidAmount
      ? 'Montant invalide. Vérifiez les valeurs saisies.'
      : balanced
        ? 'Écriture équilibrée.'
        : 'Écriture non équilibrée. Vérifiez le débit et le crédit.';

    status.style.color = balanced ? '#168f83' : '#c0392b';

    document.getElementById('save-journal').disabled =
      !balanced ||
      debitCents === 0 ||
      linesBody.children.length < 2;
  }

  document.getElementById('add-line').addEventListener('click', addJournalLine);

  linesBody.addEventListener('input', updateTotals);
  linesBody.addEventListener('change', updateTotals);

  linesBody.addEventListener('click', e => {
    if (e.target.classList.contains('remove-line')) {
      e.target.closest('tr').remove();
      updateTotals();
    }
  });

  addJournalLine();
  addJournalLine();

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

      await window.compta.journal.add(data);

      alert('Écriture comptable enregistrée avec succès.');
      await showJournal();

    } catch (error) {
      showError('Erreur lors de l’enregistrement du journal', error);
      saveButton.disabled = false;
      saveButton.textContent = 'Enregistrer le mouvement';
    }
  });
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
