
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
    document.getElementById('version').textContent =
      'Version ' + version;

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
            Base de reconstruction du logiciel de gestion
            comptable selon le référentiel SCF algérien.
          </p>
        </div>
      `;

    } else if (page === 'companies') {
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

      document.getElementById('company-form')
        .addEventListener('submit', async e => {
          e.preventDefault();

          try {
            const data = Object.fromEntries(new FormData(e.target));
            await window.compta.companies.add(data);
            await showPage('companies');
          } catch (error) {
            showError('Erreur lors de l’enregistrement', error);
          }
        });

    } else if (page === 'accounts') {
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

    } else {
      content.innerHTML = `
        <div class="panel">
          <h2>${esc(titles[page] || page)}</h2>
          <div class="notice">
            Module prévu dans l'architecture M1–M7.
            Cette première reconstruction fournit la navigation,
            la base SQLite et les fondations communes.
            Les opérations métier de ce module doivent être
            réintégrées et testées avant toute utilisation
            comptable réelle.
          </div>
        </div>
      `;
    }

  } catch (error) {
    showError('Erreur lors du chargement de la page', error);
  }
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
