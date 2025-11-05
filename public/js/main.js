// public/js/main.js
async function loadList(q) {
  const url = q ? `/api/recipes?q=${encodeURIComponent(q)}` : '/api/recipes';
  const res = await fetch(url);
  const list = await res.json();
  const container = document.getElementById('list');
  container.innerHTML = '';
  if (list.length === 0) {
    container.innerHTML = '<p>No recipes found</p>';
    return;
  }
  for (const r of list) {
    const div = document.createElement('div');
    div.className = 'recipe';
    div.innerHTML = `<h3>${r.title}</h3>
      <p class="small">By ${r.author || 'unknown'} • ${r.cook_time_minutes || ''} mins • ${r.servings || ''} servings</p>
      <a href="/view.html?id=${r.id}">View</a>`;
    container.appendChild(div);
  }
}

document.getElementById('btnSearch').addEventListener('click', () => {
  const q = document.getElementById('search').value.trim();
  loadList(q);
});

document.getElementById('btnLogin').addEventListener('click', () => {
  const email = prompt('email');
  const pw = prompt('password');
  if (!email || !pw) return;
  fetch('/api/auth/login', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ email, password: pw })
  }).then(async r => {
    if (!r.ok) return alert('Login failed');
    const j = await r.json();
    localStorage.setItem('token', j.token);
    alert('Logged in');
  });
});

// initial load
loadList();
