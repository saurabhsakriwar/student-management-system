/* Student Management System - front end.
   Plain JavaScript, no build step. Talks to the JSON API under /api. */
(function () {
  'use strict';

  var TOKEN_KEY = 'sms.token';
  var USER_KEY = 'sms.user';

  var state = {
    token: sessionStorage.getItem(TOKEN_KEY) || '',
    user: null,
    students: [],
    editingId: null,
  };

  try {
    state.user = JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
  } catch (e) {
    state.user = null;
  }

  var el = {
    loginView: document.getElementById('login-view'),
    appView: document.getElementById('app-view'),
    loginForm: document.getElementById('login-form'),
    loginBtn: document.getElementById('login-btn'),
    loginError: document.getElementById('login-error'),
    email: document.getElementById('login-email'),
    password: document.getElementById('login-password'),
    userChip: document.getElementById('user-chip'),
    logoutBtn: document.getElementById('logout-btn'),
    search: document.getElementById('search'),
    sort: document.getElementById('sort'),
    addBtn: document.getElementById('add-btn'),
    readonlyNote: document.getElementById('readonly-note'),
    tbody: document.getElementById('students-body'),
    emptyState: document.getElementById('empty-state'),
    statTotal: document.getElementById('stat-total'),
    statAvg: document.getElementById('stat-avg'),
    statDepts: document.getElementById('stat-depts'),
    dialog: document.getElementById('student-dialog'),
    dialogTitle: document.getElementById('dialog-title'),
    form: document.getElementById('student-form'),
    dialogError: document.getElementById('dialog-error'),
    saveBtn: document.getElementById('save-btn'),
    cancelBtn: document.getElementById('cancel-btn'),
    toast: document.getElementById('toast'),
  };

  /* ---------------- helpers ---------------- */

  function request(path, options, attempt) {
    options = options || {};
    attempt = attempt || 1;

    var headers = { 'Content-Type': 'application/json' };
    if (state.token) headers.Authorization = 'Bearer ' + state.token;

    return fetch(path, {
      method: options.method || 'GET',
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.status === 401 && state.token) {
          signOut(true);
          throw new Error('Your session expired. Please sign in again.');
        }
        if (!res.ok || data.success === false) {
          throw new Error(data.message || 'Request failed (' + res.status + ')');
        }
        return data;
      });
    }).catch(function (error) {
      // A cold free-tier server can drop the first request; retry network
      // failures twice before giving up.
      var networkError = error && error.name === 'TypeError';
      if (networkError && attempt < 3) {
        return new Promise(function (resolve) { setTimeout(resolve, 1200 * attempt); })
          .then(function () { return request(path, options, attempt + 1); });
      }
      throw error;
    });
  }

  var toastTimer = null;
  function toast(message, isError) {
    el.toast.textContent = message;
    el.toast.className = 'toast' + (isError ? ' error' : '');
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, 3000);
  }

  function showError(node, message) {
    node.textContent = message;
    node.hidden = !message;
  }

  function busy(button, isBusy, label) {
    button.disabled = isBusy;
    if (isBusy) {
      button.dataset.label = button.textContent;
      button.textContent = label || 'Please wait...';
    } else if (button.dataset.label) {
      button.textContent = button.dataset.label;
    }
  }

  function isAdmin() {
    return state.user && state.user.role === 'admin';
  }

  /* ---------------- views ---------------- */

  function showLogin() {
    el.appView.hidden = true;
    el.loginView.hidden = false;
    el.loginError.hidden = true;
    el.password.value = '';
  }

  function showApp() {
    el.loginView.hidden = true;
    el.appView.hidden = false;
    el.userChip.textContent = (state.user ? state.user.name : 'Signed in') +
      (state.user ? ' - ' + state.user.role : '');
    el.addBtn.hidden = !isAdmin();
    el.readonlyNote.hidden = isAdmin();
  }

  function signOut(expired) {
    state.token = '';
    state.user = null;
    state.students = [];
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    showLogin();
    if (expired) toast('Session expired. Please sign in again.', true);
  }

  /* ---------------- data ---------------- */

  function loadStudents() {
    return request('/api/students').then(function (res) {
      state.students = res.data || [];
      render();
    }).catch(function (error) {
      toast(error.message || 'Could not load students.', true);
      throw error;
    });
  }

  function visibleStudents() {
    var query = el.search.value.trim().toLowerCase();
    var list = state.students.filter(function (s) {
      if (!query) return true;
      return [s.name, s.email, s.city, s.department].join(' ').toLowerCase().indexOf(query) !== -1;
    });

    var sort = el.sort.value;
    list.sort(function (a, b) {
      if (sort === 'marks-desc') return b.marks - a.marks;
      if (sort === 'marks-asc') return a.marks - b.marks;
      if (sort === 'name-asc') return String(a.name).localeCompare(String(b.name));
      return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
    });

    return list;
  }

  function cell(text, className, label) {
    var td = document.createElement('td');
    td.textContent = text;
    if (className) td.className = className;
    if (label) td.setAttribute('data-label', label);
    return td;
  }

  function marksCell(marks) {
    var td = document.createElement('td');
    td.className = 'num';
    td.setAttribute('data-label', 'Marks');
    var badge = document.createElement('span');
    var value = Number(marks);
    badge.className = 'marks' + (value >= 85 ? ' high' : value < 40 ? ' low' : '');
    badge.textContent = String(marks);
    td.appendChild(badge);
    return td;
  }

  function render() {
    var list = visibleStudents();

    el.statTotal.textContent = String(state.students.length);

    var total = state.students.reduce(function (sum, s) { return sum + Number(s.marks || 0); }, 0);
    el.statAvg.textContent = state.students.length ? (total / state.students.length).toFixed(1) : '0';

    var depts = {};
    state.students.forEach(function (s) { if (s.department) depts[s.department] = true; });
    el.statDepts.textContent = String(Object.keys(depts).length);

    el.tbody.textContent = '';
    list.forEach(function (student) {
      var tr = document.createElement('tr');

      tr.appendChild(cell(student.name, '', 'Name'));
      tr.appendChild(cell(student.email, 'email', 'Email'));
      tr.appendChild(cell(String(student.age), 'num', 'Age'));
      tr.appendChild(marksCell(student.marks));
      tr.appendChild(cell(student.city, '', 'City'));
      tr.appendChild(cell(student.department, '', 'Department'));

      var actions = document.createElement('td');
      actions.className = 'actions';
      if (isAdmin()) {
        var edit = document.createElement('button');
        edit.type = 'button';
        edit.className = 'icon-btn';
        edit.textContent = 'Edit';
        edit.addEventListener('click', function () { openDialog(student); });

        var remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'icon-btn danger';
        remove.textContent = 'Delete';
        remove.addEventListener('click', function () { removeStudent(student); });

        actions.appendChild(edit);
        actions.appendChild(remove);
      }
      tr.appendChild(actions);

      el.tbody.appendChild(tr);
    });

    el.emptyState.hidden = list.length !== 0;
    el.emptyState.textContent = state.students.length
      ? 'No students match your search.'
      : 'No students yet. Add the first one to get started.';
  }

  /* ---------------- add / edit / delete ---------------- */

  function openDialog(student) {
    state.editingId = student ? student._id : null;
    el.dialogTitle.textContent = student ? 'Edit student' : 'Add student';
    el.saveBtn.textContent = student ? 'Save changes' : 'Add student';
    el.dialogError.hidden = true;

    el.form.elements.name.value = student ? student.name : '';
    el.form.elements.email.value = student ? student.email : '';
    el.form.elements.age.value = student ? student.age : '';
    el.form.elements.marks.value = student ? student.marks : '';
    el.form.elements.city.value = student ? student.city : '';
    el.form.elements.department.value = student ? student.department : '';

    if (typeof el.dialog.showModal === 'function') {
      el.dialog.showModal();
    } else {
      el.dialog.setAttribute('open', 'open');
    }
    el.form.elements.name.focus();
  }

  function closeDialog() {
    state.editingId = null;
    if (typeof el.dialog.close === 'function') {
      el.dialog.close();
    } else {
      el.dialog.removeAttribute('open');
    }
  }

  function readForm() {
    return {
      name: el.form.elements.name.value.trim(),
      email: el.form.elements.email.value.trim(),
      age: Number(el.form.elements.age.value),
      marks: Number(el.form.elements.marks.value),
      city: el.form.elements.city.value.trim(),
      department: el.form.elements.department.value.trim(),
    };
  }

  function saveStudent(event) {
    event.preventDefault();
    var payload = readForm();

    var missing = ['name', 'email', 'city', 'department'].filter(function (key) {
      return !payload[key];
    });
    if (missing.length) {
      showError(el.dialogError, 'Please fill in: ' + missing.join(', ') + '.');
      return;
    }
    if (!el.form.elements.age.value || !el.form.elements.marks.value) {
      showError(el.dialogError, 'Age and marks are required.');
      return;
    }

    var editing = state.editingId;
    busy(el.saveBtn, true, 'Saving...');
    showError(el.dialogError, '');

    var call = editing
      ? request('/api/students/' + editing, { method: 'PUT', body: payload })
      : request('/api/students', { method: 'POST', body: payload });

    call.then(function () {
      closeDialog();
      toast(editing ? 'Student updated.' : 'Student added.');
      return loadStudents();
    }).catch(function (error) {
      showError(el.dialogError, error.message);
    }).then(function () {
      busy(el.saveBtn, false);
      el.saveBtn.textContent = state.editingId ? 'Save changes' : 'Add student';
    });
  }

  function removeStudent(student) {
    if (!window.confirm('Delete ' + student.name + '?')) return;

    request('/api/students/' + student._id, { method: 'DELETE' }).then(function () {
      toast('Student deleted.');
      return loadStudents();
    }).catch(function (error) {
      toast(error.message, true);
    });
  }

  /* ---------------- events ---------------- */

  el.loginForm.addEventListener('submit', function (event) {
    event.preventDefault();
    showError(el.loginError, '');
    busy(el.loginBtn, true, 'Signing in...');

    request('/api/auth/login', {
      method: 'POST',
      body: { email: el.email.value.trim(), password: el.password.value },
    }).then(function (res) {
      state.token = res.data.token;
      state.user = { name: res.data.name, email: res.data.email, role: res.data.role };
      sessionStorage.setItem(TOKEN_KEY, state.token);
      sessionStorage.setItem(USER_KEY, JSON.stringify(state.user));
      showApp();
      return loadStudents();
    }).catch(function (error) {
      showError(el.loginError, error.message);
    }).then(function () {
      busy(el.loginBtn, false);
    });
  });

  el.logoutBtn.addEventListener('click', function () { signOut(false); });
  el.search.addEventListener('input', render);
  el.sort.addEventListener('change', render);
  el.addBtn.addEventListener('click', function () { openDialog(null); });
  el.cancelBtn.addEventListener('click', closeDialog);
  el.form.addEventListener('submit', saveStudent);

  el.dialog.addEventListener('cancel', function (event) {
    event.preventDefault();
    closeDialog();
  });

  /* ---------------- start ---------------- */

  if (state.token && state.user) {
    showApp();
    request('/api/auth/me')
      .then(function () { return loadStudents(); })
      .catch(function (error) {
        // 401 already signed out; anything else is reported by loadStudents
        if (error && error.message && error.message.indexOf('session expired') === -1) {
          toast('Could not reach the server. Please refresh.', true);
        }
      });
  } else {
    showLogin();
  }
})();
