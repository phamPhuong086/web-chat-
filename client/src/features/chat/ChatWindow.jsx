import { useState, useEffect } from "react";
import { useSocket } from "../../context/SocketContext";
import MessageList from "./MessageList";
import MessageInput from "./MessageInput";

export default function ChatWindow({
  room,
  currentUserId,
  onStartCall,
  onOpenGroupSettings,
}) {
  const { socket } = useSocket();

  const [messages, setMessages] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);

  const roomId = room?._id;

  // Xóa trạng thái reply/edit khi chuyển phòng
  useEffect(() => {
    setReplyTo(null);
    setEditingMessage(null);
  }, [roomId]);

  useEffect(() => {
    if (!roomId || !socket) {
      setMessages([]);
      return;
    }

    setMessages([]);

    // 1. Nhận lịch sử tin nhắn
    const handleLoadHistory = ({ roomId: eventRoomId, messages: history }) => {
      if (String(eventRoomId) !== String(roomId)) return;

      const historyMessages = Array.isArray(history) ? history : [];

      setMessages((prev) => {
        const messageMap = new Map();

        historyMessages.forEach((msg) => {
          messageMap.set(String(msg._id), msg);
        });

        prev.forEach((msg) => {
          if (!messageMap.has(String(msg._id))) {
            messageMap.set(String(msg._id), msg);
          }
        });

        return Array.from(messageMap.values()).sort(
          (a, b) =>
            new Date(a.createdAt).getTime() -
            new Date(b.createdAt).getTime()
        );
      });
    };

    // 2. Nhận tin nhắn mới
    const handleReceiveMessage = (newMsg) => {
      if (String(newMsg.roomID) !== String(roomId)) return;

      setMessages((prev) => {
        const exists = prev.some(
          (msg) => String(msg._id) === String(newMsg._id)
        );

        if (exists) return prev;

        return [...prev, newMsg];
      });
    };

    // 3. Nhận sự kiện chỉnh sửa tin nhắn
    const handleMessageEdited = ({
      messageId,
      newText,
      editedAt,
      roomId: eventRoomId,
    }) => {
      if (String(eventRoomId) !== String(roomId)) return;

      setMessages((prev) =>
        prev.map((msg) =>
          String(msg._id) === String(messageId)
            ? { ...msg, text: newText, edited: true, editedAt }
            : msg
        )
      );
    };

    // 4. Nhận sự kiện thu hồi tin nhắn
    const handleMessageDeleted = ({
      messageId,
      roomId: eventRoomId,
    }) => {
      if (String(eventRoomId) !== String(roomId)) return;

      setMessages((prev) =>
        prev.map((msg) =>
          String(msg._id) === String(messageId)
            ? { ...msg, deleted: true, text: "", image: null }
            : msg
        )
      );
    };

    // 5. Nhận sự kiện cập nhật reaction
    const handleReactionUpdate = ({
      messageId,
      reactions,
      roomId: eventRoomId,
    }) => {
      if (String(eventRoomId) !== String(roomId)) return;

      setMessages((prev) =>
        prev.map((msg) =>
          String(msg._id) === String(messageId)
            ? { ...msg, reactions }
            : msg
        )
      );
    };

    socket.on("load_history", handleLoadHistory);
    socket.on("receive_message", handleReceiveMessage);
    socket.on("message_edited", handleMessageEdited);
    socket.on("message_deleted", handleMessageDeleted);
    socket.on("reaction_update", handleReactionUpdate);

    const joinRoom = () => socket.emit("join_room", { roomId });
    socket.on("connect", joinRoom);
    if (socket.connected) {
      joinRoom();
    }

    return () => {
      socket.off("connect", joinRoom);
      if (socket.connected) {
        socket.emit("leave_room", { roomId });
      }

      socket.off("load_history", handleLoadHistory);
      socket.off("receive_message", handleReceiveMessage);
      socket.off("message_edited", handleMessageEdited);
      socket.off("message_deleted", handleMessageDeleted);
      socket.off("reaction_update", handleReactionUpdate);
    };
  }, [roomId, socket]);

  // Gửi tin nhắn mới
  const handleSendMessage = (text, image, reply) => {
    if (!socket || !roomId) return;

    // Chỉ gửi đúng cấu trúc replyTo mà Message model yêu cầu
    const replyData = reply
      ? {
          _id: String(reply._id),
          sender: reply.sender || "",
          text: reply.text || "",
          image: reply.image || null,
        }
      : null;

    socket.emit("send_message", {
      roomId,
      text,
      image,
      replyTo: replyData,
    });
  };

  // Bắt đầu trả lời một tin nhắn
  const handleReply = (msg) => {
    setEditingMessage(null);

    setReplyTo({
      _id: String(msg._id),
      sender: msg.sender || "",
      text: msg.text || "",
      image: msg.image || null,
    });
  };

  // Hủy trả lời
  const handleCancelReply = () => {
    setReplyTo(null);
  };

  // Bắt đầu chỉnh sửa tin nhắn
  const handleEdit = (msg) => {
    setReplyTo(null);
    setEditingMessage(msg);
  };

  // Gửi yêu cầu chỉnh sửa đến server
  const handleEditMessage = (messageId, newText) => {
    if (!socket || !roomId || !newText.trim()) return;

    socket.emit("edit_message", {
      messageId,
      roomId,
      newText,
    });
  };

  // Hủy chỉnh sửa
  const handleCancelEdit = () => {
    setEditingMessage(null);
  };

  // Thu hồi tin nhắn
  const handleDelete = (msg) => {
    if (!socket || !roomId) return;

    socket.emit("delete_message", {
      messageId: msg._id,
      roomId,
    });
  };

  // Thêm hoặc bỏ reaction
  const handleReact = (msg, emoji) => {
    if (!socket || !roomId) return;

    socket.emit("react_message", {
      messageId: msg._id,
      roomId,
      emoji,
    });
  };

  // Chưa chọn hội thoại
  if (!room) {
    return (
      <div className="chat-empty">
        <div className="chat-empty-icon">💬</div>
        <h2>Chào mừng đến với Web Chat</h2>
        <p>
          Chọn một hội thoại bên trái để bắt đầu trò chuyện.
        </p>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <header className="chat-header">
        <div className="chat-header-user">
          <div className="chat-avatar">
            {room.name?.charAt(0).toUpperCase() || "C"}
          </div>

          <div className="chat-header-info">
            <h3>{room.name || "Cuộc trò chuyện"}</h3>

            <span>
              {room.isGroup
                ? `${room.members?.length || 0} thành viên`
                : "● Trực tuyến"}
            </span>
          </div>
        </div>

        <div className="chat-header-actions">
          <button
            className="chat-action-btn"
            onClick={() => onStartCall?.("audio")}
            title="Gọi thoại"
          >
            📞
          </button>

          <button
            className="chat-action-btn"
            onClick={() => onStartCall?.("video")}
            title="Gọi video"
          >
            📹
          </button>

          {room.isGroup && (
            <button
              className="chat-action-btn"
              onClick={onOpenGroupSettings}
              title="Cài đặt nhóm"
            >
              ⚙️
            </button>
          )}
        </div>
      </header>

      <main className="chat-message-area">
        <MessageList
          messages={messages}
          currentUserId={currentUserId}
          onReply={handleReply}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onReact={handleReact}
        />
      </main>

      <footer className="chat-input-area">
        <MessageInput
          onSendMessage={handleSendMessage}
          replyTo={replyTo}
          onCancelReply={handleCancelReply}
          editingMessage={editingMessage}
          onEditMessage={handleEditMessage}
          onCancelEdit={handleCancelEdit}
        />
      </footer>
    </div>
  );
}