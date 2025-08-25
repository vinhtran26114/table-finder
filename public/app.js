async function scan(payload) {
  const res = await fetch('/api/scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else node.setAttribute(k, v);
  }
  for (const c of children) {
    if (c == null) continue;
    node.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return node;
}

function renderResults(container, data) {
  container.innerHTML = '';
  if (!data.results || data.results.length === 0) {
    container.append(el('div', { class: 'muted' }, 'No matches found.'));
    return;
  }
  for (const f of data.results) {
    const total = f.matches.length;
    const details = el('details', { class: 'file-card', open: false },
      el('summary', {}, `${f.file} `, el('span', { class: 'badge' }, `${total} match${total!==1?'es':''}`)),
      el('pre', {}, f.matches.map(m => {
        const parts = [];
        if (m.tag) parts.push(m.tag);
        if (m.alias) parts.push(`alias:${m.alias}`);
        const prefix = parts.length ? `[${parts.join(' | ')}] ` : '';
        return `${String(m.lineNum).padStart(5, ' ')}: ${prefix}${m.line}`;
      }).join('\n'))
    );
    container.append(details);
  }
}

function setStatus(msg) {
  const s = document.getElementById('status');
  s.textContent = msg || '';
}

function init() {
  const form = document.getElementById('scan-form');
  const folder = document.getElementById('folder');
  const table = document.getElementById('table');
  const xml = document.getElementById('xml');
  const dtsx = document.getElementById('dtsx');
  const exportMd = document.getElementById('export-md');
  const mdPath = document.getElementById('md-path');
  const results = document.getElementById('results');

  exportMd.addEventListener('change', () => {
    mdPath.disabled = !exportMd.checked;
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setStatus('Scanning...');
    results.innerHTML = '';
    try {
      const payload = {
        folder: folder.value.trim(),
        table: table.value.trim(),
        xml: xml.checked,
        dtsx: dtsx.checked,
        mdPath: exportMd.checked ? (mdPath.value.trim() || 'output/usage-report.md') : null,
      };
      const data = await scan(payload);
      renderResults(results, data);
      const extra = data.mdPath ? ` · Markdown saved: ${data.mdPath}` : '';
      setStatus(`Found ${data.results.reduce((a,r)=>a+r.matches.length,0)} matches in ${data.results.length} files${extra}`);
    } catch (err) {
      console.error(err);
      setStatus(`Error: ${err.message || err}`);
    }
  });
}

init();

