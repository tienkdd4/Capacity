// [KHUNG 1/20] CẤU HÌNH HỆ THỐNG & CSS DROP LIST NỔI LÊN TRÊN MỌI PANEL
// =====================================================================
const DEFAULT_GAS_URL ="https://script.google.com/macros/s/AKfycbw7HSS7nb6evIYvEJIcTVpDzXyH1bvikkQKmiAdt3K2bIa60vaOm_sikMOj7juU-i2d/exec";

const ADMIN_PASS = "1234";

const DEFAULT_AREAS = ["EOL", "HOD assembly", "Taping HOD", "Wire harness", "Stitching", "Taping", "Punching", "Soldering"];
let db = JSON.parse(localStorage.getItem('factory_ct_db')) || {};
let shiftData = JSON.parse(localStorage.getItem('factory_shift_data_v2')) || {};
let shiftOpHave = JSON.parse(localStorage.getItem('factory_shift_op_have')) || {};
let baseOpStaff = JSON.parse(localStorage.getItem('factory_base_op_staff')) || {};

let currentCtArea = DEFAULT_AREAS[0];
let currentTargetArea = DEFAULT_AREAS[0];
let currentWeeklyArea = DEFAULT_AREAS[0];
let isAdminUnlocked = false;
let countdown = 30;
let selectedProjsState = { dash: ['ALL'], target: ['ALL'], weekly: ['ALL'] };

(function injectDropListStyle() {
  const old = document.getElementById('autoDropStyle');
  if (old) old.remove();
  const st = document.createElement('style');
  st.id = 'autoDropStyle';
  st.innerHTML = '.filter-panel{position:relative;z-index:100!important;overflow:visible!important;}' +
    '.multi-proj-wrap{position:relative;display:inline-block;}' +
    '.multi-proj-menu{display:none;position:fixed;min-width:240px;max-height:290px;overflow-y:auto;z-index:999999!important;background:var(--panel-solid,#ffffff);border:2px solid #0d9488;border-radius:14px;padding:8px;box-shadow:0 16px 36px rgba(0,0,0,0.32);}' +
    'body.dark-mode .multi-proj-menu{background:#151d20!important;}' +
    '.multi-proj-menu.open{display:flex!important;flex-direction:column!important;gap:2px;}' +
    '.proj-opt-item{display:flex!important;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;font-size:13px;font-weight:600;color:var(--text-main,#0f172a);cursor:pointer;white-space:nowrap;}' +
    '.proj-opt-item:hover{background:rgba(13,148,136,0.14);}' +
    '.proj-opt-item.all-opt{border-bottom:1px solid rgba(148,163,184,0.35);margin-bottom:4px;padding-bottom:8px;font-weight:800;color:#0d9488;}';
  document.head.appendChild(st);
})();
// =====================================================================
// [KHUNG 2/20] KHỞI TẠO NGÀY THÁNG, GIAO DIỆN SÁNG/TỐI & CHUYỂN TAB MENU
// =====================================================================
const todayStr = new Date().toISOString().split('T')[0];
if (document.getElementById('dashDate')) document.getElementById('dashDate').value = todayStr;
if (document.getElementById('planDate')) document.getElementById('planDate').value = todayStr;
if (document.getElementById('weekAnchorDate')) document.getElementById('weekAnchorDate').value = todayStr;

const savedUrl = localStorage.getItem('gas_web_app_url') || DEFAULT_GAS_URL;
if (document.getElementById('gasUrl')) document.getElementById('gasUrl').value = savedUrl;
if (DEFAULT_GAS_URL && !localStorage.getItem('gas_web_app_url')) {
  localStorage.setItem('gas_web_app_url', DEFAULT_GAS_URL);
}

if (localStorage.getItem('factory_theme') === 'dark') {
  document.body.classList.add('dark-mode');
  const tBtn = document.getElementById('themeToggleBtn');
  if (tBtn) tBtn.innerText = '☀️ Light Mode';
}

function toggleTheme() {
  const isDark = document.body.classList.toggle('dark-mode');
  localStorage.setItem('factory_theme', isDark ? 'dark' : 'light');
  document.getElementById('themeToggleBtn').innerText = isDark ? '☀️ Light Mode' : '🌙 Dark Mode';
}

function setStatus(msg) {
  const el = document.getElementById('status');
  if (el) el.innerText = msg + ' (' + new Date().toLocaleTimeString() + ')';
}

function saveGasUrl() {
  const url = document.getElementById('gasUrl').value.trim();
  localStorage.setItem('gas_web_app_url', url);
  setStatus('Đã lưu URL Google Apps Script');
  if (url) fetchFromGoogleSheet();
}

function syncDateAndRender(val) {
  document.getElementById('dashDate').value = val;
  document.getElementById('planDate').value = val;
  initAllViews();
}

function switchMenu(menuId, btnEl) {
  document.querySelectorAll('.menu-section').forEach(sec => sec.classList.remove('active'));
  document.querySelectorAll('.pill-btn').forEach(btn => btn.classList.remove('active'));
  const targetSec = document.getElementById('menu-' + menuId);
  if (targetSec) targetSec.classList.add('active');
  const activeBtn = btnEl || document.getElementById('nav-' + menuId);
  if (activeBtn) activeBtn.classList.add('active');

  if (menuId === 'dashboard') renderDashboard();
  if (menuId === 'weekly') renderWeeklyView();
  if (menuId === 'transfer') renderTransferMenu();
  if (menuId === 'load-ct') { renderBaseStaffTable(); renderCtPreview(); }
  if (menuId === 'input-target') renderTargetTable();
  if (menuId === 'results') renderResults();
}

function jumpToDetail(menuId, areaName) {
  if (areaName) { currentTargetArea = areaName; currentCtArea = areaName; }
  switchMenu(menuId, document.getElementById('nav-' + menuId));
}
// =====================================================================
// [KHUNG 3/20] BỘ LỌC NĂM / THÁNG / TUẦN / NGÀY & DROP LIST MULTI-PROJECT
// =====================================================================
function initYearAndMonthControls() {
  const now = new Date();
  const curY = now.getFullYear();
  const ym = curY + '-' + String(now.getMonth() + 1).padStart(2, '0');
  const mEl = document.getElementById('dashMonth');
  if (mEl && !mEl.value) mEl.value = ym;

  const yEl = document.getElementById('dashYear');
  if (yEl && yEl.options.length === 0) {
    let opts = '';
    for (let y = curY - 2; y <= curY + 2; y++) {
      opts += '<option value="' + y + '"' + (y === curY ? ' selected' : '') + '>Năm ' + y + '</option>';
    }
    yEl.innerHTML = opts;
  }
}

function onPeriodModeChange() {
  const mode = document.getElementById('dashPeriodMode').value;
  document.getElementById('dashDate').style.display = (mode === 'DAY' || mode === 'WEEK') ? 'inline-block' : 'none';
  document.getElementById('dashMonth').style.display = (mode === 'MONTH') ? 'inline-block' : 'none';
  document.getElementById('dashYear').style.display = (mode === 'YEAR') ? 'inline-block' : 'none';
  renderDashboard();
}

function getAreas() {
  const ignoredSheets = [
    'NhanSu_MacDinh', 'DanhMuc_CT', 'BaoCao_SanLuong',
    'LichSu_DieuChuyen', '_SYSTEM_JSON_DATA_'
  ];
  const dbKeys = Object.keys(db);
  const staffKeys = Object.keys(baseOpStaff);
  const combined = Array.from(new Set([...dbKeys, ...staffKeys]))
    .filter(k => k && !ignoredSheets.includes(k.trim()));
  return combined.length > 0 ? combined : DEFAULT_AREAS;
}

function getAllUniqueProjects(areaName) {
  let set = new Set();
  const targetAreas = (!areaName || areaName === 'ALL') ? getAreas() : [areaName];
  targetAreas.forEach(a => {
    (db[a] || []).forEach(r => { if (r['Project']) set.add(String(r['Project']).trim()); });
  });
  return Array.from(set).sort();
}

function toggleProjDropdown(dropId) {
  document.querySelectorAll('.multi-proj-menu').forEach(m => { if (m.id !== dropId) m.classList.remove('open'); });
  const el = document.getElementById(dropId);
  if (!el) return;

  const isOpen = el.classList.toggle('open');
  if (isOpen && el.previousElementSibling) {
    const rect = el.previousElementSibling.getBoundingClientRect();
    el.style.top = (rect.bottom + 6) + 'px';
    el.style.left = Math.min(rect.left, window.innerWidth - 260) + 'px';
  }
}

document.addEventListener('click', function(e) {
  if (!e.target.closest('.multi-proj-wrap')) {
    document.querySelectorAll('.multi-proj-menu').forEach(m => m.classList.remove('open'));
  }
});

window.addEventListener('scroll', function(e) {
  if (e.target && e.target.classList && e.target.classList.contains('multi-proj-menu')) return;
  document.querySelectorAll('.multi-proj-menu.open').forEach(m => m.classList.remove('open'));
}, true);
// ==================== [HẾT KHUNG JS 3/20] ====================

// =====================================================================
// [KHUNG 4/20] CHỌN PROJECT & TỰ ĐỘNG GỢI Ý MÃ HÀNG THEO PROJECT ĐANG CHỌN
// =====================================================================
function getFilteredFgList(areaName, selProjs) {
  let set = new Set();
  const targetAreas = (!areaName || areaName === 'ALL') ? getAreas() : [areaName];
  const projs = Array.isArray(selProjs) ? selProjs : ['ALL'];
  targetAreas.forEach(a => {
    (db[a] || []).forEach(r => {
      const p = String(r['Project'] || '').trim();
      const fg = String(r['Finish goods'] || '').trim();
      if (fg && (projs.includes('ALL') || projs.includes(p))) set.add(fg);
    });
  });
  return Array.from(set).sort();
}

function updateFgDatalist(inputId, listId, areaName, selProjs) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  let dl = document.getElementById(listId);
  if (!dl) {
    dl = document.createElement('datalist');
    dl.id = listId;
    document.body.appendChild(dl);
    inp.setAttribute('list', listId);
    inp.addEventListener('focus', function() {
      if (this.value !== '') { this.dataset.prev = this.value; this.value = ''; }
    });
    inp.addEventListener('blur', function() {
      if (this.value === '' && this.dataset.prev) { this.value = this.dataset.prev; }
      delete this.dataset.prev;
    });
    inp.addEventListener('input', function() { delete this.dataset.prev; });
  }
  const fgs = getFilteredFgList(areaName, selProjs);
  inp.placeholder = fgs.length > 0 ? ('Chọn hoặc tìm (' + fgs.length + ' mã)...') : 'Tìm mã hàng...';
  dl.innerHTML = fgs.map(fg => '<option value="' + fg + '"></option>').join('');
}

function renderProjMultiDropdown(scope, dropId, labelId, areaName) {
  const dropEl = document.getElementById(dropId);
  const labelEl = document.getElementById(labelId);
  if (!dropEl || !labelEl) return;

  const allProjs = getAllUniqueProjects(areaName);
  let cur = selectedProjsState[scope];
  if (!Array.isArray(cur)) cur = ['ALL'];

  if (!cur.includes('ALL')) {
    cur = cur.filter(p => allProjs.includes(p));
    selectedProjsState[scope] = cur;
  }

  const isAll = cur.includes('ALL') || (allProjs.length > 0 && cur.length === allProjs.length);
  if (cur.length === 0) labelEl.innerText = 'Chưa chọn Project';
  else if (isAll) labelEl.innerText = scope === 'target' ? 'Tất cả Project' : 'Tất cả';
  else labelEl.innerText = cur.length <= 2 ? cur.join(', ') : 'Đã chọn ' + cur.length + ' Project';

  let html = '<label class="proj-opt-item all-opt"><input type="checkbox" ' + (isAll ? 'checked' : '') +
    ' onchange="onToggleProjCheck(\'' + scope + '\', \'ALL\', this.checked)"><span>Tất cả Project (' + allProjs.length + ')</span></label>';

  html += allProjs.map(p => {
    const safeP = p.replace(/'/g, "\\'");
    const checked = isAll || cur.includes(p);
    return '<label class="proj-opt-item"><input type="checkbox" ' + (checked ? 'checked' : '') +
      ' onchange="onToggleProjCheck(\'' + scope + '\', \'' + safeP + '\', this.checked)"><span>' + p + '</span></label>';
  }).join('');

  dropEl.innerHTML = html;

  if (scope === 'dash') updateFgDatalist('dashFgFilter', 'dashFgDatalist', areaName, selectedProjsState.dash);
  if (scope === 'target') updateFgDatalist('filterFgInput', 'targetFgDatalist', areaName, selectedProjsState.target);
  if (scope === 'weekly') updateFgDatalist('weeklyFilterFg', 'weeklyFgDatalist', areaName, selectedProjsState.weekly);
}

function onToggleProjCheck(scope, projVal, isChecked) {
  const areaName = scope === 'dash' ? document.getElementById('dashAreaFilter').value : (scope === 'target' ? currentTargetArea : currentWeeklyArea);
  const allProjs = getAllUniqueProjects(areaName);
  let cur = selectedProjsState[scope];
  if (!Array.isArray(cur)) cur = ['ALL'];

  if (projVal === 'ALL') {
    selectedProjsState[scope] = isChecked ? ['ALL'] : [];
  } else {
    let nextList = cur.includes('ALL') ? [...allProjs] : [...cur];
    if (isChecked) { if (!nextList.includes(projVal)) nextList.push(projVal); }
    else { nextList = nextList.filter(x => x !== projVal); }
    selectedProjsState[scope] = (nextList.length === allProjs.length && allProjs.length > 0) ? ['ALL'] : nextList;
  }

  if (scope === 'dash') { document.getElementById('dashFgFilter').value = ''; renderDashboard(); }
  if (scope === 'target') { document.getElementById('filterFgInput').value = ''; renderTargetTable(); }
  if (scope === 'weekly') { document.getElementById('weeklyFilterFg').value = ''; renderWeeklyInputTable(); }
}

function resetDashFilter() {
  document.getElementById('dashPeriodMode').value = 'DAY';
  document.getElementById('dashDate').value = todayStr;
  document.getElementById('dashShiftFilter').value = 'ALL';
  document.getElementById('dashAreaFilter').value = 'ALL';
  selectedProjsState.dash = ['ALL'];
  document.getElementById('dashFgFilter').value = '';
  onPeriodModeChange();
}

initYearAndMonthControls();
// =====================================================================
// [KHUNG 5/20] ĐỌC FILE EXCEL CYCLETIME ĐA SHEET & CHUẨN HÓA DỮ LIỆU
// =====================================================================
function handleExcelUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  setStatus('Đang đọc file Excel...');

  const reader = new FileReader();
  reader.onload = async function(e) {
    const data = new Uint8Array(e.target.result);
    const workbook = XLSX.read(data, { type: 'array' });
    const parsedWorkbook = {};

    workbook.SheetNames.forEach(sheetName => {
      if (sheetName.toLowerCase().includes('summary')) return;
      const worksheet = workbook.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      let headerIdx = 0;
      for (let i = 0; i < Math.min(5, matrix.length); i++) {
        const rowStr = matrix[i].join(' ').toLowerCase();
        if (rowStr.includes('project') || rowStr.includes('finish') || rowStr.includes('cycle') || rowStr.includes('ct')) {
          headerIdx = i; break;
        }
      }

      const headers = (matrix[headerIdx] || []).map(h => String(h).trim().toLowerCase());
      let projCol = headers.findIndex(h => h.includes('project'));
      let fgCol = headers.findIndex(h => h.includes('finish') || h.includes('part') || h.includes('wire') || h.includes('kit') || h.includes('mã'));
      let ctCol = headers.findIndex(h => h.includes('cycle') || h === 'ct' || h.includes('total'));

      if (projCol === -1) projCol = 0;
      if (fgCol === -1) fgCol = 1;
      if (ctCol === -1) ctCol = 2;

      let lastProject = '';
      const cleanedRows = [];
      for (let i = headerIdx + 1; i < matrix.length; i++) {
        const row = matrix[i];
        if (!row || row.length === 0) continue;
        const proj = String(row[projCol] || '').trim();
        if (proj !== '') lastProject = proj;
        const fg = String(row[fgCol] || '').trim();
        const ct = parseFloat(row[ctCol]) || 0;
        if (fg !== '' && !fg.toLowerCase().includes('total')) {
          cleanedRows.push({ 'Project': lastProject, 'Finish goods': fg, 'Cycletime': ct });
        }
      }
      if (cleanedRows.length > 0) parsedWorkbook[sheetName] = cleanedRows;
    });

    db = parsedWorkbook;
    localStorage.setItem('factory_ct_db', JSON.stringify(db));
    initAllViews();
    await syncAllDataToCloud();
    event.target.value = '';
  };
  reader.readAsArrayBuffer(file);
}
// =====================================================================
// [KHUNG 6/20] THÊM / XÓA LINE & NHÂN SỰ MẶC ĐỊNH CỦA CÁC LINE
// =====================================================================
function getAreaOpForDate(date, area) {
  const dateKey = date + '_' + area;
  if (shiftOpHave[dateKey]) return shiftOpHave[dateKey];
  if (baseOpStaff[area]) return baseOpStaff[area];
  return { s1: 10, s2: 10 };
}

function openAddLineForm() {
  if (!checkAdminPermission()) return;
  const box = document.getElementById('addLineBox');
  if (box) {
    box.style.display = 'flex';
    const inp = document.getElementById('newLineName');
    if (inp) inp.focus();
  }
}

function confirmAddLine() {
  if (!checkAdminPermission()) return;
  const nameInp = document.getElementById('newLineName');
  const s1Inp = document.getElementById('newLineS1');
  const s2Inp = document.getElementById('newLineS2');

  const lineName = (nameInp ? nameInp.value : '').trim();
  if (!lineName) return alert("Vui lòng nhập tên Line / Khu vực mới!");

  const existing = getAreas().find(a => a.toLowerCase() === lineName.toLowerCase());
  if (existing) return alert('Line "' + existing + '" đã tồn tại trong hệ thống!');

  const s1 = Math.max(0, Math.round(parseFloat(s1Inp ? s1Inp.value : 0) || 0));
  const s2 = Math.max(0, Math.round(parseFloat(s2Inp ? s2Inp.value : 0) || 0));

  if (Object.keys(db).length === 0 && Object.keys(baseOpStaff).length === 0) {
    DEFAULT_AREAS.forEach(a => {
      if (!db[a]) db[a] = [];
      if (!baseOpStaff[a]) baseOpStaff[a] = { s1: 10, s2: 10 };
    });
  }

  db[lineName] = [];
  baseOpStaff[lineName] = { s1: s1, s2: s2 };

  localStorage.setItem('factory_ct_db', JSON.stringify(db));
  localStorage.setItem('factory_base_op_staff', JSON.stringify(baseOpStaff));

  if (nameInp) nameInp.value = '';
  if (s1Inp) s1Inp.value = '';
  if (s2Inp) s2Inp.value = '';
  const box = document.getElementById('addLineBox');
  if (box) box.style.display = 'none';

  setStatus('Đã thêm Line mới: ' + lineName);
  initAllViews();
  syncAllDataToCloud();
}

function deleteLineArea(areaName) {
  if (!checkAdminPermission()) return;
  const areas = getAreas();
  if (areas.length <= 1) return alert("Không thể xóa Line cuối cùng của xưởng!");

  const itemCount = (db[areaName] || []).length;
  const warnExtra = itemCount > 0 ? (' (bao gồm ' + itemCount + ' mã hàng CT bên trong)') : '';
  if (!confirm('Bạn có chắc muốn xóa Line "' + areaName + '"' + warnExtra + '?')) return;

  if (Object.keys(db).length === 0 && Object.keys(baseOpStaff).length === 0) {
    DEFAULT_AREAS.forEach(a => {
      if (a !== areaName) {
        db[a] = [];
        baseOpStaff[a] = { s1: 10, s2: 10 };
      }
    });
  } else {
    delete db[areaName];
    delete baseOpStaff[areaName];
  }

  localStorage.setItem('factory_ct_db', JSON.stringify(db));
  localStorage.setItem('factory_base_op_staff', JSON.stringify(baseOpStaff));

  setStatus('Đã xóa Line: ' + areaName);
  initAllViews();
  syncAllDataToCloud();
}

function updateBaseStaff(area, shift, val, inputEl) {
  if (!baseOpStaff[area]) baseOpStaff[area] = { s1: 10, s2: 10 };
  const intVal = Math.max(0, Math.round(parseFloat(val) || 0));
  baseOpStaff[area][shift] = intVal;
  localStorage.setItem('factory_base_op_staff', JSON.stringify(baseOpStaff));

  if (inputEl) {
    const tr = inputEl.closest('tr');
    if (tr) {
      const rowTotEl = tr.querySelector('.base-row-tot');
      const v1 = Math.round(parseFloat(baseOpStaff[area].s1) || 0);
      const v2 = Math.round(parseFloat(baseOpStaff[area].s2) || 0);
      if (rowTotEl) rowTotEl.innerText = (v1 + v2) + ' OP';
    }
  }

  updateBaseStaffFooter();
  renderDashboard();
  scheduleCloudSave();
}

function updateBaseStaffFooter() {
  const footEl = document.getElementById('baseStaffFoot');
  if (!footEl) return;
  const areas = getAreas();
  let sumS1 = 0, sumS2 = 0;

  areas.forEach(area => {
    const st = baseOpStaff[area] || { s1: 10, s2: 10 };
    sumS1 += Math.round(parseFloat(st.s1) || 0);
    sumS2 += Math.round(parseFloat(st.s2) || 0);
  });

  footEl.innerHTML = '<tr><td colspan="2">TỔNG NHÂN SỰ MẶC ĐỊNH TOÀN XƯỞNG</td>' +
    '<td class="num">' + sumS1 + ' OP</td><td class="num">' + sumS2 + ' OP</td>' +
    '<td class="num" style="color:var(--accent-teal);">' + (sumS1 + sumS2) + ' OP</td><td></td></tr>';
}

function renderBaseStaffTable() {
  const tbody = document.getElementById('baseStaffBody');
  if (!tbody) return;
  const areas = getAreas();

  tbody.innerHTML = areas.map((area, idx) => {
    const st = baseOpStaff[area] || { s1: 10, s2: 10 };
    const v1 = Math.round(parseFloat(st.s1) || 0);
    const v2 = Math.round(parseFloat(st.s2) || 0);
    const safeArea = area.replace(/'/g, "\\'");

    return '<tr><td>' + (idx + 1) + '</td><td><b>' + area + '</b></td>' +
      '<td class="num"><input type="number" class="tbl-input in-t1" step="1" min="0" value="' + v1 + '" oninput="updateBaseStaff(\'' + safeArea + '\', \'s1\', this.value, this)" onchange="this.value=Math.max(0,Math.round(parseFloat(this.value)||0))"></td>' +
      '<td class="num"><input type="number" class="tbl-input in-t2" step="1" min="0" value="' + v2 + '" oninput="updateBaseStaff(\'' + safeArea + '\', \'s2\', this.value, this)" onchange="this.value=Math.max(0,Math.round(parseFloat(this.value)||0))"></td>' +
      '<td class="num base-row-tot" style="font-weight:800; color:var(--accent-teal);">' + (v1 + v2) + ' OP</td>' +
      '<td style="text-align:center;"><button type="button" class="btn-sm btn-del" onclick="deleteLineArea(\'' + safeArea + '\')">🗑️ Xóa</button></td></tr>';
  }).join('');

  updateBaseStaffFooter();
}

function toggleAdminAuth() {
  if (isAdminUnlocked) { isAdminUnlocked = false; updateLockBadge(); renderCtPreview(); return; }
  const pass = prompt("Nhập mật khẩu Admin để Thêm / Sửa / Xóa dữ liệu (Mặc định: 1234):");
  if (pass === ADMIN_PASS) { isAdminUnlocked = true; updateLockBadge(); renderCtPreview(); setStatus('Đã mở khóa quyền Admin'); }
  else if (pass !== null) alert("Sai mật khẩu!");
}

function checkAdminPermission() {
  if (!isAdminUnlocked) toggleAdminAuth();
  return isAdminUnlocked;
}

function updateLockBadge() {
  const badge = document.getElementById('adminLockBadge');
  if (!badge) return;
  if (isAdminUnlocked) {
    badge.className = 'lock-badge unlocked'; badge.innerText = '🔓 Đã mở khóa Admin (Bấm để khóa)';
  } else {
    badge.className = 'lock-badge locked'; badge.innerText = '🔒 Đang khóa chỉnh sửa (Bấm mở khóa)';
    const itemBox = document.getElementById('addItemBox');
    const lineBox = document.getElementById('addLineBox');
    if (itemBox) itemBox.style.display = 'none';
    if (lineBox) lineBox.style.display = 'none';
  }
}

// =====================================================================
// [KHUNG 7/20] THÊM / SỬA / XÓA MÃ HÀNG CYCLETIME TRONG MENU ADMIN
// =====================================================================
function openAddItemForm() {
  if (checkAdminPermission()) document.getElementById('addItemBox').style.display = 'flex';
}

function confirmAddItem() {
  if (!checkAdminPermission()) return;
  const proj = document.getElementById('newProj').value.trim();
  const fg = document.getElementById('newFg').value.trim();
  const ct = parseFloat(document.getElementById('newCt').value) || 0;
  if (!proj || !fg) return alert("Vui lòng nhập đầy đủ Project và Finish goods!");
  if (!db[currentCtArea]) db[currentCtArea] = [];
  db[currentCtArea].push({ 'Project': proj, 'Finish goods': fg, 'Cycletime': ct });
  localStorage.setItem('factory_ct_db', JSON.stringify(db));
  document.getElementById('newProj').value = ''; document.getElementById('newFg').value = ''; document.getElementById('newCt').value = '';
  document.getElementById('addItemBox').style.display = 'none';
  initAllViews(); syncAllDataToCloud();
}

function editCtItem(index) {
  if (!checkAdminPermission()) return;
  const item = db[currentCtArea][index];
  const newProj = prompt("Sửa tên Project:", item['Project']); if (newProj === null) return;
  const newFg = prompt("Sửa mã Finish goods:", item['Finish goods']); if (newFg === null) return;
  const newCt = prompt("Sửa Cycletime (phút / 100 pcs):", item['Cycletime']); if (newCt === null) return;
  db[currentCtArea][index] = { 'Project': newProj.trim(), 'Finish goods': newFg.trim(), 'Cycletime': parseFloat(newCt) || 0 };
  localStorage.setItem('factory_ct_db', JSON.stringify(db));
  initAllViews(); syncAllDataToCloud();
}

function deleteCtItem(index) {
  if (!checkAdminPermission()) return;
  const item = db[currentCtArea][index];
  if (confirm('Xóa mã "' + item['Finish goods'] + '" khỏi khu vực ' + currentCtArea + '?')) {
    db[currentCtArea].splice(index, 1);
    localStorage.setItem('factory_ct_db', JSON.stringify(db));
    initAllViews(); syncAllDataToCloud();
  }
}

function renderCtPreview() {
  const tabsEl = document.getElementById('ctAreaTabs');
  if (!tabsEl) return;
  const areas = getAreas();
  if (!areas.includes(currentCtArea)) currentCtArea = areas[0];
  tabsEl.innerHTML = areas.map(a => {
    const safeA = a.replace(/'/g, "\\'");
    return '<div class="tab ' + (a === currentCtArea ? 'active' : '') + '" onclick="currentCtArea=\'' + safeA + '\';renderCtPreview()">' + a + '</div>';
  }).join('');

  const rows = db[currentCtArea] || [];
  const tbody = document.getElementById('ctPreviewBody');
  tbody.innerHTML = rows.length === 0
    ? '<tr><td colspan="5" style="text-align:center; padding:20px;">Chưa có dữ liệu CT cho khu vực <b>' + currentCtArea + '</b>.</td></tr>'
    : rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td><b>' + r['Project'] + '</b></td><td>' + r['Finish goods'] + '</td><td class="num"><b>' + r['Cycletime'] + '</b></td>' +
        '<td style="text-align:center;"><button class="btn-sm btn-edit" onclick="editCtItem(' + i + ')">✏️ Sửa</button> <button class="btn-sm btn-del" onclick="deleteCtItem(' + i + ')">🗑️ Xóa</button></td></tr>').join('');
}

// =====================================================================
// [KHUNG 8/20] NHẬP TARGET NGÀY (TỰ CHIA CA 1 & 2 THEO TỶ LỆ OP)
// =====================================================================
let activeReasonCtx = null;

function loadShiftOpInputs() {
  const date = document.getElementById('planDate').value;
  const saved = getAreaOpForDate(date, currentTargetArea);
  document.getElementById('opHaveShift1').value = saved.s1;
  document.getElementById('opHaveShift2').value = saved.s2;
}

function saveShiftOp() {
  const date = document.getElementById('planDate').value;
  const s1 = parseFloat(document.getElementById('opHaveShift1').value) || 0;
  const s2 = parseFloat(document.getElementById('opHaveShift2').value) || 0;

  shiftOpHave[date + '_' + currentTargetArea] = { s1: s1, s2: s2 };
  localStorage.setItem('factory_shift_op_have', JSON.stringify(shiftOpHave));

  const totOp = s1 + s2;
  const ratio1 = totOp > 0 ? (s1 / totOp) : 0.5;

  document.querySelectorAll('#targetTableBody tr[data-ct]').forEach(tr => {
    const fg = tr.getAttribute('data-fg');
    const inDay = tr.querySelector('.in-tday');
    const dayVal = parseFloat(inDay ? inDay.value : 0) || 0;
    if (dayVal > 0 && fg) {
      const t1 = Math.round(dayVal * ratio1);
      const t2 = Math.max(0, dayVal - t1);
      const key = date + '_' + currentTargetArea + '_' + fg;
      if (!shiftData[key]) shiftData[key] = { t1: 0, o1: 0, t2: 0, o2: 0 };
      shiftData[key].t1 = t1;
      shiftData[key].t2 = t2;
      tr.querySelector('.in-t1').value = t1 || '';
      tr.querySelector('.in-t2').value = t2 || '';
    }
  });

  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  recalculateCurrentArea();
  scheduleCloudSave();
}

function updateDailyTargetCell(fg, val, inputEl) {
  const date = document.getElementById('planDate').value;
  const key = date + '_' + currentTargetArea + '_' + fg;
  if (!shiftData[key]) shiftData[key] = { t1: 0, o1: 0, t2: 0, o2: 0 };

  const dayQty = Math.max(0, Math.round(parseFloat(val) || 0));
  const op1 = parseFloat(document.getElementById('opHaveShift1').value) || 0;
  const op2 = parseFloat(document.getElementById('opHaveShift2').value) || 0;
  const totOp = op1 + op2;

  const ratio1 = totOp > 0 ? (op1 / totOp) : 0.5;
  const t1 = Math.round(dayQty * ratio1);
  const t2 = Math.max(0, dayQty - t1);

  shiftData[key].t1 = t1;
  shiftData[key].t2 = t2;
  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));

  if (inputEl) {
    const tr = inputEl.closest('tr');
    if (tr) {
      tr.querySelector('.in-t1').value = dayQty > 0 ? t1 : '';
      tr.querySelector('.in-t2').value = dayQty > 0 ? t2 : '';
    }
  }

  recalculateCurrentArea();
  scheduleCloudSave();
}

function updateShiftCell(fg, field, val, inputEl) {
  const date = document.getElementById('planDate').value;
  const key = date + '_' + currentTargetArea + '_' + fg;
  if (!shiftData[key]) shiftData[key] = { t1: 0, o1: 0, t2: 0, o2: 0 };
  shiftData[key][field] = parseFloat(val) || 0;
  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));

  if ((field === 't1' || field === 't2') && inputEl) {
    const tr = inputEl.closest('tr');
    if (tr) {
      const sumDay = (parseFloat(shiftData[key].t1) || 0) + (parseFloat(shiftData[key].t2) || 0);
      const inDay = tr.querySelector('.in-tday');
      if (inDay) inDay.value = sumDay > 0 ? sumDay : '';
    }
  }

  recalculateCurrentArea();
  scheduleCloudSave();
}
// =====================================================================
// [KHUNG 9/20] RENDER BẢNG NHẬP TARGET & OUTPUT (CHỐNG GIẬT & CHỐT SỔ)
// =====================================================================
let lockedDatesMap = JSON.parse(localStorage.getItem('factory_locked_dates')) || {};
let saveAuditLogs = JSON.parse(localStorage.getItem('factory_save_audit_logs')) || [];
let isUserTyping = false;
let typingIdleTimer = null;

function markUserTyping() {
  isUserTyping = true;
  clearTimeout(typingIdleTimer);
  typingIdleTimer = setTimeout(() => { isUserTyping = false; }, 4000);
}

function isDateLocked(dateIso) {
  return !!lockedDatesMap[dateIso];
}

function updateTargetLockUI(dateIso) {
  const badge = document.getElementById('targetLockBadge');
  if (!badge) return;
  const locked = isDateLocked(dateIso);
  if (locked) {
    badge.className = 'lock-badge locked';
    badge.innerText = '🔒 Đã chốt sổ (' + lockedDatesMap[dateIso].time + ') — Bấm mở khóa để sửa';
  } else {
    badge.className = 'lock-badge unlocked';
    badge.innerText = '🔓 Đang mở nhập liệu (Bấm Lưu Sheet để chốt sổ)';
  }
}

function toggleTargetDayLock() {
  const dateIso = document.getElementById('planDate').value;
  if (!isDateLocked(dateIso)) {
    alert('Dữ liệu ngày ' + dateIso + ' đang mở. Khi nhập xong bạn hãy bấm nút "☁️ Lưu Sheet & Chốt Sổ" để khóa bảo vệ.');
    return;
  }

  const pass = prompt('Dữ liệu ngày ' + dateIso + ' đã chốt sổ!\nNhập mật khẩu Admin để mở khóa chỉnh sửa (Mặc định: 1234):');
  if (pass === null) return;
  if (pass !== ADMIN_PASS) {
    alert('Sai mật khẩu! Không thể mở khóa chỉnh sửa.');
    return;
  }

  const reason = prompt('Nhập lý do mở khóa sửa dữ liệu ngày ' + dateIso + ' (Để lưu lịch sử truy vết):', 'Cập nhật bổ sung sản lượng cuối ca');
  if (reason === null) return;

  delete lockedDatesMap[dateIso];
  localStorage.setItem('factory_locked_dates', JSON.stringify(lockedDatesMap));

  saveAuditLogs.unshift({
    time: new Date().toLocaleString('vi-VN'),
    date: dateIso,
    area: currentTargetArea,
    action: 'MỞ KHÓA SỬA DỮ LIỆU',
    note: reason || 'Mở khóa chỉnh sửa'
  });
  localStorage.setItem('factory_save_audit_logs', JSON.stringify(saveAuditLogs));

  renderTargetTable();
  scheduleCloudSave();
  setStatus('Đã mở khóa ngày ' + dateIso + ' & ghi nhận lịch sử truy vết');
}

function renderTargetTable() {
  const tabsEl = document.getElementById('targetAreaTabs');
  if (!tabsEl) return;

  const areas = getAreas();
  if (!areas.includes(currentTargetArea)) currentTargetArea = areas[0];

  tabsEl.innerHTML = areas.map(a => {
    const safeA = a.replace(/'/g, "\\'");
    return '<div class="tab ' + (a === currentTargetArea ? 'active' : '') + '" onclick="currentTargetArea=\'' + safeA + '\';renderTargetTable()">' + a + '</div>';
  }).join('');

  renderProjMultiDropdown('target', 'targetProjDrop', 'targetProjLabel', currentTargetArea);

  const date = document.getElementById('planDate').value;
  updateTargetLockUI(date);
  const locked = isDateLocked(date);
  const disAttr = locked ? ' disabled' : '';

  const haveObj = getAreaOpForDate(date, currentTargetArea);
  document.getElementById('opHaveShift1').value = haveObj.s1;
  document.getElementById('opHaveShift2').value = haveObj.s2;
  document.getElementById('opHaveShift1').disabled = locked;
  document.getElementById('opHaveShift2').disabled = locked;

  const rows = db[currentTargetArea] || [];
  const selProjs = Array.isArray(selectedProjsState.target) ? selectedProjsState.target : ['ALL'];
  const fgFilter = (document.getElementById('filterFgInput').value || '').trim().toLowerCase();

  const filtered = rows.filter(r => {
    const mProj = selProjs.includes('ALL') || selProjs.includes(String(r['Project']).trim());
    const mFg = !fgFilter || String(r['Finish goods']).toLowerCase().includes(fgFilter);
    return mProj && mFg;
  });

  const tbody = document.getElementById('targetTableBody');
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="15" style="text-align:center; padding:20px;">Không tìm thấy mã hàng phù hợp tại <b>' + currentTargetArea + '</b>.</td></tr>';
    recalculateCurrentArea();
    return;
  }

  const safeArea = currentTargetArea.replace(/'/g, "\\'");
  tbody.innerHTML = filtered.map((r, i) => {
    const fg = String(r['Finish goods']), ct = parseFloat(r['Cycletime']) || 0, safeFg = fg.replace(/'/g, "\\'");
    const saved = shiftData[date + '_' + currentTargetArea + '_' + fg] || { t1: 0, o1: 0, t2: 0, o2: 0 };
    const dayTarget = (parseFloat(saved.t1) || 0) + (parseFloat(saved.t2) || 0);
    const hasNote = (saved.reasonCat || saved.reasonDetail) ? '1' : '0';

    return '<tr data-ct="' + ct + '" data-hasnote="' + hasNote + '">' +
      '<td>' + (i + 1) + '</td><td><b>' + r['Project'] + '</b></td><td>' + fg + '</td><td class="num">' + ct + '</td>' +
      '<td class="num cap-cell">0</td><td class="num pph-cell">-</td>' +
      '<td class="num"><input type="number" class="tbl-input in-day-target" data-fg="' + safeFg + '" value="' + (dayTarget || '') + '" placeholder="0"' + disAttr + ' oninput="onDayTargetInput(this)"></td>' +
      '<td class="num"><input type="number" class="tbl-input in-t1" data-fg="' + safeFg + '" value="' + (saved.t1 || '') + '" placeholder="0"' + disAttr + ' oninput="onShiftCellInput(this)"></td>' +
      '<td class="num"><input type="number" class="tbl-input in-o1" data-fg="' + safeFg + '" value="' + (saved.o1 || '') + '" placeholder="0"' + disAttr + ' oninput="onShiftCellInput(this)"></td>' +
      '<td class="num op-s1">0.00</td>' +
      '<td class="num"><input type="number" class="tbl-input in-t2" data-fg="' + safeFg + '" value="' + (saved.t2 || '') + '" placeholder="0"' + disAttr + ' oninput="onShiftCellInput(this)"></td>' +
      '<td class="num"><input type="number" class="tbl-input in-o2" data-fg="' + safeFg + '" value="' + (saved.o2 || '') + '" placeholder="0"' + disAttr + ' oninput="onShiftCellInput(this)"></td>' +
      '<td class="num op-s2">0.00</td>' +
      '<td class="num row-rate">-</td>' +
      '<td class="row-note-cell" data-area="' + safeArea + '" data-fg="' + safeFg + '" style="text-align:center;">-</td></tr>';
  }).join('');

  recalculateCurrentArea();
}

function onDayTargetInput(el) {
  markUserTyping();
  const tr = el.closest('tr');
  const fg = el.getAttribute('data-fg');
  const dayVal = Math.max(0, Math.round(parseFloat(el.value) || 0));

  const op1 = parseFloat(document.getElementById('opHaveShift1').value) || 0;
  const op2 = parseFloat(document.getElementById('opHaveShift2').value) || 0;
  const totOp = op1 + op2;
  const ratio1 = totOp > 0 ? (op1 / totOp) : 0.5;

  const t1 = Math.round(dayVal * ratio1);
  const t2 = Math.max(0, dayVal - t1);

  tr.querySelector('.in-t1').value = t1 || '';
  tr.querySelector('.in-t2').value = t2 || '';

  const date = document.getElementById('planDate').value;
  const key = date + '_' + currentTargetArea + '_' + fg;
  const prev = shiftData[key] || {};
  shiftData[key] = {
    ...prev,
    t1: t1,
    o1: parseFloat(tr.querySelector('.in-o1').value) || 0,
    t2: t2,
    o2: parseFloat(tr.querySelector('.in-o2').value) || 0
  };
  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  recalculateCurrentArea();
}

function onShiftCellInput(el) {
  markUserTyping();
  const tr = el.closest('tr');
  const fg = el.getAttribute('data-fg');
  const vt1 = parseFloat(tr.querySelector('.in-t1').value) || 0;
  const vo1 = parseFloat(tr.querySelector('.in-o1').value) || 0;
  const vt2 = parseFloat(tr.querySelector('.in-t2').value) || 0;
  const vo2 = parseFloat(tr.querySelector('.in-o2').value) || 0;

  const dayEl = tr.querySelector('.in-day-target');
  if (dayEl) dayEl.value = (vt1 + vt2) || '';

  const date = document.getElementById('planDate').value;
  const key = date + '_' + currentTargetArea + '_' + fg;
  const prev = shiftData[key] || {};
  shiftData[key] = { ...prev, t1: vt1, o1: vo1, t2: vt2, o2: vo2 };
  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  recalculateCurrentArea();
}
// ==================== [HẾT KHUNG JS 9/20] ====================

// =====================================================================
// [KHUNG 10/20] TÍNH TOÁN TỔNG OP CẦN (NGÀY), OP TỪNG CA & THẺ KPI
// =====================================================================
function recalculateCurrentArea() {
  const date = document.getElementById('planDate').value;
  const workMin = parseFloat(document.getElementById('workMinutes').value) || 620;
  const eff = (parseFloat(document.getElementById('efficiency').value) || 90) / 100;
  const effMinPer100 = workMin * eff * 100;
  let t1 = 0, o1 = 0, op1 = 0, t2 = 0, o2 = 0, op2 = 0, sumTotalOp = 0;

  document.querySelectorAll('#targetTableBody tr[data-ct]').forEach(tr => {
    const ct = parseFloat(tr.getAttribute('data-ct')) || 0;
    const vt1 = parseFloat(tr.querySelector('.in-t1').value) || 0;
    const vo1 = parseFloat(tr.querySelector('.in-o1').value) || 0;
    const vt2 = parseFloat(tr.querySelector('.in-t2').value) || 0;
    const vo2 = parseFloat(tr.querySelector('.in-o2').value) || 0;

    const cap = ct > 0 ? Math.floor(effMinPer100 / ct) : 0;
    const need1 = (ct > 0 && effMinPer100 > 0) ? (vt1 * ct) / effMinPer100 : 0;
    const need2 = (ct > 0 && effMinPer100 > 0) ? (vt2 * ct) / effMinPer100 : 0;
    const rowTotalOp = need1 + need2;
    sumTotalOp += rowTotalOp;

    const rowT = vt1 + vt2, rowO = vo1 + vo2;

    tr.querySelector('.cap-cell').innerText = cap.toLocaleString();
    const pphEl = tr.querySelector('.pph-cell');
    if (pphEl) {
      pphEl.innerHTML = rowTotalOp > 0
        ? ('<span class="pph-badge" title="Tổng OP cần cả ngày (Ca 1 + Ca 2)">' + rowTotalOp.toFixed(2) + ' OP</span>')
        : '-';
    }

    tr.querySelector('.op-s1').innerText = need1.toFixed(2);
    tr.querySelector('.op-s2').innerText = need2.toFixed(2);

    const rateEl = tr.querySelector('.row-rate');
    const noteCell = tr.querySelector('.row-note-cell');
    const hasNote = tr.getAttribute('data-hasnote') === '1';
    const safeArea = noteCell ? noteCell.getAttribute('data-area') : '';
    const safeFg = noteCell ? noteCell.getAttribute('data-fg') : '';

    if (rowT > 0) {
      const pct = (rowO / rowT) * 100;
      rateEl.innerHTML = '<span class="loss-pill ' + (pct >= 100 ? 'pill-green' : 'pill-red') + '">' + pct.toFixed(1) + '%</span>';
      if (noteCell) {
        if (rowO < rowT || hasNote) {
          const btnCls = hasNote ? 'btn-note-saved' : 'btn-note-warn';
          const btnTxt = hasNote ? '📋 Xem/Sửa lý do' : '⚠️ Nhập nguyên nhân';
          noteCell.innerHTML = '<button type="button" class="' + btnCls + '" onclick="openReasonModal(\'' + date + '\', \'' + safeArea + '\', \'' + safeFg + '\')">' + btnTxt + '</button>';
        } else {
          noteCell.innerHTML = '<span style="color:var(--accent-emerald); font-size:12px; font-weight:700;">✔ Đạt</span>';
        }
      }
    } else {
      rateEl.innerText = '-';
      if (noteCell) noteCell.innerText = '-';
    }

    t1 += vt1; o1 += vo1; op1 += need1;
    t2 += vt2; o2 += vo2; op2 += need2;
  });

  const sumAllT = t1 + t2, sumAllO = o1 + o2;
  const allPct = sumAllT > 0 ? ((sumAllO / sumAllT) * 100).toFixed(1) + '%' : '-';

  document.getElementById('targetTableFoot').innerHTML = '<tr><td colspan="5">TỔNG CỘNG KHU VỰC (' + currentTargetArea + ')</td>' +
    '<td class="num" style="color:var(--accent-purple); font-weight:800;">' + (sumTotalOp > 0 ? sumTotalOp.toFixed(2) + ' OP' : '-') + '</td>' +
    '<td class="num" style="color:var(--accent-teal);">' + sumAllT.toLocaleString() + '</td>' +
    '<td class="num">' + t1.toLocaleString() + '</td><td class="num">' + o1.toLocaleString() + '</td><td class="num" style="color:var(--accent-teal);">' + op1.toFixed(2) + '</td>' +
    '<td class="num">' + t2.toLocaleString() + '</td><td class="num">' + o2.toLocaleString() + '</td><td class="num" style="color:var(--accent-teal);">' + op2.toFixed(2) + '</td>' +
    '<td class="num">' + allPct + '</td><td></td></tr>';

  const have1 = parseFloat(document.getElementById('opHaveShift1').value) || 0;
  const have2 = parseFloat(document.getElementById('opHaveShift2').value) || 0;
  const gap1 = have1 - op1, gap2 = have2 - op2;
  const safeCurArea = currentTargetArea.replace(/'/g, "\\'");

  const warnBtn1 = gap1 < -0.05
    ? ' <button type="button" class="btn-smart-suggest" onclick="openSmartAllocationPopup(\'' + safeCurArea + '\')">💡 Thiếu ' + Math.abs(gap1).toFixed(1) + ' OP — Xem gợi ý chạy mã</button>'
    : '';
  const warnBtn2 = gap2 < -0.05
    ? ' <button type="button" class="btn-smart-suggest" onclick="openSmartAllocationPopup(\'' + safeCurArea + '\')">💡 Thiếu ' + Math.abs(gap2).toFixed(1) + ' OP — Xem gợi ý chạy mã</button>'
    : '';

  document.getElementById('areaShiftSummary').innerHTML =
    '<div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;"><b>CA 1:</b> Target <b>' + t1.toLocaleString() + '</b> | Output <b>' + o1.toLocaleString() + '</b> | OP Cần <b>' + op1.toFixed(2) + '</b> / Có <b>' + have1 + '</b> | Gap <span class="' + (gap1 < 0 ? 'gap-neg' : 'gap-pos') + '">' + (gap1 >= 0 ? '+' : '') + gap1.toFixed(2) + '</span>' + warnBtn1 + '</div>' +
    '<div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;"><b>CA 2:</b> Target <b>' + t2.toLocaleString() + '</b> | Output <b>' + o2.toLocaleString() + '</b> | OP Cần <b>' + op2.toFixed(2) + '</b> / Có <b>' + have2 + '</b> | Gap <span class="' + (gap2 < 0 ? 'gap-neg' : 'gap-pos') + '">' + (gap2 >= 0 ? '+' : '') + gap2.toFixed(2) + '</span>' + warnBtn2 + '</div>';
}

function buildNeonKpiCard(title, subTop, valText, pillText, pillClass, valClass, pct, ringColor, isWarn, clickAction) {
  const clamped = Math.max(0, Math.min(100, pct));
  const r = 27, c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  const titleCls = valClass.replace('val-', 'title-');
  const warnCls = isWarn ? 'warn-glow' : '';
  const clickCls = clickAction ? 'clickable-kpi' : '';
  const onclickAttr = clickAction ? (' onclick="' + clickAction + '"') : '';
  const hintIcon = clickAction ? '<span class="kpi-link-hint">Chi tiết ↗</span>' : '';

  return '<div class="kpi-subcard ' + warnCls + ' ' + clickCls + '"' + onclickAttr + '><div class="kpi-info">' +
    '<div class="kpi-title ' + titleCls + '">' + title + hintIcon + '</div>' +
    '<div class="kpi-left-col"><div class="kpi-sub">' + subTop + '</div><div class="kpi-val ' + valClass + '">' + valText + '</div>' +
    '<span class="loss-pill ' + pillClass + '">' + pillText + '</span></div></div>' +
    '<div class="ring-box"><svg width="66" height="66" viewBox="0 0 66 66">' +
    '<circle cx="33" cy="33" r="' + r + '" fill="none" stroke="var(--ring-track)" stroke-width="6"/>' +
    '<circle cx="33" cy="33" r="' + r + '" fill="none" stroke="' + ringColor + '" stroke-width="6" stroke-dasharray="' + c + '" stroke-dashoffset="' + offset + '" stroke-linecap="round" transform="rotate(-90 33 33)"/></svg>' +
    '<div class="ring-label">' + Math.round(pct) + '%</div></div></div>';
}
// ==================== [HẾT KHUNG JS 10/20] ====================
// =====================================================================
// [KHUNG 11/20] TÍNH TOÁN CHỈ SỐ TỔNG HỢP (CÓ QUY ĐỔI HIỆU SUẤT ĐIỀU CHUYỂN)
// =====================================================================
function getDatesInSelectedPeriod(periodMode, anchorDate) {
  if (periodMode === 'WEEK') return getWeekDays(anchorDate).map(d => d.iso);
  if (periodMode === 'MONTH') {
    const ym = document.getElementById('dashMonth').value || anchorDate.slice(0, 7);
    const [y, m] = ym.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    let list = [];
    for (let d = 1; d <= daysInMonth; d++) list.push(ym + '-' + String(d).padStart(2, '0'));
    return list;
  }
  if (periodMode === 'YEAR') {
    const yr = document.getElementById('dashYear').value || anchorDate.slice(0, 4);
    let set = new Set();
    Object.keys(shiftData).forEach(k => { if (k.startsWith(yr + '-')) set.add(k.slice(0, 10)); });
    if (set.size === 0) set.add(anchorDate);
    return Array.from(set).sort();
  }
  return [anchorDate];
}

function getTransferEffPenalty(dateIso, areaName, shiftKey, mainEffPct) {
  const logs = (typeof transferLogs !== 'undefined' && transferLogs[dateIso]) ? transferLogs[dateIso] : [];
  let penalty = 0;
  logs.forEach(item => {
    if (item.to === areaName && item.shift === shiftKey) {
      const trEff = parseFloat(item.effPct) || mainEffPct;
      const ratio = mainEffPct > 0 ? (trEff / mainEffPct) : 1;
      const equivOp = item.op * ratio;
      penalty += (item.op - equivOp);
    }
  });
  return penalty;
}

function computeFactoryStats(date, shiftMode, filterArea, opts) {
  const options = opts || {};
  const periodMode = options.periodMode || 'DAY';
  const filterProjs = Array.isArray(options.filterProjs) ? options.filterProjs : ['ALL'];
  const filterFg = (options.filterFg || '').trim().toLowerCase();

  const dateList = getDatesInSelectedPeriod(periodMode, date);
  const workMin = parseFloat(document.getElementById('workMinutes').value) || 620;
  const mainEffPct = parseFloat(document.getElementById('efficiency').value) || 90;
  const eff = mainEffPct / 100;
  const effMinPer100 = workMin * eff * 100;
  const areas = getAreas();
  const activeAreas = (!filterArea || filterArea === 'ALL') ? areas : [filterArea];

  let grandT = 0, grandForecast = 0, grandO = 0, grandNeed = 0, grandHave = 0, areaStats = [];

  activeAreas.forEach(area => {
    const rows = (db[area] || []).filter(r => {
      const mProj = filterProjs.includes('ALL') || filterProjs.includes(String(r['Project']).trim());
      const mFg = !filterFg || String(r['Finish goods']).toLowerCase().includes(filterFg);
      return mProj && mFg;
    });

    let aT1 = 0, aO1 = 0, aNeed1 = 0, aT2 = 0, aO2 = 0, aNeed2 = 0, h1Sum = 0, h2Sum = 0;

    dateList.forEach(dIso => {
      let dayT1 = 0, dayT2 = 0;
      rows.forEach(r => {
        const fg = String(r['Finish goods']), ct = parseFloat(r['Cycletime']) || 0;
        const saved = shiftData[dIso + '_' + area + '_' + fg] || { t1: 0, o1: 0, t2: 0, o2: 0 };
        const vt1 = parseFloat(saved.t1) || 0, vo1 = parseFloat(saved.o1) || 0;
        const vt2 = parseFloat(saved.t2) || 0, vo2 = parseFloat(saved.o2) || 0;

        aT1 += vt1; aO1 += vo1; dayT1 += vt1;
        aT2 += vt2; aO2 += vo2; dayT2 += vt2;
        if (ct > 0 && effMinPer100 > 0) {
          aNeed1 += (vt1 * ct) / effMinPer100;
          aNeed2 += (vt2 * ct) / effMinPer100;
        }
      });

      const isSun = new Date(dIso + 'T00:00:00').getDay() === 0;
      const haveObj = getAreaOpForDate(dIso, area);
      const rawH1 = (isSun && !shiftOpHave[dIso + '_' + area]) ? 0 : (parseFloat(haveObj.s1) || 0);
      const rawH2 = (isSun && !shiftOpHave[dIso + '_' + area]) ? 0 : (parseFloat(haveObj.s2) || 0);

      // Quy đổi OP hiệu dụng sau khi tính chênh lệch hiệu suất của nhân sự điều chuyển
      const pen1 = getTransferEffPenalty(dIso, area, 'S1', mainEffPct);
      const pen2 = getTransferEffPenalty(dIso, area, 'S2', mainEffPct);
      const h1 = Math.max(0, rawH1 - pen1);
      const h2 = Math.max(0, rawH2 - pen2);

      if (periodMode === 'DAY' || (dayT1 + dayT2) > 0 || shiftOpHave[dIso + '_' + area]) {
        h1Sum += h1; h2Sum += h2;
      }
    });

    const aT = shiftMode === 'S1' ? aT1 : (shiftMode === 'S2' ? aT2 : (aT1 + aT2));
    const aO = shiftMode === 'S1' ? aO1 : (shiftMode === 'S2' ? aO2 : (aO1 + aO2));
    const aNeed = shiftMode === 'S1' ? aNeed1 : (shiftMode === 'S2' ? aNeed2 : (aNeed1 + aNeed2));
    const aHave = shiftMode === 'S1' ? h1Sum : (shiftMode === 'S2' ? h2Sum : (h1Sum + h2Sum));

    const gap = aHave - aNeed;
    const rate = aT > 0 ? (aO / aT) * 100 : 0;
    const opRatio = aNeed > 0 ? Math.min(1, aHave / aNeed) : 1;
    const aForecast = Math.round(aT * opRatio);
    const forecastRate = aT > 0 ? (aForecast / aT) * 100 : 0;

    grandT += aT; grandForecast += aForecast; grandO += aO;
    grandNeed += aNeed; grandHave += aHave;

    areaStats.push({
      area: area, t: aT, forecast: aForecast, forecastRate: forecastRate,
      o: aO, rate: rate, need: aNeed, have: aHave, gap: gap,
      need1: aNeed1, have1: h1Sum, gap1: h1Sum - aNeed1,
      need2: aNeed2, have2: h2Sum, gap2: h2Sum - aNeed2
    });
  });

  return { grandT, grandForecast, grandO, grandNeed, grandHave, areaStats };
}
// ==================== [HẾT KHUNG JS 11/20] ====================

// =====================================================================
// [KHUNG 12/20] POPUP XEM CHI TIẾT CÁC VẤN ĐỀ KHÔNG ĐẠT TARGET
// =====================================================================
function openAreaIssuesPopup(areaFilter) {
  const periodMode = document.getElementById('dashPeriodMode').value;
  const date = document.getElementById('dashDate').value || document.getElementById('planDate').value;
  const dateList = getDatesInSelectedPeriod(periodMode, date);
  const areas = (!areaFilter || areaFilter === 'ALL') ? getAreas() : [areaFilter];

  let itemsHtml = [];
  dateList.forEach(dIso => {
    areas.forEach(area => {
      (db[area] || []).forEach(r => {
        const fg = String(r['Finish goods']);
        const key = dIso + '_' + area + '_' + fg;
        const sv = shiftData[key];
        if (!sv) return;
        const totT = (parseFloat(sv.t1) || 0) + (parseFloat(sv.t2) || 0);
        const totO = (parseFloat(sv.o1) || 0) + (parseFloat(sv.o2) || 0);
        if (totT > 0 && totO < totT) {
          const shortQty = totT - totO;
          const cat = sv.reasonCat || 'Chưa phân loại';
          const detail = sv.reasonDetail || 'Chưa nhập chi tiết nguyên nhân';
          const action = sv.reasonAction || 'Chưa cập nhật hướng khắc phục';
          itemsHtml.push(
            '<div class="transfer-card warn" style="margin-bottom:10px;">' +
              '<div style="display:flex; justify-content:space-between; font-weight:800; color:#f43f5e;">' +
                '<span>📌 ' + area + ' — ' + fg + ' (' + r['Project'] + ')</span>' +
                '<span>Ngày ' + dIso + '</span>' +
              '</div>' +
              '<div>• <b>Sản lượng:</b> Đạt <b>' + totO.toLocaleString() + '</b> / ' + totT.toLocaleString() + ' pcs (Hụt <b class="gap-neg">-' + shortQty.toLocaleString() + ' pcs</b>)</div>' +
              '<div>• <b>Nhóm nguyên nhân:</b> <span class="loss-pill pill-orange">' + cat + '</span></div>' +
              '<div>• <b>Chi tiết vấn đề:</b> ' + detail + '</div>' +
              '<div>• <b>Hướng xử lý:</b> ' + action + '</div>' +
            '</div>'
          );
        }
      });
    });
  });

  document.getElementById('reasonModalTitle').innerText = '🔍 CHI TIẾT VẤN ĐỀ KHÔNG ĐẠT TARGET (' + (areaFilter === 'ALL' ? 'TOÀN XƯỞNG' : areaFilter) + ')';
  document.getElementById('reasonModalBody').innerHTML = itemsHtml.length > 0
    ? itemsHtml.join('')
    : '<div style="text-align:center; padding:20px;">Không có mã hàng nào bị hụt Target trong khoảng thời gian đã chọn.</div>';
  document.getElementById('reasonModal').classList.add('open');
}
// =====================================================================
// [KHUNG 13/20] HỆ THỐNG 3 VÙNG RAG, BIỂU ĐỒ BOTTLENECK, OUTPUT & PARETO
// =====================================================================
function getRagStatusInfo(need, have) {
  if (have <= 0 && need <= 0) return { cls: 'rag-opt', barCls: 'need-opt', pillCls: 'pill-teal', label: 'Chưa chạy', util: 0 };
  const util = have > 0 ? (need / have) * 100 : 999;
  if (util > 100.5) return { cls: 'rag-over', barCls: 'need-over', pillCls: 'pill-red', label: 'Quá tải (' + util.toFixed(0) + '%)', util: util };
  if (util >= 85) return { cls: 'rag-opt', barCls: 'need-opt', pillCls: 'pill-green', label: 'Tối ưu (' + util.toFixed(0) + '%)', util: util };
  return { cls: 'rag-waste', barCls: 'need-waste', pillCls: 'pill-orange', label: 'Lãng phí (' + util.toFixed(0) + '%)', util: util };
}

function renderCapacityBottleneckChart(areaStats) {
  const box = document.getElementById('capacityColumnChart');
  if (!box) return;
  let maxOp = 1;
  areaStats.forEach(st => { maxOp = Math.max(maxOp, st.need, st.have); });

  box.innerHTML = areaStats.map(st => {
    const safeArea = st.area.replace(/'/g, "\\'");
    const rag = getRagStatusInfo(st.need, st.have);
    const hNeed = Math.round((st.need / maxOp) * 135);
    const hHave = Math.round((st.have / maxOp) * 135);
    const isBottleneck = rag.util > 100.5;

    return '<div class="col-group" onclick="jumpToDetail(\'input-target\', \'' + safeArea + '\')" title="Xám: OP Hiện Có | Màu: OP Cần">' +
      '<div class="col-bars-pair">' +
        '<div class="col-bar have-bar" style="height:' + hHave + 'px;"><span class="col-bar-val">' + st.have.toFixed(0) + '</span></div>' +
        '<div class="col-bar ' + rag.barCls + '" style="height:' + hNeed + 'px;"><span class="col-bar-val">' + st.need.toFixed(1) + '</span></div>' +
      '</div>' +
      '<div class="col-lbl">' + (isBottleneck ? '🔥 ' : '') + st.area + '</div>' +
      '<div class="col-util-tag" style="color:' + (isBottleneck ? '#f43f5e' : 'var(--text-sub)') + ';">' + rag.util.toFixed(0) + '% tải</div>' +
    '</div>';
  }).join('');
}

function renderOutputVsTargetChart(areaStats, grandT, grandO) {
  const box = document.getElementById('outputVsTargetColumnChart');
  const badge = document.getElementById('outputTargetTotalBadge');
  if (!box) return;

  const overallRate = grandT > 0 ? ((grandO / grandT) * 100).toFixed(1) : '0.0';
  if (badge) {
    badge.innerText = 'Toàn xưởng: ' + grandO.toLocaleString() + ' / ' + grandT.toLocaleString() + ' pcs (' + overallRate + '%)';
  }

  let maxQty = 1;
  areaStats.forEach(st => { maxQty = Math.max(maxQty, st.t, st.o); });

  box.innerHTML = areaStats.map(st => {
    const safeArea = st.area.replace(/'/g, "\\'");
    const hTarget = Math.round((st.t / maxQty) * 140);
    const hOutput = Math.round((st.o / maxQty) * 140);
    const rate = st.t > 0 ? (st.o / st.t) * 100 : 0;

    let outCls = 'out-low';
    let rateColor = '#f43f5e';
    if (st.t === 0) {
      rateColor = 'var(--text-sub)';
    } else if (rate >= 95) {
      outCls = 'out-good';
      rateColor = '#10b981';
    } else if (rate >= 80) {
      outCls = 'out-warn';
      rateColor = '#f59e0b';
    }

    const fmtT = st.t >= 1000 ? (st.t / 1000).toFixed(1) + 'k' : st.t;
    const fmtO = st.o >= 1000 ? (st.o / 1000).toFixed(1) + 'k' : st.o;

    return '<div class="col-group" onclick="openAreaIssuesPopup(\'' + safeArea + '\')" title="' + st.area + ': Thực tế ' + st.o.toLocaleString() + ' / Kế hoạch ' + st.t.toLocaleString() + ' pcs">' +
      '<div class="col-bars-pair">' +
        '<div class="col-bar target-bar" style="height:' + hTarget + 'px;"><span class="col-bar-val">' + fmtT + '</span></div>' +
        '<div class="col-bar ' + outCls + '" style="height:' + hOutput + 'px;"><span class="col-bar-val">' + fmtO + '</span></div>' +
      '</div>' +
      '<div class="col-lbl">' + st.area + '</div>' +
      '<div class="col-util-tag" style="color:' + rateColor + '; font-weight:800;">' + (st.t > 0 ? rate.toFixed(1) + '% đạt' : 'Chưa chạy') + '</div>' +
    '</div>';
  }).join('');
}

function renderParetoLossChart(dateList, filterArea, filterProjs, filterFg) {
  const box = document.getElementById('paretoLossChart');
  const badge = document.getElementById('paretoTotalLossBadge');
  if (!box) return;

  const areas = (!filterArea || filterArea === 'ALL') ? getAreas() : [filterArea];
  const projs = Array.isArray(filterProjs) ? filterProjs : ['ALL'];
  const fgStr = (filterFg || '').trim().toLowerCase();

  let lossMap = {};
  let totalLost = 0;

  dateList.forEach(dIso => {
    areas.forEach(area => {
      (db[area] || []).forEach(r => {
        const p = String(r['Project'] || '').trim();
        const fg = String(r['Finish goods'] || '').trim();
        if (!projs.includes('ALL') && !projs.includes(p)) return;
        if (fgStr && !fg.toLowerCase().includes(fgStr)) return;

        const sv = shiftData[dIso + '_' + area + '_' + fg];
        if (!sv) return;
        const totT = (parseFloat(sv.t1) || 0) + (parseFloat(sv.t2) || 0);
        const totO = (parseFloat(sv.o1) || 0) + (parseFloat(sv.o2) || 0);
        if (totT > 0 && totO < totT) {
          const lost = totT - totO;
          const cat = sv.reasonCat || 'Chưa phân loại nguyên nhân';
          lossMap[cat] = (lossMap[cat] || 0) + lost;
          totalLost += lost;
        }
      });
    });
  });

  if (badge) badge.innerText = 'Tổng hụt: ' + totalLost.toLocaleString() + ' pcs';
  const sorted = Object.keys(lossMap).map(k => ({ cat: k, qty: lossMap[k] })).sort((a, b) => b.qty - a.qty);

  if (sorted.length === 0) {
    box.innerHTML = '<div style="text-align:center; padding:35px 10px; color:var(--text-sub); font-size:13px;">✅ Không phát sinh sản lượng bị hụt trong khoảng thời gian đã chọn.</div>';
    return;
  }

  let cumQty = 0;
  box.innerHTML = sorted.slice(0, 5).map(item => {
    cumQty += item.qty;
    const pct = totalLost > 0 ? (item.qty / totalLost) * 100 : 0;
    const cumPct = totalLost > 0 ? (cumQty / totalLost) * 100 : 0;
    return '<div class="pareto-row">' +
      '<div class="pareto-top">' +
        '<span>' + item.cat + '</span>' +
        '<span><b style="color:#f43f5e;">-' + item.qty.toLocaleString() + ' pcs</b> (' + pct.toFixed(1) + '% | Lũy kế: ' + cumPct.toFixed(0) + '%)</span>' +
      '</div>' +
      '<div class="pareto-track"><div class="pareto-fill" style="width:' + pct + '%;"></div></div>' +
    '</div>';
  }).join('');
}
// ==================== [HẾT KHUNG JS 13/20] ====================

// =====================================================================
// [KHUNG 14/20] POPUP TRUY VẾT CHI TIẾT KHI BẤM VÀO TỪNG THẺ KPI
// =====================================================================
function openKpiDetailPopup(mode) {
  const periodMode = document.getElementById('dashPeriodMode').value;
  const date = document.getElementById('dashDate').value || document.getElementById('planDate').value;
  const shiftMode = document.getElementById('dashShiftFilter').value;
  const selVal = document.getElementById('dashAreaFilter').value || 'ALL';
  const fgVal = document.getElementById('dashFgFilter').value || '';

  const stats = computeFactoryStats(date, shiftMode, selVal, {
    periodMode: periodMode, filterProjs: selectedProjsState.dash, filterFg: fgVal
  });

  const modalBox = document.querySelector('#reasonModal .modal-box');
  if (modalBox) modalBox.classList.add('wide-modal');

  let titleTxt = '', subHint = '', tableRows = '';

  if (mode === 'FORECAST') {
    titleTxt = '🎯 PHÂN TÍCH DỰ BÁO KHẢ THI THEO NĂNG LỰC OP (' + date + ')';
    subHint = 'Đối chiếu Kế hoạch (Target) với Sản lượng tối đa có thể đạt được dựa trên số OP hiện có';
    const bodyRows = stats.areaStats.map(st => {
      const safeA = st.area.replace(/'/g, "\\'");
      const lost = Math.max(0, st.t - st.forecast);
      const badge = lost > 0
        ? '<span class="loss-pill pill-red">Hụt -' + lost.toLocaleString() + ' pcs</span>'
        : '<span class="loss-pill pill-green">Đạt 100%</span>';
      return '<tr><td><b>' + st.area + '</b></td><td class="num">' + st.t.toLocaleString() + '</td>' +
        '<td class="num" style="font-weight:800; color:var(--accent-teal);">' + st.forecast.toLocaleString() + '</td>' +
        '<td class="num">' + st.forecastRate.toFixed(1) + '%</td><td>' + badge + '</td>' +
        '<td style="text-align:center;"><button class="btn-trace-pill" onclick="closeReasonModal(); jumpToDetail(\'input-target\', \'' + safeA + '\')">Truy vết →</button></td></tr>';
    }).join('');
    tableRows = '<table class="pro-alert-table"><thead><tr><th>Khu Vực</th><th class="num">Kế Hoạch</th><th class="num">Dự Báo Đạt</th><th class="num">Khả Thi</th><th>Đánh Giá</th><th style="text-align:center;">Liên Kết</th></tr></thead><tbody>' + bodyRows + '</tbody></table>';
  } else if (mode === 'LOAD') {
    titleTxt = '👥 PHÂN TÍCH TẢI NHÂN LỰC & CẢNH BÁO 3 VÙNG RAG (' + date + ')';
    subHint = 'Đánh giá hiệu suất sử dụng nhân lực: <85% Lãng phí | 85-100% Tối ưu | >100% Quá tải Bottleneck';
    const bodyRows = stats.areaStats.map(st => {
      const safeA = st.area.replace(/'/g, "\\'");
      const rag = getRagStatusInfo(st.need, st.have);
      const gTxt = (st.gap >= 0 ? '+' : '') + st.gap.toFixed(2);
      return '<tr><td><b>' + st.area + '</b></td><td class="num">' + st.have.toFixed(1) + ' OP</td>' +
        '<td class="num" style="font-weight:800;">' + st.need.toFixed(2) + ' OP</td>' +
        '<td class="num ' + (st.gap < 0 ? 'gap-neg' : 'gap-pos') + '">' + gTxt + ' OP</td>' +
        '<td><span class="loss-pill ' + rag.pillCls + '">' + rag.label + '</span></td>' +
        '<td style="text-align:center;"><button class="btn-trace-pill" onclick="closeReasonModal(); jumpToDetail(\'transfer\', \'' + safeA + '\')">Điều phối →</button></td></tr>';
    }).join('');
    tableRows = '<table class="pro-alert-table"><thead><tr><th>Khu Vực</th><th class="num">OP Có</th><th class="num">OP Cần</th><th class="num">Gap OP</th><th>Trạng Thái Tải</th><th style="text-align:center;">Liên Kết</th></tr></thead><tbody>' + bodyRows + '</tbody></table>';
  } else if (mode === 'MANPOWER_LOSS') {
    titleTxt = '⚠️ CHI TIẾT SẢN LƯỢNG HỤT DO THIẾU NHÂN LỰC (OP)';
    subHint = 'Danh sách các khu vực bị mất sản lượng ngay từ đầu ca do thiếu OP so với định mức Cycletime';
    const lossAreas = stats.areaStats.filter(st => st.t > st.forecast);
    if (lossAreas.length === 0) {
      tableRows = '<div class="transfer-card ok">✅ Tất cả các khu vực đều đủ 100% nhân lực đáp ứng Target, không có sản lượng hụt do thiếu người.</div>';
    } else {
      const bodyRows = lossAreas.map(st => {
        const safeA = st.area.replace(/'/g, "\\'");
        const lost = st.t - st.forecast;
        return '<tr><td><b>' + st.area + '</b></td><td class="num gap-neg">-' + Math.abs(st.gap).toFixed(1) + ' OP</td>' +
          '<td class="num gap-neg">-' + lost.toLocaleString() + ' pcs</td>' +
          '<td>Cần bổ sung <b>' + Math.abs(st.gap).toFixed(1) + ' OP</b> từ chuyền dư hoặc bố trí tăng ca bù</td>' +
          '<td style="text-align:center;"><button class="btn-trace-pill" onclick="closeReasonModal(); jumpToDetail(\'transfer\', \'' + safeA + '\')">Luân chuyển →</button></td></tr>';
      }).join('');
      tableRows = '<table class="pro-alert-table"><thead><tr><th>Khu Vực</th><th class="num">Thiếu OP</th><th class="num">Mất Sản Lượng</th><th>Đề Xuất Khắc Phục</th><th style="text-align:center;">Liên Kết</th></tr></thead><tbody>' + bodyRows + '</tbody></table>';
    }
  }

  document.getElementById('reasonModalTitle').innerText = titleTxt;
  document.getElementById('reasonModalBody').innerHTML =
    '<div class="filter-hint" style="margin:0 0 10px 0;">' + subHint + '</div>' +
    '<div class="table-wrapper">' + tableRows + '</div>' +
    '<div class="filter-controls" style="justify-content:center; margin-top:16px; gap:12px;">' +
      '<button class="pill-btn active" onclick="closeReasonModal(); jumpToDetail(\'input-target\', \'\')">✍️ Mở Bảng Nhập Target / Output</button>' +
      '<button class="pill-reset-btn" onclick="closeReasonModal(); jumpToDetail(\'results\', \'\')">📋 Xem Báo Cáo Chi Tiết</button>' +
    '</div>';

  document.getElementById('reasonModal').classList.add('open');
}
// =====================================================================
// =====================================================================
// [KHUNG 15/20] HÀM HIỂN THỊ DASHBOARD TỔNG QUAN & KẾT NỐI THẺ KPI
// =====================================================================
function fmtOp(val) {
  const num = parseFloat(val) || 0;
  return Number(num.toFixed(2)).toString();
}

function renderDashboard() {
  const kpiContainer = document.getElementById('dashKpis');
  if (!kpiContainer) return;

  const periodMode = document.getElementById('dashPeriodMode').value;
  const date = document.getElementById('dashDate').value || document.getElementById('planDate').value;
  const shiftMode = document.getElementById('dashShiftFilter').value;
  const areas = getAreas();

  const filterSelect = document.getElementById('dashAreaFilter');
  const selVal = filterSelect.value || 'ALL';
  filterSelect.innerHTML = '<option value="ALL">Tất cả khu vực</option>' + areas.map(a => '<option value="' + a + '">' + a + '</option>').join('');
  filterSelect.value = selVal;

  renderProjMultiDropdown('dash', 'dashProjDrop', 'dashProjLabel', selVal);

  const fgVal = document.getElementById('dashFgFilter').value || '';
  const modeLabels = {
    DAY: 'Theo Ngày (' + date + ')',
    WEEK: 'Tổng hợp Tuần',
    MONTH: 'Tổng hợp Tháng ' + document.getElementById('dashMonth').value,
    YEAR: 'Tổng hợp Năm ' + document.getElementById('dashYear').value
  };
  document.getElementById('dashPeriodLabel').innerText = '(' + modeLabels[periodMode] + ')';

  const stats = computeFactoryStats(date, shiftMode, selVal, {
    periodMode: periodMode, filterProjs: selectedProjsState.dash, filterFg: fgVal
  });

  const grandGap = stats.grandHave - stats.grandNeed;
  const actualRate = stats.grandT > 0 ? (stats.grandO / stats.grandT) * 100 : 0;
  const forecastRate = stats.grandT > 0 ? (stats.grandForecast / stats.grandT) * 100 : 0;
  const loadPct = stats.grandHave > 0 ? (stats.grandNeed / stats.grandHave) * 100 : 0;
  const gGapTxt = (grandGap > 0 ? '+' : '') + fmtOp(grandGap);
  const grandRag = getRagStatusInfo(stats.grandNeed, stats.grandHave);

  kpiContainer.innerHTML =
    buildNeonKpiCard("DỰ BÁO ĐẠT ĐƯỢC", "Kế hoạch: " + stats.grandT.toLocaleString() + " pcs", stats.grandForecast.toLocaleString(), "Khả thi theo OP: " + forecastRate.toFixed(1) + "%", "pill-purple", "val-purple", forecastRate, "#f97316", forecastRate < 95, "openKpiDetailPopup('FORECAST')") +
    buildNeonKpiCard("THỰC TẾ ĐẠT ĐƯỢC", "So với Dự báo: " + (stats.grandO - stats.grandForecast >= 0 ? "+" : "") + (stats.grandO - stats.grandForecast).toLocaleString(), stats.grandO.toLocaleString(), "Tỷ lệ đạt Target: " + actualRate.toFixed(1) + "%", actualRate >= 95 ? "pill-green" : "pill-teal", "val-blue", actualRate, "#2dd4bf", false, "jumpToDetail('results', '')") +
    buildNeonKpiCard("TẢI NHÂN LỰC (OP CẦN)", "Hiện có: " + fmtOp(stats.grandHave) + " OP", fmtOp(stats.grandNeed) + " OP", "Vùng tải: " + grandRag.label, grandRag.pillCls, "val-green", loadPct, loadPct > 100 ? "#f43f5e" : (loadPct >= 85 ? "#10b981" : "#f59e0b"), loadPct > 100, "openKpiDetailPopup('LOAD')") +
    buildNeonKpiCard("CÂN ĐỐI GAP NHÂN LỰC", "Dư (+) / Thiếu (-) toàn xưởng", gGapTxt + " OP", grandGap < 0 ? "Phát hiện thiếu OP" : "Đủ nhân lực đáp ứng", grandGap < 0 ? "pill-red" : "pill-green", grandGap < 0 ? "val-red" : "val-green", Math.min(100, Math.abs(grandGap) * 10), grandGap < 0 ? "#f43f5e" : "#2dd4bf", grandGap < 0, "openTransferPopupModal()");

  renderCapacityBottleneckChart(stats.areaStats);
  renderOutputVsTargetChart(stats.areaStats, stats.grandT, stats.grandO);
  renderParetoLossChart(getDatesInSelectedPeriod(periodMode, date), selVal, selectedProjsState.dash, fgVal);

  const manpowerLoss = Math.max(0, stats.grandT - stats.grandForecast);
  const manLossPct = stats.grandT > 0 ? (manpowerLoss / stats.grandT) * 100 : 0;
  const perfDiff = stats.grandO - stats.grandForecast;
  const hasActual = stats.grandO > 0;
  const perfRatioPct = (hasActual && stats.grandForecast > 0) ? (stats.grandO / stats.grandForecast) * 100 : 0;

  document.getElementById('forecastStatusBadge').innerText = hasActual ? 'Đã có dữ liệu Output thực tế' : 'Chế độ Dự báo đầu ca (Chưa nhập Output)';

  const fcastPanel = document.getElementById('forecastGapPanel');
  fcastPanel.className = 'kpi-grid-3';
  fcastPanel.innerHTML =
    buildNeonKpiCard("1. KẾ HOẠCH (TARGET) VS DỰ BÁO", "Kế hoạch: " + stats.grandT.toLocaleString() + " pcs", stats.grandForecast.toLocaleString() + " pcs", "Đáp ứng: " + fmtOp(stats.grandHave) + " OP hiện có", "pill-teal", "val-blue", forecastRate, "#2dd4bf", false, "jumpToDetail('input-target', '')") +
    buildNeonKpiCard("2. HỤT DO THIẾU NHÂN LỰC", "Mất sản lượng do thiếu OP đầu ca", "-" + manpowerLoss.toLocaleString() + " pcs", manpowerLoss > 0 ? "Cần điều phối OP bù hụt" : "Đủ 100% nhân lực chuyền", manpowerLoss > 0 ? "pill-orange" : "pill-green", "val-orange", manLossPct, "#f97316", manpowerLoss > 0, "openKpiDetailPopup('MANPOWER_LOSS')") +
    buildNeonKpiCard("3. HIỆU SUẤT CHUYỀN (ACTUAL VS FORECAST)", hasActual ? ("Dự báo: " + stats.grandForecast.toLocaleString() + " pcs") : "Nhập Output cuối ca để đối chiếu", hasActual ? ((perfDiff >= 0 ? "+" : "") + perfDiff.toLocaleString() + " pcs") : "Chờ Output", hasActual ? (perfDiff >= 0 ? "Vượt năng suất dự báo" : "Hụt do dừng máy / thao tác") : "Đang theo dõi trong ca", hasActual ? (perfDiff >= 0 ? "pill-green" : "pill-red") : "pill-purple", "val-purple", perfRatioPct, hasActual ? (perfDiff >= 0 ? "#34d399" : "#f43f5e") : "#8b5cf6", hasActual && perfDiff < 0, "openAreaIssuesPopup('ALL')");

  let alerts = [], deficitCount = 0;
  stats.areaStats.forEach(st => {
    const safeArea = st.area.replace(/'/g, "\\'");
    if (st.gap <= -0.3) {
      deficitCount++;
      alerts.push('<div class="alert-item"><span>⚠️ <b>Quá tải Bottleneck tại ' + st.area + ':</b> Dự báo chỉ đạt <b>' + st.forecastRate.toFixed(1) + '%</b> (' + st.forecast.toLocaleString() + '/' + st.t.toLocaleString() + ' pcs) do thiếu <b>' + fmtOp(Math.abs(st.gap)) + ' OP</b>.</span>' +
        '<button class="alert-link-btn" onclick="jumpToDetail(\'transfer\', \'' + safeArea + '\')">🔀 Xem phương án luân chuyển →</button></div>');
    }
    if (st.o > 0 && st.o < st.t) {
      alerts.push('<div class="alert-item"><span>📉 <b>Chưa đạt Target tại ' + st.area + ':</b> Thực tế đạt <b>' + st.o.toLocaleString() + '</b> / ' + st.t.toLocaleString() + ' pcs (' + st.rate.toFixed(1) + '%).</span>' +
        '<button class="alert-link-btn" style="background:var(--accent-teal);" onclick="openAreaIssuesPopup(\'' + safeArea + '\')">🔍 Xem chi tiết nguyên nhân →</button></div>');
    }
  });

  const navBadge = document.getElementById('transferNavBadge');
  navBadge.style.display = deficitCount > 0 ? 'inline-block' : 'none';
  navBadge.innerText = deficitCount;

  const alertBanner = document.getElementById('dashAlertBanner');
  if (alerts.length > 0) {
    alertBanner.style.display = 'block';
    alertBanner.innerHTML = '<div class="section-heading" style="color:#f43f5e; margin-bottom:8px;">🚨 CẢNH BÁO BẤT THƯỜNG CẦN XỬ LÝ (' + alerts.length + ')</div><div class="alert-list">' + alerts.join('') + '</div>';
  } else alertBanner.style.display = 'none';

  document.getElementById('visualAreaBars').innerHTML = stats.areaStats.map(st => {
    const safeArea = st.area.replace(/'/g, "\\'");
    const fPct = Math.min(100, st.forecastRate), aPct = Math.min(100, st.rate);
    const actColor = st.o >= st.forecast ? '#10b981' : '#f43f5e';
    const rag = getRagStatusInfo(st.need, st.have);

    return '<div class="kpi-subcard" style="display:block; cursor:pointer;" onclick="openAreaIssuesPopup(\'' + safeArea + '\')">' +
      '<div class="vbar-top"><b>' + st.area + '</b><span class="loss-pill ' + rag.pillCls + '">' + rag.label + '</span></div>' +
      '<div class="dual-bar-wrap">' +
        '<div class="bar-row"><span class="bar-lbl">Dự báo:</span><div class="bar-bg"><div class="vbar-fill" style="width:' + fPct + '%; background:#f97316;"></div></div><span class="bar-val-txt">' + st.forecastRate.toFixed(0) + '%</span></div>' +
        '<div class="bar-row"><span class="bar-lbl">Thực tế:</span><div class="bar-bg"><div class="vbar-fill" style="width:' + aPct + '%; background:' + actColor + ';"></div></div><span class="bar-val-txt">' + (st.t > 0 ? st.rate.toFixed(0) + '%' : '-') + '</span></div>' +
      '</div>' +
      '<div class="vbar-meta"><span>Target: <b>' + st.t.toLocaleString() + '</b></span><span>Dự báo: <b>' + st.forecast.toLocaleString() + '</b></span><span>Thực tế: <b>' + st.o.toLocaleString() + '</b></span></div>' +
    '</div>';
  }).join('');
}
// ==================== [HẾT KHUNG JS 15/20] ====================

// =====================================================================
// [KHUNG 16-1/20] XÁC NHẬN ĐIỀU CHUYỂN (CÓ HIỆU SUẤT %) & GHÉP CẶP CÙNG CA
// =====================================================================
let transferLogs = JSON.parse(localStorage.getItem('factory_transfer_logs')) || {};

function executeShiftTransfer(dateIso, shiftKey, fromArea, toArea, opQty, noteText, customEffPct) {
  const qty = parseFloat(opQty) || 0;
  if (qty <= 0) return alert("Số lượng OP điều chuyển phải lớn hơn 0!");
  if (fromArea === toArea) return alert("Bộ phận chuyển đi và bộ phận nhận không được trùng nhau!");

  const mainEffPct = parseFloat(document.getElementById('efficiency').value) || 90;
  let trEffPct = parseFloat(customEffPct);

  if (isNaN(trEffPct)) {
    const effInputEl = document.getElementById('logEffPct');
    const defaultEff = (effInputEl && effInputEl.value) ? effInputEl.value : '80';
    const promptVal = prompt(
      'Nhập Hiệu suất (%) của ' + qty + ' OP chuyển từ ' + fromArea + ' sang ' + toArea +
      '\n(Line chính đang chạy hiệu suất ' + mainEffPct + '%. Nhập ' + defaultEff + ' nếu người chuyển sang đạt ' + defaultEff + '%):',
      defaultEff
    );
    if (promptVal === null) return;
    trEffPct = parseFloat(promptVal) || mainEffPct;
  }

  const equivOp = +(qty * (trEffPct / Math.max(1, mainEffPct))).toFixed(2);
  const shiftField = shiftKey === 'S1' ? 's1' : 's2';
  const shiftLabel = shiftKey === 'S1' ? 'Ca 1' : 'Ca 2';

  const fromCur = { ...getAreaOpForDate(dateIso, fromArea) };
  const toCur = { ...getAreaOpForDate(dateIso, toArea) };

  fromCur[shiftField] = Math.max(0, +((parseFloat(fromCur[shiftField]) || 0) - qty).toFixed(2));
  toCur[shiftField] = +((parseFloat(toCur[shiftField]) || 0) + qty).toFixed(2);

  shiftOpHave[dateIso + '_' + fromArea] = fromCur;
  shiftOpHave[dateIso + '_' + toArea] = toCur;
  localStorage.setItem('factory_shift_op_have', JSON.stringify(shiftOpHave));

  if (!transferLogs[dateIso]) transferLogs[dateIso] = [];
  transferLogs[dateIso].unshift({
    id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
    time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
    shift: shiftKey,
    from: fromArea,
    to: toArea,
    op: qty,
    effPct: trEffPct,
    mainEffPct: mainEffPct,
    equivOp: equivOp,
    note: noteText || ('Hỗ trợ ' + shiftLabel + ' (Hiệu suất ' + trEffPct + '% vs ' + mainEffPct + '%)')
  });
  localStorage.setItem('factory_transfer_logs', JSON.stringify(transferLogs));

  closeReasonModal();
  initAllViews();
  scheduleCloudSave();
  setStatus('Đã chuyển ' + qty + ' OP (HS ' + trEffPct + '% ≈ ' + equivOp + ' OP chuẩn) sang ' + toArea);
}

function addManualTransferLog() {
  const dateIso = document.getElementById('dashDate').value || document.getElementById('planDate').value;
  const shiftKey = document.getElementById('logShiftSel').value;
  const fromArea = document.getElementById('logFromArea').value;
  const toArea = document.getElementById('logToArea').value;
  const opQty = parseFloat(document.getElementById('logOpQty').value) || 0;
  const effInput = parseFloat(document.getElementById('logEffPct').value);
  const note = (document.getElementById('logNoteInput').value || '').trim();

  if (opQty <= 0) return alert("Vui lòng nhập số OP điều chuyển!");
  executeShiftTransfer(dateIso, shiftKey, fromArea, toArea, opQty, note, effInput);
  document.getElementById('logOpQty').value = '';
  document.getElementById('logNoteInput').value = '';
}

function revertTransferLog(dateIso, logId) {
  const list = transferLogs[dateIso] || [];
  const idx = list.findIndex(x => x.id === logId);
  if (idx === -1) return;

  const item = list[idx];
  if (!confirm('Hoàn tác lệnh chuyển ' + item.op + ' OP từ ' + item.from + ' sang ' + item.to + '?')) return;

  const shiftField = item.shift === 'S1' ? 's1' : 's2';
  const fromCur = { ...getAreaOpForDate(dateIso, item.from) };
  const toCur = { ...getAreaOpForDate(dateIso, item.to) };

  fromCur[shiftField] = +((parseFloat(fromCur[shiftField]) || 0) + item.op).toFixed(2);
  toCur[shiftField] = Math.max(0, +((parseFloat(toCur[shiftField]) || 0) - item.op).toFixed(2));

  shiftOpHave[dateIso + '_' + item.from] = fromCur;
  shiftOpHave[dateIso + '_' + item.to] = toCur;
  localStorage.setItem('factory_shift_op_have', JSON.stringify(shiftOpHave));

  list.splice(idx, 1);
  transferLogs[dateIso] = list;
  localStorage.setItem('factory_transfer_logs', JSON.stringify(transferLogs));

  initAllViews();
  scheduleCloudSave();
  setStatus('Đã hoàn tác lệnh điều chuyển nhân lực');
}

function buildShiftPlanData(areaStats, shiftKey) {
  let surplus = [];
  let deficit = [];
  let moves = [];
  let otAlerts = [];

  areaStats.forEach(st => {
    const gapVal = shiftKey === 'S1' ? st.gap1 : st.gap2;
    const needVal = shiftKey === 'S1' ? st.need1 : st.need2;
    const haveVal = shiftKey === 'S1' ? st.have1 : st.have2;

    if (gapVal >= 0.3) {
      surplus.push({ area: st.area, avail: gapVal, origAvail: gapVal, have: haveVal, need: needVal });
    } else if (gapVal <= -0.3) {
      deficit.push({ area: st.area, short: Math.abs(gapVal), origShort: Math.abs(gapVal), have: haveVal, need: needVal });
    }
  });

  surplus.sort((a, b) => b.avail - a.avail);
  deficit.sort((a, b) => b.short - a.short);

  let sIdx = 0, dIdx = 0;
  while (sIdx < surplus.length && dIdx < deficit.length) {
    const giver = surplus[sIdx];
    const receiver = deficit[dIdx];
    const moveOp = Math.min(giver.avail, receiver.short);

    if (moveOp >= 0.3) {
      moves.push({
        from: giver.area,
        to: receiver.area,
        op: +moveOp.toFixed(1),
        recNeed: receiver.need,
        recHave: receiver.have,
        isFull: (receiver.short - moveOp) < 0.3
      });
    }

    giver.avail -= moveOp;
    receiver.short -= moveOp;
    if (giver.avail < 0.3) sIdx++;
    if (receiver.short < 0.3) dIdx++;
  }

  const workHours = (parseFloat(document.getElementById('workMinutes').value) || 620) / 60;
  while (dIdx < deficit.length) {
    const rem = deficit[dIdx];
    if (rem.short >= 0.3) {
      const otHours = ((rem.short * workHours) / Math.max(1, rem.have)).toFixed(1);
      otAlerts.push({ area: rem.area, short: rem.short, have: rem.have, otHours: otHours });
    }
    dIdx++;
  }

  const idleSurplus = surplus.filter(s => s.avail >= 0.3);
  return { moves, otAlerts, idleSurplus };
}
// ==================== [HẾT KHUNG JS 16-1/20] ====================


// =====================================================================
// [KHUNG 16-2/20] HIỂN THỊ CỘT LỆNH ĐIỀU PHỐI CA 1 - CA 2 & POPUP PHÓNG TO
// =====================================================================
function renderSingleShiftColumnHtml(dateIso, shiftKey, title, badgeCls, areaStats) {
  const plan = buildShiftPlanData(areaStats, shiftKey);
  const totalActions = plan.moves.length + plan.otAlerts.length;
  const shiftShortLabel = shiftKey === 'S1' ? 'Ca 1' : 'Ca 2';

  let movesHtml = plan.moves.map(m => {
    const safeFrom = m.from.replace(/'/g, "\\'");
    const safeTo = m.to.replace(/'/g, "\\'");
    const statusTag = m.isFull
      ? '<span style="color:var(--accent-emerald); font-weight:800;">✔ Đủ 100%</span>'
      : '<span style="color:#f59e0b; font-weight:800;">Bù một phần</span>';

    return '<div class="move-action-card">' +
      '<div class="move-flow-row">' +
        '<span class="line-node">' + m.from + ' <small style="color:var(--text-sub); font-weight:600;">(' + shiftShortLabel + ')</small></span>' +
        '<span class="move-arrow-pill">➔ +' + m.op.toFixed(1) + ' OP ➔</span>' +
        '<span class="line-node">' + m.to + ' <small style="color:var(--text-sub); font-weight:600;">(' + shiftShortLabel + ')</small></span>' +
      '</div>' +
      '<div class="move-sub-meta">' +
        '<span>Có <b>' + m.recHave.toFixed(0) + '</b> / Cần <b>' + m.recNeed.toFixed(1) + '</b> OP • ' + statusTag + '</span>' +
        '<button type="button" class="pill-btn active" style="padding:4px 10px; font-size:11.5px;" onclick="executeShiftTransfer(\'' + dateIso + '\', \'' + shiftKey + '\', \'' + safeFrom + '\', \'' + safeTo + '\', ' + m.op + ', \'Điều phối theo gợi ý hệ thống\')">✅ Xác nhận chuyển</button>' +
      '</div>' +
    '</div>';
  }).join('');

  let otHtml = plan.otAlerts.map(o => {
    const safeArea = o.area.replace(/'/g, "\\'");
    return '<div class="move-action-card ot-warn">' +
      '<div class="move-flow-row">' +
        '<span class="line-node">🔥 ' + o.area + ' (' + shiftShortLabel + ')</span>' +
        '<span class="ot-warn-pill">Thiếu ' + o.short.toFixed(1) + ' OP (Hết nguồn ' + shiftShortLabel + ')</span>' +
      '</div>' +
      '<div class="move-sub-meta">' +
        '<span>Đề xuất tăng ca: <b>+' + o.otHours + 'h/người</b> (' + o.have.toFixed(0) + ' OP)</span>' +
        '<button type="button" class="btn-trace-pill" style="padding:3px 9px;" onclick="closeReasonModal(); jumpToDetail(\'input-target\', \'' + safeArea + '\')">Sửa ↗</button>' +
      '</div>' +
    '</div>';
  }).join('');

  if (totalActions === 0) {
    movesHtml = '<div style="padding:14px; text-align:center; border-radius:12px; background:rgba(16,185,129,0.08); color:var(--accent-emerald); font-weight:700; font-size:13px;">✅ Nội bộ ' + shiftShortLabel + ' đã cân bằng, không có line nào thiếu OP</div>';
  }

  let poolHtml = '';
  if (plan.idleSurplus.length > 0) {
    const chips = plan.idleSurplus.map(s => {
      const safeA = s.area.replace(/'/g, "\\'");
      return '<span class="surplus-chip" onclick="closeReasonModal(); jumpToDetail(\'input-target\', \'' + safeA + '\')" title="' + shiftShortLabel + ': Có ' + s.have.toFixed(0) + ' / Cần ' + s.need.toFixed(1) + ' OP">' +
        s.area + ' <b style="color:var(--accent-emerald);">+' + s.avail.toFixed(1) + '</b></span>';
    }).join('');
    poolHtml = '<div class="surplus-pool-box">' +
      '<div class="surplus-pool-title">🟢 Nguồn OP dư trong ' + shiftShortLabel + ' sẵn sàng hỗ trợ (' + plan.idleSurplus.length + ' line)</div>' +
      '<div class="surplus-chips-wrap">' + chips + '</div>' +
    '</div>';
  }

  return '<div class="shift-col-box">' +
    '<div class="shift-col-header">' +
      '<span class="badge-shift-pill ' + badgeCls + '" style="font-size:13px; padding:5px 12px;">' + title + '</span>' +
      '<span style="font-size:12px; font-weight:800; color:var(--text-sub);">' + totalActions + ' lệnh điều phối ' + shiftShortLabel + '</span>' +
    '</div>' +
    movesHtml + otHtml + poolHtml +
  '</div>';
}

function renderTransferTableHtml(dateIso, areaStats, shiftMode) {
  if (shiftMode === 'S1') {
    return '<div style="grid-column:1/-1;">' + renderSingleShiftColumnHtml(dateIso, 'S1', '☀️ CA 1 (NỘI BỘ CA 1)', 'badge-s1', areaStats) + '</div>';
  }
  if (shiftMode === 'S2') {
    return '<div style="grid-column:1/-1;">' + renderSingleShiftColumnHtml(dateIso, 'S2', '🌙 CA 2 (NỘI BỘ CA 2)', 'badge-s2', areaStats) + '</div>';
  }
  return '<div class="shift-split-grid" style="grid-column:1/-1;">' +
    renderSingleShiftColumnHtml(dateIso, 'S1', '☀️ CA 1 (NỘI BỘ CA 1)', 'badge-s1', areaStats) +
    renderSingleShiftColumnHtml(dateIso, 'S2', '🌙 CA 2 (NỘI BỘ CA 2)', 'badge-s2', areaStats) +
  '</div>';
}

function openTransferPopupModal() {
  const date = document.getElementById('dashDate').value || document.getElementById('planDate').value;
  const shiftMode = document.getElementById('transferShiftFilter') ? document.getElementById('transferShiftFilter').value : 'ALL';
  const stats = computeFactoryStats(date, shiftMode, 'ALL');

  const modalBox = document.querySelector('#reasonModal .modal-box');
  if (modalBox) modalBox.classList.add('wide-modal');

  document.getElementById('reasonModalTitle').innerText = '🔀 BẢNG LỆNH ĐIỀU PHỐI NHÂN LỰC THEO ĐÚNG CA (' + date + ')';
  document.getElementById('reasonModalBody').innerHTML =
    renderTransferTableHtml(date, stats.areaStats, shiftMode) +
    '<div class="filter-controls" style="justify-content:center; margin-top:16px; gap:12px;">' +
      '<button type="button" class="pill-btn active" onclick="closeReasonModal(); jumpToDetail(\'transfer\', \'\')">📜 Xem Nhật Ký Điều Chuyển</button>' +
      '<button type="button" class="pill-reset-btn" onclick="closeReasonModal(); jumpToDetail(\'results\', \'\')">📋 Xem Báo Cáo Chi Tiết</button>' +
    '</div>';

  document.getElementById('reasonModal').classList.add('open');
}

function generateDetailedTransferPlan(date, areaStats, shiftMode) {
  const badge = document.getElementById('transferSummaryBadge');
  const box = document.getElementById('transferSuggestions');
  if (!badge || !box) return;

  const p1 = buildShiftPlanData(areaStats, 'S1');
  const p2 = buildShiftPlanData(areaStats, 'S2');
  const totalCmds = (shiftMode === 'S1' ? p1.moves.length + p1.otAlerts.length :
                    (shiftMode === 'S2' ? p2.moves.length + p2.otAlerts.length :
                    (p1.moves.length + p1.otAlerts.length + p2.moves.length + p2.otAlerts.length)));

  badge.innerHTML = '<span style="cursor:pointer;" onclick="openTransferPopupModal()" title="Bấm để mở cửa sổ Popup phóng to">🔍 ' + totalCmds + ' lệnh điều chuyển cùng ca (' + date + ') — Phóng to ↗</span>';
  box.innerHTML = renderTransferTableHtml(date, areaStats, shiftMode);
}
// ==================== [HẾT KHUNG JS 16-2/20] ====================

// =====================================================================
// [KHUNG 17-1/20] NHẬT KÝ LỊCH SỬ ĐIỀU CHUYỂN & BẢNG CÂN ĐỐI NHÂN LỰC
// =====================================================================
function renderTransferLogsTable(dateIso) {
  const tbody = document.getElementById('transferLogTableBody');
  const countBadge = document.getElementById('transferLogCountBadge');
  const fromSel = document.getElementById('logFromArea');
  const toSel = document.getElementById('logToArea');
  if (!tbody) return;

  const areas = getAreas();
  if (fromSel && fromSel.options.length !== areas.length) {
    const optsHtml = areas.map(a => '<option value="' + a + '">' + a + '</option>').join('');
    fromSel.innerHTML = optsHtml;
    toSel.innerHTML = optsHtml;
    if (areas.length > 1) toSel.selectedIndex = 1;
  }

  const mainEffPct = parseFloat(document.getElementById('efficiency').value) || 90;
  const logs = transferLogs[dateIso] || [];
  if (countBadge) countBadge.innerText = logs.length + ' lượt điều chuyển (' + dateIso + ')';

  if (logs.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:18px; color:var(--text-sub);">Chưa có lịch sử điều chuyển nhân lực nào được ghi nhận trong ngày <b>' + dateIso + '</b>.</td></tr>';
    return;
  }

  tbody.innerHTML = logs.map(item => {
    const shiftBadge = item.shift === 'S1'
      ? '<span class="badge-shift-pill badge-s1">☀️ Ca 1</span>'
      : '<span class="badge-shift-pill badge-s2">🌙 Ca 2</span>';
    const trEff = parseFloat(item.effPct) || mainEffPct;
    const equiv = +(item.op * (trEff / Math.max(1, mainEffPct))).toFixed(2);
    const effCls = trEff < mainEffPct ? 'pill-orange' : 'pill-green';

    return '<tr>' +
      '<td><b>' + item.time + '</b></td>' +
      '<td>' + shiftBadge + '</td>' +
      '<td>' + item.from + '</td>' +
      '<td><b style="color:var(--accent-teal);">' + item.to + '</b></td>' +
      '<td class="num"><b>+' + item.op + ' người</b></td>' +
      '<td class="num"><span class="loss-pill ' + effCls + '">' + trEff + '%</span></td>' +
      '<td class="num" style="font-weight:800; color:var(--accent-purple);">' + equiv.toFixed(2) + ' OP chuẩn</td>' +
      '<td style="font-size:12.5px;">' + (item.note || '-') + '</td>' +
      '<td style="text-align:center;"><button type="button" class="btn-sm btn-del" onclick="revertTransferLog(\'' + dateIso + '\', \'' + item.id + '\')">↩ Hoàn tác</button></td>' +
    '</tr>';
  }).join('');
}

function renderTransferMenu() {
  const tbody = document.getElementById('dashTableBody');
  if (!tbody) return;
  const date = document.getElementById('dashDate').value || document.getElementById('planDate').value;
  const shiftMode = document.getElementById('transferShiftFilter').value;
  const stats = computeFactoryStats(date, shiftMode, 'ALL');
  let grandT = 0, grandO = 0, grandNeed = 0, grandHave = 0;

  tbody.innerHTML = stats.areaStats.map(st => {
    grandT += st.t; grandO += st.o; grandNeed += st.need; grandHave += st.have;
    const safeArea = st.area.replace(/'/g, "\\'");
    const gapCls = st.gap < 0 ? 'gap-neg' : 'gap-pos';
    const gapTxt = (st.gap >= 0 ? '+' : '') + st.gap.toFixed(2);
    let statusHtml = '<span class="loss-pill pill-teal">Cân bằng</span>';
    if (st.gap <= -0.3) statusHtml = '<button type="button" class="alert-link-btn" onclick="jumpToDetail(\'input-target\', \'' + safeArea + '\')">Thiếu ' + Math.abs(st.gap).toFixed(1) + ' OP (Sửa)</button>';
    else if (st.gap >= 0.3) statusHtml = '<span class="loss-pill pill-green">Dư ' + st.gap.toFixed(1) + ' OP</span>';

    return '<tr><td><b>' + st.area + '</b></td><td class="num">' + st.t.toLocaleString() + '</td>' +
      '<td class="num" style="font-weight:700; color:var(--accent-teal);">' + st.o.toLocaleString() + '</td>' +
      '<td class="num"><b>' + (st.t > 0 ? st.rate.toFixed(1) + '%' : '-') + '</b></td>' +
      '<td class="num" style="font-weight:700; color:var(--accent-purple);">' + st.need.toFixed(2) + '</td>' +
      '<td class="num">' + st.have.toFixed(2) + '</td><td class="num ' + gapCls + '">' + gapTxt + '</td>' +
      '<td style="text-align:center;">' + statusHtml + '</td></tr>';
  }).join('');

  const grandGap = grandHave - grandNeed;
  const grandRate = grandT > 0 ? (grandO / grandT) * 100 : 0;
  document.getElementById('dashTableFoot').innerHTML = '<tr><td>TỔNG CỘNG TOÀN XƯỞNG</td><td class="num">' + grandT.toLocaleString() + '</td>' +
    '<td class="num" style="color:var(--accent-teal);">' + grandO.toLocaleString() + '</td><td class="num">' + (grandT > 0 ? grandRate.toFixed(1) + '%' : '-') + '</td>' +
    '<td class="num" style="color:var(--accent-purple);">' + grandNeed.toFixed(2) + '</td><td class="num">' + grandHave.toFixed(2) + '</td>' +
    '<td class="num ' + (grandGap < 0 ? 'gap-neg' : 'gap-pos') + '">' + (grandGap >= 0 ? '+' : '') + grandGap.toFixed(2) + '</td>' +
    '<td style="text-align:center;">' + (grandGap < 0 ? 'Thiếu tổng thể' : 'Đủ tổng thể') + '</td></tr>';

  generateDetailedTransferPlan(date, stats.areaStats, shiftMode);
  renderTransferLogsTable(date);
}
// ==================== [HẾT KHUNG JS 17-1/20] ====================
// =====================================================================
// [KHUNG 17-2/20] BẢNG BÁO CÁO KẾT QUẢ TỔNG HỢP & XUẤT FILE EXCEL
// =====================================================================
function renderResults() {
  const select = document.getElementById('resAreaFilter');
  if (!select) return;
  const areas = getAreas();
  const currentVal = select.value || 'ALL';
  select.innerHTML = '<option value="ALL">Tất cả khu vực</option>' + areas.map(a => '<option value="' + a + '">' + a + '</option>').join('');
  select.value = currentVal;

  const date = document.getElementById('planDate').value;
  const workMin = parseFloat(document.getElementById('workMinutes').value) || 620;
  const mainEffPct = parseFloat(document.getElementById('efficiency').value) || 90;
  const eff = mainEffPct / 100;
  const effMinPer100 = workMin * eff * 100;
  const filterArea = select.value;
  const targetAreas = filterArea === 'ALL' ? areas : [filterArea];

  const dayLogs = transferLogs[date] || [];
  let html = '', sumT1 = 0, sumO1 = 0, sumT2 = 0, sumO2 = 0, sumOp = 0;

  targetAreas.forEach(area => {
    const areaTransfers = dayLogs.filter(l => l.to === area || l.from === area);
    const transferNote = areaTransfers.map(l => {
      const trEff = parseFloat(l.effPct) || mainEffPct;
      const equiv = +(l.op * (trEff / Math.max(1, mainEffPct))).toFixed(2);
      return l.to === area
        ? ('<span style="color:#10b981;">[Nhận +' + l.op + ' người ' + (l.shift === 'S1' ? 'C1' : 'C2') + ' từ ' + l.from + ' (HS ' + trEff + '% ≈ ' + equiv + ' OP)]</span>')
        : ('<span style="color:#f59e0b;">[Chuyển -' + l.op + ' người ' + (l.shift === 'S1' ? 'C1' : 'C2') + ' sang ' + l.to + ']</span>');
    }).join(' ');

    (db[area] || []).forEach(r => {
      const fg = String(r['Finish goods']), ct = parseFloat(r['Cycletime']) || 0;
      const saved = shiftData[date + '_' + area + '_' + fg] || { t1: 0, o1: 0, t2: 0, o2: 0 };
      const vt1 = parseFloat(saved.t1) || 0, vo1 = parseFloat(saved.o1) || 0;
      const vt2 = parseFloat(saved.t2) || 0, vo2 = parseFloat(saved.o2) || 0;
      const rowT = vt1 + vt2, rowO = vo1 + vo2;
      const rate = rowT > 0 ? ((rowO / rowT) * 100).toFixed(1) + '%' : '-';
      const totalOp = (ct > 0 && effMinPer100 > 0) ? (rowT * ct) / effMinPer100 : 0;

      let reasonSummary = (saved.reasonCat || saved.reasonDetail)
        ? ('<b>[' + (saved.reasonCat || 'Sự cố') + ']</b> ' + (saved.reasonDetail || '') + (saved.reasonAction ? (' → <i>Xử lý: ' + saved.reasonAction + '</i>') : ''))
        : (rowT > 0 && rowO < rowT ? '<span style="color:#f43f5e;">Chưa ghi chú nguyên nhân</span>' : '');

      const combinedNote = [transferNote, reasonSummary].filter(Boolean).join('<br>') || '-';

      if (rowT > 0 || rowO > 0 || filterArea !== 'ALL') {
        sumT1 += vt1; sumO1 += vo1; sumT2 += vt2; sumO2 += vo2; sumOp += totalOp;
        html += '<tr><td><b>' + area + '</b></td><td>' + r['Project'] + '</td><td>' + fg + '</td><td class="num">' + ct + '</td>' +
          '<td class="num">' + vt1.toLocaleString() + '</td><td class="num">' + vo1.toLocaleString() + '</td>' +
          '<td class="num">' + vt2.toLocaleString() + '</td><td class="num">' + vo2.toLocaleString() + '</td>' +
          '<td class="num"><b>' + rowT.toLocaleString() + '</b></td><td class="num" style="font-weight:700; color:var(--accent-teal);">' + rowO.toLocaleString() + '</td>' +
          '<td class="num"><b>' + rate + '</b></td><td class="num" style="font-weight:700; color:var(--accent-purple);">' + totalOp.toFixed(2) + '</td>' +
          '<td style="font-size:12.5px; max-width:280px;">' + combinedNote + '</td></tr>';
      }
    });
  });

  document.getElementById('resultsTableBody').innerHTML = html || '<tr><td colspan="13" style="text-align:center; padding:20px;">Chưa có dữ liệu Target / Output nào cho ngày ' + date + '.</td></tr>';
  const allT = sumT1 + sumT2, allO = sumO1 + sumO2;
  document.getElementById('resultsTableFoot').innerHTML = html ? '<tr><td colspan="4">TỔNG CỘNG BÁO CÁO (' + (filterArea === 'ALL' ? 'TOÀN XƯỞNG' : filterArea) + ')</td>' +
    '<td class="num">' + sumT1.toLocaleString() + '</td><td class="num">' + sumO1.toLocaleString() + '</td>' +
    '<td class="num">' + sumT2.toLocaleString() + '</td><td class="num">' + sumO2.toLocaleString() + '</td>' +
    '<td class="num">' + allT.toLocaleString() + '</td><td class="num" style="color:var(--accent-teal);">' + allO.toLocaleString() + '</td>' +
    '<td class="num">' + (allT > 0 ? ((allO / allT) * 100).toFixed(1) + '%' : '-') + '</td><td class="num" style="color:var(--accent-purple);">' + sumOp.toFixed(2) + '</td><td></td></tr>' : '';
}

function exportResultsExcel() {
  const table = document.getElementById('resultsTable');
  const wb = XLSX.utils.table_to_book(table, { sheet: "KetQua_Capacity_Output" });
  XLSX.writeFile(wb, 'BaoCao_Capacity_Output_' + document.getElementById('planDate').value + '.xlsx');
}
// ==================== [HẾT KHUNG JS 17-2/20] ====================

// =====================================================================
// [KHUNG 18/20] KẾ HOẠCH TUẦN 7 NGÀY (T2-CN) & BẢNG DỰ BÁO OP TOÀN XƯỞNG
// =====================================================================
function getWeekDays(anchorDateStr) {
  const base = anchorDateStr ? new Date(anchorDateStr + 'T00:00:00') : new Date();
  const day = base.getDay();
  const diffToMon = (day === 0 ? -6 : 1 - day);
  const monday = new Date(base);
  monday.setDate(base.getDate() + diffToMon);

  const dayNames = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"];
  let days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const iso = d.toISOString().split('T')[0];
    const ddmm = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
    days.push({ iso: iso, label: dayNames[i], shortDate: ddmm, isSun: i === 6 });
  }
  return days;
}

function shiftWeek(offsetDays) {
  const el = document.getElementById('weekAnchorDate');
  const cur = new Date((el.value || todayStr) + 'T00:00:00');
  cur.setDate(cur.getDate() + offsetDays);
  el.value = cur.toISOString().split('T')[0];
  renderWeeklyView();
}

function jumpToDayDetail(dateIso, areaName) {
  document.getElementById('dashDate').value = dateIso;
  document.getElementById('planDate').value = dateIso;
  jumpToDetail(areaName ? 'input-target' : 'transfer', areaName);
}

function renderWeeklyView() {
  const anchorEl = document.getElementById('weekAnchorDate');
  if (!anchorEl) return;
  const days = getWeekDays(anchorEl.value || todayStr);
  const areas = getAreas();
  const workMin = parseFloat(document.getElementById('workMinutes').value) || 620;
  const eff = (parseFloat(document.getElementById('efficiency').value) || 90) / 100;
  const effMinPer100 = workMin * eff * 100;

  document.getElementById('weeklySummaryHead').innerHTML = '<tr><th>Khu vực / Line</th>' +
    days.map(d => '<th class="num ' + (d.isSun ? 'sun-col' : '') + '">' + d.label + '<br><small>' + d.shortDate + '</small></th>').join('') + '</tr>';

  let colNeed = new Array(7).fill(0);
  let colHave = new Array(7).fill(0);

  document.getElementById('weeklySummaryBody').innerHTML = areas.map(area => {
    const rows = db[area] || [];
    const safeArea = area.replace(/'/g, "\\'");
    const cells = days.map((d, idx) => {
      let dayNeed = 0;
      rows.forEach(r => {
        const fg = String(r['Finish goods']), ct = parseFloat(r['Cycletime']) || 0;
        const saved = shiftData[d.iso + '_' + area + '_' + fg] || { t1: 0, t2: 0 };
        const totT = (parseFloat(saved.t1) || 0) + (parseFloat(saved.t2) || 0);
        if (ct > 0 && effMinPer100 > 0) dayNeed += (totT * ct) / effMinPer100;
      });
      const haveObj = getAreaOpForDate(d.iso, area);
      const dayHave = (d.isSun && !shiftOpHave[d.iso + '_' + area]) ? 0 : ((parseFloat(haveObj.s1) || 0) + (parseFloat(haveObj.s2) || 0));
      colNeed[idx] += dayNeed; colHave[idx] += dayHave;
      const gap = dayHave - dayNeed;
      if (dayNeed === 0) return '<td class="num ' + (d.isSun ? 'sun-col' : '') + '" style="color:var(--text-sub);">-</td>';
      const pillCls = gap < -0.3 ? 'pill-red' : (gap > 0.3 ? 'pill-green' : 'pill-teal');
      return '<td class="num ' + (d.isSun ? 'sun-col' : '') + '" onclick="jumpToDayDetail(\'' + d.iso + '\', \'' + safeArea + '\')">' +
        '<span class="wk-cell-badge ' + pillCls + '">' + dayNeed.toFixed(1) + ' OP (' + (gap >= 0 ? '+' : '') + gap.toFixed(1) + ')</span></td>';
    }).join('');
    return '<tr><td><b>' + area + '</b></td>' + cells + '</tr>';
  }).join('');

  document.getElementById('weeklySummaryFoot').innerHTML = '<tr><td>TỔNG OP CẦN / GAP TOÀN XƯỞNG</td>' +
    days.map((d, idx) => {
      const g = colHave[idx] - colNeed[idx];
      return '<td class="num ' + (d.isSun ? 'sun-col' : '') + '" style="cursor:pointer;" onclick="jumpToDayDetail(\'' + d.iso + '\', \'\')">' +
        '<div>' + colNeed[idx].toFixed(1) + ' OP</div><small class="' + (g < -0.3 ? 'gap-neg' : 'gap-pos') + '">Gap: ' + (g >= 0 ? '+' : '') + g.toFixed(1) + '</small></td>';
    }).join('') + '</tr>';

  renderWeeklyInputTable();
}

// =====================================================================
// [KHUNG 19/20] NHẬP TARGET 7 NGÀY (TỰ CHIA CA 1 & 2 THEO TỶ LỆ OP)
// =====================================================================
function updateWeeklyTargetCell(fg, dateIso, val) {
  const qty = Math.max(0, Math.round(parseFloat(val) || 0));
  const key = dateIso + '_' + currentWeeklyArea + '_' + fg;
  if (!shiftData[key]) shiftData[key] = { t1: 0, o1: 0, t2: 0, o2: 0 };

  const haveObj = getAreaOpForDate(dateIso, currentWeeklyArea);
  const op1 = parseFloat(haveObj.s1) || 0;
  const op2 = parseFloat(haveObj.s2) || 0;
  const totOp = op1 + op2;
  const ratio1 = totOp > 0 ? (op1 / totOp) : 0.5;

  const t1 = Math.round(qty * ratio1);
  const t2 = Math.max(0, qty - t1);

  shiftData[key].t1 = t1;
  shiftData[key].t2 = t2;
  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  renderWeeklyView();
  scheduleCloudSave();
}

function renderWeeklyInputTable() {
  const tabsEl = document.getElementById('weeklyAreaTabs');
  if (!tabsEl) return;
  const areas = getAreas();
  if (!areas.includes(currentWeeklyArea)) currentWeeklyArea = areas[0];
  tabsEl.innerHTML = areas.map(a => {
    const safeA = a.replace(/'/g, "\\'");
    return '<div class="tab ' + (a === currentWeeklyArea ? 'active' : '') + '" onclick="currentWeeklyArea=\'' + safeA + '\';renderWeeklyView()">' + a + '</div>';
  }).join('');

  renderProjMultiDropdown('weekly', 'weeklyProjDrop', 'weeklyProjLabel', currentWeeklyArea);
  const days = getWeekDays(document.getElementById('weekAnchorDate').value || todayStr);
  const rows = db[currentWeeklyArea] || [];
  const selProjs = Array.isArray(selectedProjsState.weekly) ? selectedProjsState.weekly : ['ALL'];
  const wkFgFilter = (document.getElementById('weeklyFilterFg').value || '').trim().toLowerCase();

  document.getElementById('weeklyInputHead').innerHTML = '<tr><th style="width:45px;">STT</th><th>Project</th><th>Finish goods</th><th class="num">CT (phút/100 pcs)</th>' +
    days.map(d => '<th class="num ' + (d.isSun ? 'sun-col' : '') + '">' + d.label + ' (' + d.shortDate + ')</th>').join('') + '<th class="num">Tổng Tuần</th></tr>';

  const filtered = rows.filter(r => (selProjs.includes('ALL') || selProjs.includes(String(r['Project']).trim())) && (!wkFgFilter || String(r['Finish goods']).toLowerCase().includes(wkFgFilter)));
  let dayTotals = new Array(7).fill(0);

  if (filtered.length === 0) {
    document.getElementById('weeklyInputBody').innerHTML = '<tr><td colspan="12" style="text-align:center; padding:20px;">Không tìm thấy mã hàng phù hợp tại <b>' + currentWeeklyArea + '</b>.</td></tr>';
    document.getElementById('weeklyInputFoot').innerHTML = '';
    return;
  }

  document.getElementById('weeklyInputBody').innerHTML = filtered.map((r, i) => {
    const fg = String(r['Finish goods']), ct = parseFloat(r['Cycletime']) || 0, safeFg = fg.replace(/'/g, "\\'");
    let rowSum = 0;
    const dayInputs = days.map((d, idx) => {
      const saved = shiftData[d.iso + '_' + currentWeeklyArea + '_' + fg] || { t1: 0, t2: 0 };
      const tot = (parseFloat(saved.t1) || 0) + (parseFloat(saved.t2) || 0);
      rowSum += tot; dayTotals[idx] += tot;
      return '<td class="num ' + (d.isSun ? 'sun-col' : '') + '"><input type="number" class="wk-input" value="' + (tot || '') + '" placeholder="0" onchange="updateWeeklyTargetCell(\'' + safeFg + '\', \'' + d.iso + '\', this.value)"></td>';
    }).join('');
    return '<tr><td>' + (i + 1) + '</td><td><b>' + r['Project'] + '</b></td><td>' + fg + '</td><td class="num">' + ct + '</td>' + dayInputs +
      '<td class="num" style="font-weight:800; color:var(--accent-teal);">' + rowSum.toLocaleString() + '</td></tr>';
  }).join('');

  document.getElementById('weeklyInputFoot').innerHTML = '<tr><td colspan="4">TỔNG TARGET TUẦN (' + currentWeeklyArea + ')</td>' +
    dayTotals.map((t, idx) => '<td class="num ' + (days[idx].isSun ? 'sun-col' : '') + '">' + t.toLocaleString() + '</td>').join('') +
    '<td class="num" style="color:var(--accent-teal);">' + dayTotals.reduce((a, b) => a + b, 0).toLocaleString() + '</td></tr>';
}

// =====================================================================
// [KHUNG 20/20] CHỐT SỔ LƯU SHEET, LỊCH SỬ TRUY VẾT & ĐỒNG BỘ 30 GIÂY
// =====================================================================
(function autoRenameTableHeaders() {
  document.querySelectorAll('th').forEach(th => {
    const txt = th.innerText.trim();
    if (txt === 'CT (s)' || txt === 'Cycletime (giây)') {
      th.innerText = 'CT (phút/100 pcs)';
    } else if (txt === 'PPH / Giờ') {
      th.innerText = 'Tổng OP Cần';
    }
  });
  const newCtInp = document.getElementById('newCt');
  if (newCtInp) newCtInp.placeholder = 'CT (phút/100 pcs)';
})();

let cloudSaveTimer = null;
function scheduleCloudSave() {
  clearTimeout(cloudSaveTimer);
  cloudSaveTimer = setTimeout(syncAllDataToCloud, 2500);
}

async function commitAndSaveSheet() {
  const dateIso = document.getElementById('planDate').value;
  const nowStr = new Date().toLocaleString('vi-VN');

  // Chốt sổ & khóa dữ liệu ngày hiện tại
  lockedDatesMap[dateIso] = { time: nowStr, area: currentTargetArea };
  localStorage.setItem('factory_locked_dates', JSON.stringify(lockedDatesMap));

  // Ghi vào lịch sử truy vết lưu dữ liệu
  saveAuditLogs.unshift({
    time: nowStr,
    date: dateIso,
    area: currentTargetArea,
    action: 'LƯU SHEET & CHỐT SỔ',
    note: 'Xác nhận lưu dữ liệu Target/Output khu vực ' + currentTargetArea
  });
  localStorage.setItem('factory_save_audit_logs', JSON.stringify(saveAuditLogs));

  isUserTyping = false;
  renderTargetTable();
  await syncAllDataToCloud();
}

async function syncAllDataToCloud() {
  const gasUrl = localStorage.getItem('gas_web_app_url');
  if (!gasUrl) { setStatus('Đã lưu trên trình duyệt (Chưa dán link Google Sheet)'); return; }
  setStatus('Đang đồng bộ báo cáo & lịch sử lên Google Sheet...');
  try {
    const res = await fetch(gasUrl, {
      method: 'POST',
      body: JSON.stringify({
        workbook: db,
        shiftData: shiftData,
        shiftOpHave: shiftOpHave,
        baseOpStaff: baseOpStaff,
        transferLogs: transferLogs,
        lockedDatesMap: lockedDatesMap,
        saveAuditLogs: saveAuditLogs
      })
    });
    const result = await res.json();
    setStatus(result.message || 'Đã đồng bộ toàn bộ lên Google Sheet');
  } catch (err) { setStatus('Lỗi đồng bộ đám mây: ' + err.message); }
}

const syncDbToGoogleSheet = syncAllDataToCloud;

async function fetchFromGoogleSheet() {
  countdown = 30;
  // Nếu người dùng đang gõ số trong ô input -> bỏ qua lần tải về này để không làm giật/mất số
  if (isUserTyping || (document.activeElement && document.activeElement.tagName === 'INPUT')) {
    return;
  }

  const gasUrl = localStorage.getItem('gas_web_app_url');
  if (!gasUrl) return;
  try {
    const res = await fetch(gasUrl);
    const json = await res.json();
    if (json.status === 'success' && json.data) {
      if (json.data.workbook && Object.keys(json.data.workbook).length > 0) { db = json.data.workbook; localStorage.setItem('factory_ct_db', JSON.stringify(db)); }
      else if (!json.data.workbook && Object.keys(json.data).length > 0) { db = json.data; localStorage.setItem('factory_ct_db', JSON.stringify(db)); }
      if (json.data.shiftData) { shiftData = json.data.shiftData; localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData)); }
      if (json.data.shiftOpHave) { shiftOpHave = json.data.shiftOpHave; localStorage.setItem('factory_shift_op_have', JSON.stringify(shiftOpHave)); }
      if (json.data.baseOpStaff) { baseOpStaff = json.data.baseOpStaff; localStorage.setItem('factory_base_op_staff', JSON.stringify(baseOpStaff)); }
      if (json.data.transferLogs) { transferLogs = json.data.transferLogs; localStorage.setItem('factory_transfer_logs', JSON.stringify(transferLogs)); }
      if (json.data.lockedDatesMap) { lockedDatesMap = json.data.lockedDatesMap; localStorage.setItem('factory_locked_dates', JSON.stringify(lockedDatesMap)); }
      if (json.data.saveAuditLogs) { saveAuditLogs = json.data.saveAuditLogs; localStorage.setItem('factory_save_audit_logs', JSON.stringify(saveAuditLogs)); }

      // Chỉ vẽ lại các view tổng hợp, không vẽ lại bảng đang nhập liệu nếu người dùng đang ở tab nhập liệu
      renderDashboard();
      renderWeeklyView();
      renderTransferMenu();
      renderBaseStaffTable();
      renderCtPreview();
      renderResults();
      if (!document.getElementById('menu-input-target').classList.contains('active')) {
        renderTargetTable();
      }
      setStatus('Đã đồng bộ đầy đủ dữ liệu từ Google Sheet');
    }
  } catch (err) { setStatus('Không thể kết nối Google Sheet'); }
}

function initAllViews() {
  renderDashboard();
  renderWeeklyView();
  renderTransferMenu();
  renderBaseStaffTable();
  renderCtPreview();
  renderTargetTable();
  renderResults();
}

fetchFromGoogleSheet();
initAllViews();

setInterval(() => {
  countdown--;
  if (countdown <= 0) fetchFromGoogleSheet();
  const timerEl = document.getElementById('syncTimer');
  if (timerEl) timerEl.innerText = countdown;
}, 1000);
// ==================== [HẾT TOÀN BỘ 20 KHUNG JS] ====================

// =====================================================================
// [KHUNG JS 21] POPUP GỢI Ý PHÂN BỔ MÃ CHẠY ƯU TIÊN KHI THIẾU NHÂN LỰC (OP)
// =====================================================================
function computeSmartAllocationForShift(dateIso, areaName, shiftKey) {
  const workMin = parseFloat(document.getElementById('workMinutes').value) || 620;
  const eff = (parseFloat(document.getElementById('efficiency').value) || 90) / 100;
  const effMinPer100 = workMin * eff * 100;

  const haveObj = getAreaOpForDate(dateIso, areaName);
  const availOp = parseFloat(shiftKey === 'S1' ? haveObj.s1 : haveObj.s2) || 0;
  const targetField = shiftKey === 'S1' ? 't1' : 't2';

  const rows = db[areaName] || [];
  let activeItems = [];

  rows.forEach(r => {
    const fg = String(r['Finish goods']);
    const ct = parseFloat(r['Cycletime']) || 0;
    const saved = shiftData[dateIso + '_' + areaName + '_' + fg] || { t1: 0, t2: 0 };
    const qty = parseFloat(saved[targetField]) || 0;
    if (qty > 0) {
      const needOp = (ct > 0 && effMinPer100 > 0) ? (qty * ct) / effMinPer100 : 0;
      activeItems.push({
        project: r['Project'],
        fg: fg,
        ct: ct,
        origQty: qty,
        needOp: needOp
      });
    }
  });

  // Ưu tiên chạy dứt điểm các mã có sản lượng Target lớn trước
  activeItems.sort((a, b) => b.origQty - a.origQty);

  let remOp = availOp;
  let totalNeedOp = 0;

  const planList = activeItems.map(item => {
    totalNeedOp += item.needOp;
    if (item.needOp <= 0) {
      return { ...item, allocOp: 0, sugQty: item.origQty, shortQty: 0, status: 'RUN_FULL' };
    }
    if (remOp >= item.needOp - 0.01) {
      remOp = Math.max(0, remOp - item.needOp);
      return { ...item, allocOp: item.needOp, sugQty: item.origQty, shortQty: 0, status: 'RUN_FULL' };
    } else if (remOp >= 0.2) {
      const ratio = remOp / item.needOp;
      const sugQty = Math.floor(item.origQty * ratio);
      const usedOp = remOp;
      remOp = 0;
      return { ...item, allocOp: usedOp, sugQty: sugQty, shortQty: item.origQty - sugQty, status: 'PARTIAL' };
    } else {
      return { ...item, allocOp: 0, sugQty: 0, shortQty: item.origQty, status: 'HOLD' };
    }
  });

  return { availOp, totalNeedOp, remOp, planList };
}

function renderShiftAllocationColumn(dateIso, areaName, shiftKey, title, badgeCls) {
  const res = computeSmartAllocationForShift(dateIso, areaName, shiftKey);
  const isShort = res.totalNeedOp > res.availOp + 0.05;

  if (res.planList.length === 0) {
    return '<div class="shift-col-box">' +
      '<div class="shift-col-header"><span class="badge-shift-pill ' + badgeCls + '">' + title + '</span><span style="font-size:12px; color:var(--text-sub);">Chưa có Target</span></div>' +
      '<div style="padding:16px; text-align:center; color:var(--text-sub); font-size:13px;">Không có mã hàng nào lên kế hoạch trong ca này.</div>' +
    '</div>';
  }

  const rowsHtml = res.planList.map(item => {
    let badgeHtml = '';
    let qtyHtml = '';
    if (item.status === 'RUN_FULL') {
      badgeHtml = '<span class="loss-pill pill-green">✔ Chạy đủ 100%</span>';
      qtyHtml = '<b>' + item.origQty.toLocaleString() + '</b> pcs';
    } else if (item.status === 'PARTIAL') {
      badgeHtml = '<span class="loss-pill pill-orange">⚠️ Chạy phần còn lại (Hụt -' + item.shortQty.toLocaleString() + ')</span>';
      qtyHtml = '<b style="color:#f97316;">' + item.sugQty.toLocaleString() + '</b> / ' + item.origQty.toLocaleString() + ' pcs';
    } else {
      badgeHtml = '<span class="loss-pill pill-red">⏸ Tạm hoãn / Dời ca (Hụt -' + item.shortQty.toLocaleString() + ')</span>';
      qtyHtml = '<b style="color:#f43f5e;">0</b> / ' + item.origQty.toLocaleString() + ' pcs';
    }

    return '<tr>' +
      '<td><b>' + item.fg + '</b><br><small style="color:var(--text-sub);">' + item.project + '</small></td>' +
      '<td class="num">' + item.allocOp.toFixed(2) + ' / ' + item.needOp.toFixed(2) + ' OP</td>' +
      '<td class="num">' + qtyHtml + '</td>' +
      '<td>' + badgeHtml + '</td>' +
    '</tr>';
  }).join('');

  const applyBtn = isShort
    ? '<button type="button" class="pill-btn active" style="padding:5px 12px; font-size:12px;" onclick="applySmartAllocation(\'' + dateIso + '\', \'' + areaName.replace(/'/g, "\\'") + '\', \'' + shiftKey + '\')">⚡ Áp dụng Target gợi ý cho ' + (shiftKey === 'S1' ? 'Ca 1' : 'Ca 2') + '</button>'
    : '<span class="loss-pill pill-green">Đủ 100% nhân lực cho tất cả mã</span>';

  return '<div class="shift-col-box">' +
    '<div class="shift-col-header">' +
      '<span class="badge-shift-pill ' + badgeCls + '">' + title + ' (Có ' + res.availOp + ' / Cần ' + res.totalNeedOp.toFixed(2) + ' OP)</span>' +
      applyBtn +
    '</div>' +
    '<div class="table-wrapper">' +
      '<table class="pro-alert-table">' +
        '<thead><tr><th>Mã Hàng</th><th class="num">Cấp OP / Cần</th><th class="num">Sản Lượng Gợi Ý</th><th>Trạng Thái Điều Độ</th></tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
      '</table>' +
    '</div>' +
  '</div>';
}

function openSmartAllocationPopup(areaOverride) {
  const dateIso = document.getElementById('planDate').value || todayStr;
  const areas = getAreas();
  let areaName = areaOverride || currentTargetArea;

  if (!areaOverride) {
    const curS1 = computeSmartAllocationForShift(dateIso, areaName, 'S1');
    const curS2 = computeSmartAllocationForShift(dateIso, areaName, 'S2');
    const curIsShort = (curS1.totalNeedOp > curS1.availOp + 0.05) || (curS2.totalNeedOp > curS2.availOp + 0.05);
    if (!curIsShort) {
      const shortArea = areas.find(a => {
        const s1 = computeSmartAllocationForShift(dateIso, a, 'S1');
        const s2 = computeSmartAllocationForShift(dateIso, a, 'S2');
        return (s1.totalNeedOp > s1.availOp + 0.05) || (s2.totalNeedOp > s2.availOp + 0.05);
      });
      if (shortArea) areaName = shortArea;
    }
  }

  const modalBox = document.querySelector('#reasonModal .modal-box');
  if (modalBox) modalBox.classList.add('wide-modal');

  const areaSelectHtml = '<select class="pill-select" onchange="openSmartAllocationPopup(this.value)">' +
    areas.map(a => {
      const s1 = computeSmartAllocationForShift(dateIso, a, 'S1');
      const s2 = computeSmartAllocationForShift(dateIso, a, 'S2');
      const isShort = (s1.totalNeedOp > s1.availOp + 0.05) || (s2.totalNeedOp > s2.availOp + 0.05);
      return '<option value="' + a + '"' + (a === areaName ? ' selected' : '') + '>' + (isShort ? '⚠️ ' : '✔ ') + a + '</option>';
    }).join('') +
  '</select>';

  document.getElementById('reasonModalTitle').innerText = '💡 GỢI Ý PHÂN BỔ MÃ CHẠY ƯU TIÊN KHI THIẾU OP (' + dateIso + ')';
  document.getElementById('reasonModalBody').innerHTML =
    '<div class="summary-strip" style="margin-bottom:12px; align-items:center;">' +
      '<div style="flex:1;">🎯 <b>Nguyên tắc:</b> Cấp đủ 100% OP để chạy dứt điểm các mã ưu tiên, chỉ khoanh vùng thiếu ở 1–2 mã cuối thay vì dàn trải.</div>' +
      '<div style="display:flex; align-items:center; gap:8px;"><b>Chọn Line:</b> ' + areaSelectHtml + '</div>' +
    '</div>' +
    '<div class="shift-split-grid">' +
      renderShiftAllocationColumn(dateIso, areaName, 'S1', '☀️ CA 1', 'badge-s1') +
      renderShiftAllocationColumn(dateIso, areaName, 'S2', '🌙 CA 2', 'badge-s2') +
    '</div>' +
    '<div class="filter-controls" style="justify-content:center; margin-top:16px;">' +
      '<button type="button" class="pill-reset-btn" onclick="closeReasonModal()">Đóng cửa sổ</button>' +
    '</div>';

  document.getElementById('reasonModal').classList.add('open');
}

function applySmartAllocation(dateIso, areaName, shiftKey) {
  const res = computeSmartAllocationForShift(dateIso, areaName, shiftKey);
  const targetField = shiftKey === 'S1' ? 't1' : 't2';
  const shiftLabel = shiftKey === 'S1' ? 'Ca 1' : 'Ca 2';

  if (!confirm('Hệ thống sẽ điều chỉnh lại Target ' + shiftLabel + ' của khu vực ' + areaName + ' theo số OP hiện có (các mã bị tạm hoãn sẽ tự động ghi chú lý do "Thiếu nhân lực (OP)"). Tiếp tục?')) return;

  res.planList.forEach(item => {
    const key = dateIso + '_' + areaName + '_' + item.fg;
    if (!shiftData[key]) shiftData[key] = { t1: 0, o1: 0, t2: 0, o2: 0 };
    shiftData[key][targetField] = item.sugQty;

    if (item.shortQty > 0) {
      shiftData[key].reasonCat = 'Thiếu nhân lực (OP)';
      shiftData[key].reasonDetail = 'Thiếu OP ' + shiftLabel + ', ưu tiên dồn người chạy dứt điểm mã khác. Hụt ' + item.shortQty.toLocaleString() + ' pcs (' + item.fg + ').';
      shiftData[key].reasonAction = 'Chuyển ' + item.shortQty.toLocaleString() + ' pcs sang ca sau hoặc bố trí tăng ca bù.';
    }
  });

  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  openSmartAllocationPopup(areaName);
  renderTargetTable();
  renderDashboard();
  renderResults();
  scheduleCloudSave();
  setStatus('Đã áp dụng phân bổ mã ưu tiên cho ' + areaName + ' (' + shiftLabel + ')');
}
// ==================== [HẾT KHUNG JS 21] ====================
// =====================================================================
// [KHUNG JS 22] XÓA DỮ LIỆU TARGET & OUTPUT CŨ (YÊU CẦU MẬT KHẨU ADMIN)
// =====================================================================
async function clearTestTargetOutputData(scope) {
  // 1. Bắt buộc xác thực mật khẩu Admin
  const pass = prompt("🔒 CẢNH BÁO BẢO MẬT:\nNhập mật khẩu Admin để thực hiện xóa dữ liệu Target & Output (Mặc định: 1234):");
  if (pass === null) return;
  if (pass !== ADMIN_PASS) {
    alert("❌ Sai mật khẩu Admin! Hệ thống từ chối xóa dữ liệu.");
    return;
  }

  const targetDate = document.getElementById('planDate').value || todayStr;

  if (scope === 'DAY') {
    const ok = confirm(
      'Bạn có chắc chắn muốn XÓA SẠCH dữ liệu Target, Output, OP điều chỉnh, Nhật ký luân chuyển và Trạng thái chốt sổ của riêng ngày [' + targetDate + ']?\n\n(Danh mục Cycletime & Nhân sự mặc định vẫn được giữ nguyên)'
    );
    if (!ok) return;

    // Xóa shiftData của ngày đang chọn
    Object.keys(shiftData).forEach(k => {
      if (k.startsWith(targetDate + '_')) delete shiftData[k];
    });

    // Xóa số OP điều chỉnh theo ngày
    Object.keys(shiftOpHave).forEach(k => {
      if (k.startsWith(targetDate + '_')) delete shiftOpHave[k];
    });

    // Xóa nhật ký điều chuyển & khóa chốt sổ của ngày đó
    delete transferLogs[targetDate];
    delete lockedDatesMap[targetDate];

    saveAuditLogs.unshift({
      time: new Date().toLocaleString('vi-VN'),
      date: targetDate,
      area: 'ALL',
      action: 'XÓA DỮ LIỆU NGÀY',
      note: 'Admin xóa dữ liệu Target/Output ngày ' + targetDate
    });

  } else if (scope === 'ALL') {
    const ok = confirm(
      '⚠️ CẢNH BÁO QUAN TRỌNG:\nBạn sắp XÓA TOÀN BỘ dữ liệu Target, Output, Nhật ký điều chuyển và Trạng thái chốt sổ của TẤT CẢ CÁC NGÀY từ trước đến nay!\n\n(Danh mục mã hàng CT và Nhân sự mặc định vẫn được giữ nguyên). Bạn có chắc chắn muốn tiếp tục?'
    );
    if (!ok) return;

    shiftData = {};
    shiftOpHave = {};
    transferLogs = {};
    lockedDatesMap = {};

    saveAuditLogs.unshift({
      time: new Date().toLocaleString('vi-VN'),
      date: 'ALL',
      area: 'ALL',
      action: 'RESET DỮ LIỆU TEST',
      note: 'Admin xóa sạch toàn bộ dữ liệu Target & Output cũ'
    });
  }

  // 2. Lưu đè trạng thái mới vào localStorage
  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  localStorage.setItem('factory_shift_op_have', JSON.stringify(shiftOpHave));
  localStorage.setItem('factory_transfer_logs', JSON.stringify(transferLogs));
  localStorage.setItem('factory_locked_dates', JSON.stringify(lockedDatesMap));
  localStorage.setItem('factory_save_audit_logs', JSON.stringify(saveAuditLogs));

  // 3. Cập nhật lại toàn bộ giao diện
  initAllViews();

  // 4. Đồng bộ ngay lên Google Sheet để ghi đè dữ liệu cũ trên Cloud
  await syncAllDataToCloud();
  alert("✅ Đã xóa sạch dữ liệu Target & Output cũ và đồng bộ lên Google Sheet thành công!");
}
/* =====================================================================
   [KHUNG JS 24] ĐỒNG BỘ HIỆU SUẤT (%) & PHÚT/CA LÊN GOOGLE SHEET
   ===================================================================== */
(function syncGlobalParamsWithCloud() {
  const workEl = document.getElementById('workMinutes');
  const effEl = document.getElementById('efficiency');

  // 1. Khôi phục thông số đã lưu từ Cloud/Local khi mở trang
  const savedParams = JSON.parse(localStorage.getItem('factory_global_params_v1') || 'null');
  if (savedParams) {
    if (workEl && savedParams.workMinutes) workEl.value = savedParams.workMinutes;
    if (effEl && savedParams.efficiency) effEl.value = savedParams.efficiency;
  }

  // 2. Lưu và đẩy lên Cloud mỗi khi người dùng thay đổi Phút/ca hoặc Hiệu suất %
  function onParamChange() {
    const payload = {
      workMinutes: workEl ? Number(workEl.value) || 620 : 620,
      efficiency: effEl ? Number(effEl.value) || 90 : 90
    };
    localStorage.setItem('factory_global_params_v1', JSON.stringify(payload));
    if (typeof scheduleCloudSave === 'function') scheduleCloudSave();
  }

  if (workEl) workEl.addEventListener('change', onParamChange);
  if (effEl) effEl.addEventListener('change', onParamChange);
})();
/* =====================================================================
   [KHUNG JS BỔ SUNG 1/2] ĐỒNG BỘ PARAMS QUA GOOGLE SHEET & KHÓA THEO SỔ
   ===================================================================== */
(function initGlobalParamsAndLockSync() {
  function getCurrentGlobalParams() {
    const workEl = document.getElementById('workMinutes');
    const effEl = document.getElementById('efficiency');
    return {
      workMinutes: workEl ? (Number(workEl.value) || 620) : 620,
      efficiency: effEl ? (Number(effEl.value) || 90) : 90
    };
  }

  function applyGlobalParamsToUI(params) {
    if (!params) return;
    const workEl = document.getElementById('workMinutes');
    const effEl = document.getElementById('efficiency');
    let changed = false;

    if (workEl && params.workMinutes && Number(workEl.value) !== Number(params.workMinutes)) {
      workEl.value = params.workMinutes;
      changed = true;
    }
    if (effEl && params.efficiency && Number(effEl.value) !== Number(params.efficiency)) {
      effEl.value = params.efficiency;
      changed = true;
    }

    localStorage.setItem('factory_global_params_v1', JSON.stringify(getCurrentGlobalParams()));

    if (changed && typeof recalculateCurrentArea === 'function') {
      recalculateCurrentArea();
    }
  }

  // 1. Khôi phục từ bộ nhớ đệm ngay khi mở trang
  const cached = JSON.parse(localStorage.getItem('factory_global_params_v1') || 'null');
  if (cached) applyGlobalParamsToUI(cached);

  // 2. Gắn globalParams vào gói dữ liệu gửi lên Google Sheet
  if (typeof buildCloudPayload === 'function') {
    const _origBuildCloudPayload = buildCloudPayload;
    buildCloudPayload = function() {
      const payload = _origBuildCloudPayload.apply(this, arguments) || {};
      payload.globalParams = getCurrentGlobalParams();
      return payload;
    };
  }

  // 3. Đọc globalParams khi tải dữ liệu từ Google Sheet về máy khác
  if (typeof applyCloudPayload === 'function') {
    const _origApplyCloudPayload = applyCloudPayload;
    applyCloudPayload = function(payload) {
      const res = _origApplyCloudPayload.apply(this, arguments);
      if (payload && payload.globalParams) {
        applyGlobalParamsToUI(payload.globalParams);
      }
      return res;
    };
  }

  // 4. Lưu & kích hoạt đồng bộ khi đổi Phút/ca hoặc Hiệu suất %
  ['workMinutes', 'efficiency'].forEach(function(id) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('change', function() {
        localStorage.setItem('factory_global_params_v1', JSON.stringify(getCurrentGlobalParams()));
        if (typeof scheduleCloudSave === 'function') scheduleCloudSave();
      });
    }
  });

  // 5. Tự động khóa/mở khóa 2 ô Phút/ca và Hiệu suất % đồng bộ với trạng thái chốt sổ ngày
  if (typeof renderTargetTable === 'function') {
    const _origRenderTargetTable = renderTargetTable;
    renderTargetTable = function() {
      _origRenderTargetTable.apply(this, arguments);
      const dateIso = (document.getElementById('planDate') && document.getElementById('planDate').value) || '';
      const isLocked = typeof dayLocks !== 'undefined' && !!dayLocks[dateIso];
      const workEl = document.getElementById('workMinutes');
      const effEl = document.getElementById('efficiency');
      if (workEl) workEl.disabled = isLocked;
      if (effEl) effEl.disabled = isLocked;
    };
  }
})();
/* ==================== [HẾT KHUNG JS BỔ SUNG 1/2] ==================== */
/* =====================================================================
   [KHUNG JS BỔ SUNG 2/2] LOGIC CHỐT CA PARETO & DỌN DỮ LIỆU TEST
   ===================================================================== */
function getShiftCompletionStatus(dateIso) {
  const now = new Date();
  const todayIso = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');

  if (dateIso < todayIso) return { s1Ended: true, s2Ended: true };
  if (dateIso > todayIso) return { s1Ended: false, s2Ended: false };

  const s1EndTime = new Date(dateIso + 'T18:00:00');
  const s2EndTime = new Date(dateIso + 'T06:00:00');
  s2EndTime.setDate(s2EndTime.getDate() + 1);

  return {
    s1Ended: now >= s1EndTime,
    s2Ended: now >= s2EndTime
  };
}

function renderParetoChart(dateIso, areaFilter) {
  const container = document.getElementById('paretoChartContainer') || document.getElementById('paretoList');
  const badge = document.getElementById('paretoTotalBadge') || document.getElementById('paretoLossBadge');
  if (!container) return;

  const status = getShiftCompletionStatus(dateIso);
  const lossByCat = {};
  let totalLoss = 0;
  let hasAnyEvaluatedShift = false;

  Object.keys(ctData || {}).forEach(area => {
    if (areaFilter && areaFilter !== 'ALL' && area !== areaFilter) return;
    (ctData[area] || []).forEach(item => {
      const key = dateIso + '_' + area + '_' + item.fg;
      const sv = shiftData[key];
      if (!sv) return;

      const t1 = Number(sv.t1) || 0;
      const o1 = Number(sv.o1) || 0;
      const t2 = Number(sv.t2) || 0;
      const o2 = Number(sv.o2) || 0;
      let itemLoss = 0;

      if (t1 > 0 && (o1 > 0 || status.s1Ended)) {
        hasAnyEvaluatedShift = true;
        if (o1 < t1) itemLoss += (t1 - o1);
      }
      if (t2 > 0 && (o2 > 0 || status.s2Ended)) {
        hasAnyEvaluatedShift = true;
        if (o2 < t2) itemLoss += (t2 - o2);
      }

      if (itemLoss > 0) {
        const cat = (sv.reasonCat && sv.reasonCat.trim()) ? sv.reasonCat.trim() : 'Chưa phân loại nguyên nhân';
        lossByCat[cat] = (lossByCat[cat] || 0) + itemLoss;
        totalLoss += itemLoss;
      }
    });
  });

  if (!hasAnyEvaluatedShift) {
    if (badge) {
      badge.className = 'loss-pill pill-teal';
      badge.innerText = '⏳ Chờ chốt Output cuối ca';
    }
    container.innerHTML =
      '<div style="padding:20px; text-align:center; color:var(--text-sub); font-size:13px; background:var(--subcard-bg); border-radius:12px;">' +
        '⏳ <b>Đang trong ca sản xuất — Chờ nhập Output cuối ca</b><br>' +
        '<span style="font-size:12px;">Biểu đồ chỉ tổng hợp hụt sản lượng sau <b>18:00</b> (Ca 1) & <b>06:00 sáng hôm sau</b> (Ca 2) hoặc khi đã có Output thực tế.</span>' +
      '</div>';
    return;
  }

  if (totalLoss === 0) {
    if (badge) {
      badge.className = 'loss-pill pill-teal';
      badge.innerText = '✅ Đạt 100% (Không hụt)';
    }
    container.innerHTML =
      '<div style="padding:20px; text-align:center; color:#10b981; font-weight:700; font-size:13px; background:var(--subcard-bg); border-radius:12px;">' +
        '🎉 Các ca đã chốt đều đạt 100% kế hoạch, không phát sinh hụt sản lượng!' +
      '</div>';
    return;
  }

  if (badge) {
    badge.className = 'loss-pill pill-red';
    badge.innerText = 'Tổng hụt: ' + totalLoss.toLocaleString('en-US') + ' pcs';
  }

  const sorted = Object.entries(lossByCat).sort((a, b) => b[1] - a[1]);
  let cumPct = 0;
  let html = '';

  sorted.forEach(([cat, qty]) => {
    const pct = (qty / totalLoss) * 100;
    cumPct = Math.min(100, cumPct + pct);
    html +=
      '<div style="margin-bottom:14px;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; margin-bottom:6px;">' +
          '<span style="font-weight:700;">' + cat + '</span>' +
          '<span style="font-weight:800; color:#f43f5e;">-' + qty.toLocaleString('en-US') + ' pcs ' +
            '<span style="color:var(--text-sub); font-weight:600;">(' + pct.toFixed(1) + '% | Lũy kế: ' + Math.round(cumPct) + '%)</span>' +
          '</span>' +
        '</div>' +
        '<div style="width:100%; height:10px; background:rgba(148,163,184,0.2); border-radius:999px; overflow:hidden;">' +
          '<div style="width:' + pct.toFixed(1) + '%; height:100%; background:linear-gradient(90deg, #f97316, #f43f5e); border-radius:999px;"></div>' +
        '</div>' +
      '</div>';
  });

  container.innerHTML = html;
}

if (typeof renderDashboard === 'function') {
  const _origRenderDashboard = renderDashboard;
  renderDashboard = function() {
    _origRenderDashboard.apply(this, arguments);
    const dateIso = (document.getElementById('dashDate') && document.getElementById('dashDate').value) ||
                    (document.getElementById('planDate') && document.getElementById('planDate').value) ||
                    new Date().toISOString().slice(0, 10);
    const areaFilter = (document.getElementById('dashAreaFilter') && document.getElementById('dashAreaFilter').value) || 'ALL';
    renderParetoChart(dateIso, areaFilter);
  };
}

function clearTestTargetOutputData(scope) {
  const pwd = prompt('Nhập mật khẩu Admin để xác nhận xóa dữ liệu (mặc định: admin123):');
  if (pwd === null) return;
  const validPwd = (typeof ADMIN_PASSWORD !== 'undefined') ? ADMIN_PASSWORD : 'admin123';
  if (pwd !== validPwd) {
    alert('❌ Sai mật khẩu Admin!');
    return;
  }

  const targetDate = (document.getElementById('planDate') && document.getElementById('planDate').value) || '';

  if (scope === 'DAY') {
    if (!targetDate) return;
    if (!confirm('Xóa toàn bộ Target, Output, điều chuyển và khóa sổ của ngày ' + targetDate + '?')) return;

    Object.keys(shiftData || {}).forEach(k => {
      if (k.startsWith(targetDate + '_')) delete shiftData[k];
    });
    Object.keys(dailyOp || {}).forEach(k => {
      if (k.startsWith(targetDate + '_')) delete dailyOp[k];
    });
    if (typeof dayLocks !== 'undefined') delete dayLocks[targetDate];
    if (Array.isArray(transferLogs)) {
      transferLogs = transferLogs.filter(log => log.date !== targetDate);
    }
  } else {
    if (!confirm('⚠️ CẢNH BÁO: Xóa TOÀN BỘ dữ liệu Target, Output và lịch sử điều chuyển của TẤT CẢ các ngày?\n(Danh mục CT và Nhân sự định biên chuẩn vẫn được giữ nguyên)')) return;

    shiftData = {};
    dailyOp = {};
    transferLogs = [];
    if (typeof dayLocks !== 'undefined') dayLocks = {};
  }

  localStorage.setItem('factory_shift_data_v2', JSON.stringify(shiftData));
  localStorage.setItem('factory_daily_op_v2', JSON.stringify(dailyOp));
  localStorage.setItem('factory_transfer_logs_v2', JSON.stringify(transferLogs));
  if (typeof dayLocks !== 'undefined') {
    localStorage.setItem('factory_day_locks_v2', JSON.stringify(dayLocks));
  }

  if (typeof renderTargetTable === 'function') renderTargetTable();
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof renderResults === 'function') renderResults();
  if (typeof renderWeeklyView === 'function') renderWeeklyView();
  if (typeof scheduleCloudSave === 'function') scheduleCloudSave();

  alert('✅ Đã dọn sạch dữ liệu thành công và đồng bộ lên Google Sheet!');
}
/* ==================== [HẾT KHUNG JS BỔ SUNG 2/2] ==================== */
