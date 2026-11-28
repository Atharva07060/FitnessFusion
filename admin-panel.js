(() => {
  const url = window.ASFF_SUPABASE_URL;
  const key = window.ASFF_SUPABASE_PUBLISHABLE_KEY;
  const dialog = document.querySelector('#admin-dialog');
  const loginView = document.querySelector('#admin-login-view');
  const dashboardView = document.querySelector('#admin-dashboard-view');
  const loginForm = document.querySelector('#admin-login-form');
  const loginMessage = document.querySelector('#admin-login-message');
  const recordMessage = document.querySelector('#admin-record-message');
  const recordHead = document.querySelector('#admin-record-head');
  const recordBody = document.querySelector('#admin-record-body');
  const loginButton = document.querySelector('#admin-login-submit');

  if (!dialog || !loginForm || !url || !key) return;

  let accessToken = '';
  let currentTab = 'enquiries';
  let records = { enquiries: [], bookings: [] };

  const columns = {
    enquiries: [
      ['name', 'Name'], ['phone', 'Phone'], ['email', 'Email'],
      ['interest', 'Interest'], ['message', 'Message'], ['status', 'Status'], ['created_at', 'Received']
    ],
    bookings: [
      ['name', 'Name'], ['phone', 'Phone'], ['class_name', 'Class'],
      ['session_time', 'Session'], ['status', 'Status'], ['created_at', 'Received']
    ]
  };

  function showMessage(target, message, isError = false) {
    target.textContent = message;
    target.classList.toggle('is-error', isError);
  }

  async function request(path, options = {}) {
    const response = await fetch(`${url}${path}`, {
      ...options,
      headers: {
        apikey: key,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(options.headers || {})
      }
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = payload.msg || payload.message || payload.error_description || payload.message || `Request failed (${response.status}).`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function setView(isSignedIn) {
    loginView.hidden = isSignedIn;
    dashboardView.hidden = !isSignedIn;
  }

  function clearSession() {
    accessToken = '';
    records = { enquiries: [], bookings: [] };
    setView(false);
    recordBody.replaceChildren();
    recordHead.replaceChildren();
    document.querySelector('#enquiries-count').textContent = '0';
    document.querySelector('#bookings-count').textContent = '0';
  }

  async function signOut() {
    const token = accessToken;
    clearSession();
    if (!token) return;
    try {
      await fetch(`${url}/auth/v1/logout`, {
        method: 'POST',
        headers: { apikey: key, Authorization: `Bearer ${token}` }
      });
    } catch (_) {
      // Clearing the in-memory session still closes this panel locally.
    }
  }

  function formatValue(value, keyName) {
    if (value === null || value === undefined || value === '') return '—';
    if (keyName === 'created_at') {
      const date = new Date(value);
      return Number.isNaN(date.valueOf()) ? String(value) : date.toLocaleString();
    }
    return String(value);
  }

  function renderRecords() {
    const selectedColumns = columns[currentTab];
    const heading = document.createElement('tr');
    selectedColumns.forEach(([, label]) => {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = label;
      heading.append(th);
    });
    recordHead.replaceChildren(heading);

    if (!records[currentTab].length) {
      const row = document.createElement('tr');
      const cell = document.createElement('td');
      cell.colSpan = selectedColumns.length;
      cell.className = 'admin-empty';
      cell.textContent = `No ${currentTab} yet.`;
      row.append(cell);
      recordBody.replaceChildren(row);
      return;
    }

    const rows = records[currentTab].map(record => {
      const row = document.createElement('tr');
      selectedColumns.forEach(([field]) => {
        const cell = document.createElement('td');
        cell.textContent = formatValue(record[field], field);
        if (field === 'message') cell.className = 'admin-message-cell';
        row.append(cell);
      });
      return row;
    });
    recordBody.replaceChildren(...rows);
  }

  async function loadRecords() {
    showMessage(recordMessage, 'Loading private records…');
    const enquiryQuery = '/rest/v1/enquiries?select=id,name,phone,email,interest,message,status,created_at&order=created_at.desc&limit=100';
    const bookingQuery = '/rest/v1/class_bookings?select=id,name,phone,class_name,session_time,status,created_at&order=created_at.desc&limit=100';
    try {
      const [enquiries, bookings] = await Promise.all([
        request(enquiryQuery),
        request(bookingQuery)
      ]);
      records = { enquiries, bookings };
      document.querySelector('#enquiries-count').textContent = String(enquiries.length);
      document.querySelector('#bookings-count').textContent = String(bookings.length);
      renderRecords();
      showMessage(recordMessage, 'Showing the latest 100 records in each list.');
    } catch (error) {
      if (error.status === 401) {
        await signOut();
        showMessage(loginMessage, 'Your session expired. Please sign in again.', true);
      } else {
        showMessage(recordMessage, `Could not load records: ${error.message}`, true);
      }
    }
  }

  async function verifyAdministrator(user) {
    return user?.app_metadata?.role === 'admin';
  }

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    loginButton.disabled = true;
    showMessage(loginMessage, 'Signing in…');
    try {
      const values = Object.fromEntries(new FormData(loginForm));
      const session = await request('/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values)
      });
      accessToken = session.access_token || '';
      if (!accessToken || !(await verifyAdministrator(session.user))) {
        await signOut();
        throw new Error('This account does not have administrator access.');
      }
      document.querySelector('#admin-welcome').textContent = 'Private enquiries and class bookings';
      setView(true);
      showMessage(loginMessage, '');
      await loadRecords();
    } catch (error) {
      showMessage(loginMessage, error.message, true);
    } finally {
      loginButton.disabled = false;
    }
  });

  document.querySelector('#admin-launcher').addEventListener('click', () => {
    dialog.showModal();
    if (!accessToken) document.querySelector('#admin-login-form input[name="email"]').focus();
  });
  document.querySelector('#admin-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  document.querySelector('#admin-signout').addEventListener('click', signOut);
  document.querySelector('#admin-refresh').addEventListener('click', loadRecords);
  document.querySelector('.admin-tabs').addEventListener('click', event => {
    const button = event.target.closest('[data-admin-tab]');
    if (!button) return;
    currentTab = button.dataset.adminTab;
    document.querySelectorAll('[data-admin-tab]').forEach(tab => {
      tab.setAttribute('aria-selected', String(tab === button));
    });
    renderRecords();
  });
})();
