import { useEffect, useState } from "react";
import api from "../../config/api";
import Attachment from "./Attachment";

export default function RoomMedia({ roomId, decode, onClose }) {
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [request, setRequest] = useState({ before: null });
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setPending(true);
      setError("");
      try {
        const { data } = await api.get(`/messages/${roomId}/media`, {
          signal: controller.signal,
          params: request.before ? { before: request.before } : {},
        });
        const decoded = await Promise.all(data.items.map(decode));
        if (controller.signal.aborted) return;
        setItems((previous) => {
          if (!request.before) return decoded;
          const byId = new Map([...previous, ...decoded].map((item) => [item._id, item]));
          return [...byId.values()];
        });
        setNext(data.next);
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error.response?.data?.message || "Không thể tải danh sách ảnh và tệp.");
        }
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }
    load();
    return () => controller.abort();
  }, [roomId, request, decode]);

  return (
    <aside className="room-media" aria-label="Ảnh và tệp đã gửi">
      <div className="room-media-heading">
        <h3>Ảnh và tệp đã gửi</h3>
        <button type="button" className="chat-action-btn" aria-label="Đóng danh sách ảnh và tệp" onClick={onClose}>✕</button>
      </div>
      {items.length > 0 && (
        <ul>
          {items.map((item) => (
            <li key={item._id}>
              <span>{item.sender} · {new Date(item.createdAt).toLocaleDateString("vi-VN")}</span>
              {item.unreadable ? <p>Thiết bị này không thể giải mã tệp.</p>
                : <Attachment file={item.attachment} image={item.image} />}
            </li>
          ))}
        </ul>
      )}
      {pending && <p role="status">Đang tải ảnh và tệp…</p>}
      {error && <p role="alert">{error}</p>}
      {!pending && !error && !items.length && <p>Hội thoại chưa có ảnh hoặc tệp.</p>}
      {!pending && next && !error && <button type="button" onClick={() => setRequest({ before: next })}>Xem thêm</button>}
      {!pending && error && <button type="button" onClick={() => setRequest({ before: request.before })}>Thử lại</button>}
    </aside>
  );
}
