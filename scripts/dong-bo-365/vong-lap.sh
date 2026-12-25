#!/usr/bin/env bash
# VÒNG LẶP ĐỒNG BỘ 365 (anh Sỹ 25/12/2026): chạy đồng bộ mỗi BUOC_GIAY giây (mặc định 300 = 5 phút, canh theo mốc từ lúc bắt đầu để không trôi) cho tới khi hết TOI_DA_GIAY giây
# (mặc định 20.400 = 5 giờ 40 phút, dưới giới hạn 6 giờ của một job GitHub). Workflow sau đó tự gọi lại chính nó để nối tiếp (xem .github/workflows/dong-bo-365.yml).
# Lý do: lịch cron của GitHub bị trễ / bỏ lượt nhiều giờ nên không đạt 5 phút. Một lần đồng bộ lỗi hoặc quá 4 phút thì bỏ qua, vòng sau chạy lại.
# CHI_XEM_THU=1 (chạy tay xem thử): chỉ chạy MỘT lần rồi dừng. CHAY_LAI chỉ áp dụng cho lần đầu.
set -u
BUOC="${BUOC_GIAY:-300}"; TOI_DA="${TOI_DA_GIAY:-20400}"
BD=$(date +%s); N=0
while true; do
  N=$((N + 1))
  echo "::group::Lần $N lúc $(date -u +%H:%M:%S) UTC"
  timeout 240 node scripts/dong-bo-365/.dist/chay.mjs || echo "Lần $N lỗi hoặc quá 4 phút (mã $?): bỏ qua, vòng sau chạy lại"
  echo "::endgroup::"
  [ "${CHI_XEM_THU:-0}" = "1" ] && break
  export CHAY_LAI=0
  TIEP=$((BD + N * BUOC)); BAY_GIO=$(date +%s)
  [ $((TIEP + BUOC)) -gt $((BD + TOI_DA)) ] && break # không đủ thời gian cho lần kế: kết thúc để workflow nối vòng mới
  [ "$TIEP" -gt "$BAY_GIO" ] && sleep $((TIEP - BAY_GIO))
done
echo "Kết thúc vòng sau $N lần, $(( ($(date +%s) - BD) / 60 )) phút."
