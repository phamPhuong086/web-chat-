/**
 * @file RoomList.jsx
 * @description Danh sách các hội thoại (chat cá nhân & nhóm)
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import {
  MessageSquare,
  MessageSquarePlus,
  Users,
  Search,
  X,
  Send,
} from "lucide-react";
import { useSocket } from "../../context/SocketContext";
import api from "../../config/api";

export default function RoomList({ currentUserId, selectedRoomId, onSelectRoom, onOpenCreateGroup }) {
  const { socket } = useSocket();
  const [rooms, setRooms] = useState([]);
  const [showRequests, setShowRequests] = useState(false);
  const incoming = (room) => room.requestState === "pending" && room.requestRecipient === currentUserId;
  const visibleRooms = rooms.filter((room) => incoming(room) === showRequests);
  const [loading, setLoading] = useState(false);
  const [showDirectChatModal, setShowDirectChatModal] = useState(false);
  const [searchUserKeyword, setSearchUserKeyword] = useState("");
  const [searchedUsers, setSearchedUsers] = useState([]);
  const [searching, setSearching] = useState(false);

  // Lấy danh sách các phòng chat
  const fetchRooms = async () => {
    try {
      setLoading(true);
      const res = await api.get("/rooms");
      setRooms(res.data || []);
      if (!selectedRoomId && res.data && res.data.length > 0) {
        const first = res.data.find((room) => !incoming(room));
        if (first) onSelectRoom(first);
      }
    } catch (err) {
      console.error("Lỗi khi tải danh sách phòng:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
  }, []);

  // Tìm kiếm người dùng để mở chat 1-1
  useEffect(() => {
    if (!socket) return;
    const update = (room) => setRooms((current) =>
      [room, ...current.filter((item) => item._id !== room._id)]);
    const remove = ({ roomId }) => setRooms((current) =>
      current.filter((room) => room._id !== roomId));
    const refresh = () => api.get("/rooms").then(({ data }) => setRooms(data)).catch(() => {});
    socket.on("room_changed", update);
    socket.on("room_removed", remove);
    socket.on("connect", refresh);
    return () => {
      socket.off("room_changed", update);
      socket.off("room_removed", remove);
      socket.off("connect", refresh);
    };
  }, [socket]);

  const handleSearchUsers = async (e) => {
    e.preventDefault();
    if (!searchUserKeyword.trim()) return;
    try {
      setSearching(true);
      const res = await api.get(`/users/search?keyword=${encodeURIComponent(searchUserKeyword.trim())}`);
      setSearchedUsers(res.data || []);
    } catch (err) {
      console.error("Lỗi tìm kiếm người dùng:", err);
    } finally {
      setSearching(false);
    }
  };

  // Tạo hoặc mở phòng chat 1-1 với người dùng
  const handleStartDirectChat = async (targetUserId) => {
    try {
      const res = await api.post("/rooms", {
        isGroup: false,
        memberIds: [targetUserId],
      });
      const room = res.data;
      setRooms((prev) => {
        const exists = prev.some((r) => r._id === room._id);
        return exists ? prev : [room, ...prev];
      });
      onSelectRoom(room);
      setShowDirectChatModal(false);
      setSearchUserKeyword("");
      setSearchedUsers([]);
    } catch (err) {
      alert(err.response?.data?.message || "Lỗi khi tạo cuộc trò chuyện");
    }
  };

  return (
    <div className="a-panel">
      {/* Header Danh sách phòng */}
      <div className="a-panel-header">
        <h4 className="a-panel-title">
          <MessageSquare size={16} color="#4f46e5" />
          Hội Thoại
        </h4>
        <div className="a-icon-actions">
          <button
            type="button"
            className="a-btn a-btn-secondary a-btn-sm"
            onClick={() => setShowDirectChatModal(true)}
            title="Nhắn tin với người dùng mới"
          >
            <MessageSquarePlus size={14} />
            1-1
          </button>
          <button
            type="button"
            className="a-btn a-btn-primary a-btn-sm"
            onClick={onOpenCreateGroup}
            title="Tạo nhóm chat mới"
          >
            <Users size={14} />
            Nhóm
          </button>
        </div>
      </div>

      {/* Danh sách phòng */}
      <div className="sidebar-tabs">
        <button className="sidebar-tab-btn" type="button" aria-pressed={!showRequests} onClick={() => setShowRequests(false)}>Hội thoại</button>
        <button className="sidebar-tab-btn" type="button" aria-pressed={showRequests} onClick={() => setShowRequests(true)}>
          Tin nhắn chờ ({rooms.filter(incoming).length})
        </button>
      </div>
      <div className="a-panel-body a-scroll">
        {loading ? (
          <div className="a-empty">Đang tải danh sách hội thoại...</div>
        ) : showRequests && !visibleRooms.length ? <p>Không có tin nhắn chờ.</p> : visibleRooms.length === 0 ? (
          <div className="a-empty">
            <div className="a-empty-icon">
              <MessageSquare size={22} />
            </div>
            <span>Chưa có cuộc trò chuyện nào.</span>
            <button
              type="button"
              className="a-btn a-btn-primary a-btn-sm"
              onClick={() => setShowDirectChatModal(true)}
            >
              <MessageSquarePlus size={14} />
              Bắt đầu trò chuyện
            </button>
          </div>
        ) : (
          <div className="a-list">
            {visibleRooms.map((room) => {
              const isSelected = selectedRoomId === room._id;
              const otherMember = !room.isGroup
                ? room.members?.find((m) => (m._id || m) !== currentUserId)
                : null;
              const displayName = room.isGroup
                ? room.name
                : otherMember?.username || "Người dùng";
              const avatarUrl = room.isGroup ? room.avatar : otherMember?.avatar;
              const isOnline = otherMember?.isOnline || false;

              return (
                <div
                  key={room._id}
                  onClick={() => onSelectRoom(room)}
                  className={`a-room-item ${isSelected ? "active" : ""}`}
                >
                  <div className={`a-avatar ${room.isGroup ? "" : "a-avatar-green"}`}>
                    {avatarUrl ? (
                      <img src={avatarUrl} alt={displayName} />
                    ) : room.isGroup ? (
                      <Users size={18} />
                    ) : (
                      displayName.charAt(0).toUpperCase()
                    )}
                    {!room.isGroup && (
                      <span className={`a-status-dot ${isOnline ? "online" : ""}`} />
                    )}
                  </div>

                  <div className="a-room-info">
                    <div className="a-room-name">{displayName}</div>
                    <div className="a-room-sub">
                      {room.isGroup ? (
                        <>
                          <Users size={12} />
                          <span>Nhóm • {room.members?.length || 0} thành viên</span>
                        </>
                      ) : (
                        <span style={{ color: isOnline ? "#16a34a" : "#94a3b8" }}>
                          {isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal tìm kiếm người dùng để nhắn tin 1-1 */}
      {showDirectChatModal && (
        <div className="a-modal-backdrop" onClick={() => setShowDirectChatModal(false)}>
          <div className="a-modal" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="a-modal-header">
              <h3 className="a-modal-title">
                <MessageSquarePlus size={18} color="#4f46e5" />
                Nhắn Tin Cá Nhân (1-1)
              </h3>
              <button
                type="button"
                className="a-icon-btn"
                onClick={() => setShowDirectChatModal(false)}
                title="Đóng"
              >
                <X size={16} />
              </button>
            </div>

            <div className="a-modal-body a-scroll">
              <form onSubmit={handleSearchUsers} className="a-search-form">
                <div className="a-input-wrap">
                  <span className="a-input-icon">
                    <Search size={15} />
                  </span>
                  <input
                    type="text"
                    className="a-input has-icon"
                    placeholder="Tìm username người nhận..."
                    value={searchUserKeyword}
                    onChange={(e) => setSearchUserKeyword(e.target.value)}
                  />
                </div>
                <button type="submit" disabled={searching} className="a-btn a-btn-primary">
                  <Search size={14} />
                  {searching ? "..." : "Tìm"}
                </button>
              </form>

              {searchedUsers.length === 0 ? (
                <div className="a-empty" style={{ padding: "20px 12px" }}>
                  {searchUserKeyword
                    ? "Không tìm thấy người dùng phù hợp."
                    : "Nhập username để tìm người trò chuyện."}
                </div>
              ) : (
                <ul className="a-list">
                  {searchedUsers.map((u) => (
                    <li key={u._id} className="a-card-row">
                      <div className="a-card-left">
                        <div className="a-avatar a-avatar-sm a-avatar-green">
                          {u.avatar ? (
                            <img src={u.avatar} alt={u.username} />
                          ) : (
                            u.username?.charAt(0).toUpperCase()
                          )}
                          <span className={`a-status-dot ${u.isOnline ? "online" : ""}`} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div className="a-user-name">{u.username}</div>
                          <div style={{ fontSize: 11.5, color: u.isOnline ? "#16a34a" : "#94a3b8" }}>
                            {u.isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="a-btn a-btn-success a-btn-sm"
                        onClick={() => handleStartDirectChat(u._id)}
                      >
                        <Send size={13} />
                        Nhắn tin
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="a-modal-footer">
              <button
                type="button"
                className="a-btn a-btn-secondary"
                onClick={() => setShowDirectChatModal(false)}
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
