import { useEffect, useState } from "react";
import {
  Calendar,
  FileText,
  MessageSquare,
  Sparkles,
  User,
  X,
} from "lucide-react";
import api from "../../config/api";

export default function UserProfileModal({
  user,
  onClose,
  onStartChat,
}) {
  const userId = user?._id || user?.id;
  const [profile, setProfile] = useState(user || null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }

    setProfile(user);
    let active = true;
    setLoading(true);

    api
      .get(`/users/${userId}/profile`)
      .then((res) => {
        if (active && res.data) {
          setProfile((prev) => ({ ...prev, ...res.data }));
        }
      })
      .catch(() => {
        // Giữ thông tin sẵn có nếu chưa tải được từ API
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, user]);

  if (!user || !profile) return null;

  const formattedBirthday = profile.birthday
    ? new Date(profile.birthday).toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : null;

  const hobbies = Array.isArray(profile.hobbies) ? profile.hobbies : [];

  return (
    <div className="a-modal-backdrop" onClick={onClose}>
      <div
        className="a-modal"
        style={{ maxWidth: 420 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="a-modal-header">
          <h3 className="a-modal-title">
            <User size={18} color="var(--a-primary)" />
            Thông Tin Cá Nhân
          </h3>
          <button
            type="button"
            className="a-icon-btn"
            onClick={onClose}
            title="Đóng"
            aria-label="Đóng"
          >
            <X size={16} />
          </button>
        </div>

        <div className="a-modal-body a-scroll">
          <div className="a-profile-banner">
            <div className="a-avatar a-avatar-lg a-avatar-green">
              {profile.avatar ? (
                <img src={profile.avatar} alt={profile.username} />
              ) : (
                (profile.username || "U").charAt(0).toUpperCase()
              )}
              <span
                className={`a-status-dot ${profile.isOnline ? "online" : ""}`}
              />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="a-user-name" style={{ fontSize: 16 }}>
                {profile.username || "Người dùng"}
              </div>
              <div
                style={{
                  fontSize: 12.5,
                  color: profile.isOnline ? "#16a34a" : "var(--a-text-muted)",
                  marginTop: 3,
                }}
              >
                {profile.isOnline ? "Đang hoạt động" : "Ngoại tuyến"}
              </div>
            </div>
          </div>

          <div className="a-field">
            <label className="a-label">
              <FileText size={14} />
              Tiểu sử
            </label>
            <div className="user-profile-box">
              {profile.bio?.trim()
                ? profile.bio
                : loading
                ? "Đang tải..."
                : "Người dùng này chưa cập nhật tiểu sử."}
            </div>
          </div>

          {formattedBirthday && (
            <div className="a-field">
              <label className="a-label">
                <Calendar size={14} />
                Ngày sinh
              </label>
              <div className="user-profile-box">{formattedBirthday}</div>
            </div>
          )}

          <div className="a-field" style={{ marginBottom: 4 }}>
            <label className="a-label">
              <Sparkles size={14} />
              Sở thích
            </label>
            <div className="a-tags">
              {hobbies.length === 0 ? (
                <span style={{ fontSize: 12.5, color: "var(--a-text-muted)" }}>
                  Chưa cập nhật sở thích
                </span>
              ) : (
                hobbies.map((hobby) => (
                  <span key={hobby} className="a-tag">
                    {hobby}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="a-modal-footer">
          <button
            type="button"
            className="a-btn a-btn-secondary"
            onClick={onClose}
          >
            Đóng
          </button>
          {onStartChat && userId && (
            <button
              type="button"
              className="a-btn a-btn-primary"
              onClick={() => {
                onStartChat(userId);
                onClose();
              }}
            >
              <MessageSquare size={15} />
              Nhắn tin
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
