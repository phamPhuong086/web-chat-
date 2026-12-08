/**
 * @file ChatWindow.jsx
 * @description Cửa sổ chat chính (Hiển thị Header phòng chat, danh sách tin nhắn và khung soạn thảo)
 * @assigned_to Thành viên B (phối hợp với C ở nút gọi thoại/video)
 */

import { useState, useEffect } from "react";
import { Phone, Video, Settings, Users, MessageSquare } from "lucide-react";
import { useSocket } from "../../context/SocketContext";
import MessageList from "./MessageList";
import MessageInput from "./MessageInput";

export default function ChatWindow({ room, currentUserId, onStartCall, onOpenGroupSettings }) {
  const { socket } = useSocket();
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (!room || !socket) return;

    // 1. Tham gia phòng chat
    socket.emit("join_room", { roomId: room._id });

    // 2. Tải lịch sử tin nhắn
    const handleLoadHistory = (history) => {
      setMessages(history);
    };

    // 3. Nhận tin nhắn mới realtime
    const handleReceiveMessage = (newMsg) => {
      setMessages((prev) => [...prev, newMsg]);
    };

    socket.on("load_history", handleLoadHistory);
    socket.on("receive_message", handleReceiveMessage);

    return () => {
      socket.off("load_history", handleLoadHistory);
      socket.off("receive_message", handleReceiveMessage);
    };
  }, [room, socket]);

  if (!room) {
    return (
      <div className="a-chat-empty">
        <div className="a-empty-icon" style={{ width: 60, height: 60 }}>
          <MessageSquare size={28} />
        </div>
        <div style={{ fontSize: 15, fontWeight: 600, color: "var(--a-text)" }}>
          Chưa chọn cuộc trò chuyện
        </div>
        <div style={{ fontSize: 13 }}>
          Chọn một hội thoại ở cột bên trái để bắt đầu nhắn tin
        </div>
      </div>
    );
  }

  const otherMember = !room.isGroup
    ? room.members?.find((m) => String(m._id || m) !== String(currentUserId))
    : null;
  const displayName = room.isGroup
    ? room.name || "Nhóm chat"
    : otherMember?.username || room.name || "Cuộc trò chuyện";
  const avatarUrl = room.isGroup ? room.avatar : otherMember?.avatar;
  const isOnline = otherMember?.isOnline || false;

  const handleSendMessage = (text, image, replyTo) => {
    if (!socket) return;
    socket.emit("send_message", { roomId: room._id, text, image, replyTo });
  };

  return (
    <div className="a-chat-shell">
      {/* Header Cửa Sổ Chat */}
      <div className="a-chat-header">
        <div className="a-user-chip">
          <div className={`a-avatar ${room.isGroup ? "" : "a-avatar-green"}`}>
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} />
            ) : room.isGroup ? (
              <Users size={18} />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
            {!room.isGroup && (
              <span className={`a-status-dot ${isOnline ? "online" : ""}`} />
            )}
          </div>
          <div className="a-user-meta">
            <div className="a-user-name" style={{ fontSize: 15 }}>{displayName}</div>
            <div style={{ fontSize: 12, color: room.isGroup ? "var(--a-text-secondary)" : isOnline ? "#22c55e" : "var(--a-text-muted)" }}>
              {room.isGroup
                ? `${room.members?.length || 0} thành viên`
                : isOnline
                  ? "Đang hoạt động"
                  : "Ngoại tuyến"}
            </div>
          </div>
        </div>

        <div className="a-icon-actions">
          {/* Nút gọi thoại & video dành cho Thành viên C */}
          <button
            type="button"
            className="a-btn a-btn-secondary a-btn-sm"
            onClick={() => onStartCall("audio")}
            title="Gọi thoại"
          >
            <Phone size={15} />
            Thoại
          </button>
          <button
            type="button"
            className="a-btn a-btn-secondary a-btn-sm"
            onClick={() => onStartCall("video")}
            title="Gọi video"
          >
            <Video size={15} />
            Video
          </button>
          {room.isGroup && (
            <button
              type="button"
              className="a-btn a-btn-secondary a-btn-sm"
              onClick={onOpenGroupSettings}
              title="Cài đặt nhóm"
            >
              <Settings size={15} />
              Nhóm
            </button>
          )}
        </div>
      </div>

      {/* Danh Sách Tin Nhắn */}
      <MessageList messages={messages} currentUserId={currentUserId} />

      {/* Khung Soạn Thảo Tin Nhắn */}
      <MessageInput onSendMessage={handleSendMessage} />
    </div>
  );
}
