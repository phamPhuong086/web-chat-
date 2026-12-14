/**
 * @file GroupSettingsModal.jsx
 * @description Modal quản lý nhóm (Đổi tên, ảnh, mô tả nhóm; Thêm hoặc xóa thành viên)
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import {
  Settings,
  X,
  Image as ImageIcon,
  FileText,
  Users,
  UserPlus,
  UserMinus,
  Search,
  Crown,
  Save,
  Info,
  Plus,
} from "lucide-react";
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
    <div className="a-modal-backdrop" onClick={onClose}>
      <div className="a-modal" onClick={(e) => e.stopPropagation()}>
        <div className="a-modal-header">
          <h3 className="a-modal-title">
            <Settings size={18} color="#4f46e5" />
            Cài Đặt Nhóm
          </h3>
          <button type="button" className="a-icon-btn" onClick={onClose} title="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="a-modal-body a-scroll">
          {!isCreator && (
            <div className="a-alert a-alert-warning">
              <Info size={16} style={{ flexShrink: 0 }} />
              <span>Bạn là thành viên (chỉ Trưởng nhóm mới có quyền chỉnh sửa nhóm hoặc quản lý thành viên).</span>
            </div>
          )}

          <form id="a-group-settings-form" onSubmit={handleUpdate}>
            <div className="a-profile-banner">
              <div className="a-avatar a-avatar-lg">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />
                ) : (
                  <Users size={24} />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="a-user-name" style={{ fontSize: 15 }}>{name || room.name}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                  {members.length} thành viên
                </div>
              </div>
            </div>

            <div className="a-field">
              <label className="a-label">
                <Users size={14} />
                Tên nhóm
              </label>
              <input
                type="text"
                className="a-input"
                disabled={!isCreator}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="a-field">
              <label className="a-label">
                <ImageIcon size={14} />
                Ảnh đại diện nhóm (URL ảnh)
              </label>
              <input
                type="text"
                className="a-input"
                disabled={!isCreator}
                placeholder="https://example.com/group-avatar.png"
                value={avatar}
                onChange={(e) => setAvatar(e.target.value)}
              />
            </div>

            <div className="a-field">
              <label className="a-label">
                <FileText size={14} />
                Mô tả nhóm
              </label>
              <textarea
                className="a-textarea"
                disabled={!isCreator}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Thêm thành viên mới (chỉ trưởng nhóm) */}
            {isCreator && (
              <div className="a-field">
                <label className="a-label">
                  <UserPlus size={14} />
                  Thêm thành viên mới
                </label>
                <div style={{ display: "flex", gap: 6 }}>
                  <div className="a-input-wrap">
                    <span className="a-input-icon">
                      <Search size={15} />
                    </span>
                    <input
                      type="text"
                      className="a-input has-icon"
                      placeholder="Tìm username để thêm vào nhóm..."
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSearchUsers();
                        }
                      }}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={searching}
                    className="a-btn a-btn-secondary"
                    onClick={handleSearchUsers}
                  >
                    <Search size={14} />
                    {searching ? "..." : "Tìm"}
                  </button>
                </div>

                {searchResults.length > 0 && (
                  <ul className="a-member-list a-scroll">
                    {searchResults.map((u) => (
                      <li key={u._id} className="a-member-item">
                        <div className="a-card-left">
                          <div className="a-avatar a-avatar-sm a-avatar-green">
                            {u.avatar ? (
                              <img src={u.avatar} alt={u.username} />
                            ) : (
                              u.username?.charAt(0).toUpperCase()
                            )}
                          </div>
                          <span style={{ fontSize: 13.5, fontWeight: 500 }}>{u.username}</span>
                        </div>
                        <button
                          type="button"
                          disabled={memberActionId === u._id}
                          className="a-btn a-btn-success a-btn-sm"
                          onClick={() => handleAddMember(u)}
                        >
                          <Plus size={13} />
                          {memberActionId === u._id ? "..." : "Thêm"}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="a-field" style={{ marginBottom: 0 }}>
              <label className="a-label">
                <Users size={14} />
                Thành viên nhóm ({members.length})
              </label>
              <ul className="a-member-list a-scroll">
                {members.map((m) => {
                  const memberId = m._id || m;
                  const memberUsername = m.username || memberId;
                  const isMemberCreator = String(memberId) === String(creatorId);

                  return (
                    <li key={memberId} className="a-member-item">
                      <div className="a-card-left">
                        <div className="a-avatar a-avatar-sm">
                          {m.avatar ? (
                            <img src={m.avatar} alt={memberUsername} />
                          ) : (
                            String(memberUsername).charAt(0).toUpperCase()
                          )}
                        </div>
                        <span style={{ fontSize: 13.5, fontWeight: 500 }}>{memberUsername}</span>
                        {isMemberCreator && (
                          <span className="a-badge a-badge-primary">
                            <Crown size={11} />
                            Trưởng nhóm
                          </span>
                        )}
                      </div>

                      {isCreator && !isMemberCreator && (
                        <button
                          type="button"
                          disabled={memberActionId === memberId}
                          className="a-btn a-btn-danger-soft a-btn-sm"
                          onClick={() => handleRemoveMember(memberId)}
                          title="Xóa khỏi nhóm"
                        >
                          <UserMinus size={13} />
                          {memberActionId === memberId ? "..." : "Xóa"}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </form>
        </div>

        <div className="a-modal-footer">
          <button type="button" className="a-btn a-btn-secondary" onClick={onClose}>
            Đóng
          </button>
          {isCreator && (
            <button
              type="submit"
              form="a-group-settings-form"
              disabled={submitting}
              className="a-btn a-btn-primary"
            >
              <Save size={15} />
              {submitting ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
