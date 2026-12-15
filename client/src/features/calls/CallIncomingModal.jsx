/**
 * @file CallIncomingModal.jsx
 * @description Modal thông báo cuộc gọi đến (chuông reo, đếm ngược 30s, chấp nhận/từ chối)
 * @assigned_to Thành viên C
 * 
 * CẦN THÊM GÌ:
 * - Hiển thị tên người gọi (incomingCall.callerName) và loại cuộc gọi (Audio / Video).
 * - Phát âm thanh chuông reo (ringtone).
 * - Đếm ngược 30 giây (CALL_TIMEOUT_SECONDS): nếu không ai trả lời -> Tự động gọi onRejectCall().
 * - Nút "Chấp nhận" (màu xanh) -> Gọi onAcceptCall().
 * - Nút "Từ chối" (màu đỏ) -> Gọi onRejectCall().
 */

import { useState, useEffect } from "react";
import { Clock, Phone, PhoneIncoming, PhoneOff, Video } from "lucide-react";
import { CALL_TIMEOUT_SECONDS } from "../../utils/constants";

export default function CallIncomingModal({ incomingCall, onAcceptCall, onRejectCall }) {
  const [timeLeft, setTimeLeft] = useState(CALL_TIMEOUT_SECONDS);

  useEffect(() => {
    if (!incomingCall) return;

    setTimeLeft(CALL_TIMEOUT_SECONDS);
    const timer = setInterval(() => {
      setTimeLeft((prev) => Math.max(prev - 1, 0));
    }, 1000);

    return () => clearInterval(timer);
  }, [incomingCall, onRejectCall]);

  if (!incomingCall) return null;

  const isVideo = incomingCall.callType === "video";

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.72)", backdropFilter: "blur(4px)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div style={{ background: "var(--a-surface, #fff)", color: "var(--a-text, #0f172a)", border: "1px solid var(--a-border, #e2e8f0)", padding: "28px 24px", borderRadius: 16, textAlign: "center", width: 340, boxShadow: "0 20px 45px rgba(0,0,0,0.3)" }}>
        <div style={{ width: 64, height: 64, margin: "0 auto 14px", borderRadius: "50%", background: "rgba(99, 102, 241, 0.14)", color: "#6366f1", display: "flex", alignItems: "center", justifyContent: "center" }}>
          {isVideo ? <Video size={28} /> : <PhoneIncoming size={28} />}
        </div>
        <h3 style={{ margin: "0 0 6px", fontSize: 18 }}>Cuộc Gọi Đến</h3>
        <p style={{ fontSize: 18, fontWeight: 700, margin: "8px 0" }}>{incomingCall.callerName}</p>
        <p style={{ color: "var(--a-text-secondary, #64748b)", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, margin: "4px 0 0", fontSize: 14 }}>
          {isVideo ? <Video size={15} /> : <Phone size={15} />}
          <span>Đang gọi {isVideo ? "Video" : "Thoại"} cho bạn...</span>
        </p>
        <div style={{ margin: "16px 0", color: "#f59e0b", fontSize: 13.5, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
          <Clock size={14} />
          <span>Tự hủy sau: {timeLeft}s</span>
        </div>
        <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 12 }}>
          <button
            type="button"
            onClick={onRejectCall}
            style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 16px", background: "#ef4444", color: "white", border: "none", borderRadius: 10, cursor: "pointer", fontWeight: 600 }}
          >
            <PhoneOff size={17} />
            <span>Từ chối</span>
          </button>
          <button
            type="button"
            onClick={onAcceptCall}
            style={{ flex: 1, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "11px 16px", background: "#22c55e", color: "white", border: "none", borderRadius: 10, cursor: "pointer", fontWeight: 600 }}
          >
            {isVideo ? <Video size={17} /> : <Phone size={17} />}
            <span>Nghe máy</span>
          </button>
        </div>
      </div>
    </div>
  );
}
