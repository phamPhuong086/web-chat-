/**
 * @file GroupSettingsModal.jsx
 * @description Modal quản lý nhóm (Đổi tên/ảnh/mô tả, phân quyền Phó nhóm, chuyển Trưởng nhóm, rời/giải tán nhóm)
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
  Shield,
  ShieldOff,
  ArrowRightLeft,
  LogOut,
  Trash2,
  Save,
  Info,
  Plus,
} from "lucide-react";
import api from "../../config/api";

export default function GroupSettingsModal({
  isOpen,
  onClose,
  room,
  currentUserId,
  onGroupUpdated,
  onGroupRemoved,
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [avatar, setAvatar] = useState("");
  const [members, setMembers] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // State tìm kiếm & thêm bạn bè vào nhóm (chỉ hiển thị bạn bè chưa ở trong nhóm)
  const [searchKeyword, setSearchKeyword] = useState("");
  const [friends, setFriends] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [memberActionId, setMemberActionId] = useState(null);
  const [dangerBusy, setDangerBusy] = useState(false);

  useEffect(() => {
    if (room && isOpen) {
      setName(room.name || "");
      setDescription(room.description || "");
      setAvatar(room.avatar || "");
      setMembers(room.members || []);
      setSearchKeyword("");

      let active = true;
      setLoadingFriends(true);
      api
        .get("/friends")
        .then((res) => {
          if (active) setFriends(Array.isArray(res.data) ? res.data : []);
        })
        .catch(() => {
          if (active) setFriends([]);
        })
        .finally(() => {
          if (active) setLoadingFriends(false);
        });
      return () => {
        active = false;
      };
    }
  }, [room, isOpen]);

  if (!isOpen || !room) return null;

  const creatorId = room.creator?._id || room.creator;
  const adminIdSet = new Set((room.admins || []).map((a) => String(a._id || a)));
  const isCreator = String(creatorId) === String(currentUserId);
  const isAdmin = adminIdSet.has(String(currentUserId));
  const canManage = isCreator || isAdmin;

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

      onGroupUpdated?.(res.data);
      alert("Cập nhật thông tin nhóm thành công!");
      onClose();
    } catch (err) {
      alert("Lỗi cập nhật nhóm: " + (err.response?.data?.message || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const memberIdSet = new Set(members.map((m) => String(m._id || m)));
  const availableFriends = friends.filter((f) => {
    if (memberIdSet.has(String(f._id))) return false;
    const q = searchKeyword.trim().toLowerCase();
    return !q || f.username?.toLowerCase().includes(q);
  });

  const handleAddMember = async (userToAdd) => {
    const nextMemberIds = [...members.map((m) => m._id || m), userToAdd._id];
    try {
      setMemberActionId(userToAdd._id);
      const res = await api.put(`/rooms/${room._id}`, {
        memberIds: nextMemberIds,
      });
      setMembers(res.data.members || [...members, userToAdd]);
      onGroupUpdated?.(res.data);
    } catch (err) {
      alert(
        "Lỗi khi thêm thành viên: " +
          (err.response?.data?.message || err.message)
      );
    } finally {
      setMemberActionId(null);
    }
  };

  const handleRemoveMember = async (memberIdToRemove) => {
    if (!window.confirm("Bạn có chắc chắn muốn xóa thành viên này khỏi nhóm?"))
      return;
    const remainingMembers = members.filter(
      (m) => String(m._id || m) !== String(memberIdToRemove)
    );
    try {
      setMemberActionId(memberIdToRemove);
      const res = await api.put(`/rooms/${room._id}`, {
        memberIds: remainingMembers.map((m) => m._id || m),
      });
      setMembers(res.data.members || remainingMembers);
      onGroupUpdated?.(res.data);
    } catch (err) {
      alert(
        "Lỗi khi xóa thành viên: " +
          (err.response?.data?.message || err.message)
      );
    } finally {
      setMemberActionId(null);
    }
  };

  const handleToggleAdmin = async (memberId, nextIsAdmin) => {
    try {
      setMemberActionId(memberId);
      const res = await api.post(`/rooms/${room._id}/admins`, {
        userId: memberId,
        isAdmin: nextIsAdmin,
      });
      onGroupUpdated?.(res.data);
    } catch (err) {
      alert(
        "Lỗi phân quyền Phó nhóm: " +
          (err.response?.data?.message || err.message)
      );
    } finally {
      setMemberActionId(null);
    }
  };

  const handleTransferOwner = async (memberId, memberUsername) => {
    if (
      !window.confirm(
        `Bạn có chắc muốn chuyển quyền Trưởng nhóm cho ${memberUsername}? Bạn sẽ trở thành thành viên thường.`
      )
    ) {
      return;
    }
    try {
      setMemberActionId(memberId);
      const res = await api.post(`/rooms/${room._id}/transfer-owner`, {
        newOwnerId: memberId,
      });
      onGroupUpdated?.(res.data);
    } catch (err) {
      alert(
        "Lỗi chuyển quyền Trưởng nhóm: " +
          (err.response?.data?.message || err.message)
      );
    } finally {
      setMemberActionId(null);
    }
  };

  const handleLeaveGroup = async () => {
    const confirmText = isCreator
      ? "Bạn là Trưởng nhóm. Khi rời đi, quyền Trưởng nhóm sẽ tự động chuyển cho Phó nhóm hoặc thành viên kế tiếp. Bạn vẫn muốn rời nhóm?"
      : "Bạn có chắc chắn muốn rời khỏi nhóm này?";
    if (!window.confirm(confirmText)) return;
    try {
      setDangerBusy(true);
      await api.post(`/rooms/${room._id}/leave`);
      onGroupRemoved?.();
      onClose();
    } catch (err) {
      alert("Lỗi khi rời nhóm: " + (err.response?.data?.message || err.message));
    } finally {
      setDangerBusy(false);
    }
  };

  const handleDissolveGroup = async () => {
    if (
      !window.confirm(
        `Giải tán nhóm "${room.name}" sẽ xóa toàn bộ tin nhắn và không thể hoàn tác. Bạn có chắc chắn?`
      )
    ) {
      return;
    }
    try {
      setDangerBusy(true);
      await api.delete(`/rooms/${room._id}`);
      onGroupRemoved?.();
      onClose();
    } catch (err) {
      alert(
        "Lỗi khi giải tán nhóm: " + (err.response?.data?.message || err.message)
      );
    } finally {
      setDangerBusy(false);
    }
  };

  return (
    <div className="a-modal-backdrop" onClick={onClose}>
      <div
        className="a-modal"
        style={{ maxWidth: 520 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="a-modal-header">
          <h3 className="a-modal-title">
            <Settings size={18} color="var(--a-primary)" />
            Cài Đặt Nhóm
          </h3>
          <button
            type="button"
            className="a-icon-btn"
            onClick={onClose}
            title="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        <div className="a-modal-body a-scroll">
          {!canManage && (
            <div className="a-alert a-alert-warning">
              <Info size={16} style={{ flexShrink: 0 }} />
              <span>
                Bạn là thành viên (chỉ Trưởng nhóm hoặc Phó nhóm mới có quyền
                chỉnh sửa thông tin và quản lý thành viên).
              </span>
            </div>
          )}

          <form id="a-group-settings-form" onSubmit={handleUpdate}>
            <div className="a-profile-banner">
              <div className="a-avatar a-avatar-lg">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={name}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <Users size={24} />
                )}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="a-user-name" style={{ fontSize: 15 }}>
                  {name || room.name}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--a-text-muted)",
                    marginTop: 2,
                  }}
                >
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
                disabled={!canManage}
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
                disabled={!canManage}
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
                disabled={!canManage}
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Thêm bạn bè mới (Trưởng nhóm & Phó nhóm — chỉ hiển thị bạn bè) */}
            {canManage && (
              <div className="a-field">
                <label className="a-label">
                  <UserPlus size={14} />
                  Thêm bạn bè vào nhóm
                </label>
                <div className="a-input-wrap">
                  <span className="a-input-icon">
                    <Search size={15} />
                  </span>
                  <input
                    type="text"
                    className="a-input has-icon"
                    placeholder="Lọc trong danh sách bạn bè..."
                    value={searchKeyword}
                    onChange={(e) => setSearchKeyword(e.target.value)}
                  />
                </div>

                {loadingFriends ? (
                  <div style={{ fontSize: 12, color: "var(--a-text-muted)", padding: "8px 4px" }}>
                    Đang tải danh sách bạn bè...
                  </div>
                ) : availableFriends.length > 0 ? (
                  <ul className="a-member-list a-scroll">
                    {availableFriends.map((u) => (
                      <li key={u._id} className="a-member-item">
                        <div className="a-card-left">
                          <div className="a-avatar a-avatar-sm a-avatar-green">
                            {u.avatar ? (
                              <img src={u.avatar} alt={u.username} />
                            ) : (
                              u.username?.charAt(0).toUpperCase()
                            )}
                          </div>
                          <span style={{ fontSize: 13.5, fontWeight: 500 }}>
                            {u.username}
                          </span>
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
                ) : (
                  <div style={{ fontSize: 12, color: "var(--a-text-muted)", padding: "8px 4px" }}>
                    {searchKeyword.trim()
                      ? "Không có bạn bè nào khớp từ khóa."
                      : "Tất cả bạn bè của bạn đã có trong nhóm (hoặc chưa có bạn bè mới)."}
                  </div>
                )}
              </div>
            )}

            <div className="a-field">
              <label className="a-label">
                <Users size={14} />
                Thành viên nhóm ({members.length})
              </label>
              <ul className="a-member-list a-scroll" style={{ maxHeight: 210 }}>
                {members.map((m) => {
                  const memberId = m._id || m;
                  const memberUsername = m.username || memberId;
                  const isMemberCreator =
                    String(memberId) === String(creatorId);
                  const isMemberAdmin = adminIdSet.has(String(memberId));
                  const isSelf = String(memberId) === String(currentUserId);
                  const canKick =
                    !isMemberCreator &&
                    !isSelf &&
                    (isCreator || (isAdmin && !isMemberAdmin));

                  return (
                    <li key={memberId} className="a-member-item">
                      <div className="a-card-left" style={{ minWidth: 0 }}>
                        <div className="a-avatar a-avatar-sm">
                          {m.avatar ? (
                            <img src={m.avatar} alt={memberUsername} />
                          ) : (
                            String(memberUsername).charAt(0).toUpperCase()
                          )}
                        </div>
                        <span
                          style={{
                            fontSize: 13.5,
                            fontWeight: 500,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {memberUsername}
                        </span>
                        {isMemberCreator && (
                          <span className="a-badge a-badge-primary">
                            <Crown size={11} />
                            Trưởng nhóm
                          </span>
                        )}
                        {!isMemberCreator && isMemberAdmin && (
                          <span className="a-badge a-badge-success">
                            <Shield size={11} />
                            Phó nhóm
                          </span>
                        )}
                      </div>

                      <div className="a-card-actions">
                        {isCreator && !isMemberCreator && (
                          <>
                            <button
                              type="button"
                              disabled={memberActionId === memberId}
                              className="a-icon-btn"
                              title={
                                isMemberAdmin
                                  ? "Gỡ quyền Phó nhóm"
                                  : "Bổ nhiệm làm Phó nhóm"
                              }
                              onClick={() =>
                                handleToggleAdmin(memberId, !isMemberAdmin)
                              }
                            >
                              {isMemberAdmin ? (
                                <ShieldOff size={14} />
                              ) : (
                                <Shield size={14} />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={memberActionId === memberId}
                              className="a-icon-btn"
                              title="Chuyển quyền Trưởng nhóm"
                              onClick={() =>
                                handleTransferOwner(memberId, memberUsername)
                              }
                            >
                              <ArrowRightLeft size={14} />
                            </button>
                          </>
                        )}

                        {canKick && (
                          <button
                            type="button"
                            disabled={memberActionId === memberId}
                            className="a-icon-btn danger"
                            onClick={() => handleRemoveMember(memberId)}
                            title="Xóa khỏi nhóm"
                          >
                            <UserMinus size={14} />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Vùng hành động nguy hiểm: Rời nhóm / Giải tán nhóm */}
            <div className="group-danger-zone">
              <button
                type="button"
                disabled={dangerBusy}
                className="a-btn a-btn-danger-soft a-btn-sm"
                onClick={handleLeaveGroup}
              >
                <LogOut size={14} />
                Rời khỏi nhóm
              </button>
              {isCreator && (
                <button
                  type="button"
                  disabled={dangerBusy}
                  className="a-btn a-btn-danger-soft a-btn-sm"
                  onClick={handleDissolveGroup}
                >
                  <Trash2 size={14} />
                  Giải tán nhóm
                </button>
              )}
            </div>
          </form>
        </div>

        <div className="a-modal-footer">
          <button
            type="button"
            className="a-btn a-btn-secondary"
            onClick={onClose}
          >
            Đóng
          </button>
          {canManage && (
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
