import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { oTaiDiem } from "@/lib/hspm2d";

// VẼ SƠ ĐỒ CUỘN HSPM BẰNG CANVAS (anh Sỹ 23/12/2026: bản DOM ~16.000 nút bấm kéo bị giật).
// Khung cuộn thật (thanh cuộn, bàn tay kéo, phím mũi tên dùng scrollLeft / scrollTop như cũ) chứa một "tấm giữ chỗ" đúng coChu sơ đồ và MỘT canvas dính ở góc nhìn,
// canvas chỉ vẽ phần đang nhìn thấy (vài nghìn vòng tròn) mỗi khi cuộn → kéo mượt. Bố cục toạ độ: lib/hspm2d.js. Rê chuột hiện thông tin, bấm chọn cuộn, ô trùng có viền vàng.
const NGAY_VN = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");
const MAU_BAD = "#f43f5e", MAU_WARN = "#f59e0b", MAU_OK = "#10b981";
const hsl = (cs, ten, dp = "0 0% 50%") => `hsl(${(cs.getPropertyValue(ten) || dp).trim() || dp})`;
const sang = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };

const CanvasSoDo = forwardRef(function CanvasSoDo({ layout, mau, che, lapMuc, chon, dich, onChon, vpRef, wrapClass, wrapStyle, onPointerDown, title }, ref) {
  const cvRef = useRef(null), P = useRef({}), tre = useRef(0), dau = useRef(null), raf = useRef(0), theme = useRef(null), truoc = useRef(null);
  const [tip, setTip] = useState(null);
  P.current = { layout, mau, che, lapMuc, chon, dich };

  // Nhóm các ô có cuộn theo màu (vẽ gộp một lần mỗi màu) — chỉ tính lại khi đổi bố cục / dữ liệu / chế độ màu
  const nhom = useMemo(() => {
    const m = new Map(), trong = [];
    layout.cells.forEach((c, i) => { if (!c.cuon) { trong.push(i); return; } const h = mau(c.cuon); (m.get(h) || m.set(h, []).get(h)).push(i); });
    return { mau: [...m.entries()].map(([hex, ds]) => ({ hex, ds, chuTrang: sang(hex) < 150 })), trong };
  }, [layout, mau]);
  P.current.nhom = nhom;

  const ve = () => {
    const cv = cvRef.current, vp = vpRef.current, p = P.current; if (!cv || !vp || !p.layout) return;
    const W = vp.clientWidth, H = vp.clientHeight; if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = `${W}px`; cv.style.height = `${H}px`; }
    if (!theme.current) { const cs = getComputedStyle(document.documentElement); theme.current = { the: hsl(cs, "--card", "220 55% 17%"), vien: hsl(cs, "--border", "220 42% 27%"), chu: hsl(cs, "--foreground", "214 35% 95%"), mo: hsl(cs, "--muted-foreground", "215 25% 73%"), nen: hsl(cs, "--muted", "220 48% 20%"), pri: hsl(cs, "--primary", "212 96% 66%"), font: getComputedStyle(document.body).fontFamily || "sans-serif" }; }
    const th = theme.current, lay = p.layout, d = lay.d, r = d / 2 - 0.75, sx = vp.scrollLeft, sy = vp.scrollTop, g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.translate(-sx, -sy);
    const thay = (x, y, w, h) => x + w >= sx - 4 && x <= sx + W + 4 && y + h >= sy - 4 && y <= sy + H + 4;
    g.textBaseline = "middle";
    // khu, ray, dòng xen kẽ
    for (const k of lay.khus) {
      if (!thay(k.x, k.y, k.w, k.h)) continue;
      g.fillStyle = th.the; g.fillRect(k.x, k.y, k.w, k.h); g.strokeStyle = "rgba(239,68,68,.55)"; g.lineWidth = 2; g.strokeRect(k.x + 1, k.y + 1, k.w - 2, k.h - 2);
      const tieuDe = k.tieuDe || `Khu ${k.so}`;
      g.font = `700 12px ${th.font}`; g.fillStyle = th.chu; g.textAlign = "left"; g.fillText(tieuDe, k.x + 8, k.y + 17);
      const t1 = g.measureText(`${tieuDe} `).width; g.font = `400 12px ${th.font}`; g.fillStyle = th.mo; g.fillText(`(${k.ten})`, k.x + 8 + t1, k.y + 17);
      g.textAlign = "right"; g.fillText(`${k.coCuon}/${k.o} · ${k.o ? Math.round((k.coCuon / k.o) * 1000) / 10 : 0}% · ${Math.round(k.tan).toLocaleString("vi-VN")} t`, k.x + k.w - 8 - (k.lau ? g.measureText(` ${k.lau} lâu`).width + 4 : 0), k.y + 17);
      if (k.lau) { g.fillStyle = MAU_BAD; g.font = `700 12px ${th.font}`; g.fillText(`${k.lau} lâu`, k.x + k.w - 8, k.y + 17); }
    }
    for (const nh of lay.nhan || []) { // khối chú thích (cửa, nhà máy, dây chuyền, bàn con lăn): chỉ cho biết vị trí, không có cuộn
      if (!thay(nh.x, nh.y, nh.w, nh.h)) continue;
      g.fillStyle = nh.loai === "bang" ? "rgba(59,130,246,.16)" : "rgba(148,163,184,.10)"; g.fillRect(nh.x, nh.y, nh.w, nh.h);
      g.setLineDash([5, 4]); g.strokeStyle = nh.loai === "bang" ? "rgba(59,130,246,.6)" : "rgba(148,163,184,.5)"; g.lineWidth = 1; g.strokeRect(nh.x + 0.5, nh.y + 0.5, nh.w - 1, nh.h - 1); g.setLineDash([]);
      g.font = `700 11px ${th.font}`; g.fillStyle = nh.loai === "bang" ? "#60a5fa" : th.mo; g.textAlign = "center";
      const dong = nh.ten.split("\n"), cy = nh.y + nh.h / 2 - ((dong.length - 1) * 14) / 2; dong.forEach((t, i) => g.fillText(t, nh.x + nh.w / 2, cy + i * 14));
    }
    for (const ry of lay.rays) {
      if (!thay(ry.x, ry.y, ry.w, ry.h)) continue;
      g.fillStyle = "rgba(14,165,233,.09)"; g.fillRect(ry.x, ry.y, ry.w, ry.h); g.setLineDash([5, 4]); g.strokeStyle = "rgba(14,165,233,.55)"; g.lineWidth = 1; g.strokeRect(ry.x + 0.5, ry.y + 0.5, ry.w - 1, ry.h - 1); g.setLineDash([]);
      g.font = `600 10px ${th.font}`; g.fillStyle = "#38bdf8"; g.textAlign = "left"; g.fillText(ry.ten.toUpperCase(), ry.x + 5, ry.y + 9);
    }
    g.font = `700 11px ${th.font}`;
    for (const l of lay.lines) {
      if (!thay(l.x, l.y, l.w + 80, l.h)) continue;
      if (l.line % 2 === 0) { g.fillStyle = th.nen; g.globalAlpha = 0.45; g.fillRect(l.x - 2, l.y, l.w + 8 + (l.lblX - (l.x + l.w)) + 70, l.h); g.globalAlpha = 1; }
      g.textAlign = "left"; g.fillStyle = th.chu; g.font = `700 11px ${th.font}`; g.fillText(String(l.line).padStart(2, "0"), l.lblX, l.y + l.h / 2);
      g.font = `400 11px ${th.font}`;
      if (p.che === "tuoi") { g.fillStyle = th.mo; g.fillText(String(l.coCuon), l.lblX + 20, l.y + l.h / 2); if (l.lau) { g.fillStyle = MAU_BAD; g.font = `700 11px ${th.font}`; g.fillText(`${l.lau}!`, l.lblX + 20 + g.measureText(String(l.coCuon)).width + 4, l.y + l.h / 2); } }
      else { const lap = l.soO ? l.coCuon / l.soO : null; g.fillStyle = { ok: MAU_OK, warn: MAU_WARN, bad: MAU_BAD, xam: th.mo }[p.lapMuc(lap)]; g.font = `700 11px ${th.font}`; g.fillText(lap == null ? "—" : `${Math.round(lap * 1000) / 10}%`, l.lblX + 20, l.y + l.h / 2); }
    }
    // gian: vòng tròn chữ cái ở cột trái (dính khi cuộn ngang)
    for (const gi of lay.gians) {
      if (!thay(0, gi.y, lay.rong, gi.h)) continue;
      const cx = sx + 38, cy = Math.max(gi.y + 30, Math.min(gi.y + gi.h - 30, sy + H / 2));
      g.fillStyle = th.the; g.beginPath(); g.arc(cx, cy, 21, 0, 7); g.fill(); g.lineWidth = 2; g.strokeStyle = th.pri; g.stroke();
      g.fillStyle = th.chu; g.textAlign = "center"; g.font = `700 20px ${th.font}`; g.fillText(gi.ma, cx, cy + 1);
      g.font = `400 10.5px ${th.font}`; g.fillStyle = th.mo; g.fillText(gi.ten, cx, cy + 31); g.font = `700 10.5px ${th.font}`; g.fillStyle = th.chu; g.fillText(`${gi.coCuon}/${gi.o}`, cx, cy + 44);
    }
    // cuộn: một lần cho mỗi màu
    const cells = lay.cells, ghiSo = d >= 20, coChu = d >= 26 ? 10 : 8, lo = sy - d, hi = sy + H + d, tr = sx - d, ph = sx + W + d;
    g.lineWidth = 1; g.textAlign = "center"; g.font = `700 ${coChu}px ${th.font}`;
    const so2 = (c) => `${c.lop}${c.vt < 10 ? "0" : ""}${c.vt}`;
    for (const nh of p.nhom.mau) {
      g.fillStyle = nh.hex; g.strokeStyle = "rgba(0,0,0,.32)"; g.beginPath();
      const vis = [];
      for (const i of nh.ds) { const c = cells[i]; if (c.cy < lo || c.cy > hi || c.cx < tr || c.cx > ph) continue; vis.push(i); g.moveTo(c.cx + r, c.cy); g.arc(c.cx, c.cy, r, 0, 6.2832); }
      g.fill(); if (d >= 10) g.stroke();
      if (ghiSo) { g.fillStyle = nh.chuTrang ? "#fff" : "#111"; for (const i of vis) { const c = cells[i]; g.fillText(so2(c), c.cx, c.cy + 0.5); } }
    }
    // ô trống: viền mờ (và số mờ khi đủ lớn)
    g.strokeStyle = "rgba(148,163,184,.35)"; g.beginPath(); const vt = [];
    for (const i of p.nhom.trong) { const c = cells[i]; if (c.cy < lo || c.cy > hi || c.cx < tr || c.cx > ph) continue; vt.push(i); g.moveTo(c.cx + r, c.cy); g.arc(c.cx, c.cy, r, 0, 6.2832); }
    g.stroke();
    if (ghiSo) { g.fillStyle = "rgba(148,163,184,.55)"; for (const i of vt) { const c = cells[i]; g.fillText(so2(c), c.cx, c.cy + 0.5); } }
    // trùng vị trí: viền vàng
    g.strokeStyle = "#fbbf24"; g.lineWidth = 2; g.beginPath();
    for (const i of lay.trungIdx) { const c = cells[i]; if (c.cy < lo || c.cy > hi || c.cx < tr || c.cx > ph) continue; g.moveTo(c.cx + r + 1.5, c.cy); g.arc(c.cx, c.cy, r + 1.5, 0, 6.2832); }
    g.stroke();
    // cuộn đang chọn (trắng) / đang định vị (tím nhấp nháy)
    const vong = (i, mauV, rr) => { const c = cells[i]; g.strokeStyle = mauV; g.lineWidth = 2.5; g.beginPath(); g.arc(c.cx, c.cy, rr, 0, 6.2832); g.stroke(); };
    const ic = p.chon?.i != null ? lay.cellById.get(String(p.chon.i)) : p.chon?.ma ? lay.cellByMa.get(p.chon.ma) : undefined;
    if (ic != null) vong(ic, th.chu, r + 3.5);
    const idc = p.dich != null ? lay.cellById.get(String(p.dich)) : undefined;
    if (idc != null) vong(idc, "#d946ef", r + 4 + 2 * Math.sin(performance.now() / 160));
  };
  const lenLich = () => { if (!raf.current) raf.current = requestAnimationFrame(() => { raf.current = 0; ve(); }); };

  // Vẽ lại khi: cuộn, đổi coChu khung, đổi bố cục / màu / chọn
  useEffect(() => {
    const vp = vpRef.current; if (!vp) return;
    vp.addEventListener("scroll", lenLich, { passive: true });
    const ro = new ResizeObserver(lenLich); ro.observe(vp);
    const mo = new MutationObserver(() => { theme.current = null; lenLich(); }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => { vp.removeEventListener("scroll", lenLich); ro.disconnect(); mo.disconnect(); cancelAnimationFrame(raf.current); raf.current = 0; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // đổi coChu cuộn / giãn line: giữ vị trí đang xem theo tỉ lệ
    const vp = vpRef.current, t = truoc.current;
    if (vp && t && (t.rong !== layout.rong || t.cao !== layout.cao)) { vp.scrollLeft = (vp.scrollLeft / t.rong) * layout.rong; vp.scrollTop = (vp.scrollTop / t.cao) * layout.cao; }
    truoc.current = { rong: layout.rong, cao: layout.cao }; lenLich();
  }, [layout, nhom, che, chon]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // định vị: vòng tím nhấp nháy trong 6 giây
    if (dich == null) { lenLich(); return; }
    let ket = false; const t0 = performance.now(), chay = () => { if (ket || performance.now() - t0 > 6500) { lenLich(); return; } ve(); requestAnimationFrame(chay); }; chay();
    return () => { ket = true; };
  }, [dich]); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(ref, () => ({
    denO(ma) { const vp = vpRef.current, lay = P.current.layout, i = lay.cellByMa.get(ma); if (vp && i != null) vp.scrollTo({ left: lay.cells[i].cx - vp.clientWidth / 2, top: lay.cells[i].cy - vp.clientHeight / 2, behavior: "smooth" }); },
    denKhu(so) { const vp = vpRef.current, k = P.current.layout.khus.find((z) => z.so === so); if (vp && k) vp.scrollTo({ left: Math.max(0, k.x - 90), behavior: "smooth" }); },
  }));

  // Rê chuột / bấm: tìm cuộn dưới con trỏ
  const tim = (ev) => {
    const vp = vpRef.current, r = vp.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    if (x > vp.clientWidth || y > vp.clientHeight) return -1;
    return oTaiDiem(P.current.layout, x + vp.scrollLeft, y + vp.scrollTop);
  };
  const onMove = (ev) => {
    if (ev.buttons) { setTip(null); return; }
    const t = performance.now(); if (t - tre.current < 40) return; tre.current = t;
    const vp = vpRef.current, i = tim(ev), c = i >= 0 ? P.current.layout.cells[i] : null, r = wrapRef.current?.getBoundingClientRect();
    vp.style.cursor = c?.cuon ? "pointer" : ""; setTip(c?.cuon && r ? { x: ev.clientX - r.left, y: ev.clientY - r.top, c } : null);
  };
  const wrapRef = useRef(null);
  const down = (ev) => { dau.current = { x: ev.clientX, y: ev.clientY, b: ev.button }; onPointerDown?.(ev); };
  const up = (ev) => {
    const a = dau.current; dau.current = null;
    if (!a || a.b !== 0 || Math.hypot(ev.clientX - a.x, ev.clientY - a.y) >= 5) return;
    const i = tim(ev); if (i < 0) return;
    const c = P.current.layout.cells[i]; onChon?.(c.cuon || { trong: true, ma: c.ma });
  };

  return (
    <div ref={wrapRef} className={`relative ${wrapClass || ""}`} style={wrapStyle}>
      <div ref={vpRef} title={title} onPointerDown={down} onPointerUp={up} onPointerMove={onMove} onPointerLeave={() => setTip(null)} className="absolute inset-0 select-none overflow-auto overscroll-contain" data-vp>
        <div style={{ width: layout.rong, height: layout.cao, position: "relative" }}>
          <canvas ref={cvRef} style={{ position: "sticky", top: 0, left: 0, display: "block" }} />
        </div>
      </div>
      {tip && (
        <div className="pointer-events-none absolute z-10 rounded-md border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-lg" style={{ left: Math.min(tip.x + 14, (wrapRef.current?.clientWidth || 600) - 230), top: tip.y + 14 }}>
          <div className="font-mono text-sm font-bold">{tip.c.ma}</div>
          <div>ID <b className="font-mono">{tip.c.cuon.i}</b> · {tip.c.cuon.t != null ? tip.c.cuon.t.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : "—"} t</div>
          <div className="text-muted-foreground">{NGAY_VN(tip.c.cuon.n)}{tip.c.cuon.tuoi != null ? ` · ${tip.c.cuon.tuoi} ngày` : ""}{tip.c.trung ? " · TRÙNG vị trí" : ""}</div>
          {tip.c.cuon.h ? <div className="max-w-56 truncate text-muted-foreground">{tip.c.cuon.h}</div> : null}
        </div>
      )}
    </div>
  );
});
export default CanvasSoDo;
