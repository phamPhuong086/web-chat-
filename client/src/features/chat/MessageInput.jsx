
import { useState, useRef, useEffect, useMemo } from "react";
import { AtSign, Check, Paperclip, SendHorizontal, Smile, X } from "lucide-react";
import EmojiPicker from "emoji-picker-react";
import { isRasterImage } from "./Attachment";

export default function MessageInput({
  mentionMembers = [],
  onSendMessage,
  replyTo,
  onCancelReply,
  editingMessage,
  onEditMessage,
  onCancelEdit,
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [pending, setPending] = useState(false);
  const [fileError, setFileError] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [mentionState, setMentionState] = useState(null);
  const [mentionIndex, setMentionIndex] = useState(0);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const currentTheme =
    document.documentElement.getAttribute("data-theme") === "light"
      ? "light"
      : "dark";

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  useEffect(() => {
    if (!file || !isRasterImage(file.type)) return;
    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Khi chọn tin nhắn cần sửa, đưa nội dung vào ô nhập
  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.text || "");
      setFile(null);
      setShowEmoji(false);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, [editingMessage]);

  const resetInput = () => {
    setText("");
    setFile(null);
    setFileError("");
    setShowEmoji(false);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (pending) return;
    const trimmedText = text.trim();
    if ((!trimmedText && !file) || (editingMessage && !trimmedText)) return;
    setPending(true);
    setFileError("");
    try {
      let sent;
      if (editingMessage) {
        sent = await onEditMessage(editingMessage._id, trimmedText);
      } else {
        const attachment = file ? await readAttachment(file) : null;
        sent = await onSendMessage(trimmedText, attachment, replyTo);
      }
      if (!sent) return;
      resetInput();
      if (editingMessage) onCancelEdit?.();
      else onCancelReply?.();
    } catch {
      setFileError("Không thể đọc tệp. Hãy chọn lại tệp.");
    } finally {
      setPending(false);
    }
  };

  const mentionOptions = useMemo(() => {
    if (!mentionState || mentionMembers.length === 0) return [];
    const q = mentionState.query.toLowerCase();
    const allItem = { _id: "all", username: "all", label: "Nhắc tất cả thành viên", isAll: true };
    const candidates = [allItem, ...mentionMembers];
    return candidates.filter((item) =>
      item.username.toLowerCase().includes(q)
    );
  }, [mentionState, mentionMembers]);

  const detectMention = (value, cursorPos) => {
    if (!mentionMembers.length) {
      setMentionState(null);
      return;
    }
    const beforeCursor = value.slice(0, cursorPos);
    const match = beforeCursor.match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);
    if (match) {
      const start = cursorPos - match[1].length - 1;
      setMentionState({ start, end: cursorPos, query: match[1] });
      setMentionIndex(0);
    } else {
      setMentionState(null);
    }
  };

  const insertMention = (option) => {
    if (!mentionState) return;
    const before = text.slice(0, mentionState.start);
    const after = text.slice(mentionState.end);
    const inserted = `@${option.username} `;
    const nextText = `${before}${inserted}${after}`.slice(0, 20_000);
    setText(nextText);
    setMentionState(null);
    const nextCursor = before.length + inserted.length;
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleKeyDown = (e) => {
    if (mentionOptions.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIndex((i) => (i + 1) % mentionOptions.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIndex((i) => (i - 1 + mentionOptions.length) % mentionOptions.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertMention(mentionOptions[mentionIndex] || mentionOptions[0]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionState(null);
        return;
      }
    }

    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (selected.size > 5 * 1024 * 1024) {
      setFileError("Ảnh hoặc tệp không được vượt quá 5 MB.");
      setFile(null);
      e.target.value = "";
      return;
    }
    setFileError("");
    setFile(selected);
  };

  const handleCancelEdit = () => {
    resetInput();
    onCancelEdit?.();
  };

  return (
    <div className="message-input-container">
      {editingMessage && (
        <div className="reply-preview">
          <div>
            <strong>Đang chỉnh sửa tin nhắn</strong>
            <p>{editingMessage.text}</p>
          </div>

          <button
            type="button"
            onClick={handleCancelEdit}
            disabled={pending}
            className="cancel-reply-btn"
            title="Hủy chỉnh sửa"
            aria-label="Hủy chỉnh sửa"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {!editingMessage && replyTo && (
        <div className="reply-preview">
          <div>
            <strong>Đang trả lời {replyTo.sender}</strong>
            <p>{replyTo.text || "Hình ảnh"}</p>
          </div>

          <button
            type="button"
            onClick={onCancelReply}
            disabled={pending}
            className="cancel-reply-btn"
            title="Hủy trả lời"
            aria-label="Hủy trả lời"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {fileError && <p className="chat-status" role="alert">{fileError}</p>}
      {!editingMessage && file && (
        <div className="image-preview">
          {preview?.file === file && <img src={preview.url} alt="Ảnh xem trước" />}
          <span>{file.name}</span>

          <button
            type="button"
            disabled={pending}
            title="Xóa tệp đính kèm"
            aria-label="Xóa tệp đính kèm"
            onClick={() => {
              setFile(null);

              if (fileInputRef.current) {
                fileInputRef.current.value = "";
              }
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {mentionOptions.length > 0 && (
        <div className="mention-popup" role="listbox" aria-label="Nhắc tên thành viên">
          {mentionOptions.map((opt, idx) => (
            <button
              key={opt._id}
              type="button"
              role="option"
              aria-selected={idx === mentionIndex}
              className={`mention-option ${idx === mentionIndex ? "active" : ""}`}
              onMouseDown={(e) => {
                e.preventDefault();
                insertMention(opt);
              }}
            >
              <span className="mention-option-avatar">
                {opt.isAll ? (
                  <AtSign size={14} />
                ) : opt.avatar ? (
                  <img src={opt.avatar} alt={opt.username} />
                ) : (
                  opt.username.charAt(0).toUpperCase()
                )}
              </span>
              <span className="mention-option-info">
                <strong>@{opt.username}</strong>
                {opt.label && <small>{opt.label}</small>}
              </span>
            </button>
          ))}
        </div>
      )}

      {showEmoji && (
        <div className="emoji-picker-container">
          <EmojiPicker
            theme={currentTheme}
            onEmojiClick={(emojiData) => {
              if (!pending) setText((prev) => (prev + emojiData.emoji).slice(0, 20_000));
            }}
          />
        </div>
      )}

      <form className="message-input-form" onSubmit={handleSend}>
        <input
          ref={fileInputRef}
          type="file"
          hidden
          disabled={!!editingMessage || pending}
          onChange={handleFileChange}
        />

        {!editingMessage && (
          <button
            type="button"
            className="input-tool-btn"
            title="Đính kèm ảnh hoặc tệp"
            aria-label="Đính kèm ảnh hoặc tệp"
            disabled={pending}
            onClick={() => fileInputRef.current?.click()}
          >
            <Paperclip size={19} />
          </button>
        )}

        <div className="message-input-pill">
          <textarea
            ref={textareaRef}
            className="message-textarea"
            placeholder={
              editingMessage
                ? "Chỉnh sửa tin nhắn..."
                : "Aa"
            }
            value={text}
            onChange={(e) => {
              const nextVal = e.target.value;
              setText(nextVal);
              detectMention(nextVal, e.target.selectionStart ?? nextVal.length);
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={pending}
            maxLength={20_000}
          />

          <button
            type="button"
            className={`input-pill-btn ${showEmoji ? "active" : ""}`}
            title="Chọn emoji"
            aria-label="Chọn emoji"
            disabled={pending}
            onClick={() => setShowEmoji((prev) => !prev)}
          >
            <Smile size={19} />
          </button>
        </div>

        <button
          type="submit"
          className={`message-send-btn ${editingMessage ? "is-edit" : ""}`}
          title={editingMessage ? "Lưu chỉnh sửa" : "Gửi tin nhắn"}
          aria-label={editingMessage ? "Lưu chỉnh sửa" : "Gửi tin nhắn"}
          disabled={pending || (!text.trim() && !file)}
        >
          {editingMessage ? <Check size={18} /> : <SendHorizontal size={18} />}
        </button>
      </form>
    </div>
  );
}

function readAttachment(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({
      name: file.name.slice(0, 255),
      type: file.type.slice(0, 127),
      data: reader.result.split(",")[1],
    });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
