"use strict";
// Bảng kiểu Excel dùng chung: lọc từng cột, sắp xếp, ẩn/hiện cột, cố định tiêu đề và cột đầu, xuất Excel/PDF/hình.
const $ = (s, g = document) => g.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tron = n => Math.round(n * 1000) / 1000;
const so = n => tron(+n || 0).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
const docSo = v => { const s = String(v ?? "").trim().replace(",", "."); return s === "" ? null : Number(s); };
const soO = n => n === null || n === undefined ? "" : String(n).replace(".", ",");
const ngay = v => v ? new Date(v).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
const khongDau = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const homNay = () => new Date().toLocaleDateString("sv-SE");

const BANG = {};
function trangThaiBang(id) {
  return BANG[id] ??= { loc: {}, xep: null, chon: new Set(), hien: 100, moCot: false, an: new Set(JSON.parse(localStorage.getItem("kho_an_" + id) || "[]")) };
}
// def = { cot: [{k, ten, v(dong), h(dong), so, khongLoc, khongXuat}], dong: [...], khoa(dong), chon: bool, tieuDe }
function bang(id, def) {
  const t = trangThaiBang(id);
  t.def = def;
  const cot = cotHien(id);
  return `<div class="bang-khoi" data-bang="${id}">
    <div class="thanh">${t.moCot ? def.cot.slice(1).filter(c => c.ten).map(c => `<label class="chip"><input type="checkbox" data-an="${c.k}" ${t.an.has(c.k) ? "" : "checked"}>${esc(c.ten)}</label>`).join("") : ""}</div>
    <p class="phu" data-dem></p>
    <div class="nn-table-wrap co-dinh${def.chon ? " co-chon" : ""}" data-cuon="${id}"><table class="nn-table">
      <thead><tr>${def.chon ? `<th><input type="checkbox" data-chon-het aria-label="Chọn tất cả dòng đang lọc"></th>` : ""}${cot.map(c => `<th class="${c.so ? "r" : ""}">
        <span ${c.v ? `data-xep="${c.k}" class="xep"` : ""}>${esc(c.ten)}${c.v ? (t.xep?.[0] === c.k ? (t.xep[1] > 0 ? " ▲" : " ▼") : " ↕") : ""}</span>
        ${c.v && !c.khongLoc ? `<input data-loc="${c.k}" value="${esc(t.loc[c.k] ?? "")}" placeholder="Lọc" aria-label="Lọc ${esc(c.ten)}">` : ""}</th>`).join("")}</tr></thead>
      <tbody></tbody></table></div>
    <div class="thanh" data-them></div></div>`;
}
const cotHien = id => BANG[id].def.cot.filter(c => !BANG[id].an.has(c.k));
function locBang(id) {
  const t = BANG[id], { cot, dong } = t.def;
  const loc = Object.entries(t.loc).filter(([, s]) => s.trim()).map(([k, s]) => [cot.find(c => c.k === k), khongDau(s).split(/\s+/).filter(Boolean)]).filter(([c]) => c);
  let ds = dong.filter(d => loc.every(([c, tu]) => { const x = khongDau(c.v(d)); return tu.every(w => x.includes(w)); }));
  if (t.xep) {
    const c = cot.find(x => x.k === t.xep[0]), h = t.xep[1];
    if (c) ds = [...ds].sort((a, b) => {
      const x = c.v(a) ?? "", y = c.v(b) ?? "";
      if (x === "" || y === "") return x === y ? 0 : x === "" ? 1 : -1;   // ô trống luôn cuối
      return h * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi", { numeric: true }));
    });
  }
  return ds;
}
function veThan(id) {
  const khoi = $(`[data-bang="${id}"]`);
  if (!khoi) return;
  const t = BANG[id], def = t.def, cot = cotHien(id), ds = locBang(id);
  $("tbody", khoi).innerHTML = ds.slice(0, t.hien).map(d => {
    const key = String(def.khoa(d));
    return `<tr class="${t.chon.has(key) ? "is-selected" : ""}">${def.chon ? `<td><input type="checkbox" data-chon="${esc(key)}" ${t.chon.has(key) ? "checked" : ""} aria-label="Chọn dòng"></td>` : ""}
      ${cot.map(c => `<td class="${c.so ? "r" : ""}">${c.h ? c.h(d) : esc(c.so && typeof c.v(d) === "number" ? so(c.v(d)) : c.v(d))}</td>`).join("")}</tr>`;
  }).join("") || `<tr><td colspan="${cot.length + 1}">Không có dòng nào khớp</td></tr>`;
  $("[data-dem]", khoi).textContent = `${so(ds.length)} dòng${t.chon.size ? ` · đã chọn ${t.chon.size}` : ""}`;
  $("[data-them]", khoi).innerHTML = ds.length > t.hien
    ? `<button type="button" class="nn-btn nn-btn-secondary nn-btn-md" data-act="xemthem" data-id="${id}">Xem thêm (${so(ds.length - t.hien)})</button>
       <button type="button" class="nn-btn nn-btn-ghost nn-btn-md" data-act="xemhet" data-id="${id}">Hiện tất cả</button>` : "";
}
// Các dòng đang chọn và còn nằm trong bảng
const dongChon = id => BANG[id].def.dong.filter(d => BANG[id].chon.has(String(BANG[id].def.khoa(d))));

// ---------- xuất file theo đúng bộ lọc đang xem ----------
function duLieuXuat(id) {
  const t = BANG[id], cot = cotHien(id).filter(c => c.v && !c.khongXuat);
  const dong = locBang(id).map(d => cot.map(c => c.v(d) ?? ""));
  if (!dong.length) throw new Error("Không có dòng nào để xuất");
  return { tieuDe: t.def.tieuDe, cot: cot.map(c => c.ten), dong };
}
const tenFile = s => khongDau(s).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const oChu = x => typeof x === "number" ? so(x) : String(x ?? "");

async function taiXLSX() {
  if (window.XLSX) return;
  await new Promise((ok, hong) => {
    const s = document.createElement("script");
    s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
    s.onload = ok; s.onerror = () => { s.remove(); hong(new Error("Không tải được bộ Excel. Kiểm tra mạng rồi thử lại")); };
    document.head.append(s);
  });
}
async function ghiExcel(ten, cacSheet) {
  await taiXLSX();
  const wb = XLSX.utils.book_new();
  for (const { ten: tenSheet, cot, dong } of cacSheet) {
    const ws = XLSX.utils.aoa_to_sheet([cot, ...dong]);
    ws["!cols"] = cot.map((c, i) => ({ wch: Math.min(60, dong.reduce((m, d) => Math.max(m, String(d[i] ?? "").length), c.length) + 2) }));
    XLSX.utils.book_append_sheet(wb, ws, tenSheet.slice(0, 31));
  }
  XLSX.writeFile(wb, `${ten}_${homNay()}.xlsx`);
}
// PDF: mở hộp thoại in, chọn "Lưu dưới dạng PDF". Giữ đúng chữ tiếng Việt.
function ghiPdf({ tieuDe, cot, dong }) {
  $("#in").innerHTML = `<h1>${esc(tieuDe)}</h1><p>Ngày xuất: ${ngay(Date.now())} · ${so(dong.length)} dòng</p>
    <table><thead><tr>${cot.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead>
    <tbody>${dong.map(d => `<tr>${d.map(x => `<td>${esc(oChu(x))}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  window.print();
}
// Hình ảnh PNG, mỗi ảnh 40 dòng.
function veAnh(tieuDe, cot, dong, trang, soTrang) {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  const FONT = '13px "Be Vietnam Pro", "Segoe UI", sans-serif', DAM = "600 " + FONT, LE = 6, CAO = 17;
  g.font = DAM;
  const rong = cot.map((ten, i) => {
    let w = g.measureText(ten).width;
    g.font = FONT;
    for (const d of dong) w = Math.max(w, g.measureText(oChu(d[i])).width);
    g.font = DAM;
    return Math.min(260, Math.ceil(w) + LE * 2);
  });
  const ngat = (chu, w) => {       // xuống dòng theo từ cho vừa ô
    const kq = [""];
    for (const tu of chu.split(" ")) {
      const thu = kq.at(-1) ? kq.at(-1) + " " + tu : tu;
      if (g.measureText(thu).width <= w - LE * 2 || !kq.at(-1)) kq[kq.length - 1] = thu;
      else kq.push(tu);
    }
    return kq;
  };
  g.font = FONT;
  const hang = dong.map(d => d.map((x, i) => ngat(oChu(x), rong[i])));
  g.font = DAM;
  const dau = cot.map((x, i) => ngat(x, rong[i]));
  const caoHang = h => Math.max(...h.map(o => o.length)) * CAO + LE * 2;
  const W = Math.max(520, rong.reduce((a, b) => a + b, 0) + 24);
  const H = 56 + caoHang(dau) + hang.reduce((a, h) => a + caoHang(h), 0) + 12;
  c.width = W * 1.5; c.height = H * 1.5;
  g.scale(1.5, 1.5); g.fillStyle = "white"; g.fillRect(0, 0, W, H); g.textBaseline = "top"; g.fillStyle = "black";
  g.font = "700 18px sans-serif"; g.fillText(tieuDe, 12, 10);
  g.font = FONT; g.fillText(`Ngày xuất: ${ngay(Date.now())} · Trang ${trang}/${soTrang}`, 12, 34);
  let y = 56;
  const veHang = (h, font, nen) => {
    const cao = caoHang(h);
    let x = 12;
    g.font = font;
    h.forEach((o, i) => {
      if (nen) { g.fillStyle = "gainsboro"; g.fillRect(x, y, rong[i], cao); }
      g.strokeStyle = "silver"; g.strokeRect(x, y, rong[i], cao);
      g.fillStyle = "black";
      o.forEach((dg, k) => g.fillText(dg, x + LE, y + LE + k * CAO, rong[i] - LE));
      x += rong[i];
    });
    y += cao;
  };
  veHang(dau, DAM, true);
  hang.forEach(h => veHang(h, FONT, false));
  return c;
}
async function ghiAnh({ tieuDe, cot, dong }) {
  const moi = 40, n = Math.ceil(dong.length / moi);
  if (n > 5 && !confirm(`Danh sách dài, sẽ tạo ${n} ảnh. Lọc bớt trước nếu không cần hết. Tiếp tục?`)) return;
  for (let i = 0; i < n; i++) {
    const c = veAnh(tieuDe, cot, dong.slice(i * moi, (i + 1) * moi), i + 1, n);
    const blob = await new Promise(ok => c.toBlob(ok, "image/png"));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${tenFile(tieuDe)}_${homNay()}${n > 1 ? "_" + (i + 1) : ""}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    await new Promise(ok => setTimeout(ok, 300));
  }
}
function xuatBang(id, kieu) {
  const d = duLieuXuat(id);
  if (kieu === "excel") return ghiExcel(tenFile(d.tieuDe), [{ ten: "Danh sách", ...d }]);
  return kieu === "pdf" ? ghiPdf(d) : ghiAnh(d);
}
const nutXuat = id => `<span class="thanh">${[["excel", "Excel"], ["pdf", "PDF"], ["anh", "Hình ảnh"]].map(([k, c]) => `<button type="button" class="nn-btn nn-btn-ghost nn-btn-md" data-act="xuat" data-id="${id}" data-k="${k}">${c}</button>`).join("")}
  <button type="button" class="nn-btn nn-btn-ghost nn-btn-md" data-act="cot" data-id="${id}">Ẩn / hiện cột</button></span>`;
