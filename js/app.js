const API_BASE = 'https://secure-note-app-backend.onrender.com/api';

let state = {
  token: localStorage.getItem('token') || null,
  user: JSON.parse(localStorage.getItem('user') || 'null'),
  notesPage: 1,
  postsPage: 1,
  usersPage: 1,
  allNotesPage: 1,
};

function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth && state.token) headers.Authorization = `Bearer ${state.token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.message || `Request failed (${res.status})`);
  return json;
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
document.getElementById('login-btn').addEventListener('click', async () => {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const msg = document.getElementById('login-msg');
  try {
    const { data } = await api('/auth/login', { method: 'POST', body: { email, password }, auth: false });
    saveSession(data.token, data.user);
    enterApp();
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'msg error';
  }
});

document.getElementById('reg-btn').addEventListener('click', async () => {
  const name = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const interests = document.getElementById('reg-interests').value
    .split(',').map((s) => s.trim()).filter(Boolean);
  const msg = document.getElementById('reg-msg');
  try {
    const { data } = await api('/auth/register', { method: 'POST', body: { name, email, password, interests }, auth: false });
    saveSession(data.token, data.user);
    enterApp();
  } catch (err) {
    msg.textContent = err.message;
    msg.className = 'msg error';
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  clearSession();
  location.reload();
});

function enterApp() {
  document.getElementById('auth-section').classList.add('hidden');
  document.getElementById('app-section').classList.remove('hidden');
  document.getElementById('whoami').textContent = `${state.user.name} (${state.user.role})`;
  document.querySelectorAll('.admin-only').forEach((el) => {
    el.classList.toggle('hidden', state.user.role !== 'admin');
  });
  loadNotes();
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.add('hidden'));
    document.getElementById(`tab-${tab}`).classList.remove('hidden');

    if (tab === 'notes') loadNotes();
    if (tab === 'posts') loadPosts();
    if (tab === 'admin-users') loadUsers();
    if (tab === 'admin-notes') loadAllNotes();
  });
});

function paginationControls(container, meta, onPage) {
  container.innerHTML = '';
  const prev = document.createElement('button');
  prev.textContent = 'Prev';
  prev.disabled = !meta.hasPrevPage;
  prev.onclick = () => onPage(meta.page - 1);

  const info = document.createElement('span');
  info.textContent = `Page ${meta.page} of ${meta.totalPages} (${meta.total} total)`;

  const next = document.createElement('button');
  next.textContent = 'Next';
  next.disabled = !meta.hasNextPage;
  next.onclick = () => onPage(meta.page + 1);

  container.append(prev, info, next);
}

// ---------------------------------------------------------------------------
// Notes (own)
// ---------------------------------------------------------------------------
document.getElementById('note-create-btn').addEventListener('click', async () => {
  const title = document.getElementById('note-title').value.trim();
  const content = document.getElementById('note-content').value.trim();
  if (!title || !content) return;
  await api('/notes', { method: 'POST', body: { title, content } });
  document.getElementById('note-title').value = '';
  document.getElementById('note-content').value = '';
  loadNotes(1);
});

async function loadNotes(page = state.notesPage) {
  state.notesPage = page;
  const { data, meta } = await api(`/notes?page=${page}&limit=5`);
  const list = document.getElementById('notes-list');
  list.innerHTML = '';
  data.notes.forEach((n) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h4>${escapeHtml(n.title)}</h4>
      <p>${escapeHtml(n.content)}</p>
      <div class="meta">Updated ${new Date(n.updatedAt).toLocaleString()}</div>
      <div class="actions">
        <button class="edit-btn">Edit</button>
        <button class="delete-btn">Delete</button>
      </div>`;
    card.querySelector('.edit-btn').onclick = async () => {
      const title = prompt('New title', n.title);
      const content = prompt('New content', n.content);
      if (title === null || content === null) return;
      await api(`/notes/${n._id}`, { method: 'PUT', body: { title, content } });
      loadNotes(state.notesPage);
    };
    card.querySelector('.delete-btn').onclick = async () => {
      if (!confirm('Delete this note?')) return;
      await api(`/notes/${n._id}`, { method: 'DELETE' });
      loadNotes(state.notesPage);
    };
    list.appendChild(card);
  });
  paginationControls(document.getElementById('notes-pagination'), meta, loadNotes);
}

// ---------------------------------------------------------------------------
// Posts (public)
// ---------------------------------------------------------------------------
document.getElementById('post-create-btn').addEventListener('click', async () => {
  const title = document.getElementById('post-title').value.trim();
  const content = document.getElementById('post-content').value.trim();
  if (!title || !content) return;
  await api('/posts', { method: 'POST', body: { title, content } });
  document.getElementById('post-title').value = '';
  document.getElementById('post-content').value = '';
  loadPosts(1);
});

async function loadPosts(page = state.postsPage) {
  state.postsPage = page;
  const { data, meta } = await api(`/posts?page=${page}&limit=5`);
  const list = document.getElementById('posts-list');
  list.innerHTML = '';
  data.posts.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h4>${escapeHtml(p.title)}</h4>
      <p>${escapeHtml(p.content)}</p>
      <div class="meta">By ${p.author ? escapeHtml(p.author.name) : 'unknown'} (id: ${p.author ? p.author._id : ''})</div>`;
    list.appendChild(card);
  });
  paginationControls(document.getElementById('posts-pagination'), meta, loadPosts);
}

document.getElementById('posts-by-user-btn').addEventListener('click', async () => {
  const userId = document.getElementById('posts-userid').value.trim();
  const result = document.getElementById('user-posts-result');
  if (!userId) return;
  try {
    const { data } = await api(`/users/${userId}/posts`);
    result.innerHTML = `<h4>${escapeHtml(data.name)}'s posts (${data.posts.length})</h4>` +
      data.posts.map((p) => `<div class="card"><h4>${escapeHtml(p.title)}</h4><p>${escapeHtml(p.content)}</p></div>`).join('');
  } catch (err) {
    result.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
  }
});

// ---------------------------------------------------------------------------
// Admin: users
// ---------------------------------------------------------------------------
document.getElementById('au-create-btn').addEventListener('click', async () => {
  const name = document.getElementById('au-name').value.trim();
  const email = document.getElementById('au-email').value.trim();
  const password = document.getElementById('au-password').value;
  const role = document.getElementById('au-role').value;
  const interests = document.getElementById('au-interests').value
    .split(',').map((s) => s.trim()).filter(Boolean);
  if (!name || !email || !password) return;
  await api('/users', { method: 'POST', body: { name, email, password, role, interests } });
  ['au-name', 'au-email', 'au-password', 'au-interests'].forEach((id) => (document.getElementById(id).value = ''));
  loadUsers(1);
});

async function loadUsers(page = state.usersPage) {
  state.usersPage = page;
  const { data, meta } = await api(`/users?page=${page}&limit=5`);
  const list = document.getElementById('users-list');
  list.innerHTML = '';
  data.users.forEach((u) => {
    const isSelf = u.id === state.user.id;
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h4>${escapeHtml(u.name)} <small>(${u.role})</small>${isSelf ? ' <small>(you)</small>' : ''}</h4>
      <div class="meta">${escapeHtml(u.email)} — id: ${u.id}</div>
      <div class="meta">Interests: ${(u.interests || []).map(escapeHtml).join(', ') || '—'}</div>
      <div class="actions">
        <button class="edit-btn" ${isSelf ? 'disabled title="You cannot change your own role"' : ''}>Toggle Role</button>
        <button class="delete-btn" ${isSelf ? 'disabled title="You cannot delete your own account"' : ''}>Delete</button>
      </div>`;
    // isSelf buttons are disabled above, but the backend enforces this too
    // (see updateUser/deleteUser guards), so this is UX-only, not the real guard.
    card.querySelector('.edit-btn').onclick = async () => {
      if (isSelf) return;
      const newRole = u.role === 'admin' ? 'user' : 'admin';
      await api(`/users/${u.id}`, { method: 'PUT', body: { role: newRole } });
      loadUsers(state.usersPage);
    };
    card.querySelector('.delete-btn').onclick = async () => {
      if (isSelf) return;
      if (!confirm(`Delete user ${u.email}?`)) return;
      try {
        await api(`/users/${u.id}`, { method: 'DELETE' });
        loadUsers(state.usersPage);
      } catch (err) {
        alert(err.message);
      }
    };
    list.appendChild(card);
  });
  paginationControls(document.getElementById('users-pagination'), meta, loadUsers);
}

// ---------------------------------------------------------------------------
// Admin: all notes
// ---------------------------------------------------------------------------
async function loadAllNotes(page = state.allNotesPage) {
  state.allNotesPage = page;
  const { data, meta } = await api(`/notes/all?page=${page}&limit=5`);
  const list = document.getElementById('all-notes-list');
  list.innerHTML = '';
  data.notes.forEach((n) => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <h4>${escapeHtml(n.title)}</h4>
      <p>${escapeHtml(n.content)}</p>
      <div class="meta">Owner: ${n.owner ? escapeHtml(n.owner.name) : n.owner}</div>`;
    list.appendChild(card);
  });
  paginationControls(document.getElementById('all-notes-pagination'), meta, loadAllNotes);
}

// ---------------------------------------------------------------------------
// Admin: users grouped by interest (aggregation Scenario 1)
// ---------------------------------------------------------------------------
document.getElementById('load-interests-btn').addEventListener('click', async () => {
  const { data } = await api('/users/grouped-by-interests');
  const container = document.getElementById('interests-result');
  container.innerHTML = data.groups.map((g) => `
    <div class="card">
      <h4>${escapeHtml(g.interest)} (${g.userCount})</h4>
      <ul>${g.users.map((u) => `<li>${escapeHtml(u.name)} — ${escapeHtml(u.email)}</li>`).join('')}</ul>
    </div>`).join('') || '<p>No users with interests yet.</p>';
});

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

// ---------------------------------------------------------------------------
// Bootstrap
// ---------------------------------------------------------------------------
if (state.token && state.user) enterApp();
