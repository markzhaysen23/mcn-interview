/* ===========================================================================
 * FACED pre-fill generator  -  Family Assistance Card in Emergencies and Disasters
 * Overlays household data on the DSWD template (FACED_FORM.pdf, left half = Social Worker's copy).
 * Needs pdf-lib (global PDFLib). Works offline once the files are cached.
 * =========================================================================== */
const FACED_DEFAULTS = {
  region: 'V (Bicol Region)',
  province: 'Camarines Norte',
  municipality: 'Mercedes',
  district: '',            // fill in if your office wants it printed
  zip: '',                 // fill in if your office wants it printed
  // Sectors that are NEVER printed on the card (sensitive). Edit if your office decides otherwise.
  hideSectors: ['Person Who Uses Drugs (PWUD) - Community-Based', 'Other', 'Indigenous Peoples (IP)'],
  templateUrl: 'FACED_FORM.pdf'
};
const FACED_CFG = Object.assign({}, FACED_DEFAULTS, (typeof window !== 'undefined' && window.FACED_OVERRIDES) || {});

/* All coordinates are PDF points measured from the TOP-LEFT of the A4-landscape page (841.8 x 595.2).
 * y = text baseline.  Calibrated against FACED_FORM.pdf (left half). */
const FACED_PAGE_H = 595.2;
const FACED_FIELDS = {
  region:       { x: 108, y: 86.0,  w: 50, size: 7 },
  province:     { x: 108, y: 95.3,  w: 50, size: 7 },
  municipality: { x: 108, y: 104.5, w: 50, size: 7 },
  district:     { x: 309, y: 86.0,  w: 94, size: 7 },
  barangay:     { x: 309, y: 95.3,  w: 94, size: 7 },
  last:         { x: 96,  y: 129.2, w: 68, size: 7.5 },
  first:        { x: 96,  y: 138.8, w: 68, size: 7.5 },
  middle:       { x: 96,  y: 148.1, w: 68, size: 7.5 },
  ext:          { x: 96,  y: 161.0, w: 68, size: 7.5 },
  dob:          { x: 96,  y: 177.4, w: 68, size: 7.5 },
  age:          { x: 96,  y: 190.4, w: 68, size: 7.5 },
  pob:          { x: 96,  y: 199.6, w: 68, size: 7.5 },
  civil:        { x: 318, y: 129.2, w: 82, size: 7.5 },
  religion:     { x: 318, y: 147.8, w: 82, size: 7.5 },
  occupation:   { x: 318, y: 157.3, w: 82, size: 7.5 },
  income:       { x: 318, y: 173.6, w: 82, size: 7.5 },
  contact:      { x: 283.5, y: 218.6, w: 62, size: 7 },   // written under the PRIMARY caption
  sexMale:      { box: [56.8, 206.6, 67.8, 215.1] },
  sexFemale:    { box: [117.5, 207.9, 128.8, 216.5] },
  addrSubd:     { x: 198, y: 233.8, w: 52, size: 7 },
  addrBrgy:     { x: 251, y: 233.8, w: 40, size: 7 },
  addrCity:     { x: 298, y: 233.8, w: 36, size: 7 },
  addrProv:     { x: 338, y: 233.8, w: 38, size: 7 },     // widened automatically when no zip code is printed
  addrZip:      { x: 377, y: 233.8, w: 25, size: 7 },
  vuln:         { x: 137, y: 264.0, w: 260, size: 7 },
  box4ps:       { box: [73.2, 266.9, 84.0, 275.4] },
  boxIP:        { box: [162.0, 266.9, 173.0, 275.4] }
};
// Family information table (section 26): 8 rows, 8 columns
const FACED_TABLE = {
  rows: [311.88, 322.0, 331.88, 341.62, 351.5, 361.38, 371.25, 381.25, 391.12],
  cols: [
    { key: 'name',     x: 9,     w: 70 },
    { key: 'relation', x: 83,    w: 41 },
    { key: 'dob',      x: 127.5, w: 48 },
    { key: 'age',      x: 178,   w: 25, center: true },
    { key: 'sex',      x: 206,   w: 24 },
    { key: 'edu',      x: 233,   w: 54 },
    { key: 'occ',      x: 290.5, w: 52 },
    { key: 'vuln',     x: 345.5, w: 64 }
  ],
  size: 6.5,
  baselineOffset: 2.9           // baseline = row bottom - offset
};
const FACED_ROWS_PER_PAGE = FACED_TABLE.rows.length - 1;

const FACED_SECTOR_SHORT = {
  'Exiting 4Ps HH': 'Exiting 4Ps', 'Farmer/Agrarian Reform Beneficiary': 'Farmer/ARB', 'Fisherfolk': 'Fisherfolk',
  'Indigent/Poor Family': 'Indigent', 'OFW Dependent': 'OFW Dependent', 'Out-of-School Youth (OSY)': 'OSY',
  'Person with Disability (PWD)': 'PWD', 'Senior Citizen': 'Senior Citizen', 'Solo Parent': 'Solo Parent',
  'Solo/Orphaned Minor': 'Solo/Orphaned Minor', 'Urban Poor/Informal Settler': 'Urban Poor/ISF'
};
const FACED_EDU_SHORT = {
  'No Formal Education': 'No Formal Educ.', 'Elementary Level': 'Elem. Level', 'Elementary Graduate': 'Elem. Grad.',
  'High School Level': 'HS Level', 'High School Graduate': 'HS Grad.', 'Senior High Level': 'SHS Level',
  'Senior High Graduate': 'SHS Grad.', 'College Level': 'College Level', 'College Graduate': 'College Grad.',
  'Post-Graduate': 'Post-Grad.'
};

/* ---------- helpers ---------- */
function facedClean(s) {                      // keep only characters the standard PDF font can print
  s = String(s == null ? '' : s)
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-');
  let out = '';
  for (const ch of s) out += ch.charCodeAt(0) <= 255 ? ch : '?';
  return out.toUpperCase();
}
function facedDate(d) {                       // YYYY-MM-DD -> MM-DD-YYYY
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || '');
  return m ? `${m[2]}-${m[3]}-${m[1]}` : '';
}
function facedAge(d, today) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); if (!m) return '';
  const t = today || new Date();
  let a = t.getFullYear() - +m[1];
  if (t < new Date(t.getFullYear(), +m[2] - 1, +m[3])) a--;
  return String(a);
}
function facedMoney(n) {
  if (n === null || n === undefined || n === '') return '';
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
}
function facedVuln(sectors, hide) {
  const hidden = new Set(hide || []);
  return (sectors || []).filter(s => !hidden.has(s)).map(s => FACED_SECTOR_SHORT[s] || s).join(', ');
}

/* draw text on one line, shrinking the font to fit the width (never below minSize; then truncate) */
function facedText(page, font, text, f, opts) {
  text = facedClean(text); if (!text) return;
  opts = opts || {};
  let size = f.size, minSize = opts.minSize || 4.6;
  while (size > minSize && font.widthOfTextAtSize(text, size) > f.w) size -= 0.25;
  while (text.length > 1 && font.widthOfTextAtSize(text, size) > f.w) text = text.slice(0, -1);
  let x = f.x;
  if (f.center) x = f.x + (f.w - font.widthOfTextAtSize(text, size)) / 2;
  page.drawText(text, { x, y: FACED_PAGE_H - f.y, size, font, color: opts.color });
}
function facedCheck(page, box, color, lineW) {  // draw an X inside a checkbox
  const [x0, t, x1, b] = box, pad = 1.6;
  const opt = { thickness: lineW || 1.1, color };
  page.drawLine({ start: { x: x0 + pad, y: FACED_PAGE_H - t - pad }, end: { x: x1 - pad, y: FACED_PAGE_H - b + pad }, ...opt });
  page.drawLine({ start: { x: x0 + pad, y: FACED_PAGE_H - b + pad }, end: { x: x1 - pad, y: FACED_PAGE_H - t - pad }, ...opt });
}

/* ---------- draw one FACED page for a household (members slice [from, from+8)) ---------- */
function facedDrawPage(page, font, hh, from, pageNo, pageCount, cfg, today) {
  const rgb = PDFLib.rgb, ink = rgb(0.05, 0.1, 0.45);
  const F = FACED_FIELDS, T = (k, v, o) => facedText(page, font, v, F[k], Object.assign({ color: ink }, o));

  T('region', cfg.region); T('province', cfg.province); T('municipality', cfg.municipality);
  T('district', cfg.district); T('barangay', hh.barangay);

  T('last', hh.last_name); T('first', hh.first_name); T('middle', hh.middle_name); T('ext', hh.name_ext);
  T('dob', facedDate(hh.dob)); T('age', facedAge(hh.dob, today)); T('pob', hh.pob, { minSize: 4.0 });
  if (hh.sex === 'Male') facedCheck(page, F.sexMale.box, ink);
  if (hh.sex === 'Female') facedCheck(page, F.sexFemale.box, ink);
  T('civil', hh.civil_status); T('religion', hh.religion); T('occupation', hh.occupation);
  T('income', facedMoney(hh.monthly_income)); T('contact', hh.contact);

  T('addrSubd', hh.purok); T('addrBrgy', hh.barangay); T('addrCity', cfg.municipality);
  facedText(page, font, cfg.province, Object.assign({}, F.addrProv, { w: cfg.zip ? 38 : 64 }), { color: ink }); T('addrZip', cfg.zip);

  T('vuln', facedVuln(hh.sectors, cfg.hideSectors));
  if (hh.is_4ps === true || (hh.sectors || []).includes('Exiting 4Ps HH')) facedCheck(page, F.box4ps.box, ink);
  if ((hh.sectors || []).includes('Indigenous Peoples (IP)')) facedCheck(page, F.boxIP.box, ink);

  const members = (hh.members || []).slice().sort((a, b) => (a.seq || 0) - (b.seq || 0)).slice(from, from + FACED_ROWS_PER_PAGE);
  members.forEach((m, i) => {
    const bottom = FACED_TABLE.rows[i + 1], y = bottom - FACED_TABLE.baselineOffset;
    const mi = m.middle_name ? ' ' + m.middle_name.trim().charAt(0) + '.' : '';
    const cell = {
      name: `${m.last_name || ''}, ${m.first_name || ''}${mi}${m.name_ext ? ' ' + m.name_ext : ''}`,
      relation: m.relation, dob: facedDate(m.dob), age: facedAge(m.dob, today), sex: m.sex,
      edu: FACED_EDU_SHORT[m.education] || m.education || '', occ: m.occupation || '',
      vuln: facedVuln(m.sectors, cfg.hideSectors)
    };
    FACED_TABLE.cols.forEach(c => facedText(page, font, cell[c.key], { x: c.x, y, w: c.w, size: FACED_TABLE.size, center: c.center }, { color: ink, minSize: 4.4 }));
  });

  if (pageCount > 1)
    page.drawText(facedClean(`Continuation sheet ${pageNo} of ${pageCount}  -  ${hh.id || ''}  ${hh.last_name || ''}, ${hh.first_name || ''}  -  members ${from + 1} to ${from + members.length}`),
      { x: 10, y: FACED_PAGE_H - 584, size: 6.5, font, color: rgb(0.4, 0.4, 0.4) });
}

/* ---------- public: build one PDF for a list of households ---------- */
async function facedBuild(households, templateBytes, cfgOverride) {
  const { PDFDocument, StandardFonts } = PDFLib;
  const cfg = Object.assign({}, FACED_CFG, cfgOverride || {});
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica);
  const [tpl] = await out.embedPdf(templateBytes, [0]);
  const today = new Date();
  for (const hh of households) {
    const n = (hh.members || []).length;
    const pages = Math.max(1, Math.ceil(n / FACED_ROWS_PER_PAGE));
    for (let p = 0; p < pages; p++) {
      const page = out.addPage([841.8, 595.2]);
      page.drawPage(tpl, { x: 0, y: 0, width: 841.8, height: 595.2 });
      facedDrawPage(page, font, hh, p * FACED_ROWS_PER_PAGE, p + 1, pages, cfg, today);
    }
  }
  out.setTitle('FACED - pre-filled'); out.setCreator('Family Composition Database');
  return await out.save();
}

/* ---------- browser helper: fetch the template (cached offline) and download the result ---------- */
async function facedDownload(households, filename) {
  const res = await fetch(FACED_CFG.templateUrl);
  if (!res.ok) throw new Error('FACED template not found');
  const bytes = await facedBuild(households, await res.arrayBuffer());
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = filename || 'FACED.pdf';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
