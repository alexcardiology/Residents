// v1.0.97 — Curriculum export for external review.
// Adds editable Word (.docx) and Excel (.xlsx) formats to the existing
// "Export curriculum" dialog so the curriculum can be sent to outside
// reviewers, who can edit it and write comments next to every item.
// Layered on assets/app.js. The PDF option downloads a real PDF with a clickable
// contents page (curriculum-pdf-v310.js) instead of app.js's print window.
import { sb } from './supabase.js';
import { buildCurriculumPdf, groupByYear } from './curriculum-pdf-v310.js?v=3.1.1';

const FORM_ID = 'curriculumExportForm';

/* ---------- small helpers ---------- */
const enc = new TextEncoder();
const xml = (value) => String(value ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const years = (c) => `Year ${c.year_from}${Number(c.year_to) > Number(c.year_from) ? `–${c.year_to}` : ''}`;
const today = () => new Date().toISOString().slice(0, 10);
const unwrap = (res) => { if (res?.error) throw res.error; return res?.data || []; };

/* ---------- minimal ZIP writer (stored, no compression) ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(bytes) { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
export function zip(files) {
  const d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  const parts = []; const central = []; let offset = 0;
  for (const [name, content] of files) {
    const nameBytes = enc.encode(name); const data = typeof content === 'string' ? enc.encode(content) : content;
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true); local.setUint16(10, time, true); local.setUint16(12, date, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true); local.setUint16(28, 0, true);
    parts.push(new Uint8Array(local.buffer), nameBytes, data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true); cen.setUint16(12, time, true); cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, data.length, true); cen.setUint32(24, data.length, true);
    cen.setUint16(28, nameBytes.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const cenSize = central.reduce((n, p) => n + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cenSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(end.buffer)]);
}

/* ---------- data ---------- */
async function loadCurriculum(ids, includeHidden) {
  let k = sb.from('knowledge_items').select('*').in('chapter_id', ids).order('sort_order').order('id');
  let s = sb.from('skills').select('*').in('chapter_id', ids).order('sort_order').order('id');
  if (!includeHidden) { k = k.eq('is_active', true); s = s.eq('is_active', true); }
  const [chapters, knowledge, skills] = (await Promise.all([
    sb.from('chapters').select('*').in('id', ids).order('year_from').order('sort_order'), k, s,
  ])).map(unwrap);
  return chapters.map((c) => ({
    ...c,
    knowledge: knowledge.filter((i) => Number(i.chapter_id) === Number(c.id)),
    skills: skills.filter((i) => Number(i.chapter_id) === Number(c.id)),
  }));
}

// What the PDF adds per role: a resident's name and own-year minimums, or every year for Admin.
async function pdfExtras(withAllMinimums) {
  const { data } = await sb.auth.getSession();
  const id = data?.session?.user?.id;
  const me = id ? unwrap(await sb.from('profiles').select('role,display_name,username,residency_year').eq('id', id).maybeSingle()) : {};
  if (me.role !== 'resident') return { minimums: withAllMinimums ? await loadMinimums() : [] };
  const rows = unwrap(await sb.rpc('get_logbook_minimum_progress_v1096', { p_resident_id: null }));
  const minimums = rows.map((r) => ({
    year: Number(me.residency_year), name: r.intervention_name,
    values: Object.fromEntries((r.targets || []).map((t) => [t.participation_mode, Number(t.minimum_required) || 0])),
    notes: (r.targets || []).filter((t) => t.timing_note).map((t) => `${t.participation_label}: ${t.timing_note}`),
  }));
  // Trainees past the numbered years have no minimums.
  const applies = minimums.some((m) => Object.values(m.values).some((n) => n > 0));
  return { person: me.display_name || me.username || 'Resident', minimums: applies ? minimums : [] };
}

const MODES = [['attended', 'Attended'], ['assisted', 'Performed assisted'], ['solo_unguided', 'Performed unassisted'], ['supervised', 'Supervise']];
// Yearly minimum verified-case requirements (Admin only), as one row per intervention per year.
async function loadMinimums() {
  const rows = unwrap(await sb.rpc('owner_get_logbook_requirements_v1083'));
  const map = new Map();
  for (const r of rows) {
    const key = `${r.residency_year}~${r.intervention_name}`;
    if (!map.has(key)) map.set(key, { year: Number(r.residency_year), name: r.intervention_name, sort: Number(r.sort_order) || 0, values: {}, notes: [] });
    const row = map.get(key);
    row.values[r.participation_mode] = Math.max(0, Number(r.minimum_required) || 0);
    if (r.timing_note) row.notes.push(`${r.participation_label || r.participation_mode}: ${r.timing_note}`);
  }
  return [...map.values()].sort((a, b) => a.year - b.year || a.sort - b.sort || a.name.localeCompare(b.name));
}
const MIN_INSTRUCTIONS = [
  'Yearly minimums: the number of verified E-logbook cases a resident must reach in each year, in four separate categories. 0 means no minimum.',
  'For minimums, write the numbers you suggest (for example "Attended 10, Unassisted 5") and any comments.',
];

const INSTRUCTIONS = [
  'This is the current cardiology residency training curriculum, exported for external review.',
  'Please do not change the Ref column; it links each row back to the portal.',
  'For each item, choose a decision (Keep, Edit, Remove), write any suggested wording or level, and add your comments.',
  'To propose a new item, add a row at the end of its chapter, leave Ref empty and write "Add" as the decision.',
  'Skill expected levels: 1 Observer · 2 Direct supervision · 3 Limited supervision · 4 Independent · 5 Expert / supervisor.',
];

/* ---------- Excel (.xlsx) ---------- */
function colName(i) { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function sheetXml(rows, { widths = [], header = true, validation = null } = {}) {
  const cols = widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>` : '';
  const body = rows.map((row, r) => `<row r="${r + 1}">${row.map((v, c) => {
    const ref = `${colName(c)}${r + 1}`; const style = header && r === 0 ? 1 : 2;
    if (typeof v === 'number') return `<c r="${ref}" s="${style}"><v>${v}</v></c>`;
    return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const freeze = header ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '';
  const filter = header && rows.length > 1 ? `<autoFilter ref="A1:${colName(rows[0].length - 1)}${rows.length}"/>` : '';
  const dv = validation ? `<dataValidations count="1"><dataValidation type="list" allowBlank="1" sqref="${validation.range}"><formula1>"${validation.list}"</formula1></dataValidation></dataValidations>` : '';
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${freeze}${cols}<sheetData>${body}</sheetData>${filter}${dv}</worksheet>`;
}
export function buildXlsx(chapters, includeHidden, minimums = null) {
  const head = ['Ref', 'Chapter', 'Years', 'Type', 'No.', 'Title', 'Description', 'Expected level', ...(includeHidden ? ['Status'] : []), 'Reviewer decision', 'Suggested title', 'Suggested description', 'Suggested level', 'Reviewer comments'];
  const rows = [head];
  for (const c of chapters) {
    const add = (kind, item, n) => rows.push([`${kind === 'Skill' ? 'S' : 'K'}${item.id}`, c.title, years(c), kind, n, item.title, item.description || '', kind === 'Skill' ? Number(item.expected_level) || '' : '', ...(includeHidden ? [item.is_active ? 'Active' : 'Hidden'] : []), '', '', '', '', '']);
    c.knowledge.forEach((i, n) => add('Knowledge', i, n + 1));
    c.skills.forEach((i, n) => add('Skill', i, n + 1));
  }
  const decisionCol = colName(head.indexOf('Reviewer decision'));
  const itemsSheet = sheetXml(rows, {
    widths: [9, 28, 11, 11, 6, 40, 60, 10, ...(includeHidden ? [9] : []), 14, 34, 50, 10, 50],
    validation: rows.length > 1 ? { range: `${decisionCol}2:${decisionCol}${rows.length + 200}`, list: 'Keep,Edit,Remove,Add' } : null,
  });
  const chapterRows = [['Chapter ref', 'Chapter', 'Years', 'Description', 'Knowledge points', 'Skills', ...(includeHidden ? ['Status'] : []), 'Reviewer comments']];
  chapters.forEach((c) => chapterRows.push([`C${c.id}`, c.title, years(c), c.description || '', c.knowledge.length, c.skills.length, ...(includeHidden ? [c.is_active ? 'Active' : 'Inactive'] : []), '']));
  const chaptersSheet = sheetXml(chapterRows, { widths: [11, 34, 11, 60, 10, 8, ...(includeHidden ? [9] : []), 50] });
  const intro = [...(chapters.length ? INSTRUCTIONS : []), ...(minimums ? MIN_INSTRUCTIONS : [])];
  const summary = [chapters.length ? `${chapters.length} chapters` : '', minimums ? 'yearly minimum requirements' : ''].filter(Boolean).join(' · ');
  const readme = sheetXml([['Cardiology Training Curriculum — external review'], [`Exported ${today()} · ${summary}`], [''], ...intro.map((t) => [t])], { widths: [120], header: true });
  const sheets = [['How to review', readme]];
  if (chapters.length) sheets.push(['Curriculum items', itemsSheet], ['Chapters', chaptersSheet]);
  if (minimums) {
    const minRows = [['Year', 'Intervention', ...MODES.map(([, l]) => l), 'Timing notes', 'Reviewer decision', 'Suggested minimums', 'Reviewer comments']];
    minimums.forEach((m) => minRows.push([m.year, m.name, ...MODES.map(([k]) => m.values[k] || 0), m.notes.join('; '), '', '', '']));
    sheets.push(['Yearly minimums', sheetXml(minRows, { widths: [7, 30, 11, 12, 13, 11, 30, 14, 30, 50], validation: { range: `H2:H${minRows.length + 50}`, list: 'Keep,Edit,Remove,Add' } })]);
  }
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map(([n], i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${chapters.length && rows.length > 1 ? `<definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'Curriculum items'!$A$1:$${colName(head.length - 1)}$${rows.length}</definedName></definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0D4963"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left style="thin"><color rgb="FFB8C5D2"/></left><right style="thin"><color rgb="FFB8C5D2"/></right><top style="thin"><color rgb="FFB8C5D2"/></top><bottom style="thin"><color rgb="FFB8C5D2"/></bottom></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf fontId="1" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs></styleSheet>'],
    ...sheets.map(([, x], i) => [`xl/worksheets/sheet${i + 1}.xml`, x]),
  ];
  return zip(files);
}

/* ---------- Word (.docx) ---------- */
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml" mc:Ignorable="w15"';
const run = (text, { b = false, color = '', size = 0, i = false } = {}) => `<w:r><w:rPr>${b ? '<w:b/>' : ''}${i ? '<w:i/>' : ''}${color ? `<w:color w:val="${color}"/>` : ''}${size ? `<w:sz w:val="${size}"/>` : ''}</w:rPr><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`;
const para = (content, { style = '', after = 80, keep = false } = {}) => `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${keep ? '<w:keepNext/>' : ''}<w:spacing w:after="${after}"/></w:pPr>${content}</w:p>`;
const anchor = (c) => `chapter_${c.id}`;
const bookmark = (name, id, content) => `<w:bookmarkStart w:id="${id}" w:name="${name}"/>${content}<w:bookmarkEnd w:id="${id}"/>`;
const link = (name, content) => `<w:hyperlink w:anchor="${name}" w:history="1">${content}</w:hyperlink>`;
const pageBreak = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
// First page: years are headings that Word shows folded; opening one lists its chapters as links.
function fastAccess(chapters, minimums) {
  const foldedYear = (label, n) => `<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:keepNext/><w:spacing w:before="120" w:after="80"/><w15:collapsed/></w:pPr>${run(label, { b: true, size: 26, color: '0D2D50' })}${run(`   ${n} chapter${n === 1 ? '' : 's'}`, { size: 18, color: '64748B' })}</w:p>`;
  return bookmark('fast_access', 1, para(run('Fast access', { b: true, size: 28, color: '081C35' }), { after: 40 }))
    + para(run('Click the arrow beside a year to open its chapters, then Ctrl+click a chapter to go to its page.', { size: 18, color: '64748B' }), { after: 120 })
    + groupByYear(chapters).map((g) => foldedYear(g.label, g.items.length)
      + g.items.map((c, n) => para(run(`      ${n + 1}.  `, { size: 22, color: '64748B' }) + link(anchor(c), run(c.title, { size: 22, color: '1670D2' })), { after: 60 })).join('')).join('')
    + (minimums ? `<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:spacing w:before="120" w:after="80"/></w:pPr>${link('yearly_minimums', run('Yearly minimum requirements', { b: true, size: 26, color: '1670D2' }))}</w:p>` : '');
}
function table(head, rows, widths) {
  const cell = (content, w, headCell) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${headCell ? '<w:shd w:val="clear" w:color="auto" w:fill="0D4963"/>' : ''}</w:tcPr>${String(content ?? '').split('\n').map((line) => para(run(line, headCell ? { b: true, color: 'FFFFFF', size: 18 } : { size: 18 }), { after: 0 })).join('')}</w:tc>`;
  const border = '<w:top w:val="single" w:sz="4" w:color="B8C5D2"/><w:left w:val="single" w:sz="4" w:color="B8C5D2"/><w:bottom w:val="single" w:sz="4" w:color="B8C5D2"/><w:right w:val="single" w:sz="4" w:color="B8C5D2"/><w:insideH w:val="single" w:sz="4" w:color="B8C5D2"/><w:insideV w:val="single" w:sz="4" w:color="B8C5D2"/>';
  return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblLayout w:type="fixed"/><w:tblBorders>${border}</w:tblBorders><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:tblHeader/></w:trPr>${head.map((h, i) => cell(h, widths[i], true)).join('')}</w:tr>${rows.map((r) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map((v, i) => cell(v, widths[i], false)).join('')}</w:tr>`).join('')}</w:tbl>`;
}
export function buildDocx(chapters, includeHidden, minimums = null) {
  const status = (i) => (includeHidden && !i.is_active ? ' [hidden]' : '');
  let body = para(run('Cardiology Training Curriculum', { b: true, size: 40, color: '081C35' }), { after: 60 })
    + para(run(`Draft for external review · exported ${today()} · ${[chapters.length ? `${chapters.length} chapters` : '', minimums ? 'yearly minimum requirements' : ''].filter(Boolean).join(' · ')}`, { color: '64748B', size: 20 }), { after: 200 })
    + (chapters.length ? fastAccess(chapters, minimums) + pageBreak : '')
    + para(run('How to review', { b: true, size: 24, color: '0D2D50' }), { style: 'Heading1', after: 60 })
    + [...(chapters.length ? INSTRUCTIONS : []), ...(minimums ? MIN_INSTRUCTIONS : [])].map((t) => para(run('• ' + t, { size: 20 }), { after: 40 })).join('')
    + para(run('You can also turn on Track Changes (Review → Track Changes) and edit the text directly.', { size: 20, i: true }), { after: 240 })
    + (chapters.length ? pageBreak : '');
  // Landscape A4 usable width ≈ 15398 dxa (16838 − 2 × 720 margins).
  const kW = [900, 6000, 3998, 4500];
  const sW = [900, 5200, 3198, 1300, 4800];
  chapters.forEach((c, idx) => {
    body += para(link('fast_access', run('‹ Fast access', { b: true, size: 18, color: '1670D2' })), { after: 100, keep: true });
    body += para(run(`${years(c)}${includeHidden && !c.is_active ? ' · inactive chapter' : ''}`, { b: true, size: 16, color: '1670D2' }), { after: 20, keep: true });
    body += para(bookmark(anchor(c), idx + 10, run(c.title, { b: true, size: 30, color: '081C35' })), { style: 'Heading1', after: 60, keep: true });
    if (c.description) body += para(run(c.description, { size: 20, color: '475569' }), { after: 80 });
    body += para(run(`Chapter reviewer comments: `, { b: true, size: 20 }), { after: 160 });
    body += para(run(`Knowledge points (${c.knowledge.length})`, { b: true, size: 22, color: '0D2D50' }), { style: 'Heading2', after: 60, keep: true });
    body += c.knowledge.length
      ? table(['Ref', 'Knowledge point', 'Description', 'Reviewer comments / suggested change'], c.knowledge.map((i) => [`K${i.id}`, i.title + status(i), i.description || '', '']), kW)
      : para(run('No knowledge points.', { i: true, size: 20 }));
    body += para('', { after: 120 });
    body += para(run(`Skills (${c.skills.length})`, { b: true, size: 22, color: '0D2D50' }), { style: 'Heading2', after: 60, keep: true });
    body += c.skills.length
      ? table(['Ref', 'Skill', 'Description', 'Expected level', 'Reviewer comments / suggested change'], c.skills.map((i) => [`S${i.id}`, i.title + status(i), i.description || '', i.expected_level ? `Level ${i.expected_level}` : '', '']), sW)
      : para(run('No skills.', { i: true, size: 20 }));
    if (idx < chapters.length - 1) body += pageBreak;
  });
  if (minimums) {
    if (chapters.length) body += pageBreak;
    body += para(bookmark('yearly_minimums', 2, run('Yearly minimum requirements', { b: true, size: 30, color: '081C35' })), { style: 'Heading1', after: 60, keep: true });
    body += para(run('Minimum number of verified E-logbook cases a resident must reach in each year before advancing. The four categories are counted separately.', { size: 20, color: '475569' }), { after: 120 });
    const mW = [3400, 1500, 1700, 1800, 1500, 5498];
    [...new Set(minimums.map((m) => m.year))].forEach((year) => {
      const rows = minimums.filter((m) => m.year === year);
      const set = rows.filter((m) => MODES.some(([k]) => m.values[k] > 0));
      const none = rows.filter((m) => !set.includes(m)).map((m) => m.name);
      body += para(run(`Year ${year}`, { b: true, size: 24, color: '0D2D50' }), { style: 'Heading2', after: 60, keep: true });
      body += set.length
        ? table(['Intervention', ...MODES.map(([, l]) => l), 'Reviewer comments / suggested numbers'], set.map((m) => [m.name + (m.notes.length ? `\n${m.notes.join('; ')}` : ''), ...MODES.map(([k]) => (m.values[k] ? String(m.values[k]) : '—')), '']), mW)
        : para(run('No minimums set for this year.', { i: true, size: 20 }));
      if (none.length) body += para(run(`No minimum this year: ${none.join(', ')}.`, { size: 18, color: '64748B', i: true }), { after: 160 });
      else body += para('', { after: 160 });
    });
  }
  body += para(run('Additional comments / new items to propose:', { b: true, size: 22 }), { after: 400 });
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="20"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style></w:styles>`;
  return zip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['word/document.xml', doc],
    ['word/styles.xml', styles],
  ]);
}

/* ---------- UI ---------- */
function download(blob, name, type) {
  const url = URL.createObjectURL(new Blob([blob], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function injectStyles() {
  if (document.getElementById('curriculumReviewExportStyle')) return;
  const style = document.createElement('style');
  style.id = 'curriculumReviewExportStyle';
  style.textContent = `
    .cre-formats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0}
    .cre-format{display:flex;gap:8px;align-items:flex-start;padding:10px 12px;border:1px solid var(--line,#cbd5e1);border-radius:12px;cursor:pointer}
    .cre-format:has(input:checked){border-color:#1670d2;background:#eef5fd}
    .cre-format span{display:grid;gap:2px}.cre-format small{color:var(--muted,#64748b);font-size:.72rem}
    .cre-options{display:flex;flex-wrap:wrap;gap:14px;margin:4px 0 10px;font-size:.85rem}
    .cre-options label{display:flex!important;flex-direction:row!important;align-items:center;gap:8px;margin:0}
    .cre-options input,.cre-format input{width:auto!important;margin:2px 0 0;flex:none}
    @media (max-width:640px){.cre-formats{grid-template-columns:1fr}}`;
  document.head.appendChild(style);
}

function enhanceForm(form) {
  if (!form || form.dataset.creReady) return;
  form.dataset.creReady = '1';
  injectStyles();
  const owner = /Program curriculum/.test(form.querySelector('.modal-head p')?.textContent || '');
  const eyebrow = form.querySelector('.modal-head .eyebrow');
  if (eyebrow) eyebrow.textContent = 'Curriculum export';
  const intro = form.querySelector(':scope > p');
  if (intro) intro.textContent = 'Choose a format, then pick all chapters or only the ones you need. Word and Excel files are editable, so they can be sent for external review.';
  const box = document.createElement('div');
  box.innerHTML = `<div class="cre-formats" role="radiogroup" aria-label="Export format">
      <label class="cre-format"><input type="radio" name="cre_format" value="pdf" checked><span><b>PDF</b><small>Clickable contents page, read-only</small></span></label>
      <label class="cre-format"><input type="radio" name="cre_format" value="docx"><span><b>Word (.docx)</b><small>Editable, with a reviewer comments column</small></span></label>
      <label class="cre-format"><input type="radio" name="cre_format" value="xlsx"><span><b>Excel (.xlsx)</b><small>One row per item, with decision and comment columns</small></span></label>
    </div>${owner ? '<div class="cre-options cre-word-excel"><label><input type="checkbox" name="cre_minimums" checked> Include yearly minimum requirements</label><label><input type="checkbox" name="cre_hidden"> Include hidden items and inactive chapters (Word and Excel, marked as such)</label></div>' : ''}`;
  (intro || form.querySelector('.curriculum-export-tools'))?.after(...box.childNodes);
  const submit = form.querySelector('.actions button:not([type="button"])');
  const label = () => { const f = form.querySelector('input[name="cre_format"]:checked')?.value; if (submit) submit.textContent = f === 'docx' ? 'Download Word file' : f === 'xlsx' ? 'Download Excel file' : 'Download PDF file'; };
  form.addEventListener('change', (e) => { if (e.target.name === 'cre_format') label(); });
  label();
}

// Admin "Minimum requirements" page: export all years as Word or Excel.
function enhanceMinimumsPage(root = document) {
  const form = root.querySelector?.('#ownerLogbookRequirementsForm') || (root.id === 'ownerLogbookRequirementsForm' ? root : null);
  if (!form || document.querySelector('[data-cre-minimums]')) return;
  const actions = document.querySelector('.inline-actions') || form.parentElement;
  const wrap = document.createElement('span');
  wrap.style.display = 'contents';
  wrap.innerHTML = '<button type="button" class="btn secondary" data-cre-minimums="xlsx">Export all years (Excel)</button><button type="button" class="btn secondary" data-cre-minimums="docx">Export all years (Word)</button>';
  actions.prepend(...wrap.childNodes);
}
document.addEventListener('click', async (event) => {
  const btn = event.target.closest?.('[data-cre-minimums]');
  if (!btn) return;
  event.preventDefault();
  const label = btn.textContent; btn.disabled = true; btn.textContent = 'Preparing…';
  try {
    const minimums = await loadMinimums();
    const stamp = today();
    if (btn.dataset.creMinimums === 'docx') download(buildDocx([], false, minimums), `yearly-minimums-review-${stamp}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    else download(buildXlsx([], false, minimums), `yearly-minimums-review-${stamp}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  } catch (error) {
    console.error('[curriculum-review-export]', error);
    alert('Could not export the minimum requirements: ' + (error?.message || error));
  } finally { btn.disabled = false; btn.textContent = label; }
});

// Rename the old "Export curriculum PDF" buttons now that more formats exist.
function relabelButtons(root = document) {
  root.querySelectorAll?.('[data-export-curriculum]').forEach((btn) => { if (/PDF/.test(btn.textContent)) btn.textContent = 'Export curriculum'; });
}

new MutationObserver((mutations) => {
  for (const m of mutations) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.id === FORM_ID) enhanceForm(n); else enhanceForm(n.querySelector?.(`#${FORM_ID}`));
    relabelButtons(n);
    enhanceMinimumsPage(n);
  }
}).observe(document.documentElement, { childList: true, subtree: true });
relabelButtons();

// Capture phase so this runs before app.js's document-level submit handler.
window.addEventListener('submit', async (event) => {
  const form = event.target;
  if (form?.id !== FORM_ID) return;
  const fd = new FormData(form);
  const format = fd.get('cre_format');
  if (!format) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const ids = fd.getAll('chapter_ids').map(Number).filter(Boolean);
  if (!ids.length) return alert('Choose at least one chapter.');
  const pdf = format === 'pdf';
  const includeHidden = !pdf && fd.get('cre_hidden') === 'on';
  const withMinimums = fd.get('cre_minimums') === 'on';
  const submit = form.querySelector('.actions button:not([type="button"])');
  const before = submit?.textContent;
  if (submit) { submit.disabled = true; submit.textContent = 'Preparing…'; }
  try {
    const [chapters, minimums] = await Promise.all([loadCurriculum(ids, includeHidden), withMinimums && !pdf ? loadMinimums() : null]);
    const stamp = today();
    if (pdf) download(await buildCurriculumPdf(chapters, { ...(await pdfExtras(withMinimums)), modes: MODES }), `curriculum-${stamp}.pdf`, 'application/pdf');
    else if (format === 'docx') download(buildDocx(chapters, includeHidden, minimums), `curriculum-review-${stamp}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    else download(buildXlsx(chapters, includeHidden, minimums), `curriculum-review-${stamp}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    form.closest('dialog')?.close();
  } catch (error) {
    console.error('[curriculum-review-export]', error);
    alert('Could not export the curriculum: ' + (error?.message || error));
  } finally {
    if (submit) { submit.disabled = false; submit.textContent = before; }
  }
}, true);
