import { useCallback, useRef, useState } from "react";

// "Bàn tay" kéo màn hình (anh Sỹ 23/12/2026): nhấn giữ chuột trái trên vùng cuộn rồi kéo để di chuyển TRỰC TIẾP (cả ngang và dọc), thả ra thì trôi nhẹ thêm một đoạn (quán tính).
// Bấm không kéo (di chuyển dưới 4 px) vẫn là bấm bình thường (chọn cuộn); sau khi kéo thì không tính là bấm. Cảm ứng (điện thoại / máy tính bảng) đã vuốt được sẵn nên bỏ qua.
export function useKeoTay(ref) {
  const [dang, setDang] = useState(false), st = useRef({ daKeo: false, raf: 0 });
  const onPointerDown = useCallback((e) => {
    const el = ref.current;
    if (!el || e.pointerType === "touch" || e.button !== 0) return;
    cancelAnimationFrame(st.current.raf); st.current.daKeo = false;
    const s = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, lx: e.clientX, ly: e.clientY, lt: performance.now(), vx: 0, vy: 0, keo: false };
    const move = (ev) => {
      const dx = ev.clientX - s.x, dy = ev.clientY - s.y;
      if (!s.keo) { if (Math.hypot(dx, dy) < 4) return; s.keo = true; st.current.daKeo = true; setDang(true); }
      el.scrollLeft = s.l - dx; el.scrollTop = s.t - dy;
      const now = performance.now(), dt = Math.max(1, now - s.lt);
      s.vx = 0.7 * s.vx + 0.3 * (((s.lx - ev.clientX) / dt) * 16); s.vy = 0.7 * s.vy + 0.3 * (((s.ly - ev.clientY) / dt) * 16);
      s.lx = ev.clientX; s.ly = ev.clientY; s.lt = now;
    };
    const up = () => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      setDang(false);
      if (!s.keo || performance.now() - s.lt > 90) return; // dừng tay trước khi thả thì không trôi
      const gioiHan = (v) => Math.max(-35, Math.min(35, v)); s.vx = gioiHan(s.vx); s.vy = gioiHan(s.vy);
      const troi = () => { el.scrollLeft += s.vx; el.scrollTop += s.vy; s.vx *= 0.9; s.vy *= 0.9; if (Math.abs(s.vx) > 0.4 || Math.abs(s.vy) > 0.4) st.current.raf = requestAnimationFrame(troi); };
      st.current.raf = requestAnimationFrame(troi);
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  }, [ref]);
  // Sau một lần kéo, nuốt cú "click" sinh ra khi thả chuột (không để nó chọn nhầm cuộn)
  const onClickCapture = useCallback((e) => { if (st.current.daKeo) { e.stopPropagation(); e.preventDefault(); st.current.daKeo = false; } }, []);
  const dung = useCallback(() => cancelAnimationFrame(st.current.raf), []); // dừng trôi (khi bấm phím / lăn chuột)
  return { dang, onPointerDown, onClickCapture, dung };
}
