/**
 * @file CreateGroupModal.jsx
 * @description Modal tạo nhóm chat mới (chỉ cho phép chọn thành viên từ danh sách bạn bè)
 * @assigned_to Thành viên A
 */

import { useState, useEffect, useMemo } from "react";
import { Users, X, Search, Plus, Check } from "lucide-react";
import api from "../../config/api";

export default function CreateGroupModal({ isOpen, onClose, onGroupCreated }) {
  const [groupName, setGroupName] = useState("");
  const [searchUser, setSearchUser] = useState("");
  const [friends, setFriends] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setGroupName("");
    setSearchUser("");
    setSelectedMembers([]);

    let active = true;
    setLoadingFriends(true);
    api
      .get("/friends")
      .then((res) => {
        if (active) setFriends(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        console.error("Lỗi tải danh sách bạn bè:", err);
        if (active) setFriends([]);
      })
      .finally(() => {
        if (active) setLoadingFriends(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen]);

  const filteredFriends = useMemo(() => {
    const q = searchUser.trim().toLowerCase();
    if (!q) return friends;
    return friends.filter((f) => f.username?.toLowerCase().includes(q));
  }, [friends, searchUser]);

  if (!isOpen) return null;

  const toggleSelectMember = (user) => {
    if (selectedMembers.some((m) => m._id === user._id)) {
      setSelectedMembers(selectedMembers.filter((m) => m._id !== user._id));
    } else {
      setSelectedMembers([...selectedMembers, user]);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!groupName.trim()) {
      alert("Vui lòng nhập tên nhóm");
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post("/rooms", {
        isGroup: true,
        name: groupName.trim(),
        memberIds: selectedMembers.map((m) => m._id),
      });

      if (onGroupCreated) {
        onGroupCreated(res.data);
      }
      onClose();
    } catch (err) {
      alert(err.response?.data?.message || "Lỗi khi tạo nhóm chat");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="a-modal-backdrop" onClick={onClose}>
      <div className="a-modal" onClick={(e) => e.stopPropagation()}>
        <div className="a-modal-header">
          <h3 className="a-modal-title">
            <Users size={18} color="var(--a-primary)" />
            Tạo Nhóm Chat Mới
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
          <form id="a-create-group-form" onSubmit={handleCreateGroup}>
            <div className="a-field">
              <label className="a-label">Tên nhóm chat *</label>
              <input
                type="text"
                className="a-input"
                placeholder="Ví dụ: Nhóm học tập, Dự án Web..."
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
              />
            </div>

            <div className="a-field">
              <label className="a-label">
                Bạn bè đã chọn ({selectedMembers.length})
              </label>
              <div className="a-tags" style={{ minHeight: 28 }}>
                {selectedMembers.length === 0 ? (
                  <span style={{ fontSize: 12, color: "var(--a-text-muted)" }}>
                    Chưa chọn bạn bè nào
                  </span>
                ) : (
                  selectedMembers.map((m) => (
                    <span key={m._id} className="a-tag">
                      {m.username}
                      <button
                        type="button"
                        className="a-tag-remove"
                        onClick={() => toggleSelectMember(m)}
                        title="Bỏ chọn"
                      >
                        <X size={13} />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="a-field" style={{ marginBottom: 0 }}>
              <label className="a-label">
                Chọn bạn bè thêm vào nhóm
              </label>
              <div className="a-input-wrap">
                <span className="a-input-icon">
                  <Search size={15} />
                </span>
                <input
                  type="text"
                  className="a-input has-icon"
                  placeholder="Lọc trong danh sách bạn bè..."
                  value={searchUser}
                  onChange={(e) => setSearchUser(e.target.value)}
                />
              </div>

              <ul className="a-member-list a-scroll" style={{ marginTop: 10 }}>
                {loadingFriends ? (
                  <li
                    style={{
                      fontSize: 12.5,
                      color: "var(--a-text-muted)",
                      textAlign: "center",
                      padding: 14,
                    }}
                  >
                    Đang tải danh sách bạn bè...
                  </li>
                ) : friends.length === 0 ? (
                  <li
                    style={{
                      fontSize: 12.5,
                      color: "var(--a-text-muted)",
                      textAlign: "center",
                      padding: 14,
                    }}
                  >
                    Bạn chưa có bạn bè nào. Hãy kết bạn trước để thêm vào nhóm!
                  </li>
                ) : filteredFriends.length === 0 ? (
                  <li
                    style={{
                      fontSize: 12.5,
                      color: "var(--a-text-muted)",
                      textAlign: "center",
                      padding: 14,
                    }}
                  >
                    Không tìm thấy bạn bè nào khớp "{searchUser}"
                  </li>
                ) : (
                  filteredFriends.map((u) => {
                    const isChecked = selectedMembers.some(
                      (m) => m._id === u._id
                    );
                    return (
                      <li
                        key={u._id}
                        className="a-member-item"
                        onClick={() => toggleSelectMember(u)}
                        style={{
                          cursor: "pointer",
                          background: isChecked
                            ? "var(--a-primary-soft)"
                            : "var(--a-surface-elevated)",
                          border: isChecked
                            ? "1px solid var(--a-primary-border)"
                            : "1px solid transparent",
                        }}
                      >
                        <div className="a-card-left">
                          <div className="a-avatar a-avatar-sm a-avatar-green">
                            {u.avatar ? (
                              <img src={u.avatar} alt={u.username} />
                            ) : (
                              u.username?.charAt(0).toUpperCase()
                            )}
                            <span
                              className={`a-status-dot ${
                                u.isOnline ? "online" : ""
                              }`}
                            />
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div
                              style={{ fontSize: 13.5, fontWeight: 500 }}
                            >
                              {u.username}
                            </div>
                            {u.bio?.trim() && (
                              <div className="a-user-bio-snippet">{u.bio}</div>
                            )}
                          </div>
                        </div>
                        <span
                          className={`a-badge ${
                            isChecked ? "a-badge-primary" : ""
                          }`}
                          style={
                            !isChecked
                              ? { color: "var(--a-text-muted)" }
                              : undefined
                          }
                        >
                          {isChecked ? <Check size={14} /> : <Plus size={14} />}
                        </span>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>
          </form>
        </div>

        <div className="a-modal-footer">
          <button
            type="button"
            className="a-btn a-btn-secondary"
            onClick={onClose}
          >
            Hủy
          </button>
          <button
            type="submit"
            form="a-create-group-form"
            disabled={submitting}
            className="a-btn a-btn-primary"
          >
            <Plus size={15} />
            {submitting ? "Đang tạo..." : "Tạo nhóm"}
          </button>
        </div>
      </div>
    </div>
  );
}
