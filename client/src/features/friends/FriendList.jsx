/**
 * @file FriendList.jsx
 * @description Danh sách bạn bè, tìm kiếm người dùng, gửi lời mời kết bạn và hủy kết bạn
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import {
  Users,
  Search,
  UserPlus,
  UserMinus,
  MessageSquare,
  Check,
  Clock,
} from "lucide-react";
import api from "../../config/api";
import UserProfileModal from "../profile/UserProfileModal";

export default function FriendList({ onSelectFriendToChat }) {
  const [friends, setFriends] = useState([]);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [sentRequestIds, setSentRequestIds] = useState([]);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);

  const fetchFriends = async () => {
    try {
      const res = await api.get("/friends");
      setFriends(res.data || []);
    } catch {
      // Bỏ qua lỗi im lặng khi tải ban đầu
    }
  };

  useEffect(() => {
    fetchFriends();
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchKeyword.trim()) return;
    try {
      setSearching(true);
      const res = await api.get(`/users/search?keyword=${encodeURIComponent(searchKeyword.trim())}`);
      setSearchResults(res.data || []);
    } catch (err) {
      console.error("Lỗi tìm kiếm người dùng:", err);
    } finally {
      setSearching(false);
    }
  };

  const handleSendFriendRequest = async (targetUser) => {
    try {
      setActionLoadingId(targetUser._id);
      const res = await api.post("/friends/request", { targetId: targetUser._id });
      const msg = res.data?.message || "Đã gửi lời mời kết bạn";
      alert(msg);

      if (msg.toLowerCase().includes("kết bạn thành công")) {
        await fetchFriends();
      } else {
        setSentRequestIds((prev) => (prev.includes(targetUser._id) ? prev : [...prev, targetUser._id]));
      }
    } catch (err) {
      alert(err.response?.data?.message || "Không thể gửi lời mời kết bạn");
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleUnfriend = async (friend) => {
    if (!window.confirm(`Bạn có chắc chắn muốn hủy kết bạn với ${friend.username}?`)) return;
    try {
      setActionLoadingId(friend._id);
      await api.post("/friends/unfriend", { targetId: friend._id });
      setFriends((prev) => prev.filter((f) => String(f._id) !== String(friend._id)));
      setSentRequestIds((prev) => prev.filter((id) => String(id) !== String(friend._id)));
    } catch (err) {
      alert("Lỗi khi hủy kết bạn: " + (err.response?.data?.message || err.message));
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="a-panel">
      <div className="a-panel-header">
        <h4 className="a-panel-title">
          <Users size={16} color="#4f46e5" />
          Bạn Bè & Tìm Kiếm
        </h4>
      </div>

      <div className="a-panel-body a-scroll">
        {/* Form tìm kiếm */}
        <form onSubmit={handleSearch} className="a-search-form">
          <div className="a-input-wrap">
            <span className="a-input-icon">
              <Search size={15} />
            </span>
            <input
              type="text"
              className="a-input has-icon"
              placeholder="Tìm theo username..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
            />
          </div>
          <button type="submit" disabled={searching} className="a-btn a-btn-primary">
            <Search size={14} />
            {searching ? "..." : "Tìm"}
          </button>
        </form>

        {/* Kết quả tìm kiếm */}
        {searchResults.length > 0 && (
          <div style={{ marginBottom: 18 }}>
            <div className="a-section-label">
              <span>Kết quả tìm kiếm ({searchResults.length})</span>
            </div>
            <ul className="a-list">
              {searchResults.map((u) => {
                const isFriend = friends.some((f) => String(f._id) === String(u._id));
                const isSent = sentRequestIds.includes(u._id);
                const isBusy = actionLoadingId === u._id;

                return (
                  <li key={u._id} className="a-card-row">
                    <div
                      className="a-card-left a-clickable-user"
                      role="button"
                      tabIndex={0}
                      title="Xem tiểu sử và thông tin"
                      onClick={() => setViewingUser(u)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setViewingUser(u);
                      }}
                    >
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
                        {u.bio?.trim() && (
                          <div className="a-user-bio-snippet" title={u.bio}>
                            {u.bio}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="a-card-actions">
                      {isFriend ? (
                        <span className="a-badge a-badge-success">
                          <Check size={12} />
                          Bạn bè
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={isSent || isBusy}
                          onClick={() => handleSendFriendRequest(u)}
                          className={`a-btn a-btn-sm ${isSent ? "a-btn-secondary" : "a-btn-primary"}`}
                          title={isSent ? "Đã gửi lời mời" : "Gửi lời mời kết bạn"}
                        >
                          {isSent ? <Clock size={13} /> : <UserPlus size={13} />}
                          {isBusy ? "..." : isSent ? "Đã gửi" : "Kết bạn"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="a-icon-btn"
                        onClick={() => onSelectFriendToChat && onSelectFriendToChat(u._id)}
                        title="Nhắn tin"
                      >
                        <MessageSquare size={15} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Danh sách bạn bè hiện tại */}
        <div className="a-section-label">
          <span>Danh sách bạn bè ({friends.length})</span>
        </div>

        {friends.length === 0 ? (
          <div className="a-empty">
            <div className="a-empty-icon">
              <Users size={22} />
            </div>
            <span>Chưa có bạn bè nào. Hãy tìm kiếm người dùng ở trên để kết bạn!</span>
          </div>
        ) : (
          <ul className="a-list">
            {friends.map((f) => {
              const isBusy = actionLoadingId === f._id;
              return (
                <li key={f._id} className="a-card-row">
                  <div
                    className="a-card-left a-clickable-user"
                    role="button"
                    tabIndex={0}
                    title="Xem tiểu sử và thông tin"
                    onClick={() => setViewingUser(f)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setViewingUser(f);
                    }}
                  >
                    <div className="a-avatar a-avatar-sm">
                      {f.avatar ? (
                        <img src={f.avatar} alt={f.username} />
                      ) : (
                        f.username?.charAt(0).toUpperCase()
                      )}
                      <span className={`a-status-dot ${f.isOnline ? "online" : ""}`} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="a-user-name">{f.username}</div>
                      <div style={{ fontSize: 11.5, color: f.isOnline ? "#16a34a" : "#94a3b8" }}>
                        {f.isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
                      </div>
                      {f.bio?.trim() && (
                        <div className="a-user-bio-snippet" title={f.bio}>
                          {f.bio}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="a-card-actions">
                    <button
                      type="button"
                      className="a-btn a-btn-primary a-btn-sm"
                      onClick={() => onSelectFriendToChat && onSelectFriendToChat(f._id)}
                      title="Nhắn tin"
                    >
                      <MessageSquare size={13} />
                      Nhắn
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      className="a-icon-btn danger"
                      onClick={() => handleUnfriend(f)}
                      title="Hủy kết bạn"
                    >
                      <UserMinus size={15} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <UserProfileModal
        user={viewingUser}
        onClose={() => setViewingUser(null)}
        onStartChat={onSelectFriendToChat}
      />
    </div>
  );
}
