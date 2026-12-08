/**
 * @file FriendRequests.jsx
 * @description Danh sách lời mời kết bạn gửi đến người dùng
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import { UserPlus, Check, X, Inbox } from "lucide-react";
import api from "../../config/api";
import { useSocket } from "../../context/SocketContext";

export default function FriendRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const { socket } = useSocket();

  const fetchRequests = async () => {
    try {
      setLoading(true);
      const res = await api.get("/friends/requests");
      setRequests(res.data || []);
    } catch (err) {
      console.error("Lỗi lấy danh sách lời mời:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();

    if (socket) {
      const handleNewRequest = (reqData) => {
        setRequests((prev) => [reqData, ...prev]);
      };
      socket.on("friend_request", handleNewRequest);
      return () => {
        socket.off("friend_request", handleNewRequest);
      };
    }
  }, [socket]);

  const handleAccept = async (requestId) => {
    try {
      await api.post("/friends/accept", { requestId });
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
      alert("Đã chấp nhận lời mời kết bạn!");
    } catch (err) {
      alert("Lỗi khi chấp nhận: " + (err.response?.data?.message || err.message));
    }
  };

  const handleReject = async (requestId) => {
    try {
      await api.post("/friends/reject", { requestId });
      setRequests((prev) => prev.filter((r) => r._id !== requestId));
    } catch (err) {
      alert("Lỗi khi từ chối: " + (err.response?.data?.message || err.message));
    }
  };

  return (
    <div className="a-panel">
      <div className="a-panel-header">
        <h4 className="a-panel-title">
          <UserPlus size={16} color="#4f46e5" />
          Lời Mời Kết Bạn
        </h4>
        {requests.length > 0 && (
          <span className="a-badge a-badge-primary">{requests.length}</span>
        )}
      </div>

      <div className="a-panel-body a-scroll">
        {loading ? (
          <div className="a-empty">Đang tải lời mời...</div>
        ) : requests.length === 0 ? (
          <div className="a-empty">
            <div className="a-empty-icon">
              <Inbox size={22} />
            </div>
            <span>Không có lời mời kết bạn nào.</span>
          </div>
        ) : (
          <ul className="a-list">
            {requests.map((r) => {
              const senderName = r.fromUsername || r.from?.username || "Người dùng";
              const senderAvatar = r.from?.avatar;

              return (
                <li key={r._id} className="a-card-row">
                  <div className="a-card-left">
                    <div className="a-avatar a-avatar-sm">
                      {senderAvatar ? (
                        <img src={senderAvatar} alt={senderName} />
                      ) : (
                        senderName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="a-user-name">{senderName}</div>
                      <div style={{ fontSize: 11.5, color: "#64748b" }}>
                        Muốn kết bạn với bạn
                      </div>
                    </div>
                  </div>

                  <div className="a-card-actions">
                    <button
                      type="button"
                      className="a-btn a-btn-success a-btn-sm"
                      onClick={() => handleAccept(r._id)}
                      title="Chấp nhận"
                    >
                      <Check size={14} />
                      Chấp nhận
                    </button>
                    <button
                      type="button"
                      className="a-icon-btn danger"
                      onClick={() => handleReject(r._id)}
                      title="Từ chối"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
