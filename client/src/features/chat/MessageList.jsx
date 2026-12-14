
import { useLayoutEffect, useRef } from "react";
import Attachment from "./Attachment";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢"];

export default function MessageList({
  messages = [],
  onLoadOlder,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
  onReact,
}) {
  const messagesEndRef = useRef(null);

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
        <div>💬</div>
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
        const isMe =
          String(msg.senderId) === String(currentUserId);

        const reactions = getReactions(msg.reactions);

        return (
          <div
            key={msg._id}
            data-id={msg._id}
            className={`message-row ${
              isMe ? "message-mine" : "message-theirs"
            }`}
          >
            <div className="message-content">
              {!isMe && (
                <span className="message-sender">
                  {msg.sender || "Người dùng"}
                </span>
              )}

              <div className="message-body">
                {msg.deleted ? (
                  <em className="message-deleted">
                    Tin nhắn đã bị thu hồi
                  </em>
                ) : msg.unreadable ? (
                  <em className="message-deleted">Thiết bị này không thể giải mã tin nhắn.</em>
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
                        {msg.text}
                      </div>
                    )}

                    <Attachment file={msg.attachment} image={msg.image} />

                    {msg.edited && (
                      <span className="message-edited">
                        (đã sửa)
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="message-meta">
                <span>{formatTime(msg.createdAt)}</span>
                {msg.edited && !msg.deleted && (
                  <span> · Đã chỉnh sửa</span>
                )}
              </div>

              {!msg.deleted && (
                <>
                  <div className="message-actions">
                    {!msg.unreadable && <button
                      type="button"
                      title="Trả lời"
                      onClick={() => onReply?.(msg)}
                    >
                      ↩️
                    </button>}

                    {isMe && (
                      <>
                        {msg.text && (
                          <button
                            type="button"
                            title="Chỉnh sửa"
                            onClick={() => onEdit?.(msg)}
                          >
                            ✏️
                          </button>
                        )}

                        <button
                          type="button"
                          title="Thu hồi"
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
                          🗑️
                        </button>
                      </>
                    )}
                  </div>

                  <div className="message-reactions">
                    {reactions.map(([emoji, users]) => (
                      <button
                        type="button"
                        key={emoji}
                        className={
                          users.some(
                            (id) =>
                              String(id) === String(currentUserId)
                          )
                            ? "reaction-btn reaction-active"
                            : "reaction-btn"
                        }
                        title={`${users.length} lượt thả`}
                        onClick={() => onReact?.(msg, emoji)}
                      >
                        {emoji} {users.length}
                      </button>
                    ))}

                    <div className="quick-reactions">
                      {QUICK_REACTIONS.map((emoji) => (
                        <button
                          type="button"
                          key={emoji}
                          title={`Thả ${emoji}`}
                          onClick={() => onReact?.(msg, emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })}

      <div ref={messagesEndRef} />
    </div>
  );
}
