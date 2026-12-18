import { describe, it, expect } from "vitest";
import { giuThamChieu } from "./giuThamChieu";

describe("giuThamChieu", () => {
  it("không đổi gì thì trả về đúng đối tượng cũ", () => {
    const cu = { a: [{ id: 1 }], b: { x: 1 }, c: 5 };
    expect(giuThamChieu(cu, { a: [{ id: 1 }], b: { x: 1 }, c: 5 })).toBe(cu);
  });
  it("chỉ phần đổi lấy bản mới, phần còn lại giữ tham chiếu cũ", () => {
    const cu = { a: [{ id: 1 }], b: [{ id: 2 }] };
    const kq = giuThamChieu(cu, { a: [{ id: 1 }], b: [{ id: 2 }, { id: 3 }] });
    expect(kq).not.toBe(cu); expect(kq.a).toBe(cu.a); expect(kq.b).toHaveLength(2);
  });
  it("khóa mới hoặc mất khóa cũng tính là có đổi; chưa có bản cũ thì lấy bản mới", () => {
    expect(giuThamChieu({ a: 1 }, { a: 1, b: 2 })).toEqual({ a: 1, b: 2 });
    expect(giuThamChieu({ a: 1, b: 2 }, { a: 1 })).toEqual({ a: 1 });
    expect(giuThamChieu(null, { a: 1 })).toEqual({ a: 1 });
  });
});
