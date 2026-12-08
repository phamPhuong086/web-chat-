/**
 * @file MessageInput.jsx
 * @description Khung soạn thảo tin nhắn: nhập text, chọn ảnh đính kèm
 * @assigned_to Thành viên B
 */

import { useState } from "react";
import { ImagePlus, Send, X } from "lucide-react";

export default function MessageInput({ onSendMessage, replyTo, onCancelReply }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState(null);

  const handleSend = (e) => {
    e.preventDefault();
    if (!text.trim() && !image) return;

    onSendMessage(text.trim(), image, replyTo);
    setText("");
    setImage(null);
    if (onCancelReply) onCancelReply();
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImage(reader.result);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="a-chat-input-bar">
      {replyTo && (
        <div className="a-reply-banner">
          <span>
            Đang trả lời <strong>{replyTo.sender}</strong>: {replyTo.text}
          </span>
          <button
            type="button"
            className="a-icon-btn"
            style={{ width: 24, height: 24 }}
            onClick={onCancelReply}
            title="Hủy trả lời"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {image && (
        <div className="a-img-preview-wrap">
          <img src={image} alt="preview" className="a-img-preview" />
          <button
            type="button"
            className="a-img-remove-btn"
            onClick={() => setImage(null)}
            title="Xóa ảnh"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <form onSubmit={handleSend} style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          type="file"
          accept="image/*"
          id="chat-image-input"
          style={{ display: "none" }}
          onChange={handleImageChange}
        />
        <label
          htmlFor="chat-image-input"
          className="a-icon-btn"
          style={{ width: 38, height: 38 }}
          title="Đính kèm ảnh"
        >
          <ImagePlus size={18} />
        </label>
        <input
          type="text"
          className="a-input"
          placeholder="Nhập tin nhắn..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          style={{ flex: 1, padding: "10px 14px" }}
        />
        <button type="submit" className="a-btn a-btn-primary" style={{ padding: "10px 18px" }}>
          <Send size={15} />
          Gửi
        </button>
      </form>
    </div>
  );
}
