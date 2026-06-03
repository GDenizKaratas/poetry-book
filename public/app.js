'use strict';

const CONTACT_EMAIL = 'karatas.gun@gmail.com';
const STORAGE_KEY   = 'siir_feedback';

let poems   = [];
let current = 0;   // 0..poems.length-1 = şiir, poems.length = kapanış

// ── LocalStorage ───────────────────────────────────────────────────────────

function allFeedback() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
  catch { return {}; }
}

function poemFeedback(id) {
  return allFeedback()[id] || { photo: false, text: false, note: '' };
}

function savePoemFeedback(id, patch) {
  const all = allFeedback();
  all[id] = { ...poemFeedback(id), ...patch };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
}

// ── Footnote heuristic ─────────────────────────────────────────────────────
const MONTHS = /ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık/i;
function looksLikeFootnote(t) {
  return /günce/i.test(t) || MONTHS.test(t) || /\b\d{4}\b/.test(t);
}

// ── Nav state ─────────────────────────────────────────────────────────────

function setNav(prevOff, nextOff, label) {
  ['prev-btn', 'prev-btn-f'].forEach(id => {
    document.getElementById(id).disabled = prevOff;
  });
  ['next-btn', 'next-btn-f'].forEach(id => {
    document.getElementById(id).disabled = nextOff;
  });
  ['page-indicator', 'page-indicator-f'].forEach(id => {
    document.getElementById(id).textContent = label;
  });
}

// ── Render poem ────────────────────────────────────────────────────────────

function render(index) {
  const poem = poems[index];
  const fb   = poemFeedback(poem.id);
  const last = index === poems.length - 1;

  document.getElementById('poem-img').src           = poem.image;
  document.getElementById('poem-img').alt           = poem.title;
  document.getElementById('poem-title').textContent = poem.title;

  const bodyEl = document.getElementById('poem-body');
  bodyEl.innerHTML = '';
  let lastNonEmpty = -1;
  for (let i = poem.body.length - 1; i >= 0; i--) {
    if (poem.body[i]) { lastNonEmpty = i; break; }
  }
  poem.body.forEach((para, i) => {
    if (!para) return;
    const p = document.createElement('p');
    if (i === lastNonEmpty && looksLikeFootnote(para)) p.className = 'footnote';
    p.innerHTML = para.replace(/\n/g, '<br>');
    bodyEl.appendChild(p);
  });

  document.getElementById('btn-photo').classList.toggle('active', fb.photo);
  document.getElementById('btn-text').classList.toggle('active', fb.text);
  document.getElementById('feedback-note').value = fb.note || '';

  // "Sıradaki" button — son şiirde farklı görünüm
  const nextPoemBtn = document.getElementById('next-poem-btn');
  if (last) {
    nextPoemBtn.textContent = 'Yorumları Gönder →';
    nextPoemBtn.classList.add('is-last');
  } else {
    nextPoemBtn.textContent = 'Sıradaki →';
    nextPoemBtn.classList.remove('is-last');
  }

  setNav(index === 0, false, `${index + 1} / ${poems.length}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Finale ─────────────────────────────────────────────────────────────────

function buildExportText() {
  const all     = allFeedback();
  const flagged = poems.filter(p => {
    const f = all[p.id];
    return f && (f.photo || f.text || (f.note && f.note.trim()));
  });

  if (!flagged.length) {
    return 'Şiir Kitabı — İnceleme Notları\n' + '─'.repeat(32) + '\n\nHiç işaret eklenmedi.';
  }

  const lines = ['Şiir Kitabı — İnceleme Notları', '─'.repeat(32), ''];
  flagged.forEach(p => {
    const f = all[p.id];
    lines.push(`${p.id}. ${p.title}`);
    if (f.photo) lines.push('  ✗ Fotoğrafı beğenmedim');
    if (f.text)  lines.push('  ✗ Şiiri beğenmedim');
    if (f.note && f.note.trim()) lines.push(`  Not: ${f.note.trim()}`);
    lines.push('');
  });
  return lines.join('\n');
}

function populateFinale() {
  const all     = allFeedback();
  const flagged = poems.filter(p => {
    const f = all[p.id];
    return f && (f.photo || f.text || (f.note && f.note.trim()));
  });

  const listEl = document.getElementById('fin-list');
  listEl.innerHTML = '';

  if (!flagged.length) {
    listEl.innerHTML = '<p class="fin-empty">Hiç işaret eklenmedi.</p>';
    return;
  }

  flagged.forEach(p => {
    const f   = all[p.id];
    const div = document.createElement('div');
    div.className = 'fin-poem';
    let html = `
      <div class="fin-poem-header">
        <span class="fin-num">${p.id}.</span>
        <span class="fin-title">${p.title}</span>
      </div>
      <ul class="fin-flags">`;
    if (f.photo) html += '<li>Fotoğrafı beğenmedim</li>';
    if (f.text)  html += '<li>Şiiri beğenmedim</li>';
    if (f.note && f.note.trim()) html += `<li class="fin-note">${f.note.trim()}</li>`;
    html += '</ul>';
    div.innerHTML = html;
    listEl.appendChild(div);
  });
}

function showFinale() {
  document.getElementById('spread').classList.add('hidden');
  document.getElementById('finale').classList.remove('hidden');
  populateFinale();
  setNav(false, true, '—');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function hideFinale() {
  document.getElementById('finale').classList.add('hidden');
  document.getElementById('spread').classList.remove('hidden');
}

// ── Navigation ─────────────────────────────────────────────────────────────

function go(delta) {
  const next = current + delta;
  if (next < 0 || next > poems.length) return;
  current = next;
  if (current === poems.length) {
    showFinale();
  } else {
    hideFinale();
    render(current);
  }
}

// ── Bootstrap ─────────────────────────────────────────────────────────────

fetch('manifest.json')
  .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
  .then(data => {
    poems = data.poems;
    render(0);

    // Keyboard navigation
    document.addEventListener('keydown', e => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') go(+1);
      if (e.key === 'ArrowLeft'  || e.key === 'ArrowUp')   go(-1);
    });

    // Nav buttons (header + footer)
    ['prev-btn', 'prev-btn-f'].forEach(id =>
      document.getElementById(id).addEventListener('click', () => go(-1))
    );
    ['next-btn', 'next-btn-f'].forEach(id =>
      document.getElementById(id).addEventListener('click', () => go(+1))
    );

    // "Sıradaki / Yorumları Gönder" button
    document.getElementById('next-poem-btn').addEventListener('click', () => go(+1));

    // Feedback toggles
    document.getElementById('btn-photo').addEventListener('click', () => {
      const id   = poems[current].id;
      const next = !poemFeedback(id).photo;
      savePoemFeedback(id, { photo: next });
      document.getElementById('btn-photo').classList.toggle('active', next);
    });
    document.getElementById('btn-text').addEventListener('click', () => {
      const id   = poems[current].id;
      const next = !poemFeedback(id).text;
      savePoemFeedback(id, { text: next });
      document.getElementById('btn-text').classList.toggle('active', next);
    });
    document.getElementById('feedback-note').addEventListener('input', e => {
      savePoemFeedback(poems[current].id, { note: e.target.value });
    });

    // Finale: Kopyala
    document.getElementById('fin-copy-btn').addEventListener('click', () => {
      const btn   = document.getElementById('fin-copy-btn');
      const saved = btn.innerHTML;
      const text  = buildExportText();
      navigator.clipboard.writeText(text).catch(() => {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      });
      btn.textContent = 'Kopyalandı ✓';
      setTimeout(() => { btn.innerHTML = saved; }, 2200);
    });

    // Finale: E-posta
    document.getElementById('fin-email-btn').addEventListener('click', () => {
      const subject = encodeURIComponent('Şiir Kitabı — İnceleme Notları');
      const body    = encodeURIComponent(buildExportText());
      window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
    });
  })
  .catch(err => {
    document.getElementById('spread').innerHTML =
      `<div style="padding:2rem;font-family:monospace;color:#8b1a1a">
        <strong>Hata:</strong> manifest.json yüklenemedi. Önce <code>python3 build.py</code> çalıştırın.
      </div>`;
    console.error(err);
  });
