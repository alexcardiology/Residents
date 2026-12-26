// v3.1.0 — Curriculum PDF with a clickable "Fast access" first page.
// PDF viewers cannot reliably fold content inside a page, so every year has its
// own copy of the contents page with that year unfolded. Clicking a year jumps
// to its copy, which looks like the year opening in place and works in every
// viewer (Chrome, Edge, Acrobat, iPhone). Chapters link to their own page.
const VENDOR = new URL('./vendor/', import.meta.url);
const PAGE = { w: 210, h: 297, x: 12, top: 12, bottom: 16 };
const WIDTH = PAGE.w - PAGE.x * 2;
const FAST_ACCESS_PAGE = 1;
const COLOR = { ink: [8, 28, 53], text: [20, 32, 51], muted: [100, 116, 139], blue: [22, 112, 210], teal: [13, 73, 99], line: [184, 197, 210], open: [234, 242, 251], row: [247, 249, 252] };

export const yearLabel = (c) => `Year ${c.year_from}${Number(c.year_to) > Number(c.year_from) ? `–${c.year_to}` : ''}`;
export function groupByYear(chapters) {
  const groups = new Map();
  for (const c of chapters) {
    const label = yearLabel(c);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(c);
  }
  return [...groups].map(([label, items]) => ({ label, items }));
}
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/* ---------- library and fonts, loaded only when a PDF is exported ---------- */
const scripts = new Map();
function loadScript(name) {
  if (!scripts.has(name)) {
    scripts.set(name, new Promise((resolve, reject) => {
      const el = Object.assign(document.createElement('script'), { src: new URL(name, VENDOR).href, onload: resolve });
      el.onerror = () => { scripts.delete(name); el.remove(); reject(new Error('The PDF tools could not be loaded. Check the connection and try again.')); };
      document.head.append(el);
    }));
  }
  return scripts.get(name);
}
async function addFont(doc, file, family, style) {
  const res = await fetch(new URL(file, VENDOR));
  if (!res.ok) throw new Error('The PDF font could not be loaded. Check the connection and try again.');
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  doc.addFileToVFS(file, binary);
  doc.addFont(file, family, style);
}
async function createDoc(allText) {
  await loadScript('jspdf-4.2.1.umd.min.js');
  await loadScript('jspdf-autotable-5.0.9.min.js');
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  await Promise.all([addFont(doc, 'LiberationSans-Regular.ttf', 'Main', 'normal'), addFont(doc, 'LiberationSans-Bold.ttf', 'Main', 'bold')]);
  doc.setFont('Main', 'normal');
  const glyph = doc.getFont().metadata;
  const covered = (text) => [...String(text)].every((ch) => ch < ' ' || glyph.characterToGlyph(ch.codePointAt(0)) > 0);
  // Arabic and rare symbols are missing from the main font.
  if (!covered(allText)) await addFont(doc, 'DejaVuSans.ttf', 'Wide', 'normal');
  const fontFor = (text, style = 'normal') => (covered(text) ? ['Main', style] : ['Wide', 'normal']);
  return { doc, fontFor };
}

/* ---------- PDF ---------- */
// `minimums`: [{ year, name, notes, values: { mode: number } }]; `modes`: [[mode, label]].
export async function buildCurriculumPdf(chapters, { person = '', minimums = [], modes = [], generated = new Date() } = {}) {
  const { doc, fontFor } = await createDoc(JSON.stringify([chapters, minimums]) + person);
  const groups = groupByYear(chapters).map((g) => ({ ...g, count: plural(g.items.length, 'chapter') }));
  // Minimums are their own entry on the contents page, with one page per year.
  const minimumYears = [...new Set(minimums.map((m) => m.year))].sort((a, b) => a - b).map((year) => {
    const rows = minimums.filter((m) => m.year === year);
    const set = rows.filter((m) => modes.some(([k]) => m.values[k] > 0));
    return { title: `Year ${year}`, set, none: rows.filter((m) => !set.includes(m)).map((m) => m.name) };
  });
  const minimumsGroup = minimumYears.length ? { label: 'Minimum requirements', items: minimumYears, count: plural(minimumYears.length, 'year') } : null;
  if (minimumsGroup) groups.push(minimumsGroup);
  const text = (value, x, y, { size = 9, style = 'normal', color = COLOR.text, align = 'left' } = {}) => {
    doc.setFont(...fontFor(value, style)); doc.setFontSize(size); doc.setTextColor(...color);
    doc.text(value, x, y, { align });
  };
  const wrap = (value, width, size, style = 'normal') => {
    doc.setFont(...fontFor(value, style)); doc.setFontSize(size);
    return doc.splitTextToSize(value, width);
  };

  // Page 1 has every year closed; then one copy per year with that year open.
  // With a single year there is nothing to choose, so page 1 shows it open.
  const contents = groups.length === 1 ? [0] : [-1, ...groups.keys()];
  const pageOfOpenYear = (g) => FAST_ACCESS_PAGE + contents.indexOf(g);
  for (let i = 1; i < contents.length; i++) doc.addPage();

  const firstPage = new Map();
  const table = (head, body, columnStyles, y) => {
    doc.autoTable({
      startY: y, head: [head], body, theme: 'grid', rowPageBreak: 'avoid', columnStyles,
      margin: { left: PAGE.x, right: PAGE.x, top: PAGE.top + 8, bottom: PAGE.bottom },
      styles: { font: 'Main', fontSize: 8.5, cellPadding: 1.8, textColor: COLOR.text, lineColor: COLOR.line, lineWidth: 0.2, overflow: 'linebreak' },
      headStyles: { fillColor: COLOR.teal, textColor: 255, fontStyle: 'bold', fontSize: 7.5, halign: 'center' },
      didParseCell: ({ cell, section }) => { if (section === 'body') [cell.styles.font, cell.styles.fontStyle] = fontFor(cell.raw, cell.styles.fontStyle); },
      // jsPDF joins Arabic letters only when it gets one line at a time, so draw those cells here.
      willDrawCell: ({ cell }) => { if (cell.styles.font === 'Wide') { cell.wideLines = cell.text; cell.text = []; } },
      didDrawCell: ({ cell }) => {
        const lineHeight = cell.styles.fontSize * 0.3528 * 1.15;
        cell.wideLines?.forEach((line, n) => text(line, cell.x + 1.8, cell.y + 1.8 + lineHeight * (n + 0.8), { size: cell.styles.fontSize }));
      },
    });
    return doc.lastAutoTable.finalY;
  };
  const heading = (label, y) => {
    // Keep a heading together with the start of its table.
    if (y > PAGE.h - PAGE.bottom - 30) { doc.addPage(); y = PAGE.top + 8; }
    text(label, PAGE.x, y + 4, { size: 11, style: 'bold', color: COLOR.ink });
    return y + 6.5;
  };
  const drawMinimums = (item) => {
    let y = PAGE.top + 12;
    text('MINIMUM REQUIREMENTS', PAGE.x, y, { size: 8, style: 'bold', color: COLOR.blue });
    text(`${plural(item.set.length, 'intervention')} with a minimum`, PAGE.w - PAGE.x, y, { size: 9, style: 'bold', color: COLOR.muted, align: 'right' });
    y += 7;
    text(`${item.title} minimum requirements`, PAGE.x, y, { size: 17, style: 'bold', color: COLOR.ink });
    y += 6;
    for (const line of wrap('Minimum number of verified E-logbook cases to reach in this year before advancing. Each category is counted separately.', WIDTH, 9)) { text(line, PAGE.x, y, { color: COLOR.muted }); y += 4.2; }
    y += 1;
    if (item.set.length) {
      y = table(['Intervention', ...modes.map(([, label]) => label)],
        item.set.map((m) => [[m.name, ...m.notes].join('\n'), ...modes.map(([k]) => (m.values[k] ? String(m.values[k]) : '—'))]),
        { 0: { cellWidth: 74, fontStyle: 'bold' }, ...Object.fromEntries(modes.map((_, n) => [n + 1, { cellWidth: (WIDTH - 74) / modes.length, halign: 'center' }])) }, y);
    } else { text('No minimums are set for this year.', PAGE.x, y + 3, { color: COLOR.muted }); y += 4; }
    if (item.none.length) {
      const lines = wrap(`No minimum this year: ${item.none.join(', ')}.`, WIDTH, 8.5);
      y += 6;
      if (y + lines.length * 4 > PAGE.h - PAGE.bottom) { doc.addPage(); y = PAGE.top + 12; }
      for (const line of lines) { text(line, PAGE.x, y, { size: 8.5, color: COLOR.muted }); y += 4; }
    }
  };
  const drawChapter = (group, c) => {
    let y = PAGE.top + 12;
    text(group.label.toUpperCase(), PAGE.x, y, { size: 8, style: 'bold', color: COLOR.blue });
    text(`${c.knowledge.length} knowledge · ${plural(c.skills.length, 'skill')}`, PAGE.w - PAGE.x, y, { size: 9, style: 'bold', color: COLOR.muted, align: 'right' });
    y += 7;
    for (const line of wrap(c.title, WIDTH, 17, 'bold')) { text(line, PAGE.x, y, { size: 17, style: 'bold', color: COLOR.ink }); y += 7; }
    if (c.description) for (const line of wrap(c.description, WIDTH, 9)) { text(line, PAGE.x, y - 1, { size: 9, color: COLOR.muted }); y += 4.2; }
    y = heading('Knowledge', y);
    if (c.knowledge.length) {
      y = table(['No.', 'Knowledge point', 'Description'], c.knowledge.map((i, n) => [String(n + 1), i.title || '', i.description || '—']),
        { 0: { cellWidth: 12, halign: 'center' }, 1: { cellWidth: 87, fontStyle: 'bold' } }, y);
    } else { text('No active knowledge points.', PAGE.x, y + 3, { color: COLOR.muted }); y += 4; }
    y = heading('Skills', y + 5);
    if (c.skills.length) {
      table(['No.', 'Skill', 'Description', 'Expected level'], c.skills.map((i, n) => [String(n + 1), i.title || '', i.description || '—', `Level ${i.expected_level || '—'}`]),
        { 0: { cellWidth: 12, halign: 'center' }, 1: { cellWidth: 78, fontStyle: 'bold' }, 3: { cellWidth: 24, halign: 'center' } }, y);
    } else text('No active skills.', PAGE.x, y + 3, { color: COLOR.muted });
  };
  groups.forEach((group, g) => group.items.forEach((c) => {
    doc.addPage();
    const start = doc.getNumberOfPages();
    firstPage.set(c, start);
    if (group === minimumsGroup) drawMinimums(c); else drawChapter(group, c);

    // Every page: a way back, and the chapter name on continuation pages.
    for (let p = start; p <= doc.getNumberOfPages(); p++) {
      doc.setPage(p);
      const back = '‹ Fast access';
      text(back, PAGE.x, PAGE.top + 2, { size: 9, style: 'bold', color: COLOR.blue });
      doc.link(PAGE.x - 2, PAGE.top - 4, 34, 9, { pageNumber: pageOfOpenYear(g) });
      if (p > start) text(`${group.label} · ${c.title} (continued)`, PAGE.w - PAGE.x, PAGE.top + 2, { size: 8, color: COLOR.muted, align: 'right' });
    }
  }));

  const total = doc.getNumberOfPages();
  const stamp = `${generated.toLocaleDateString('en-GB', { weekday: 'short' }).toUpperCase()}/${generated.toLocaleDateString('en-GB')}`;
  contents.forEach((open, i) => {
    doc.setPage(FAST_ACCESS_PAGE + i);
    text('Cardiology Training Curriculum', PAGE.x, 21, { size: 20, style: 'bold', color: COLOR.ink });
    text(`${plural(chapters.length, 'selected chapter')}${person ? ` · ${person}` : ''}`, PAGE.x, 27, { color: COLOR.muted });
    text(`Generated ${stamp}`, PAGE.w - PAGE.x, 27, { color: COLOR.muted, align: 'right' });
    doc.setDrawColor(...COLOR.teal); doc.setLineWidth(0.8); doc.line(PAGE.x, 30, PAGE.w - PAGE.x, 30);
    text('Fast access', PAGE.x, 41, { size: 14, style: 'bold', color: COLOR.ink });
    text(groups.length === 1 ? 'Click a chapter to go to its page.' : `Click a year${minimumsGroup ? ' or the minimum requirements' : ''} to open the list, then click a line to go to its page.`, PAGE.x, 46.5, { color: COLOR.muted });

    let y = 51;
    const most = Math.max(...groups.map((x) => x.items.length));
    const yearRow = Math.min(13, (PAGE.h - PAGE.bottom - y) / (groups.length + most));
    const chapterRow = Math.min(10, (PAGE.h - PAGE.bottom - y - groups.length * yearRow) / most);
    const size = (row, max) => Math.min(max, row * 1.6);
    groups.forEach((group, g) => {
      const isOpen = g === open;
      const h = yearRow - Math.min(2, yearRow * 0.15);
      const mid = y + h / 2;
      doc.setFillColor(...(isOpen ? COLOR.teal : COLOR.open));
      doc.roundedRect(PAGE.x, y, WIDTH, h, 1.5, 1.5, 'F');
      const ink = isOpen ? [255, 255, 255] : COLOR.ink;
      doc.setFillColor(...ink);
      if (isOpen) doc.triangle(PAGE.x + 4, mid - 1, PAGE.x + 7.4, mid - 1, PAGE.x + 5.7, mid + 1.5, 'F');
      else doc.triangle(PAGE.x + 4.6, mid - 1.7, PAGE.x + 4.6, mid + 1.7, PAGE.x + 7.1, mid, 'F');
      const fs = size(yearRow, 12);
      text(group.label, PAGE.x + 11, mid + fs * 0.12, { size: fs, style: 'bold', color: ink });
      text(group.count, PAGE.w - PAGE.x - 4, mid + fs * 0.1, { size: Math.min(9, fs), color: ink, align: 'right' });
      // Clicking the open year closes it again.
      if (groups.length > 1) doc.link(PAGE.x, y, WIDTH, h, { pageNumber: isOpen ? FAST_ACCESS_PAGE : pageOfOpenYear(g) });
      y += yearRow;
      if (!isOpen) return;
      group.items.forEach((c, n) => {
        const base = y + chapterRow / 2 + 0.6;
        const cs = size(chapterRow, 10.5);
        text(`${n + 1}.`, PAGE.x + 15, base, { size: cs, color: COLOR.muted, align: 'right' });
        const [first, ...rest] = wrap(c.title, WIDTH - 45, cs);
        text(rest.length ? `${first}…` : first, PAGE.x + 18, base, { size: cs, color: COLOR.blue });
        text(`Page ${firstPage.get(c)}`, PAGE.w - PAGE.x - 4, base, { size: Math.min(9, cs), color: COLOR.muted, align: 'right' });
        doc.setDrawColor(...COLOR.line); doc.setLineWidth(0.15);
        doc.line(PAGE.x + 11, y + chapterRow - 1, PAGE.w - PAGE.x, y + chapterRow - 1);
        doc.link(PAGE.x + 8, y - 0.5, WIDTH - 8, chapterRow, { pageNumber: firstPage.get(c) });
        y += chapterRow;
      });
      y += 1;
    });
  });
  for (let p = 1; p <= total; p++) {
    doc.setPage(p);
    text('Training & Assessment Portal', PAGE.x, PAGE.h - 8, { size: 8, color: COLOR.muted });
    text(`Page ${p} of ${total}`, PAGE.w - PAGE.x, PAGE.h - 8, { size: 8, color: COLOR.muted, align: 'right' });
  }

  // The same tree in the viewer's bookmarks panel, with years closed at first.
  const outline = doc.outline;
  outline.makeString = (value) => `<FEFF${[...Array(value.length).keys()].map((i) => value.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`;
  const writeLine = outline.line;
  let rootDone = false;
  outline.line = function line(value) {
    if (value.startsWith('/Count ')) {
      value = rootDone ? value.replace('/Count ', '/Count -') : `/Count ${groups.length + 1}`;
      rootDone = true;
    }
    return writeLine.call(this, value);
  };
  outline.add(null, 'Fast access', { pageNumber: FAST_ACCESS_PAGE });
  groups.forEach((group, g) => {
    const year = outline.add(null, group.label, { pageNumber: pageOfOpenYear(g) });
    group.items.forEach((c) => outline.add(year, c.title, { pageNumber: firstPage.get(c) }));
  });
  doc.setProperties({ title: 'Cardiology Training Curriculum' });
  doc.setPage(1);
  return doc.output('blob');
}
