import { useEffect, useRef, useState } from "react";

// SƠ ĐỒ CUỘN KHO HSPM DẠNG 3D (anh Sỹ 22/12/2026): vẽ bằng three.js (tải khi mở chế độ 3D nên không làm nặng lần mở web).
// Bố cục toạ độ do lib/hspm3d.js (hàm thuần, có kiểm thử); ở đây chỉ dựng cảnh: nền kho, từng line, cuộn thép hình trụ (có lỗ cuộn) xếp tổ ong 3 lớp, nhãn gian / khu / line.
// Kéo chuột trái: xoay · chuột phải (hoặc hai ngón): dịch · lăn: phóng to / thu nhỏ · bấm cuộn: xem thông tin · rê chuột: hiện mã vị trí, ID, tấn, tuổi.
const NEN = 0x0b1220;
const ngayVN = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");

export default function SoDo3DHSPM({ bc, mau, hienTrong, chon, dich, onChon }) {
  const box = useRef(null), ctx = useRef({}), cb = useRef({});
  const [san, setSan] = useState(false), [loi, setLoi] = useState(null), [tip, setTip] = useState(null);
  cb.current = { onChon, mau, hienTrong, bc };

  // 1. Khởi tạo renderer, camera, điều khiển (một lần)
  useEffect(() => {
    let huy = false, raf = 0, ro = null, don = () => {};
    (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        if (huy || !box.current) return;
        const el = box.current, c = ctx.current;
        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(NEN, 1);
        el.appendChild(renderer.domElement); renderer.domElement.style.display = "block"; renderer.domElement.style.touchAction = "none";
        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xcfe3ff, 0x1a2234, 1.15));
        const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-30, 60, 25); scene.add(sun);
        const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 3000);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true; controls.dampingFactor = 0.12; controls.maxPolarAngle = Math.PI / 2.02; controls.screenSpacePanning = true;
        const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
        Object.assign(c, { THREE, renderer, scene, camera, controls, raycaster, ndc, anim: null, can: true, pulse: 0, nhanCache: new Map() });
        const resize = () => { const w = el.clientWidth || 800, h = el.clientHeight || 600; renderer.setSize(w, h, false); renderer.domElement.style.width = "100%"; renderer.domElement.style.height = "100%"; camera.aspect = w / h; camera.updateProjectionMatrix(); c.can = true; };
        resize(); ro = new ResizeObserver(resize); ro.observe(el);
        controls.addEventListener("change", () => { c.can = true; });
        // Rê chuột / bấm: tìm cuộn dưới con trỏ
        const tim = (ev) => {
          if (!c.coil) return null;
          const r = renderer.domElement.getBoundingClientRect();
          ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
          raycaster.setFromCamera(ndc, camera);
          const h = raycaster.intersectObject(c.coil, false)[0];
          return h && h.instanceId != null ? c.occ[h.instanceId] : null;
        };
        let tre = 0, dau = null;
        const move = (ev) => {
          const t = performance.now(); if (t - tre < 45 || ev.buttons) { if (ev.buttons) setTip(null); return; } tre = t;
          const x = tim(ev), r = box.current.getBoundingClientRect();
          renderer.domElement.style.cursor = x ? "pointer" : "grab";
          setTip(x ? { x: ev.clientX - r.left, y: ev.clientY - r.top, c: x } : null);
        };
        const down = (ev) => { dau = { x: ev.clientX, y: ev.clientY }; };
        const up = (ev) => { if (dau && Math.hypot(ev.clientX - dau.x, ev.clientY - dau.y) < 5 && ev.button === 0) { const x = tim(ev); if (x) cb.current.onChon?.(x.cuon); } dau = null; };
        const roi = () => setTip(null);
        const cv = renderer.domElement;
        cv.addEventListener("pointermove", move); cv.addEventListener("pointerdown", down); cv.addEventListener("pointerup", up); cv.addEventListener("pointerleave", roi);
        const t0 = performance.now();
        const tick = () => {
          raf = requestAnimationFrame(tick);
          const now = performance.now();
          if (c.anim) { // bay camera tới cuộn được định vị
            const k = Math.min(1, (now - c.anim.t0) / 700), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
            controls.target.lerpVectors(c.anim.tuT, c.anim.denT, e); camera.position.lerpVectors(c.anim.tuC, c.anim.denC, e); if (k >= 1) c.anim = null; c.can = true;
          }
          if (c.vong) { c.vong.rotation.z = (now - t0) / 900; const s = 1 + 0.12 * Math.sin((now - t0) / 220); c.vong.scale.set(s, s, s); c.can = true; }
          const doi = controls.update();
          if (doi || c.can) { renderer.render(scene, camera); c.can = false; }
        };
        tick();
        don = () => { cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointerleave", roi); };
        setSan(true);
      } catch (e) { setLoi(e?.message || String(e)); }
    })();
    return () => {
      huy = true; cancelAnimationFrame(raf); ro?.disconnect(); don();
      const c = ctx.current;
      if (c.renderer) {
        c.scene?.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose?.(); x.dispose?.(); }); });
        c.controls?.dispose(); c.renderer.dispose(); c.renderer.domElement.remove();
      }
      ctx.current = {};
    };
  }, []);

  // 2. Dựng nội dung theo bố cục (đổi gian hiển thị / dữ liệu → dựng lại)
  useEffect(() => {
    const c = ctx.current; if (!san || !c.THREE) return;
    const { THREE, scene } = c;
    if (c.nhom) { scene.remove(c.nhom); c.nhom.traverse((o) => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose?.(); x.dispose?.(); }); }); }
    const nhom = new THREE.Group(), { cells, lines, khuBox, rayBox, nhanGian, bounds } = bc;
    const hop = (w, h, d, mauX, x, y, z, opt = {}) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: mauX, roughness: 0.9, metalness: 0, ...opt })); m.position.set(x, y, z); nhom.add(m); return m; };
    const nhanText = (text, { size = 1.2, mauChu = "#e2e8f0", dam = true, y = 1, x = 0, z = 0 } = {}) => {
      const k = `${text}|${mauChu}|${dam}`; let tex = c.nhanCache.get(k);
      if (!tex) { const cv = document.createElement("canvas"); cv.width = 512; cv.height = 128; const g = cv.getContext("2d"); g.font = `${dam ? "700 " : ""}60px Inter, Arial, sans-serif`; g.fillStyle = mauChu; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 256, 66); tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; c.nhanCache.set(k, tex); }
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); sp.scale.set(size * 4, size, 1); sp.position.set(x, y, z); sp.renderOrder = 10; nhom.add(sp);
    };
    const cx = (bounds.x0 + bounds.x1) / 2, cz = (bounds.z0 + bounds.z1) / 2, rong = bounds.x1 - bounds.x0, sau = bounds.z1 - bounds.z0;
    // nền kho + sàn từng khu + dãy ray
    const nen = new THREE.Mesh(new THREE.PlaneGeometry(rong + 900, sau + 900), new THREE.MeshStandardMaterial({ color: 0x0f1828, roughness: 1 })); nen.rotation.x = -Math.PI / 2; nen.position.set(cx, -0.12, cz); nhom.add(nen);
    for (const k of khuBox) hop(k.x1 - k.x0 + 1.4, 0.1, k.z1 - k.z0, 0x1d2c47, (k.x0 + k.x1) / 2, -0.04, (k.z0 + k.z1) / 2);
    for (const r of rayBox) hop(r.x1 - r.x0 + 0.8, 0.06, r.z1 - r.z0, 0x0f5a7a, (r.x0 + r.x1) / 2, 0.02, (r.z0 + r.z1) / 2);
    lines.forEach((l, i) => hop(l.x1 - l.x0 + 0.6, 0.05, 1.25, l.ray ? 0x137095 : i % 2 ? 0x2a3b5c : 0x243452, (l.x0 + l.x1) / 2, 0.04, l.z));
    for (const l of lines) nhanText(String(l.line).padStart(2, "0"), { size: 0.9, x: l.x1 + 1.6, y: 0.7, z: l.z, mauChu: l.ray ? "#7dd3fc" : "#cbd5e1" });
    for (const k of khuBox) nhanText(`Khu ${k.so} (${k.ten})`, { size: 3.2, x: (k.x0 + k.x1) / 2, y: 0.9, z: k.z0 - 2.6, mauChu: "#fca5a5" });
    for (const g of nhanGian) nhanText(g.ma, { size: 11, x: g.x, y: 3, z: g.z, mauChu: "#60a5fa" });
    // cuộn thép: thân hình trụ + lõi (lỗ cuộn) tối màu
    const occ = cells.filter((x) => x.cuon), trong = cells.filter((x) => !x.cuon);
    const hinhThan = new THREE.CylinderGeometry(0.46, 0.46, 1.1, 28).rotateX(Math.PI / 2), hinhLoi = new THREE.CylinderGeometry(0.17, 0.17, 1.14, 14).rotateX(Math.PI / 2);
    const coil = new THREE.InstancedMesh(hinhThan, new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35 }), Math.max(1, occ.length)), loi = new THREE.InstancedMesh(hinhLoi, new THREE.MeshStandardMaterial({ color: 0x060a12, roughness: 1 }), Math.max(1, occ.length));
    const d = new THREE.Object3D();
    occ.forEach((x, i) => { d.position.set(x.x, x.y, x.z); d.updateMatrix(); coil.setMatrixAt(i, d.matrix); loi.setMatrixAt(i, d.matrix); });
    coil.count = loi.count = occ.length; coil.instanceMatrix.needsUpdate = true; coil.computeBoundingSphere(); coil.computeBoundingBox();
    nhom.add(coil, loi);
    // ô trống: chấm tròn mờ
    const o = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 6, 4), new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.42, depthWrite: false }), Math.max(1, trong.length));
    trong.forEach((x, i) => { d.position.set(x.x, x.y, x.z); d.updateMatrix(); o.setMatrixAt(i, d.matrix); });
    o.count = trong.length; o.instanceMatrix.needsUpdate = true; o.visible = !!cb.current.hienTrong; nhom.add(o);
    scene.add(nhom);
    Object.assign(c, { nhom, coil, occ, trongMesh: o, theoMa: new Map(cells.map((x) => [x.ma, x])), theoId: new Map(occ.map((x) => [String(x.cuon.i), x])), tam: { cx, cz, w: rong, s: sau } });
    datCamera(c, "xien"); c.can = true;
  }, [san, bc]);

  // 3. Tô màu cuộn (đổi chế độ xem / ngưỡng không phải dựng lại)
  useEffect(() => {
    const c = ctx.current; if (!san || !c.coil) return;
    const col = new c.THREE.Color(); c.occ.forEach((x, i) => { col.set(mau(x.cuon)); c.coil.setColorAt(i, col); });
    if (c.coil.instanceColor) c.coil.instanceColor.needsUpdate = true; c.can = true;
  }, [san, bc, mau]);
  useEffect(() => { const c = ctx.current; if (c.trongMesh) { c.trongMesh.visible = !!hienTrong; c.can = true; } }, [hienTrong, san, bc]);

  // 4. Vòng sáng quanh cuộn đang chọn / đang định vị; bay camera tới cuộn định vị
  useEffect(() => {
    const c = ctx.current; if (!san || !c.THREE) return;
    const { THREE, scene } = c;
    if (c.vong) { scene.remove(c.vong); c.vong.geometry.dispose(); c.vong.material.dispose(); c.vong = null; }
    const tt = dich ? c.theoId.get(String(dich)) : chon?.i ? c.theoId.get(String(chon.i)) : chon?.ma ? c.theoMa.get(chon.ma) : null;
    if (!tt) { c.can = true; return; }
    const v = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 8, 36), new THREE.MeshBasicMaterial({ color: dich ? 0xd946ef : 0xffffff, depthTest: false, transparent: true }));
    v.position.set(tt.x, tt.y, tt.z + 0.0); v.renderOrder = 20; scene.add(v); c.vong = v; c.can = true;
    if (dich) { // bay tới: giữ hướng nhìn hiện tại, kéo gần còn ~14 đơn vị
      const huong = c.camera.position.clone().sub(c.controls.target).normalize(), den = new THREE.Vector3(tt.x, tt.y, tt.z);
      c.anim = { t0: performance.now(), tuT: c.controls.target.clone(), denT: den, tuC: c.camera.position.clone(), denC: den.clone().add(huong.multiplyScalar(Math.min(16, Math.max(8, c.camera.position.distanceTo(c.controls.target))))) };
    }
  }, [san, bc, chon, dich]);

  const dat = (k) => { const c = ctx.current; if (c.tam) datCamera(c, k); };
  if (loi) return <div className="rounded-lg border border-bad/40 bg-bad/5 p-4 text-sm text-bad">Không dựng được chế độ 3D trên trình duyệt này ({loi}). Dùng chế độ 2D.</div>;
  return (
    <div className="relative overflow-hidden rounded-lg border bg-[#0b1220]" style={{ height: "min(78vh, 900px)", minHeight: 460 }}>
      <div ref={box} className="absolute inset-0" />
      {!san && <div className="absolute inset-0 grid place-items-center text-sm text-slate-300">Đang dựng sơ đồ 3D…</div>}
      <div className="absolute left-2 top-2 flex flex-wrap items-center gap-1.5">
        {[["xien", "Nhìn xiên"], ["tren", "Từ trên"], ["ngang", "Nhìn ngang"]].map(([k, t]) => <button key={k} type="button" onClick={() => dat(k)} className="h-8 rounded-md border border-white/20 bg-black/50 px-2.5 text-xs font-medium text-white backdrop-blur hover:bg-black/70">{t}</button>)}
      </div>
      <div className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-black/50 px-2 py-1 text-[0.6875rem] text-slate-300 backdrop-blur">Kéo: xoay · Chuột phải: dịch · Lăn: phóng to · Bấm cuộn: xem thông tin</div>
      {tip && (
        <div className="pointer-events-none absolute z-10 rounded-md border border-white/20 bg-black/80 px-2.5 py-1.5 text-xs text-white shadow-lg" style={{ left: Math.min(tip.x + 14, (box.current?.clientWidth || 600) - 230), top: tip.y + 14 }}>
          <div className="font-mono text-sm font-bold">{tip.c.ma}</div>
          <div>ID <b className="font-mono">{tip.c.cuon.i}</b> · {tip.c.cuon.t != null ? tip.c.cuon.t.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : "—"} t</div>
          <div className="text-slate-300">{ngayVN(tip.c.cuon.n)}{tip.c.cuon.tuoi != null ? ` · ${tip.c.cuon.tuoi} ngày` : ""}{tip.c.trung ? " · TRÙNG vị trí" : ""}</div>
          {tip.c.cuon.h ? <div className="max-w-56 truncate text-slate-400">{tip.c.cuon.h}</div> : null}
        </div>
      )}
    </div>
  );
}

// Đặt camera vừa khít khung nhìn: xiên (mặc định), từ trên xuống (giống bản vẽ 2D), nhìn ngang
function datCamera(c, kieu) {
  const { THREE, camera, controls, tam } = c; if (!tam) return;
  const tf = Math.tan((camera.fov * Math.PI) / 360), asp = camera.aspect || 1.6;
  const t = new THREE.Vector3(tam.cx, 0, tam.cz), W = Math.max(20, tam.w) + 16, S = Math.max(20, tam.s) + 16;
  const dir = { xien: [0, 0.66, 0.75], tren: [0, 1, 0.0001], ngang: [0, 0.2, 1] }[kieu] || [0, 0.66, 0.75];
  const kc = { xien: Math.max(W / (2 * tf * asp), (S * 0.62) / (2 * tf)), tren: Math.max(W / (2 * tf * asp), S / (2 * tf)), ngang: W / (2 * tf * asp) }[kieu] || 100;
  const v = new THREE.Vector3(...dir).normalize().multiplyScalar(kc * 1.08);
  if (!camera.position.lengthSq()) { camera.position.copy(t.clone().add(v)); controls.target.copy(t); c.anim = null; }
  else c.anim = { t0: performance.now(), tuT: controls.target.clone(), denT: t, tuC: camera.position.clone(), denC: t.clone().add(v) };
  camera.far = Math.max(3000, kc * 8); camera.updateProjectionMatrix(); c.can = true;
}
