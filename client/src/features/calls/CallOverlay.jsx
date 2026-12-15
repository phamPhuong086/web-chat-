/**
 * @file CallOverlay.jsx
 * @description Giao diện cuộc gọi thoại/video P2P toàn màn hình
 * @assigned_to Thành viên C
 * 
 * CẦN THÊM GÌ:
 * - Gắn ref localVideoRef (stream từ camera của mình) và remoteVideoRef (stream nhận từ đối phương).
 * - Nút Bật/Tắt Microphone (toggleAudio).
 * - Nút Bật/Tắt Camera (toggleVideo).
 * - Nút Kết thúc cuộc gọi -> gọi endCall().
 * - Hiển thị thời lượng cuộc gọi (bấm giờ sau khi kết nối thành công).
 */

import { useRef, useEffect, useState } from "react";
import { Clock, Mic, MicOff, PhoneCall, PhoneOff, Video, VideoOff } from "lucide-react";

export default function CallOverlay({
  callActive,
  callType,
  localStream,
  remoteStream,
  onEndCall,
  isMuted,
  onToggleMute,
  isVideoOff,
  onToggleVideo,
}) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  // Thẻ audio dùng để phát âm thanh đối phương
  const remoteAudioRef = useRef(null);

  // Thời lượng cuộc gọi (đơn vị: giây)
  const [callDuration, setCallDuration] = useState(0);

  // Bắt đầu đếm thời gian khi WebRTC kết nối thành công
  useEffect(() => {
    if (!callActive) {
      setCallDuration(0);
      return;
    }

    const startTime = Date.now();

    const timer = setInterval(() => {
      const elapsedSeconds = Math.floor(
        (Date.now() - startTime) / 1000
      );

      setCallDuration(elapsedSeconds);
    }, 1000);

    return () => clearInterval(timer);
  }, [callActive]);

  useEffect(() => {
    if (!callActive || !localVideoRef.current) return;

    localVideoRef.current.srcObject = localStream || null;
  }, [callActive, callType, localStream]);

  useEffect(() => {
    if (!callActive || !remoteVideoRef.current) return;

    remoteVideoRef.current.srcObject = remoteStream || null;
  }, [callActive, callType, remoteStream]);

  // Phát âm thanh đối phương khi gọi thoại
  useEffect(() => {
    if (!callActive || callType !== "audio") return;

    const audioElement = remoteAudioRef.current;

    if (!audioElement) return;

    audioElement.srcObject = remoteStream || null;

    return () => {
      audioElement.srcObject = null;
    };
  }, [callActive, callType, remoteStream]);

  if (!callActive) return null;

  // Chuyển số giây thành định dạng MM:SS
  const formatDuration = (seconds) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  };

  return (
  <div style={{ position: "fixed", inset: 0, background: "#111", zIndex: 9999, display: "flex", flexDirection: "column" }}>

    {/* Hiển thị thời lượng cuộc gọi */}
    <div
      style={{
        padding: "16px",
        textAlign: "center",
        color: "#fff",
        background: "rgba(0,0,0,0.55)",
        fontSize: 18,
        fontWeight: 600,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
      }}
    >
      <Clock size={18} />
      <span>{formatDuration(callDuration)}</span>
    </div>

    {/* Khung hiển thị Video Remote (Đối phương) */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
>
        {callType === "video" ? (
          <video ref={remoteVideoRef} autoPlay playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        ) : (
          <div style={{ color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <audio
              ref={remoteAudioRef}
              autoPlay
              playsInline
            />
            <div style={{ width: 92, height: 92, borderRadius: "50%", background: "rgba(99, 102, 241, 0.22)", border: "2px solid rgba(129, 140, 248, 0.5)", display: "flex", alignItems: "center", justifyContent: "center", color: "#a5b4fc" }}>
              <PhoneCall size={38} />
            </div>
            <p style={{ margin: 0, fontSize: 20, fontWeight: 500 }}>Đang gọi thoại...</p>
          </div>
        )}

        {/* Khung nhỏ hiển thị Video Local (Của mình) */}
        {callType === "video" && (
          <div style={{ position: "absolute", bottom: 20, right: 20, width: 180, height: 120, background: "#333", borderRadius: 10, overflow: "hidden", border: "2px solid rgba(255,255,255,0.85)" }}>
            <video ref={localVideoRef} autoPlay muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          </div>
        )}
      </div>

      {/* Thanh điều khiển cuộc gọi */}
      <div style={{ height: 88, background: "rgba(15, 23, 42, 0.9)", display: "flex", alignItems: "center", justifyContent: "center", gap: 16 }}>
        <button
          type="button"
          onClick={onToggleMute}
          title={isMuted ? "Bật micro" : "Tắt micro"}
          aria-label={isMuted ? "Bật micro" : "Tắt micro"}
          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 18px", borderRadius: 999, border: "none", cursor: "pointer", background: isMuted ? "#ef4444" : "#334155", color: "#fff", fontWeight: 500, fontSize: 14 }}
        >
          {isMuted ? <MicOff size={18} /> : <Mic size={18} />}
          <span>{isMuted ? "Bật Mic" : "Tắt Mic"}</span>
        </button>
        {callType === "video" && (
          <button
            type="button"
            onClick={onToggleVideo}
            title={isVideoOff ? "Bật camera" : "Tắt camera"}
            aria-label={isVideoOff ? "Bật camera" : "Tắt camera"}
            style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 18px", borderRadius: 999, border: "none", cursor: "pointer", background: isVideoOff ? "#ef4444" : "#334155", color: "#fff", fontWeight: 500, fontSize: 14 }}
          >
            {isVideoOff ? <VideoOff size={18} /> : <Video size={18} />}
            <span>{isVideoOff ? "Bật Cam" : "Tắt Cam"}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onEndCall}
          title="Kết thúc cuộc gọi"
          aria-label="Kết thúc cuộc gọi"
          style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, padding: "12px 22px", borderRadius: 999, border: "none", cursor: "pointer", background: "#ef4444", color: "#fff", fontWeight: 600, fontSize: 14 }}
        >
          <PhoneOff size={18} />
          <span>Kết Thúc</span>
        </button>
      </div>
    </div>
  );
}
