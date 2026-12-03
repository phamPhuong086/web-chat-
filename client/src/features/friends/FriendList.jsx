/**
 * @file FriendList.jsx
 * @description Danh sách bạn bè, tìm kiếm người dùng, gửi lời mời kết bạn và hủy kết bạn
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import api from "../../config/api";

export default function FriendList({ onSelectFriendToChat }) {
  const [friends, setFriends] = useState([]);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [sentRequestIds, setSentRequestIds] = useState([]);
  const [actionLoadingId, setActionLoadingId] = useState(null);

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

      // Nếu lời mời ngược lại được tự động chấp nhận -> tải lại danh sách bạn bè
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
    <div style={{ padding: 16 }}>
      <h4 style={{ margin: "0 0 12px 0" }}>Tìm Người Dùng & Bạn Bè</h4>

      {/* Form tìm kiếm */}
      <form onSubmit={handleSearch} style={{ marginBottom: 16, display: "flex", gap: 6 }}>
        <input
          type="text"
          placeholder="Tìm theo username..."
          value={searchKeyword}
          onChange={(e) => setSearchKeyword(e.target.value)}
          style={{ flex: 1, padding: 8 }}
        />
        <button type="submit" disabled={searching} style={{ padding: "8px 14px", background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }}>
          {searching ? "..." : "Tìm"}
        </button>
      </form>

      {/* Kết quả tìm kiếm */}
      {searchResults.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <strong style={{ fontSize: 13, color: "#4f46e5" }}>Kết quả tìm kiếm:</strong>
          <ul style={{ listStyle: "none", padding: 0, marginTop: 6 }}>
            {searchResults.map((u) => {
              const isFriend = friends.some((f) => String(f._id) === String(u._id));
              const isSent = sentRequestIds.includes(u._id);
              const isBusy = actionLoadingId === u._id;

              return (
                <li
                  key={u._id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: 8,
                    borderBottom: "1px solid #f3f4f6",
                    background: "#f9fafb",
                    borderRadius: 4,
                    marginBottom: 4,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <strong>{u.username}</strong>
                    <span style={{ marginLeft: 8, fontSize: 12, color: u.isOnline ? "green" : "gray" }}>
                      {u.isOnline ? "● Online" : "○ Offline"}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    {isFriend ? (
                      <span style={{ fontSize: 11, color: "#15803d", alignSelf: "center", padding: "0 4px" }}>
                        Bạn bè
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={isSent || isBusy}
                        onClick={() => handleSendFriendRequest(u)}
                        style={{
                          padding: "4px 8px",
                          fontSize: 12,
                          background: isSent ? "#9ca3af" : "#2563eb",
                          color: "#fff",
                          border: "none",
                          cursor: isSent ? "default" : "pointer",
                        }}
                      >
                        {isBusy ? "..." : isSent ? "Đã gửi" : "Kết bạn"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectFriendToChat && onSelectFriendToChat(u._id)}
                      style={{ padding: "4px 10px", fontSize: 12, background: "#10b981", color: "#fff", border: "none", cursor: "pointer" }}
                    >
                      Nhắn tin
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Danh sách bạn bè hiện tại */}
      <strong style={{ fontSize: 13 }}>Danh sách bạn bè ({friends.length}):</strong>
      {friends.length === 0 ? (
        <p style={{ color: "#888", fontSize: 13, marginTop: 8 }}>Chưa có bạn bè nào. Hãy tìm kiếm người dùng ở trên để kết bạn và trò chuyện!</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, marginTop: 8 }}>
          {friends.map((f) => {
            const isBusy = actionLoadingId === f._id;
            return (
              <li
                key={f._id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: 8,
                  borderBottom: "1px solid #eee",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong>{f.username}</strong>
                  <span style={{ marginLeft: 8, fontSize: 12, color: f.isOnline ? "green" : "gray" }}>
                    {f.isOnline ? "● Online" : "○ Offline"}
                  </span>
                </div>
                <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={() => onSelectFriendToChat && onSelectFriendToChat(f._id)}
                    style={{ padding: "4px 10px", fontSize: 12, background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }}
                  >
                    Nhắn tin
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUnfriend(f)}
                    style={{ padding: "4px 8px", fontSize: 12, background: "#ef4444", color: "#fff", border: "none", cursor: "pointer" }}
                  >
                    {isBusy ? "..." : "Hủy kết bạn"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
