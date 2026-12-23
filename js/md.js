// Küçük güvenli markdown: **kalın**, - liste, | tablo |. Önce HTML kaçışı yapılır.
import { esc } from './util.js';

const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((#\/dersler\/[\w-]+)\)/g, '<a class="lsn" href="$2">$1</a>');

export function md(src) {
  const lines = String(src || '').replace(/\r/g, '').split('\n');
  let out = '', i = 0;
  while (i < lines.length) {
    const l = lines[i].trim();
    if (!l) { i++; continue; }
    if (l.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++].trim());
      const cells = r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim());
      const body = rows.filter(r => !/^\|?[\s:|-]+\|?$/.test(r));
      const hasHead = rows.length > 1 && /^\|?[\s:|-]+\|?$/.test(rows[1]);
      const head = hasHead ? cells(body[0]) : [];
      // Dar ekranda satırlar kart olur (td data-th = sütun başlığı)
      out += `<div class="tbl${hasHead && head.length > 2 ? ' cardify' : ''}"><table>` + body.map((r, k) =>
        '<tr>' + cells(r).map((c, j) => (hasHead && k === 0 ? `<th>${inline(c)}</th>` : `<td data-th="${esc(head[j] || '')}">${inline(c)}</td>`)).join('') + '</tr>').join('') + '</table></div>';
      continue;
    }
    if (/^[-*] /.test(l)) {
      out += '<ul>';
      while (i < lines.length && /^[-*] /.test(lines[i].trim())) out += '<li>' + inline(lines[i++].trim().slice(2)) + '</li>';
      out += '</ul>';
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^([-*] |\|)/.test(lines[i].trim())) para.push(lines[i++].trim());
    out += '<p>' + para.map(inline).join('<br>') + '</p>';
  }
  return out;
}
