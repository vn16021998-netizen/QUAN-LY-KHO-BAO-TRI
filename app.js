"use strict";
const $ = (s, g = document) => g.querySelector(s);
const manHinh = $("#man-hinh"), thanhTab = $("#thanh-tab"), hop = $("#hop");
let DL = null;                       // dữ liệu tải từ máy chủ
let token = localStorage.getItem("kho_token");
let tab = "kho", tim = "", loc = "tatca", soHien = 60;

// ---------- tiện ích ----------
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const tron = n => Math.round(n * 1000) / 1000;
const so = n => tron(+n || 0).toLocaleString("vi-VN", { maximumFractionDigits: 3 });
const docSo = v => { const s = String(v ?? "").trim().replace(",", "."); return s === "" ? null : Number(s); };
const ngay = v => v ? new Date(v).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
const khongDau = s => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();
const vatTu = ma => DL.vat_tu.find(v => v.ma_vt === ma);
const laAdmin = () => DL.toi.vai_tro === "admin";

const ICON = {
  pass: "M5 12.5l4.5 4.5L19 7.5", hold: "M12 7v5l3 2|M12 21a9 9 0 100-18 9 9 0 000 18z",
  fail: "M6 6l12 12M18 6L6 18", info: "M12 11v6|M12 7.5v.5|M12 21a9 9 0 100-18 9 9 0 000 18z",
  warn: "M12 4l9 16H3l9-16z|M12 10v4|M12 17v.5"
};
const nhan = (tone, icon, chu) => `<span class="nn-status nn-tone-${tone}"><svg class="nn-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[icon].split("|").map(d => `<path d="${d}"/>`).join("")}</svg>${esc(chu)}</span>`;
const nut = (act, chu, kieu = "secondary", thuoc = "") => `<button type="button" class="nn-btn nn-btn-${kieu} nn-btn-lg" data-act="${act}" ${thuoc}>${esc(chu)}</button>`;
function o(ten, nhanO, { gia = "", loai = "text", donVi = "", goiY = "", thuoc = "" } = {}) {
  return `<label class="nn-field"><span class="nn-label">${esc(nhanO)}</span><span class="nn-input-wrap nn-input-lg">
    <input class="nn-input" name="${ten}" type="${loai}" value="${esc(gia)}" ${thuoc}>${donVi ? `<span class="nn-input-unit">${esc(donVi)}</span>` : ""}</span>
    ${goiY ? `<span class="nn-field-msg">${esc(goiY)}</span>` : ""}</label>`;
}
const chonO = (ten, nhanO, ds, gia, thuoc = "") => `<label class="nn-field"><span class="nn-label">${esc(nhanO)}</span><span class="nn-input-wrap nn-input-lg">
  <select class="nn-input" name="${ten}" ${thuoc}>${ds.map(([v, c]) => `<option value="${esc(v)}" ${v === (gia ?? "") ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></span></label>`;

let hen;
function bao(chu, loi) {
  const b = $("#bao");
  b.textContent = chu; b.className = loi ? "loi" : "";
  if (b.showPopover) { if (b.matches(":popover-open")) b.hidePopover(); b.showPopover(); }
  clearTimeout(hen); hen = setTimeout(() => b.hidePopover && b.matches(":popover-open") && b.hidePopover(), loi ? 7000 : 3000);
}

// ---------- gọi máy chủ ----------
async function goi(ham, thamSo) {
  let r;
  try {
    r = await fetch(`${CAU_HINH.SUPABASE_URL}/rest/v1/rpc/${ham}`, {
      method: "POST",
      headers: { apikey: CAU_HINH.SUPABASE_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(thamSo)
    });
  } catch { throw new Error("Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại"); }
  const kq = await r.json().catch(() => null);
  if (!r.ok) throw new Error(kq?.message || `Máy chủ báo lỗi ${r.status}. Kiểm tra config.js và file SQL`);
  return kq;
}
async function api(viec, duLieu = {}) {
  try { return await goi("app_api", { p_token: token, p_viec: viec, p_du_lieu: duLieu }); }
  catch (e) {
    if (e.message === "HET_PHIEN") { thoat(); throw new Error("Phiên đăng nhập đã hết. Đăng nhập lại"); }
    throw e;
  }
}
async function lam(viec, duLieu, thongBao) {
  await api(viec, duLieu);
  hop.close();
  await tai();
  bao(thongBao);
}
async function tai() {
  DL = await api("tai");
  ve();
}
function thoat() { token = null; DL = null; localStorage.removeItem("kho_token"); hop.close(); ve(); }

// ---------- khung màn hình ----------
function ve() {
  $("#ten-toi").textContent = DL?.toi.ho_ten ?? "";
  thanhTab.hidden = !DL || DL.toi.phai_doi_pin;
  if (!DL) return veDangNhap();
  if (DL.toi.phai_doi_pin) return veDoiPin();
  const ds = laAdmin()
    ? [["kho", "Kho"], ["dexuat", "Đề xuất"], ["don", "Đơn hàng"], ["wms", "Đối chiếu"], ["them", "Thêm"]]
    : [["kho", "Kho"], ["dexuat", "Đề xuất"], ["them", "Thêm"]];
  thanhTab.innerHTML = ds.map(([k, c]) => `<button type="button" data-act="tab" data-k="${k}" class="${tab === k ? "is-on" : ""}">${c}</button>`).join("");
  ({ kho: veKho, dexuat: veDeXuat, don: veDon, wms: veWms, them: veThem })[tab]();
}

function veDangNhap() {
  manHinh.innerHTML = `<form class="dang-nhap" data-form="dangnhap">
    <h2>Đăng nhập</h2>
    ${o("ma", "Mã nhân viên", { thuoc: 'required autocomplete="username" autocapitalize="characters"' })}
    ${o("pin", "PIN 6 số", { loai: "password", thuoc: 'required inputmode="numeric" maxlength="6" autocomplete="current-password"' })}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Đăng nhập</button></form>`;
}
function veDoiPin() {
  manHinh.innerHTML = `<form class="dang-nhap" data-form="doipin"><h2>Đổi PIN lần đầu</h2>
    <p class="phu">PIN được cấp chỉ dùng để vào lần đầu. Đặt PIN riêng của bạn.</p>${oDoiPin()}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Đổi PIN</button></form>`;
}
const oDoiPin = () => [["pin_cu", "PIN hiện tại"], ["pin_moi", "PIN mới (6 số)"], ["pin_lai", "Nhập lại PIN mới"]]
  .map(([t, c]) => o(t, c, { loai: "password", thuoc: 'required inputmode="numeric" maxlength="6"' })).join("");

// ---------- KHO ----------
const chuaKiem = v => v.so_kk === null;
const canDat = v => !chuaKiem(v) && v.ton_min !== null && v.ton <= v.ton_min;
const goiYDat = v => Math.max(tron((v.ton_max ?? v.ton_min) - v.ton - v.dang_ve), 0);
function ttKho(v) {
  if (chuaKiem(v)) return nhan("info", "info", "Chưa kiểm kê");
  if (canDat(v)) return nhan("danger", "warn", v.ton <= 0 ? "Hết" : "Dưới Min");
  if (v.ton_max !== null && v.ton > v.ton_max) return nhan("warning", "warn", "Vượt Max");
  return nhan("success", "pass", "Đủ");
}
function veKho() {
  manHinh.innerHTML = `
    ${o("tim", "Tìm vật tư", { gia: tim, loai: "search", thuoc: 'id="o-tim" placeholder="Tên, mã, vị trí"' })}
    <div class="loc">${[["tatca", "Tất cả"], ["duoimin", "Dưới Min"], ["vuotmax", "Vượt Max"], ["chuakiem", "Chưa kiểm kê"]]
      .map(([k, c]) => `<button type="button" class="nn-btn nn-btn-secondary nn-btn-sm ${loc === k ? "is-on" : ""}" data-act="loc" data-k="${k}">${c}</button>`).join("")}</div>
    <div id="ds"></div>`;
  veDanhSach();
}
function veDanhSach() {
  const tu = khongDau(tim).split(/\s+/).filter(Boolean);
  const ds = DL.vat_tu.filter(v => {
    if (loc === "duoimin" && !canDat(v)) return false;
    if (loc === "vuotmax" && !(v.ton_max !== null && v.ton > v.ton_max)) return false;
    if (loc === "chuakiem" && !chuaKiem(v)) return false;
    const chuoi = khongDau(`${v.ma_vt} ${v.ten} ${v.vi_tri_kho ?? ""} ${v.quy_cach ?? ""}`);
    return tu.every(t => chuoi.includes(t));
  });
  $("#ds").innerHTML = `<div style="display:flex;flex-direction:column;gap:var(--space-2)"><p class="phu">${so(ds.length)} vật tư</p>
    ${ds.slice(0, soHien).map(v => `<button type="button" class="the" data-act="vattu" data-ma="${esc(v.ma_vt)}">
      <span class="hai-dau"><span><b>${esc(v.ten)}</b><br><span class="phu"><span class="nn-mono">${esc(v.ma_vt)}</span> · ${esc(v.vi_tri_kho || "chưa có vị trí")}</span></span>
      <span class="so">${so(v.ton)} <span class="phu">${esc(v.dvt)}</span></span></span>
      <span class="hang">${ttKho(v)}${v.dang_ve > 0 ? nhan("info", "hold", `Đang về ${so(v.dang_ve)}`) : ""}</span></button>`).join("")}
    ${ds.length > soHien ? nut("xemthem", "Xem thêm") : ""}</div>`;
}
const dungCon = v => v.dvt === "GRAM" && v.gam_moi_con > 0;
function congThucTon(v) {
  if (chuaKiem(v)) return `Chưa kiểm kê. Tồn = Nhập ${so(v.nhap)} − Lấy ${so(v.lay)} + Trả ${so(v.tra)} = ${so(v.ton)} ${v.dvt}`;
  return `Tồn = Kiểm kê ${so(v.so_kk)} (${ngay(v.ngay_kk)}) + Nhập ${so(v.nhap)} − Lấy ${so(v.lay)} + Trả ${so(v.tra)} = ${so(v.ton)} ${v.dvt}`;
}
function moVatTu(ma) {
  const v = vatTu(ma), dv = dungCon(v) ? "CON" : v.dvt;
  moHop(v.ten, `
    <p class="phu"><span class="nn-mono">${esc(v.ma_vt)}</span> · ${esc(v.vi_tri_kho || "chưa có vị trí")}${v.quy_cach ? " · " + esc(v.quy_cach) : ""}</p>
    <div class="hang">${ttKho(v)}<span class="so">${so(v.ton)} ${esc(v.dvt)}</span>
      <span class="phu">Min ${v.ton_min === null ? "—" : so(v.ton_min)} · Max ${v.ton_max === null ? "—" : so(v.ton_max)}</span></div>
    <p class="cong-thuc">${esc(congThucTon(v))}</p>
    ${canDat(v) ? `<p class="cong-thuc">Gợi ý đặt = ${v.ton_max === null ? "Min" : "Max"} ${so(v.ton_max ?? v.ton_min)} − Tồn ${so(v.ton)} − Đang về ${so(v.dang_ve)} = ${so(goiYDat(v))} ${esc(v.dvt)}</p>` : ""}
    <form data-form="xuatnhap" data-ma="${esc(v.ma_vt)}">
      ${o("sl", "Số lượng", { donVi: dv, thuoc: 'inputmode="decimal" autocomplete="off" data-tinh="1"' })}
      <p class="cong-thuc" id="quy-doi" ${dungCon(v) ? "" : "hidden"}>Số gram = Số con × ${so(v.gam_moi_con)} g</p>
      ${o("may", "Máy, khu vực dùng (không bắt buộc)", { gia: v.vi_tri_lap ?? "" })}
      ${o("ghi_chu", "Ghi chú")}
      <div class="hang"><button class="nn-btn nn-btn-primary nn-btn-lg" name="viec" value="lay">Lấy ra</button>
        <button class="nn-btn nn-btn-secondary nn-btn-lg" name="viec" value="tra">Trả lại</button>
        ${laAdmin() ? `<button class="nn-btn nn-btn-secondary nn-btn-lg" name="viec" value="kiem_ke">Ghi số kiểm kê</button>` : ""}</div>
    </form>
    <div class="hang">${nut("dexuat-moi", "Đề xuất mua", "ghost", `data-ma="${esc(v.ma_vt)}"`)}
      ${nut("lichsu", "Lịch sử", "ghost", `data-ma="${esc(v.ma_vt)}"`)}
      ${laAdmin() ? nut("sua-vt", "Sửa", "ghost", `data-ma="${esc(v.ma_vt)}"`) : ""}</div>`);
}
function suaVatTu(ma) {
  const v = ma ? vatTu(ma) : {};
  moHop(ma ? "Sửa vật tư" : "Thêm vật tư", `<form data-form="vattu" data-ma="${esc(ma ?? "")}">
    ${ma ? `<p class="phu nn-mono">${esc(ma)}</p>` : o("ma_vt", "Mã WMS", { goiY: "Để trống nếu chưa có mã, app cấp mã tạm TAM-…" })}
    ${o("ten", "Tên vật tư", { gia: v.ten, thuoc: "required" })}
    ${o("dvt", "Đơn vị tính", { gia: v.dvt, thuoc: "required" })}
    ${o("quy_cach", "Quy cách", { gia: v.quy_cach ?? "" })}
    ${o("vi_tri_kho", "Vị trí kho", { gia: v.vi_tri_kho ?? "" })}
    ${o("vi_tri_lap", "Vị trí lắp đặt", { gia: v.vi_tri_lap ?? "" })}
    ${o("ton_min", "Min", { gia: v.ton_min ?? "", thuoc: 'inputmode="decimal"' })}
    ${o("ton_max", "Max", { gia: v.ton_max ?? "", thuoc: 'inputmode="decimal"' })}
    ${chonO("ma_ncc", "NCC thường mua", [["", "— Chưa chọn —"], ...DL.ncc.map(n => [n.ma_ncc, n.ten])], v.ma_ncc)}
    ${o("gam_moi_con", "Gram mỗi con (chỉ cho vật tư tính GRAM)", { gia: v.gam_moi_con ?? "", thuoc: 'inputmode="decimal"' })}
    <div class="hang"><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu vật tư</button>
    ${ma ? nut("xoa", "Xóa vật tư", "danger", `data-viec="xoa_vat_tu" data-khoa="ma_vt" data-ma="${esc(ma)}"`) : ""}</div></form>`);
}

// ---------- ĐỀ XUẤT ----------
const TT_DX = { cho_duyet: ["warning", "hold", "Chờ duyệt"], duyet: ["success", "pass", "Đã duyệt"], tu_choi: ["danger", "fail", "Từ chối"], da_dat: ["info", "info", "Đã đặt"] };
function veDeXuat() {
  manHinh.innerHTML = `<div class="hang">${nut("dexuat-moi", "Đề xuất vật tư", "primary")}</div>
    ${DL.de_xuat.length ? DL.de_xuat.map(x => `<div class="the">
      <div class="hai-dau"><div><b>${esc(x.ten)}</b><p class="phu">${esc(x.ho_ten)} · ${ngay(x.luc)}${x.ngay_can ? " · cần ngày " + ngay(x.ngay_can) : ""}${x.may ? " · " + esc(x.may) : ""}</p>
        ${x.ly_do ? `<p class="phu">Lý do: ${esc(x.ly_do)}</p>` : ""}</div><span class="so">${so(x.so_luong)} <span class="phu">${esc(x.dvt ?? "")}</span></span></div>
      <div class="hang">${nhan(...TT_DX[x.trang_thai])}${x.don_id ? `<span class="phu">Đơn số ${x.don_id}</span>` : ""}
      ${laAdmin() && x.trang_thai === "cho_duyet" ? nut("duyet", "Duyệt", "secondary", `data-id="${x.id}" data-k="duyet"`) + nut("duyet", "Từ chối", "ghost", `data-id="${x.id}" data-k="tu_choi"`) : ""}
      ${laAdmin() && x.trang_thai === "duyet" && !x.ma_vt ? `<span class="phu">Hàng mới: thêm vật tư ở mục Thêm, rồi đề xuất lại theo mã.</span>` : ""}</div></div>`).join("")
      : `<p class="phu">Chưa có đề xuất nào.</p>`}`;
}
function dsVatTu() {
  return `<datalist id="ds-vt">${DL.vat_tu.map(v => `<option value="${esc(v.ma_vt)} - ${esc(v.ten)}"></option>`).join("")}</datalist>`;
}
const maTuChuoi = s => { const m = String(s).split(" - ")[0].trim().toUpperCase(); return vatTu(m) ? m : null; };
function moDeXuat(ma) {
  const v = ma && vatTu(ma);
  moHop("Đề xuất vật tư", `<form data-form="dexuat">
    ${o("vt", "Vật tư (gõ tên để tìm)", { gia: v ? `${v.ma_vt} - ${v.ten}` : "", goiY: "Hàng mới chưa có trong danh mục thì gõ mô tả", thuoc: 'list="ds-vt" required autocomplete="off"' })}${dsVatTu()}
    ${o("so_luong", "Số lượng", { donVi: v?.dvt ?? "", thuoc: 'inputmode="decimal" required' })}
    ${o("ngay_can", "Ngày cần", { loai: "date" })}
    ${o("may", "Máy, khu vực")}
    ${o("ly_do", "Lý do")}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Gửi đề xuất</button></form>`);
}

// ---------- ĐƠN HÀNG ----------
const conThieu = d => Math.max(tron(d.sl_dat - d.sl_nhan), 0);
function ttDon(dn) {
  const thieu = dn.dong.some(d => conThieu(d) > 0), coNhan = dn.dong.some(d => d.sl_nhan > 0);
  if (!thieu) return ["success", "pass", "Đã giao đủ"];
  if (dn.dong_thieu) return ["info", "info", "Đã đóng phần thiếu"];
  return coNhan ? ["danger", "warn", "Giao thiếu"] : ["warning", "hold", "Chờ giao"];
}
function veDon() {
  const goiY = DL.vat_tu.filter(v => canDat(v) && goiYDat(v) > 0);
  const duyet = DL.de_xuat.filter(x => x.trang_thai === "duyet" && x.ma_vt);
  const mo = DL.don.filter(d => !d.dong_thieu && d.dong.some(x => conThieu(x) > 0));
  const xong = DL.don.filter(d => !mo.includes(d));
  const theDon = d => `<div class="the">
    <div class="hai-dau"><div><h3>Đơn số ${d.id} · ${esc(d.ten_ncc)}</h3><p class="phu">Đặt ${ngay(d.ngay_dat)}${d.ngay_hen ? " · hẹn giao " + ngay(d.ngay_hen) : ""}${d.ghi_chu ? " · " + esc(d.ghi_chu) : ""}</p></div>${nhan(...ttDon(d))}</div>
    ${d.dong.map(x => `<div><p>${esc(x.ten)}</p><p class="cong-thuc">Còn thiếu = Đặt ${so(x.sl_dat)} − Đã nhận ${so(x.sl_nhan)} = <b>${so(conThieu(x))} ${esc(x.dvt)}</b></p></div>`).join("")}
    <div class="hang">${mo.includes(d) ? nut("nhan", "Nhận hàng", "secondary", `data-id="${d.id}"`) + nut("zalo", d.dong.some(x => x.sl_nhan > 0) ? "Chép tin nhắc thiếu" : "Chép tin đặt hàng", "secondary", `data-id="${d.id}"`) : ""}
      ${mo.includes(d) && d.dong.some(x => x.sl_nhan > 0) ? nut("dongthieu", "Đóng phần thiếu", "ghost", `data-id="${d.id}"`) : ""}
      ${d.dong.every(x => !(x.sl_nhan > 0)) ? nut("xoa", "Xóa đơn", "ghost", `data-viec="xoa_don" data-khoa="id" data-ma="${d.id}"`) : ""}</div></div>`;
  manHinh.innerHTML = `<div class="hang">${nut("don-moi", "Tạo đơn mới", "primary")}</div>
    <h2>Cần đặt (${goiY.length + duyet.length})</h2>
    ${goiY.map(v => `<div class="the"><div class="hai-dau"><b>${esc(v.ten)}</b><span class="phu">${esc(DL.ncc.find(n => n.ma_ncc === v.ma_ncc)?.ten ?? "chưa chọn NCC")}</span></div>
      <p class="cong-thuc">Đặt = ${v.ton_max === null ? "Min" : "Max"} ${so(v.ton_max ?? v.ton_min)} − Tồn ${so(v.ton)} − Đang về ${so(v.dang_ve)} = <b>${so(goiYDat(v))} ${esc(v.dvt)}</b></p></div>`).join("")}
    ${duyet.map(x => `<div class="the"><b>${esc(x.ten)}</b><p class="phu">Đề xuất đã duyệt của ${esc(x.ho_ten)}: ${so(x.so_luong)} ${esc(x.dvt)}</p></div>`).join("")}
    ${goiY.length + duyet.length ? "" : `<p class="phu">Chưa có gì cần đặt. Gợi ý chỉ tính cho mã đã kiểm kê và đã nhập Min.</p>`}
    <h2>Đang chờ, còn thiếu (${mo.length})</h2>${mo.map(theDon).join("") || `<p class="phu">Không có đơn nào đang chờ.</p>`}
    <h2>Đã xong</h2>${xong.slice(0, 20).map(theDon).join("") || `<p class="phu">Chưa có.</p>`}`;
}
let gioDon = [];   // các dòng của đơn đang soạn
function moTaoDon(ncc) {
  ncc ??= DL.ncc[0]?.ma_ncc ?? "";
  gioDon = [
    ...DL.de_xuat.filter(x => x.trang_thai === "duyet" && x.ma_vt && (vatTu(x.ma_vt)?.ma_ncc ?? ncc) === ncc)
      .map(x => ({ ma_vt: x.ma_vt, so_luong: x.so_luong, de_xuat_id: x.id, chon: true, nguon: `đề xuất của ${x.ho_ten}` })),
    ...DL.vat_tu.filter(v => v.ma_ncc === ncc && canDat(v) && goiYDat(v) > 0)
      .map(v => ({ ma_vt: v.ma_vt, so_luong: goiYDat(v), chon: true, nguon: "dưới Min" }))];
  moHop("Tạo đơn đặt hàng", `<form data-form="taodon">
    ${chonO("ma_ncc", "Nhà cung cấp", DL.ncc.map(n => [n.ma_ncc, `${n.ten} (${n.loai})`]), ncc, 'id="don-ncc"')}
    ${o("ngay_hen", "Ngày hẹn giao", { loai: "date" })}
    <div id="gio" style="display:flex;flex-direction:column;gap:var(--space-2)"></div>
    ${o("them", "Thêm vật tư (gõ tên để tìm)", { thuoc: 'list="ds-vt" id="don-them" autocomplete="off"' })}${dsVatTu()}
    ${o("ghi_chu", "Ghi chú gửi NCC")}
    <button class="nn-btn nn-btn-primary nn-btn-lg">Lưu đơn</button></form>`);
  veGio();
}
function veGio() {
  $("#gio").innerHTML = gioDon.map((g, i) => {
    const v = vatTu(g.ma_vt);
    return `<div class="the chon"><input type="checkbox" data-gio="${i}" ${g.chon ? "checked" : ""} aria-label="Chọn ${esc(v.ten)}">
      <div><p>${esc(v.ten)}</p><p class="phu">${esc(g.nguon)}</p></div>
      <span class="nn-input-wrap nn-input-md so-nhap"><input class="nn-input" inputmode="decimal" data-gio-sl="${i}" value="${esc(g.so_luong)}" aria-label="Số lượng ${esc(v.ten)}"><span class="nn-input-unit">${esc(v.dvt)}</span></span></div>`;
  }).join("") || `<p class="phu">Chưa có dòng nào. Thêm vật tư ở ô bên dưới.</p>`;
}
function moNhanHang(id) {
  const d = DL.don.find(x => x.id === id);
  moHop(`Nhận hàng đơn số ${id}`, `<form data-form="nhanhang" data-id="${id}">
    <p class="phu">Điền số thực nhận đợt này. Dòng không giao thì để trống.</p>
    ${d.dong.filter(x => conThieu(x) > 0).map(x => o(`n${x.id}`, x.ten, { donVi: x.dvt, goiY: `Còn thiếu = ${so(x.sl_dat)} − ${so(x.sl_nhan)} = ${so(conThieu(x))}`, thuoc: `inputmode="decimal" data-dong="${x.id}" data-thieu="${conThieu(x)}"` })).join("")}
    ${o("ghi_chu", "Ghi chú (số phiếu giao…)")}
    <div class="hang"><button class="nn-btn nn-btn-primary nn-btn-lg">Xác nhận nhập kho</button>${nut("du", "Điền đủ tất cả")}</div></form>`);
}
function tinZalo(d) {
  const thieu = d.dong.some(x => x.sl_nhan > 0);
  const dau = thieu ? `Đơn số ${d.id} đặt ngày ${ngay(d.ngay_dat)} còn thiếu, nhờ giao bổ sung:` : `Nhờ giao đơn số ${d.id} ngày ${ngay(d.ngay_dat)}:`;
  const dong = d.dong.filter(x => conThieu(x) > 0).map((x, i) => `${i + 1}. ${x.ten}: ${so(conThieu(x))} ${x.dvt}`);
  return [dau, ...dong, d.ngay_hen && !thieu ? `Hẹn giao: ${ngay(d.ngay_hen)}` : "", d.ghi_chu ?? ""].filter(Boolean).join("\n");
}

// ---------- ĐỐI CHIẾU WMS ----------
let wmsChu = "", wmsKq = null;
function veWms() {
  const muc = (ten, ds, dong, giai) => `<h2>${ten} (${ds.length})</h2><p class="phu">${giai}</p>${ds.map(r => `<div class="the"><div><b>${esc(r.v.ten)}</b> <span class="phu nn-mono">${esc(r.v.ma_vt)}</span></div><p class="cong-thuc">${esc(dong(r))}</p></div>`).join("")}`;
  const vuot = DL.vat_tu.filter(v => !chuaKiem(v) && v.ton_max !== null && v.ton > v.ton_max).map(v => ({ v }));
  manHinh.innerHTML = `<h2>Đối chiếu với WMS</h2>
    <p class="phu">Chép 2 cột <b>Mã hàng</b> và <b>Số lượng tồn</b> từ Excel rồi dán vào ô dưới, hoặc chọn file .xlsx xuất từ WMS.</p>
    <textarea class="khung" id="wms-chu" aria-label="Dữ liệu WMS" placeholder="70010001&#9;12">${esc(wmsChu)}</textarea>
    <input type="file" id="wms-file" accept=".xlsx,.xls,.csv" aria-label="File WMS">
    <div class="hang">${nut("doichieu", "Đối chiếu", "primary")}</div>
    ${wmsKq ? `
      <p class="phu">Đọc được ${wmsKq.doc} mã. ${wmsKq.la.length ? `Không có trong danh mục: ${esc(wmsKq.la.slice(0, 20).join(", "))}${wmsKq.la.length > 20 ? "…" : ""}` : ""}</p>
      ${muc("WMS cần xuất bớt", wmsKq.xuat, r => `WMS ${so(r.w)} − Thực tế ${so(r.v.ton)} = ${so(r.w - r.v.ton)} ${r.v.dvt} (đã dùng trong tháng: ${so(r.v.dung_thang)})`, "WMS còn tồn nhưng thực tế đã dùng.")}
      ${muc("Thực tế nhiều hơn WMS", wmsKq.hon, r => `Thực tế ${so(r.v.ton)} − WMS ${so(r.w)} = ${so(r.v.ton - r.w)} ${r.v.dvt}`, "Kiểm tra lại số đếm hoặc phiếu nhập trên WMS.")}
      ${muc("Chưa kiểm kê, chưa so được", wmsKq.chua, r => `WMS ${so(r.w)} ${r.v.dvt}. Kiểm kê rồi đối chiếu lại`, "Không tính vào số cần xuất.")}
      ${muc("Có tồn trong app, không có trong file WMS", wmsKq.thieu, r => `Thực tế ${so(r.v.ton)} ${r.v.dvt}`, "Kiểm tra mã hoặc file WMS.")}
      ${nut("chep-wms", "Chép danh sách cần xuất")}` : ""}
    ${muc("Vượt Max", vuot, r => `Tồn ${so(r.v.ton)} − Max ${so(r.v.ton_max)} = ${so(r.v.ton - r.v.ton_max)} ${r.v.dvt}`, "Thực tế đang dư so với mức tối đa.")}`;
}
// Số kiểu 1.234,5 (Việt Nam) hoặc 1,234.5 (Anh) đều đọc được.
function soWms(s) {
  s = String(s).trim().replace(/\s/g, "");
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return s === "" ? NaN : Number(s);
}
function doiChieu() {
  wmsChu = $("#wms-chu").value;
  const w = new Map();
  for (const dong of wmsChu.split(/\r?\n/)) {
    const cot = dong.split(/\t|;/).map(c => c.trim()).filter((c, i, a) => c !== "" || i < a.length - 1);
    const ma = cot.find(c => /^(\d{8}|TAM-\d+)$/i.test(c));
    if (!ma) continue;
    const n = soWms(cot[cot.length - 1]);
    if (cot.length < 2 || cot[cot.length - 1] === ma || Number.isNaN(n)) continue;
    w.set(ma.toUpperCase(), tron((w.get(ma.toUpperCase()) ?? 0) + n));   // nhiều lô cùng mã thì cộng lại
  }
  if (!w.size) return bao("Không đọc được dòng nào. Mỗi dòng cần có mã hàng và số tồn ở cột cuối", true);
  const kq = { doc: w.size, xuat: [], hon: [], chua: [], thieu: [], la: [] };
  for (const [ma, sl] of w) {
    const v = vatTu(ma);
    if (!v) kq.la.push(ma);
    else if (chuaKiem(v)) kq.chua.push({ v, w: sl });
    else if (sl > v.ton) kq.xuat.push({ v, w: sl });
    else if (sl < v.ton) kq.hon.push({ v, w: sl });
  }
  kq.thieu = DL.vat_tu.filter(v => v.ton > 0 && !w.has(v.ma_vt)).map(v => ({ v }));
  wmsKq = kq; veWms();
}
async function docFile(file) {
  if (file.name.toLowerCase().endsWith(".csv")) { $("#wms-chu").value = (await file.text()).replace(/,/g, "\t"); return; }
  if (!window.XLSX) await new Promise((ok, hong) => {
    const s = document.createElement("script");
    s.src = "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js";
    s.onload = ok; s.onerror = () => { s.remove(); hong(new Error("Không tải được bộ đọc Excel. Dán 2 cột vào ô thay thế")); };
    document.head.append(s);
  });
  const wb = XLSX.read(await file.arrayBuffer());
  const hang = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true });
  const dau = hang.findIndex(h => h.some(c => /mã/i.test(c)) && h.some(c => /tồn|số lượng/i.test(c)));
  if (dau < 0) throw new Error("File cần có dòng tiêu đề gồm cột Mã hàng và cột Số lượng tồn");
  const cm = hang[dau].findIndex(c => /mã/i.test(c)), cs = hang[dau].findIndex(c => /tồn|số lượng/i.test(c));
  $("#wms-chu").value = hang.slice(dau + 1).filter(h => h[cm]).map(h => `${h[cm]}\t${String(h[cs] ?? "").replace(".", ",")}`).join("\n");
}

// ---------- THÊM ----------
const LOAI_GD = { NHAP: "Nhập", LAY: "Lấy", TRA: "Trả", KIEMKE: "Kiểm kê" };
function veThem() {
  manHinh.innerHTML = `<h2>Tài khoản</h2><p>${esc(DL.toi.ho_ten)} · <span class="nn-mono">${esc(DL.toi.ma_nv)}</span> · ${laAdmin() ? "Admin" : "Người dùng"}</p>
    <div class="hang">${nut("lichsu", "Lịch sử kho")}${nut("doipin", "Đổi PIN")}${nut("dangxuat", "Đăng xuất", "ghost")}</div>
    ${laAdmin() ? `<h2>Vật tư</h2><p class="phu">Sửa, xóa: mở vật tư ở mục Kho.</p><div class="hang">${nut("sua-vt", "Thêm vật tư")}</div>
      <h2>Nhà cung cấp</h2>${DL.ncc.map(n => `<button type="button" class="the" data-act="sua-ncc" data-ma="${esc(n.ma_ncc)}"><b>${esc(n.ten)}</b><span class="phu">${esc(n.ma_ncc)} · ${esc(n.loai)}${n.zalo ? " · Zalo " + esc(n.zalo) : ""}</span></button>`).join("")}
      <div class="hang">${nut("sua-ncc", "Thêm nhà cung cấp")}</div>
      <h2>Người dùng</h2>${DL.nguoi.map(n => `<button type="button" class="the" data-act="sua-nguoi" data-ma="${esc(n.ma_nv)}"><b>${esc(n.ho_ten)}</b><span class="phu">${esc(n.ma_nv)} · ${n.vai_tro === "admin" ? "Admin" : "Người dùng"}${n.bo_phan ? " · " + esc(n.bo_phan) : ""}</span></button>`).join("")}
      <div class="hang">${nut("sua-nguoi", "Thêm người dùng")}</div>` : ""}`;
}
function suaNcc(ma) {
  const n = DL.ncc.find(x => x.ma_ncc === ma) ?? {};
  moHop(ma ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp", `<form data-form="ncc" data-ma="${esc(ma ?? "")}">
    ${ma ? `<p class="phu nn-mono">${esc(ma)}</p>` : o("ma_ncc", "Mã NCC", { thuoc: "required" })}
    ${o("ten", "Tên NCC", { gia: n.ten, thuoc: "required" })}
    ${chonO("loai", "Loại", [["Công nợ", "Công nợ"], ["Ngoài", "Ngoài"]], /ngoài/i.test(n.loai) ? "Ngoài" : "Công nợ")}
    ${o("zalo", "Số Zalo", { gia: n.zalo ?? "", thuoc: 'inputmode="tel"' })}
    <div class="hang"><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu</button>
    ${ma ? nut("xoa", "Xóa nhà cung cấp", "danger", `data-viec="xoa_ncc" data-khoa="ma_ncc" data-ma="${esc(ma)}"`) : ""}</div></form>`);
}
function suaNguoi(ma) {
  const n = DL.nguoi.find(x => x.ma_nv === ma) ?? {};
  moHop(ma ? "Sửa người dùng" : "Thêm người dùng", `<form data-form="nguoi" data-ma="${esc(ma ?? "")}">
    ${ma ? `<p class="phu nn-mono">${esc(ma)}</p>` : o("ma_nv", "Mã nhân viên", { thuoc: 'required autocapitalize="characters"' })}
    ${o("ho_ten", "Họ tên", { gia: n.ho_ten, thuoc: "required" })}
    ${o("bo_phan", "Bộ phận", { gia: n.bo_phan ?? "" })}
    ${chonO("vai_tro", "Vai trò", [["user", "Người dùng"], ["admin", "Admin (quản lý kho)"]], n.vai_tro ?? "user")}
    ${o("pin", ma ? "Cấp PIN mới (để trống nếu giữ nguyên)" : "PIN cấp lần đầu (6 số)", { thuoc: `inputmode="numeric" maxlength="6" autocomplete="off" ${ma ? "" : "required"}`, goiY: "Người dùng phải đổi PIN khi đăng nhập" })}
    <div class="hang"><button class="nn-btn nn-btn-primary nn-btn-lg">Lưu</button>
    ${ma && ma !== DL.toi.ma_nv ? nut("xoa", "Xóa người dùng", "danger", `data-viec="xoa_nguoi" data-khoa="ma_nv" data-ma="${esc(ma)}"`) : ""}</div></form>`);
}
async function moLichSu(ma) {
  const ds = await api("lich_su", { ma_vt: ma ?? "" });
  moHop("Lịch sử kho", ds.length ? ds.map(g => `<div class="the"><div class="hai-dau"><b>${LOAI_GD[g.loai]} · ${esc(g.ten)}</b>
    <span class="so">${g.so_luong > 0 ? "+" : ""}${so(g.so_luong)} <span class="phu">${esc(g.dvt)}</span></span></div>
    <p class="phu">${new Date(g.luc).toLocaleString("vi-VN")} · ${esc(g.ho_ten ?? "Dữ liệu đầu kỳ")}${g.so_dem !== null ? ` · đếm được ${so(g.so_dem)}` : ""}${g.may ? " · " + esc(g.may) : ""}${g.ghi_chu ? " · " + esc(g.ghi_chu) : ""}</p></div>`).join("")
    : `<p class="phu">Chưa có phát sinh.</p>`);
}
function moHop(tieuDe, than) {
  hop.innerHTML = `<div style="display:flex;flex-direction:column;gap:var(--space-3)">
    <div class="hai-dau"><h2>${esc(tieuDe)}</h2>${nut("dong", "Đóng", "ghost")}</div>${than}</div>`;
  if (!hop.open) hop.showModal();
  hop.scrollTop = 0;
}
async function chep(chu) {
  try { await navigator.clipboard.writeText(chu); bao("Đã chép. Mở Zalo rồi dán"); }
  catch { moHop("Chép nội dung", `<textarea class="khung" style="min-height:240px" readonly>${esc(chu)}</textarea>`); }
}

// ---------- sự kiện ----------
let dangGui = false;
async function chay(f) {
  if (dangGui) return;          // chặn bấm 2 lần
  dangGui = true;
  try { await f(); } catch (e) { bao(e.message, true); } finally { dangGui = false; }
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act, k, ma } = b.dataset, id = Number(b.dataset.id);
  const viec = {
    tab: () => { tab = k; ve(); scrollTo(0, 0); },
    loc: () => { loc = k; soHien = 60; veKho(); },
    xemthem: () => { soHien += 60; veDanhSach(); },
    dong: () => hop.close(),
    vattu: () => moVatTu(ma),
    "sua-vt": () => suaVatTu(ma),
    "sua-ncc": () => suaNcc(ma),
    "sua-nguoi": () => suaNguoi(ma),
    "dexuat-moi": () => moDeXuat(ma),
    lichsu: () => moLichSu(ma),
    duyet: () => lam("duyet", { id, trang_thai: k }, k === "duyet" ? "Đã duyệt" : "Đã từ chối"),
    "don-moi": () => moTaoDon(),
    nhan: () => moNhanHang(id),
    du: () => hop.querySelectorAll("[data-dong]").forEach(i => i.value = String(i.dataset.thieu).replace(".", ",")),
    zalo: () => chep(tinZalo(DL.don.find(d => d.id === id))),
    dongthieu: () => confirm("Đóng phần còn thiếu? Đơn sẽ không chờ giao thêm.") && lam("dong_thieu", { id }, "Đã đóng đơn"),
    xoa: () => confirm("Xóa mục này?") && lam(b.dataset.viec, { [b.dataset.khoa]: ma }, "Đã xóa"),
    doichieu: doiChieu,
    "chep-wms": () => chep(["Mã hàng\tTên\tĐVT\tSố cần xuất", ...wmsKq.xuat.map(r => `${r.v.ma_vt}\t${r.v.ten}\t${r.v.dvt}\t${so(r.w - r.v.ton)}`)].join("\n")),
    doipin: () => moHop("Đổi PIN", `<form data-form="doipin">${oDoiPin()}<button class="nn-btn nn-btn-primary nn-btn-lg">Đổi PIN</button></form>`),
    dangxuat: async () => { await api("dang_xuat"); thoat(); }
  }[act];
  if (!viec) return;
  // Chuyển màn hình không gọi máy chủ nên không bị khóa khi đang chờ mạng.
  if (["tab", "loc", "xemthem", "dong", "du"].includes(act)) viec(); else chay(viec);
});
document.addEventListener("input", e => {
  const t = e.target;
  if (t.id === "o-tim") { tim = t.value; soHien = 60; veDanhSach(); }
  if (t.dataset.tinh) {
    const v = vatTu(t.form.dataset.ma), n = docSo(t.value);
    if (dungCon(v)) $("#quy-doi").textContent = `Số gram = ${so(n)} con × ${so(v.gam_moi_con)} g = ${so(n * v.gam_moi_con)} GRAM`;
  }
  if (t.dataset.gio) gioDon[t.dataset.gio].chon = t.checked;
  if (t.dataset.gioSl) gioDon[t.dataset.gioSl].so_luong = t.value;
});
document.addEventListener("change", e => {
  const t = e.target;
  if (t.id === "don-ncc") moTaoDon(t.value);
  if (t.id === "don-them") {
    const ma = maTuChuoi(t.value);
    if (ma) { gioDon.push({ ma_vt: ma, so_luong: "", chon: true, nguon: "thêm tay" }); t.value = ""; veGio(); }
  }
  if (t.id === "wms-file" && t.files[0]) chay(async () => { await docFile(t.files[0]); doiChieu(); });
});
// Phím Enter ở ô số lượng không được tự bấm "Lấy ra": phải bấm đúng nút.
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.tagName === "INPUT" && e.target.form?.dataset.form === "xuatnhap") e.preventDefault();
});
document.addEventListener("submit", e => {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), loai = f.dataset.form, ma = f.dataset.ma;
  const nutBam = e.submitter?.value;
  chay(async () => {
    if (loai === "dangnhap") {
      const kq = await goi("app_dang_nhap", { p_ma: d.ma, p_pin: d.pin });
      if (kq.loi) throw new Error(kq.loi);
      token = kq.token; localStorage.setItem("kho_token", token); tab = "kho";
      await tai();
    } else if (loai === "doipin") {
      if (d.pin_moi !== d.pin_lai) throw new Error("Hai lần nhập PIN mới không giống nhau");
      await lam("doi_pin", d, "Đã đổi PIN");
    } else if (loai === "xuatnhap") {
      const v = vatTu(ma);
      let n = docSo(d.sl);
      if (n === null || Number.isNaN(n)) throw new Error("Nhập số lượng");
      if (dungCon(v)) n = tron(n * v.gam_moi_con);
      await lam(nutBam, { ma_vt: ma, so_luong: n, may: d.may, ghi_chu: d.ghi_chu },
        { lay: "Đã lấy", tra: "Đã trả lại", kiem_ke: "Đã ghi kiểm kê" }[nutBam] + ` ${so(n)} ${v.dvt}`);
    } else if (loai === "vattu") {
      const x = { ...d, moi: !ma, ma_vt: ma || (d.ma_vt ?? "").trim().toUpperCase() };
      for (const k of ["ton_min", "ton_max", "gam_moi_con"]) {
        x[k] = docSo(d[k]);
        if (Number.isNaN(x[k])) throw new Error("Min, Max, gram mỗi con phải là số");
      }
      await lam("luu_vat_tu", x, "Đã lưu vật tư");
    } else if (loai === "dexuat") {
      const mv = maTuChuoi(d.vt), n = docSo(d.so_luong);
      if (!(n > 0)) throw new Error("Số lượng phải lớn hơn 0");
      await lam("de_xuat", { ...d, ma_vt: mv ?? "", mo_ta: mv ? "" : d.vt, so_luong: n }, "Đã gửi đề xuất");
    } else if (loai === "taodon") {
      const dong = gioDon.filter(g => g.chon).map(g => ({ ...g, so_luong: docSo(g.so_luong) }));
      if (dong.some(g => !(g.so_luong > 0))) throw new Error("Có dòng chưa nhập số lượng");
      tab = "don";
      await lam("tao_don", { ma_ncc: d.ma_ncc, ngay_hen: d.ngay_hen, ghi_chu: d.ghi_chu, dong }, "Đã lưu đơn");
    } else if (loai === "nhanhang") {
      const dong = [...f.querySelectorAll("[data-dong]")].map(i => ({ id: Number(i.dataset.dong), so_luong: docSo(i.value) }));
      if (dong.some(x => Number.isNaN(x.so_luong))) throw new Error("Số nhận phải là số");
      const goiLen = { id: Number(f.dataset.id), ghi_chu: d.ghi_chu, dong };
      try { await lam("nhan_hang", goiLen, "Đã nhập kho"); }
      catch (loi) {
        if (!loi.message.startsWith("VUOT:")) throw loi;
        if (confirm(`Giao nhiều hơn số đặt (${loi.message.slice(6)}). Vẫn nhập kho?`)) await lam("nhan_hang", { ...goiLen, cho_vuot: true }, "Đã nhập kho");
      }
    } else if (loai === "ncc") {
      await lam("luu_ncc", { ...d, moi: !ma, ma_ncc: ma || d.ma_ncc }, "Đã lưu nhà cung cấp");
    } else if (loai === "nguoi") {
      await lam("luu_nguoi", { ...d, moi: !ma, ma_nv: ma || d.ma_nv }, "Đã lưu người dùng");
    }
  });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
ve();
if (token) chay(tai);
