/**
 * @file MessageList.jsx
 * @description Danh sách tin nhắn trong phòng, hiển thị văn bản, hình ảnh, thời gian và reaction
 * @assigned_to Thành viên B
 */

import { useEffect, useRef } from "react";
import { MessageCircle } from "lucide-react";

export default function MessageList({ messages, currentUserId }) {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  return (
    <div className="a-chat-messages a-scroll">
      {messages.length === 0 ? (
        <div className="a-empty" style={{ height: "100%" }}>
          <div className="a-empty-icon">
            <MessageCircle size={22} />
          </div>
          <span>Chưa có tin nhắn nào trong phòng này. Hãy gửi lời chào đầu tiên!</span>
        </div>
      ) : (
        messages.map((msg) => {
          const isMe = String(msg.senderId) === String(currentUserId);
          return (
            <div key={msg._id} className={`a-msg-row ${isMe ? "me" : "other"}`}>
              <span className="a-msg-sender">{msg.sender}</span>
              <div className={`a-msg-bubble ${isMe ? "me" : "other"}`}>
                {msg.deleted ? (
                  <em style={{ opacity: 0.65 }}>Tin nhắn đã bị thu hồi</em>
                ) : (
                  <>
                    {msg.replyTo && (
                      <div className="a-msg-reply">
                        Trả lời {msg.replyTo.sender}: {msg.replyTo.text}
                      </div>
                    )}
                    {msg.text && <div>{msg.text}</div>}
                    {msg.image && (
                      <img
                        src={msg.image}
                        alt="ảnh"
                        style={{ maxWidth: "100%", borderRadius: 8, marginTop: 6, display: "block" }}
                      />
                    )}
                    {msg.edited && (
                      <span style={{ fontSize: 10.5, opacity: 0.7, marginLeft: 6 }}>(đã sửa)</span>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })
      )}
      <div ref={messagesEndRef} />
    </div>
  );
}
