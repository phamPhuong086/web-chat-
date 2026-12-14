
import { useState, useRef, useEffect } from "react";
import EmojiPicker from "emoji-picker-react";
import { isRasterImage } from "./Attachment";

export default function MessageInput({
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

  const fileInputRef = useRef(null);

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

  const handleKeyDown = (e) => {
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
          >
            ✕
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
          >
            ✕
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
            onClick={() => {
              setFile(null);

              if (fileInputRef.current) {
                fileInputRef.current.value = "";
              }
            }}
          >
            ✕
          </button>
        </div>
      )}

      {showEmoji && (
        <div className="emoji-picker-container">
          <EmojiPicker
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
            title="Chọn ảnh hoặc tệp"
            disabled={pending}
            onClick={() => fileInputRef.current?.click()}
          >
            📎
          </button>
        )}

        <button
          type="button"
          className="input-tool-btn"
          title="Chọn emoji"
          disabled={pending}
          onClick={() => setShowEmoji((prev) => !prev)}
        >
          😊
        </button>

        <textarea
          className="message-textarea"
          placeholder={
            editingMessage
              ? "Chỉnh sửa tin nhắn..."
              : "Nhập tin nhắn..."
          }
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          disabled={pending}
          maxLength={20_000}
        />

        <button
          type="submit"
          className="message-send-btn"
          disabled={pending || (!text.trim() && !file)}
        >
          {editingMessage ? "Lưu" : "Gửi"}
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
