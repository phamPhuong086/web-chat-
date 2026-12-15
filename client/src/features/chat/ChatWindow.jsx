import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ChevronDown, ChevronUp, Info, Lock, MessageSquare, Phone, Pin, PinOff, Settings, Users, Video } from "lucide-react";
import api from "../../config/api";
import { useSocket } from "../../context/SocketContext";
import { decryptMessage, encryptMessage, messageContext } from "../../utils/crypto";
import MessageList from "./MessageList";
import MessageInput from "./MessageInput";
import RoomMedia from "./RoomMedia";
import UserProfileModal from "../profile/UserProfileModal";

export default function ChatWindow({
  onBack,
  room,
  currentUserId,
  currentUsername,
  encryption,
  onStartCall,
  onOpenGroupSettings,
  onRoomUpdated,
  onRoomRemoved,
}) {
  const { socket, isConnected } = useSocket();
  const [messages, setMessages] = useState([]);
  const [readableMessages, setReadableMessages] = useState([]);
  const [replyTo, setReplyTo] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [showMedia, setShowMedia] = useState(false);
  const [mediaRevision, setMediaRevision] = useState(0);
  const [error, setError] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [viewingProfile, setViewingProfile] = useState(null);
  const [hasOlder, setHasOlder] = useState(false);
  const [jumpTarget, setJumpTarget] = useState(null);
  const [showAllPins, setShowAllPins] = useState(false);
  const olderCursor = useRef(undefined);
  const olderRequest = useRef(null);
  useEffect(() => () => olderRequest.current?.abort(), []);
  async function loadOlder() {
    const before = olderCursor.current;
    if (!before || olderRequest.current) return;
    const controller = new AbortController();
    olderRequest.current = controller;
    try {
      const { data } = await api.get(`/messages/${roomId}`, { params: { before }, signal: controller.signal });
      if (controller.signal.aborted) return;
      olderCursor.current = data.hasMore ? data.messages[0]._id : null;
      setHasOlder(Boolean(olderCursor.current));
      setMessages((current) => {
        const ids = new Set(current.map((message) => message._id));
        return [...data.messages.filter((message) => !ids.has(message._id)), ...current];
      });
    } catch {
      if (!controller.signal.aborted) setError("Không thể tải tin cũ. Cuộn lên để thử lại.");
    } finally {
      olderRequest.current = null;
    }
  }
  const roomId = room?._id;
  const identity = encryption?.identity;
  const waiting = room?.requestState === "pending";
  const declined = room?.requestState === "declined";
  const incomingRequest = waiting && room.requestRecipient === currentUserId;

  async function decideRequest(decision) {
    try {
      await api.post(`/rooms/${roomId}/request`, { decision });
    } catch (err) {
      setError(err.response?.data?.message || "Không thể xử lý lời nhắn.");
    }
  }

  async function handleTogglePin(message, shouldPin) {
    try {
      const { data } = await api.post(`/rooms/${roomId}/pin`, {
        messageId: message._id,
        pinned: shouldPin,
      });
      onRoomUpdated?.(data);
    } catch (err) {
      setError(err.response?.data?.message || "Không thể cập nhật ghim tin nhắn.");
    }
  }

  async function handleLeaveGroup() {
    const isCreator = String(room?.creator?._id || room?.creator) === String(currentUserId);
    const confirmText = isCreator
      ? "Bạn là Trưởng nhóm. Khi rời đi, quyền Trưởng nhóm sẽ tự động chuyển cho Phó nhóm hoặc thành viên kế tiếp. Bạn vẫn muốn rời nhóm?"
      : "Bạn có chắc chắn muốn rời khỏi nhóm này?";
    if (!window.confirm(confirmText)) return;
    try {
      await api.post(`/rooms/${roomId}/leave`);
      onRoomRemoved?.();
    } catch (err) {
      setError(err.response?.data?.message || "Không thể rời khỏi nhóm.");
    }
  }

  async function handleDissolveGroup() {
    if (
      !window.confirm(
        `Giải tán nhóm "${room?.name}" sẽ xóa toàn bộ tin nhắn và không thể hoàn tác. Bạn có chắc chắn?`
      )
    ) {
      return;
    }
    try {
      await api.delete(`/rooms/${roomId}`);
      onRoomRemoved?.();
    } catch (err) {
      setError(err.response?.data?.message || "Không thể giải tán nhóm.");
    }
  }

  useEffect(() => {
    if (!roomId || !socket) return;
    const sameRoom = (id) => String(id) === String(roomId);
    const updateMessage = (id, fields) =>
      setMessages((current) => current.map((message) => message._id === id ? { ...message, ...fields } : message));

    const loadHistory = ({ roomId: id, messages: history, hasMore }) => {
      if (!sameRoom(id)) return;
      if (olderCursor.current === undefined) {
        olderCursor.current = hasMore ? history[0]?._id : null;
        setHasOlder(Boolean(olderCursor.current));
      }
      setAccessDenied(false);
      setError("");
      setMessages((current) => {
        const byId = new Map(current.map((message) => [message._id, message]));
        history.forEach((message) => byId.set(message._id, message));
        return [...byId.values()].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a._id.localeCompare(b._id));
      });
      setMediaRevision((value) => value + 1);
    };
    const receive = (message) => {
      if (!sameRoom(message.roomID)) return;
      setMessages((current) => current.some((item) => item._id === message._id) ? current : [...current, message]);
      if (message.hasAttachment || message.image) setMediaRevision((value) => value + 1);
    };
    const edit = ({ roomId: id, messageId, newText, editedAt, encryptedEdit }) => {
      if (sameRoom(id)) updateMessage(messageId, { text: newText, editedAt, encryptedEdit, edited: true });
    };
    const remove = ({ roomId: id, messageId }) => {
      if (!sameRoom(id)) return;
      updateMessage(messageId, {
        deleted: true, image: null, text: "", attachment: null, encrypted: null, encryptedEdit: null, replyTo: null,
      });
      setMediaRevision((value) => value + 1);
    };
    const react = ({ roomId: id, messageId, reactions }) => {
      if (sameRoom(id)) updateMessage(messageId, { reactions });
    };
    const roomError = ({ roomId: id, message, forbidden }) => {
      if (id && !sameRoom(id)) return;
      setError(message);
      if (forbidden) {
        setAccessDenied(true);
        setMessages([]);
        setReadableMessages([]);
        setShowMedia(false);
      }
    };
    const join = () => socket.emit("join_room", { roomId });
    const handlers = {
      load_history: loadHistory, receive_message: receive, message_edited: edit,
      message_deleted: remove, reaction_update: react, chat_error: roomError, connect: join,
    };
    Object.entries(handlers).forEach(([event, handler]) => socket.on(event, handler));
    if (socket.connected) join();
    return () => Object.entries(handlers).forEach(([event, handler]) => socket.off(event, handler));
  }, [roomId, socket]);

  const decode = useMemo(() => {
    const decrypted = new WeakMap();
    const read = (envelope, context) => {
      if (!decrypted.has(envelope)) {
        decrypted.set(envelope, decryptMessage(envelope, identity, context));
      }
      return decrypted.get(envelope);
    };
    return async (message) => {
      if (message.deleted || !(message.encrypted || message.encryptedEdit)) return message;
      try {
        if (!identity) throw new Error("Thiếu khóa");
        const content = message.encrypted
          ? await read(message.encrypted, messageContext(roomId, message.senderId))
          : message;
        const { text } = message.encryptedEdit
          ? await read(message.encryptedEdit, messageContext(roomId, message.senderId, message._id))
          : content;
        return { ...message, text, attachment: content.attachment, replyTo: content.replyTo };
      } catch {
        return {
          ...message, text: "", attachment: null, image: null, replyTo: null, unreadable: true,
        };
      }
    };
  }, [identity, roomId]);

  useEffect(() => {
    let active = true;
    Promise.all(messages.map(decode)).then((decoded) => {
      if (active) setReadableMessages(decoded);
    });
    return () => { active = false; };
  }, [decode, messages]);

  const encrypt = useCallback(async (content, messageId) => {
    if (!identity) throw new Error(encryption?.error || "Đang chuẩn bị khóa mã hóa. Hãy thử lại.");
    const other = room.members.find((member) => String(member._id || member) !== currentUserId);
    if (!other) throw new Error("Không tìm thấy người nhận.");
    const [own, peer] = await Promise.all([
      api.get(`/users/${currentUserId}/public-key`),
      api.get(`/users/${other._id || other}/public-key`),
    ]);
    if (!Object.keys(peer.data.deviceKeys || {}).length) {
      throw new Error("Người nhận cần đăng nhập ít nhất một lần để thiết lập khóa mã hóa.");
    }
    const deviceKeys = {
      ...own.data.deviceKeys,
      ...peer.data.deviceKeys,
      [identity.keyId]: identity.publicKey,
    };
    return encryptMessage(content, deviceKeys, messageContext(roomId, currentUserId, messageId));
  }, [currentUserId, encryption?.error, identity, room, roomId]);

  async function send(event, createPayload) {
    setError("");
    try {
      if (!socket?.connected) throw new Error("Đang mất kết nối. Hãy thử lại khi kết nối trở lại.");
      const payload = await createPayload();
      if (!socket.connected) throw new Error("Đang mất kết nối. Hãy thử lại khi kết nối trở lại.");
      const result = await socket.timeout(10_000).emitWithAck(event, { roomId, ...payload });
      if (!result?.ok) throw new Error(result?.error || "Máy chủ chưa xác nhận thao tác.");
      return true;
    } catch (error) {
      setError(error.message === "operation has timed out"
        ? "Máy chủ chưa xác nhận. Hãy kiểm tra hội thoại trước khi gửi lại."
        : error.response?.data?.message || error.message);
      return false;
    }
  }

  const member = room?.members?.find((member) => String(member._id || member) !== currentUserId);
  const pinnedList = useMemo(() => {
    if (!room?.isGroup || !Array.isArray(room.pinnedMessages)) return [];
    return room.pinnedMessages.filter(
      (item) => item && typeof item === "object" && !item.deleted
    );
  }, [room]);

  const pinnedIds = useMemo(
    () => new Set(pinnedList.map((item) => String(item._id))),
    [pinnedList]
  );

  const mentionMembers = useMemo(() => {
    if (!room?.isGroup || !Array.isArray(room.members)) return [];
    return room.members
      .filter((m) => m && typeof m === "object" && String(m._id) !== String(currentUserId))
      .map((m) => ({ _id: m._id, username: m.username, avatar: m.avatar }));
  }, [room, currentUserId]);

  if (!room || accessDenied) {
    return (
      <div className="chat-empty">
        <div className="chat-empty-icon">
          <MessageSquare size={32} strokeWidth={1.8} />
        </div>
        <h2>{accessDenied ? error : "Chào mừng đến với Web Chat"}</h2>
        <p>Chọn một hội thoại bên trái để bắt đầu trò chuyện.</p>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <header className="chat-header">
        <button type="button" className="room-back" aria-label="Về danh sách hội thoại" onClick={onBack}>
          <ArrowLeft size={21} />
        </button>
        <button
          type="button"
          className="chat-header-user chat-header-user-btn"
          title={room.isGroup ? "Xem cài đặt nhóm" : "Xem tiểu sử và thông tin"}
          onClick={() => {
            if (room.isGroup) {
              onOpenGroupSettings?.();
            } else if (member && typeof member === "object") {
              setViewingProfile(member);
            } else if (member) {
              setViewingProfile({ _id: member, username: room.name || "Người dùng" });
            }
          }}
        >
          <div className="chat-avatar">
            {room.isGroup ? (
              room.avatar ? <img src={room.avatar} alt={room.name} /> : <Users size={20} />
            ) : member?.avatar ? (
              <img src={member.avatar} alt={member.username} />
            ) : (
              (room.name || member?.username || "C")[0].toUpperCase()
            )}
          </div>
          <div className="chat-header-info">
            <h3>{room.name || member?.username || "Cuộc trò chuyện"}</h3>
            <span className="chat-header-subtitle">
              {room.isGroup ? (
                <>
                  <Users size={12} />
                  {room.members?.length || 0} thành viên
                </>
              ) : identity ? (
                <>
                  <Lock size={12} />
                  Tin nhắn mới được mã hóa đầu cuối
                </>
              ) : (
                "Chat cá nhân"
              )}
            </span>
          </div>
        </button>
        <div className="chat-header-actions">
          {!room.isGroup && (
            <>
              <button
                type="button"
                className="chat-action-btn"
                onClick={() => onStartCall?.("audio")}
                title="Gọi thoại"
                aria-label="Gọi thoại"
              >
                <Phone size={18} />
              </button>
              <button
                type="button"
                className="chat-action-btn"
                onClick={() => onStartCall?.("video")}
                title="Gọi video"
                aria-label="Gọi video"
              >
                <Video size={18} />
              </button>
            </>
          )}
          {room.isGroup && (
            <button
              type="button"
              className="chat-action-btn"
              onClick={onOpenGroupSettings}
              title="Cài đặt nhóm"
              aria-label="Cài đặt nhóm"
            >
              <Settings size={18} />
            </button>
          )}
          <button
            type="button"
            className={`chat-action-btn ${showMedia ? "active" : ""}`}
            title="Thông tin về đoạn chat"
            aria-label="Thông tin về đoạn chat"
            aria-expanded={showMedia}
            onClick={() => setShowMedia((current) => !current)}
          >
            <Info size={18} />
          </button>
        </div>
      </header>
      <div className="chat-body">
        <main className="chat-message-area">
          {pinnedList.length > 0 && (
            <div className="pinned-banner">
              <div className="pinned-banner-main">
                <button
                  type="button"
                  className="pinned-banner-content"
                  title="Đi tới tin nhắn đã ghim"
                  onClick={() =>
                    setJumpTarget({ id: pinnedList[0]._id, seq: Date.now() })
                  }
                >
                  <Pin size={15} className="pinned-banner-icon" />
                  <div className="pinned-banner-text">
                    <strong>
                      Tin nhắn đã ghim · {pinnedList[0].sender}
                    </strong>
                    <span>
                      {pinnedList[0].text ||
                        pinnedList[0].attachment?.name ||
                        (pinnedList[0].image ? "Hình ảnh" : "Tin nhắn")}
                    </span>
                  </div>
                </button>
                <div className="pinned-banner-actions">
                  {pinnedList.length > 1 && (
                    <button
                      type="button"
                      className="pinned-banner-btn"
                      title={showAllPins ? "Thu gọn" : `Xem tất cả ${pinnedList.length} tin đã ghim`}
                      onClick={() => setShowAllPins((v) => !v)}
                    >
                      <span>{pinnedList.length}</span>
                      {showAllPins ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  )}
                  <button
                    type="button"
                    className="pinned-banner-btn"
                    title="Bỏ ghim"
                    aria-label="Bỏ ghim"
                    onClick={() => handleTogglePin(pinnedList[0], false)}
                  >
                    <PinOff size={14} />
                  </button>
                </div>
              </div>

              {showAllPins && pinnedList.length > 1 && (
                <div className="pinned-banner-list">
                  {pinnedList.slice(1).map((item) => (
                    <div key={item._id} className="pinned-banner-subitem">
                      <button
                        type="button"
                        className="pinned-banner-content"
                        onClick={() =>
                          setJumpTarget({ id: item._id, seq: Date.now() })
                        }
                      >
                        <Pin size={13} className="pinned-banner-icon" />
                        <div className="pinned-banner-text">
                          <strong>{item.sender}</strong>
                          <span>
                            {item.text ||
                              item.attachment?.name ||
                              (item.image ? "Hình ảnh" : "Tin nhắn")}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        className="pinned-banner-btn"
                        title="Bỏ ghim"
                        aria-label="Bỏ ghim"
                        onClick={() => handleTogglePin(item, false)}
                      >
                        <PinOff size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <MessageList messages={readableMessages} currentUserId={currentUserId} currentUsername={currentUsername}
            isGroup={Boolean(room.isGroup)} pinnedIds={pinnedIds} onTogglePin={handleTogglePin}
            onStartCall={onStartCall}
            onLoadOlder={loadOlder} jumpTarget={jumpTarget}
            onReply={(message) => {
              setEditingMessage(null);
              setReplyTo({
                _id: message._id, sender: message.sender,
                text: message.text || message.attachment?.name || (message.image ? "Hình ảnh" : ""),
              });
            }}
            onEdit={(message) => { setReplyTo(null); setEditingMessage(message); }}
            onDelete={(message) => socket?.emit("delete_message", { roomId, messageId: message._id })}
            onReact={(message, emoji) => socket?.emit("react_message", { roomId, messageId: message._id, emoji })}
          />
        </main>
        {showMedia && (
          <RoomMedia
            key={mediaRevision}
            room={room}
            roomId={roomId}
            currentUserId={currentUserId}
            isEncrypted={Boolean(!room.isGroup && identity)}
            messages={readableMessages}
            hasOlder={hasOlder}
            onLoadOlder={loadOlder}
            onJumpToMessage={(id) => setJumpTarget({ id, seq: Date.now() })}
            onViewProfile={(u) => setViewingProfile(u)}
            onLeaveGroup={handleLeaveGroup}
            onDissolveGroup={handleDissolveGroup}
            decode={decode}
            onStartCall={onStartCall}
            onOpenGroupSettings={onOpenGroupSettings}
            onClose={() => setShowMedia(false)}
          />
        )}
      </div>
      <footer className="chat-input-area">
        {error && <p role="alert" className="chat-status">{error}</p>}
        {!isConnected && socket && <p role="status" className="chat-status">Đang kết nối lại…</p>}
        {!room.isGroup && encryption?.error && <p role="alert" className="chat-status">{encryption.error}</p>}
        {incomingRequest ? (
          <div className="chat-status">
            <p>Bạn có muốn nhận tin nhắn từ người này?</p>
            <button type="button" onClick={() => decideRequest("accepted")}>Chấp nhận</button>
            <button type="button" onClick={() => decideRequest("declined")}>Từ chối</button>
          </div>
        ) : waiting || declined ? (
          <p className="chat-status">{declined ? "Lời nhắn đã bị từ chối." : "Đã gửi lời nhắn. Đang chờ người nhận chấp nhận."}</p>
        ) : <MessageInput
          mentionMembers={mentionMembers}
          onSendMessage={(text, attachment, reply) => send("send_message", async () => {
            const content = { text, attachment, replyTo: reply };
            return room.isGroup ? content : {
              encrypted: await encrypt(content), hasAttachment: Boolean(attachment),
            };
          })}
          onEditMessage={(messageId, text) => send("edit_message", async () => room.isGroup
            ? { messageId, newText: text }
            : { messageId, encryptedEdit: await encrypt({ text }, messageId) })}
          replyTo={replyTo} onCancelReply={() => setReplyTo(null)}
          editingMessage={editingMessage} onCancelEdit={() => setEditingMessage(null)}
        />}
      </footer>
      <UserProfileModal
        user={viewingProfile}
        onClose={() => setViewingProfile(null)}
      />
    </div>
  );
}
