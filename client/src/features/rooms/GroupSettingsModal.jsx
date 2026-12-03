/**
 * @file GroupSettingsModal.jsx
 * @description Modal quản lý nhóm (Đổi tên, ảnh, mô tả nhóm; Thêm hoặc xóa thành viên)
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import api from "../../config/api";

export default function GroupSettingsModal({ isOpen, onClose, room, currentUserId, onGroupUpdated }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState("");
  const [members, setMembers] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // State tìm kiếm & thêm thành viên mới
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [memberActionId, setMemberActionId] = useState(null);

  useEffect(() => {
    if (room && isOpen) {
      setName(room.name || "");
      setDescription(room.description || "");
      setAvatar(room.avatar || "");
      setMembers(room.members || []);
      setSearchKeyword("");
      setSearchResults([]);
    }
  }, [room, isOpen]);

  if (!isOpen || !room) return null;

  const creatorId = room.creator?._id || room.creator;
  const isCreator = String(creatorId) === String(currentUserId);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      alert("Tên nhóm không được để trống");
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.put(`/rooms/${room._id}`, {
        name: name.trim(),
        description: description.trim(),
        avatar: avatar.trim(),
        memberIds: members.map((m) => m._id || m),
      });

      if (onGroupUpdated) {
        onGroupUpdated(res.data);
      }
      alert("Cập nhật thông tin nhóm thành công!");
      onClose();
    } catch (err) {
      alert("Lỗi cập nhật nhóm: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSearchUsers = async () => {
    if (!searchKeyword.trim()) return;
    try {
      setSearching(true);
      const res = await api.get(`/users/search?keyword=${encodeURIComponent(searchKeyword.trim())}`);
      const memberIdSet = new Set(members.map((m) => String(m._id || m)));
      const filtered = (res.data || []).filter((u) => !memberIdSet.has(String(u._id)));
      setSearchResults(filtered);
    } catch (err) {
      console.error("Lỗi tìm kiếm người dùng để thêm vào nhóm:", err);
    } finally {
      setSearching(false);
    }
  };

  const handleAddMember = async (userToAdd) => {
    const nextMemberIds = [...members.map((m) => m._id || m), userToAdd._id];
    try {
      setMemberActionId(userToAdd._id);
      const res = await api.put(`/rooms/${room._id}`, {
        memberIds: nextMemberIds,
      });
      setMembers(res.data.members || [...members, userToAdd]);
      setSearchResults((prev) => prev.filter((u) => String(u._id) !== String(userToAdd._id)));
      if (onGroupUpdated) {
        onGroupUpdated(res.data);
      }
    } catch (err) {
      alert("Lỗi khi thêm thành viên: " + (err.response?.data?.message || err.message));
    } finally {
      setMemberActionId(null);
    }
  };

  const handleRemoveMember = async (memberIdToRemove) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa thành viên này khỏi nhóm?")) return;
    const remainingMembers = members.filter((m) => String(m._id || m) !== String(memberIdToRemove));
    try {
      setMemberActionId(memberIdToRemove);
      const res = await api.put(`/rooms/${room._id}`, {
        memberIds: remainingMembers.map((m) => m._id || m),
      });
      setMembers(res.data.members || remainingMembers);
      if (onGroupUpdated) {
        onGroupUpdated(res.data);
      }
    } catch (err) {
      alert("Lỗi khi xóa thành viên: " + (err.response?.data?.message || err.message));
    } finally {
      setMemberActionId(null);
    }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 460, maxHeight: "90vh", overflowY: "auto" }}>
        <h3 style={{ margin: "0 0 12px 0", fontSize: 18 }}>Cài Đặt Nhóm: {room.name}</h3>
        {!isCreator && (
          <p style={{ color: "#d97706", fontSize: 13, background: "#fef3c7", padding: 8, borderRadius: 4, margin: "0 0 12px 0" }}>
            Bạn là thành viên (chỉ Trưởng nhóm mới có quyền đổi thông tin, thêm hoặc xóa thành viên).
          </p>
        )}
        <form onSubmit={handleUpdate}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Tên nhóm:</label>
            <input
              type="text"
              disabled={!isCreator}
              value={name}
              onChange={(e) => setName(e.target.value)}
              style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
              required
            />
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Ảnh đại diện nhóm (URL ảnh):</label>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
              {avatar && (
                <img
                  src={avatar}
                  alt="Group avatar preview"
                  style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", border: "1px solid #e5e7eb", flexShrink: 0 }}
                  onError={(e) => { e.currentTarget.style.display = "none"; }}
                />
              )}
              <input
                type="text"
                disabled={!isCreator}
                placeholder="https://example.com/group-avatar.png"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
                style={{ width: "100%", padding: 8, boxSizing: "border-box" }}
              />
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Mô tả nhóm:</label>
            <textarea
              disabled={!isCreator}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
            />
          </div>

          {/* Thêm thành viên mới (chỉ trưởng nhóm) */}
          {isCreator && (
            <div style={{ marginBottom: 14 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Thêm thành viên mới:</label>
              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                <input
                  type="text"
                  placeholder="Tìm username để thêm vào nhóm..."
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleSearchUsers();
                    }
                  }}
                  style={{ flex: 1, padding: 8, boxSizing: "border-box" }}
                />
                <button
                  type="button"
                  disabled={searching}
                  onClick={handleSearchUsers}
                  style={{ padding: "8px 12px", background: "#f3f4f6", border: "1px solid #d1d5db", cursor: "pointer" }}
                >
                  {searching ? "..." : "Tìm"}
                </button>
              </div>
              {searchResults.length > 0 && (
                <ul style={{ listStyle: "none", padding: 0, marginTop: 6, maxHeight: 120, overflowY: "auto", border: "1px solid #e5e7eb", borderRadius: 4 }}>
                  {searchResults.map((u) => (
                    <li
                      key={u._id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "6px 10px",
                        borderBottom: "1px solid #f3f4f6",
                      }}
                    >
                      <span style={{ fontSize: 13 }}>{u.username}</span>
                      <button
                        type="button"
                        disabled={memberActionId === u._id}
                        onClick={() => handleAddMember(u)}
                        style={{ padding: "3px 10px", fontSize: 12, background: "#10b981", color: "#fff", border: "none", cursor: "pointer" }}
                      >
                        {memberActionId === u._id ? "..." : "+ Thêm"}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div style={{ marginBottom: 16 }}>
            <label style={{ fontSize: 13, fontWeight: 600 }}>Thành viên nhóm ({members.length}):</label>
            <ul style={{ listStyle: "none", padding: 0, marginTop: 6, maxHeight: 150, overflowY: "auto", border: "1px solid #e5e7eb", borderRadius: 4 }}>
              {members.map((m) => {
                const memberId = m._id || m;
                const memberUsername = m.username || memberId;
                const isMemberCreator = String(memberId) === String(creatorId);

                return (
                  <li
                    key={memberId}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "6px 10px",
                      borderBottom: "1px solid #f3f4f6",
                    }}
                  >
                    <span>
                      {memberUsername} {isMemberCreator && <em style={{ fontSize: 11, color: "#4f46e5" }}>(Trưởng nhóm)</em>}
                    </span>
                    {isCreator && !isMemberCreator && (
                      <button
                        type="button"
                        disabled={memberActionId === memberId}
                        onClick={() => handleRemoveMember(memberId)}
                        style={{ color: "#ef4444", fontSize: 12, border: "none", background: "none", cursor: "pointer" }}
                      >
                        {memberActionId === memberId ? "..." : "Xóa khỏi nhóm"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
            <button type="button" onClick={onClose} style={{ padding: "8px 16px", cursor: "pointer" }}>
              Đóng
            </button>
            {isCreator && (
              <button
                type="submit"
                disabled={submitting}
                style={{ padding: "8px 16px", background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }}
              >
                {submitting ? "Đang lưu..." : "Lưu thay đổi"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
