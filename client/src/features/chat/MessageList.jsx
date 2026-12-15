
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MessagesSquare, Pencil, Phone, PhoneMissed, PhoneOff, Pin, PinOff, Reply, SmilePlus, Trash2, Video } from "lucide-react";
import Attachment from "./Attachment";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];
const MENTION_SPLIT_RE = /(@[A-Za-z0-9_.-]+)/g;

function renderTextWithMentions(text, currentUsername) {
  if (!text) return null;
  const parts = text.split(MENTION_SPLIT_RE);
  const myTag = currentUsername ? `@${currentUsername.toLowerCase()}` : "";
  return parts.map((part, idx) => {
    if (part.startsWith("@") && part.length > 1) {
      const lower = part.toLowerCase();
      const isMeTag = lower === "@all" || (myTag && lower === myTag);
      return (
        <span
          key={idx}
          className={`mention-chip ${isMeTag ? "mention-chip-me" : ""}`}
        >
          {part}
        </span>
      );
    }
    return part;
  });
}

export default function MessageList({
  messages = [],
  onLoadOlder,
  jumpTarget,
  currentUserId,
  currentUsername,
  isGroup = false,
  pinnedIds,
  onTogglePin,
  onStartCall,
  onReply,
  onEdit,
  onDelete,
  onReact,
}) {
  const messagesEndRef = useRef(null);
  const [openPickerId, setOpenPickerId] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);

  useEffect(() => {
    if (!jumpTarget?.id || !listRef.current) return;
    const row = Array.from(listRef.current.children).find(
      (el) => el.dataset?.id === String(jumpTarget.id)
    );
    if (!row) return;
    row.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedId(String(jumpTarget.id));
    const timer = setTimeout(() => setHighlightedId(null), 1800);
    return () => clearTimeout(timer);
  }, [jumpTarget]);

  useEffect(() => {
    if (!openPickerId) return;
    const handleOutsideClick = () => setOpenPickerId(null);
    document.addEventListener("click", handleOutsideClick);
    return () => document.removeEventListener("click", handleOutsideClick);
  }, [openPickerId]);

  const listRef = useRef(null);
  const previousFirst = useRef(null);
  const pinnedBottom = useRef(true);
  const anchor = useRef(null);
  function rememberPosition(list) {
    const top = list.getBoundingClientRect().top;
    const row = Array.from(list.children).find((item) => item.dataset.id && item.getBoundingClientRect().bottom > top);
    anchor.current = row && { row, offset: row.getBoundingClientRect().top - top };
    pinnedBottom.current = list.scrollHeight - list.clientHeight - list.scrollTop < 12;
  }
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const first = messages[0]?._id;
    const saved = anchor.current;
    if (previousFirst.current && previousFirst.current !== first && saved?.row.isConnected) {
      list.scrollTop += saved.row.getBoundingClientRect().top - list.getBoundingClientRect().top - saved.offset;
    } else if (pinnedBottom.current) {
      list.scrollTop = list.scrollHeight;
    }
    previousFirst.current = first;
    rememberPosition(list);
  }, [messages]);

  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleTimeString("vi-VN", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  // Hỗ trợ cả dữ liệu Map và Object từ MongoDB/Socket.IO
  const getReactions = (reactions) => {
    if (!reactions) return [];

    const entries =
      reactions instanceof Map
        ? Array.from(reactions.entries())
        : Object.entries(reactions);

    return entries.filter(
      ([, users]) => Array.isArray(users) && users.length > 0
    );
  };

  if (messages.length === 0) {
    return (
      <div className="message-empty">
        <div className="message-empty-icon">
          <MessagesSquare size={32} strokeWidth={1.8} />
        </div>
        <p>Chưa có tin nhắn nào.</p>
        <small>Hãy gửi lời chào để bắt đầu trò chuyện!</small>
        <div ref={messagesEndRef} />
      </div>
    );
  }

  return (
    <div className="message-list" ref={listRef} onScroll={(event) => {
      const list = event.currentTarget;
      rememberPosition(list);
      if (list.scrollTop < 50) onLoadOlder();
    }} onWheel={(event) => {
      if (event.deltaY < 0 && event.currentTarget.scrollTop === 0) onLoadOlder();
    }}>
      {messages.map((msg) => {
        if (msg.type === "system") {
          return (
            <div key={msg._id} data-id={msg._id} className="message-system-row">
              <span className="message-system-pill">{msg.text}</span>
            </div>
          );
        }

        if (msg.type === "call") {
          const isMeCaller = String(msg.senderId) === String(currentUserId);
          const info = msg.callInfo || {};
          const isVideo = info.callType === "video";
          const isMissed = info.status === "missed" || info.status === "rejected";
          const mins = Math.floor((info.duration || 0) / 60);
          const secs = (info.duration || 0) % 60;
          const durationLabel =
            info.status === "completed"
              ? mins > 0
                ? `${mins} phút ${secs} giây`
                : `${secs} giây`
              : info.status === "rejected"
              ? "Đã từ chối"
              : isMeCaller
              ? "Không trả lời"
              : "Bạn đã bỏ lỡ";

          const title =
            info.status === "missed"
              ? isVideo
                ? "Cuộc gọi video nhỡ"
                : "Cuộc gọi thoại nhỡ"
              : info.status === "rejected"
              ? isVideo
                ? "Cuộc gọi video bị từ chối"
                : "Cuộc gọi thoại bị từ chối"
              : isVideo
              ? "Cuộc gọi video"
              : "Cuộc gọi thoại";

          return (
            <div
              key={msg._id}
              data-id={msg._id}
              className={`message-row ${
                isMeCaller ? "message-mine" : "message-theirs"
              }`}
            >
              <div className="message-content">
                <div className={`call-history-card ${isMissed ? "is-missed" : ""}`}>
                  <div className="call-history-top">
                    <div className={`call-history-icon ${isMissed ? "is-missed" : ""}`}>
                      {info.status === "missed" ? (
                        <PhoneMissed size={18} />
                      ) : info.status === "rejected" ? (
                        <PhoneOff size={18} />
                      ) : isVideo ? (
                        <Video size={18} />
                      ) : (
                        <Phone size={18} />
                      )}
                    </div>
                    <div className="call-history-info">
                      <strong>{title}</strong>
                      <span>
                        {durationLabel} · {formatTime(msg.createdAt)}
                      </span>
                    </div>
                  </div>
                  {onStartCall && !isGroup && (
                    <button
                      type="button"
                      className="call-history-retry-btn"
                      onClick={() => onStartCall(isVideo ? "video" : "audio")}
                    >
                      {isVideo ? <Video size={14} /> : <Phone size={14} />}
                      <span>Gọi lại</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        }

        const isMe =
          String(msg.senderId) === String(currentUserId);

        const reactions = getReactions(msg.reactions);
        const isPickerOpen = openPickerId === msg._id;
        const isPinned = Boolean(pinnedIds?.has(String(msg._id)));

        return (
          <div
            key={msg._id}
            data-id={msg._id}
            className={`message-row ${
              isMe ? "message-mine" : "message-theirs"
            } ${isPickerOpen ? "picker-open" : ""} ${
              highlightedId === String(msg._id) ? "message-highlighted" : ""
            }`}
          >
            <div className="message-content">
              {!isMe && (
                <span className="message-sender">
                  {msg.sender || "Người dùng"}
                </span>
              )}

              <div className="message-bubble-row">
                <div className="message-bubble-wrap">
                  <div
                    className={`message-bubble ${
                      msg.deleted || msg.unreadable
                        ? "bubble-muted"
                        : isMe
                        ? "bubble-mine"
                        : "bubble-theirs"
                    }`}
                  >
                    {msg.deleted ? (
                      <em className="message-deleted">
                        Tin nhắn đã bị thu hồi
                      </em>
                    ) : msg.unreadable ? (
                      <em className="message-deleted">
                        Thiết bị này không thể giải mã tin nhắn.
                      </em>
                    ) : (
                      <>
                        {msg.replyTo?._id && (
                          <div className="message-reply">
                            <strong>
                              {msg.replyTo.sender || "Người dùng"}
                            </strong>
                            <p>
                              {msg.replyTo.text ||
                                (msg.replyTo.image ? "Hình ảnh" : "Tin nhắn")}
                            </p>
                          </div>
                        )}

                        {msg.text && (
                          <div className="message-text">
                            {isGroup
                              ? renderTextWithMentions(msg.text, currentUsername)
                              : msg.text}
                          </div>
                        )}

                        <Attachment file={msg.attachment} image={msg.image} />
                      </>
                    )}
                  </div>

                  {!msg.deleted && reactions.length > 0 && (
                    <div className="message-reactions">
                      {reactions.map(([emoji, users]) => (
                        <button
                          type="button"
                          key={emoji}
                          className={
                            users.some(
                              (id) => String(id) === String(currentUserId)
                            )
                              ? "reaction-btn reaction-active"
                              : "reaction-btn"
                          }
                          title={`${users.length} lượt thả`}
                          onClick={() => onReact?.(msg, emoji)}
                        >
                          <span>{emoji}</span>
                          {users.length > 1 && (
                            <span className="reaction-count">{users.length}</span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {!msg.deleted && (
                  <div
                    className="message-actions"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="reaction-picker-anchor">
                      <button
                        type="button"
                        title="Bày tỏ cảm xúc"
                        aria-label="Bày tỏ cảm xúc"
                        className={isPickerOpen ? "active" : ""}
                        onClick={() =>
                          setOpenPickerId((prev) =>
                            prev === msg._id ? null : msg._id
                          )
                        }
                      >
                        <SmilePlus size={16} />
                      </button>

                      {isPickerOpen && (
                        <div className="quick-reactions-popover">
                          {QUICK_REACTIONS.map((emoji) => (
                            <button
                              type="button"
                              key={emoji}
                              title={`Thả ${emoji}`}
                              onClick={() => {
                                onReact?.(msg, emoji);
                                setOpenPickerId(null);
                              }}
                            >
                              {emoji}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {!msg.unreadable && (
                      <button
                        type="button"
                        title="Trả lời"
                        aria-label="Trả lời"
                        onClick={() => onReply?.(msg)}
                      >
                        <Reply size={16} />
                      </button>
                    )}

                    {isGroup && !msg.unreadable && onTogglePin && (
                      <button
                        type="button"
                        title={isPinned ? "Bỏ ghim tin nhắn" : "Ghim tin nhắn"}
                        aria-label={isPinned ? "Bỏ ghim tin nhắn" : "Ghim tin nhắn"}
                        className={isPinned ? "active" : ""}
                        onClick={() => onTogglePin(msg, !isPinned)}
                      >
                        {isPinned ? <PinOff size={15} /> : <Pin size={15} />}
                      </button>
                    )}

                    {isMe && (
                      <>
                        {msg.text && (
                          <button
                            type="button"
                            title="Chỉnh sửa"
                            aria-label="Chỉnh sửa"
                            onClick={() => onEdit?.(msg)}
                          >
                            <Pencil size={15} />
                          </button>
                        )}

                        <button
                          type="button"
                          title="Thu hồi"
                          aria-label="Thu hồi"
                          className="message-action-danger"
                          onClick={() => {
                            if (
                              window.confirm(
                                "Bạn có chắc muốn thu hồi tin nhắn này?"
                              )
                            ) {
                              onDelete?.(msg);
                            }
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="message-meta">
                <span>{formatTime(msg.createdAt)}</span>
                {msg.edited && !msg.deleted && <span> · Đã chỉnh sửa</span>}
              </div>
            </div>
          </div>
        );
      })}

      <div ref={messagesEndRef} />
    </div>
  );
}
