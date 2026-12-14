/**
 * @file ProfileModal.jsx
 * @description Modal xem và cập nhật hồ sơ cá nhân (Avatar, ngày sinh, sở thích, tiểu sử) và đổi mật khẩu
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import {
  User,
  KeyRound,
  X,
  Image as ImageIcon,
  FileText,
  Calendar,
  Sparkles,
  Plus,
  Save,
  Lock,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import api from "../../config/api";
import { useAuth } from "../../context/AuthContext";

export default function ProfileModal({ isOpen, onClose }) {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [profile, setProfile] = useState({ bio: "", hobbies: [], birthday: "", avatar: "" });
  const [hobbyInput, setHobbyInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  // State đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  useEffect(() => {
    if (isOpen) {
      setActiveTab("profile");
      setHobbyInput("");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setPasswordError("");
      setPasswordSuccess("");

      setFetching(true);
      api
        .get("/users/profile")
        .then((res) => {
          if (res.data) {
            setProfile({
              bio: res.data.bio || "",
              hobbies: Array.isArray(res.data.hobbies) ? res.data.hobbies : [],
              birthday: res.data.birthday ? res.data.birthday.substring(0, 10) : "",
              avatar: res.data.avatar || "",
            });
          }
        })
        .catch((err) => console.error("Lỗi lấy thông tin profile:", err))
        .finally(() => setFetching(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddHobby = () => {
    const trimmed = hobbyInput.trim();
    if (!trimmed) return;
    if (profile.hobbies.some((h) => h.toLowerCase() === trimmed.toLowerCase())) {
      setHobbyInput("");
      return;
    }
    setProfile((prev) => ({ ...prev, hobbies: [...prev.hobbies, trimmed] }));
    setHobbyInput("");
  };

  const handleRemoveHobby = (hobbyToRemove) => {
    setProfile((prev) => ({
      ...prev,
      hobbies: prev.hobbies.filter((h) => h !== hobbyToRemove),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put("/users/profile", profile);
      updateUser({ avatar: profile.avatar });
      alert("Cập nhật hồ sơ cá nhân thành công!");
      onClose();
    } catch (err) {
      alert("Lỗi cập nhật hồ sơ: " + (err.response?.data?.message || err.message));
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setPasswordSuccess("");

    if (!currentPassword || !newPassword || !confirmNewPassword) {
      setPasswordError("Vui lòng nhập đầy đủ các trường mật khẩu.");
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setPasswordError("Xác nhận mật khẩu mới không khớp.");
      return;
    }

    setPasswordLoading(true);
    try {
      const res = await api.put("/users/password", {
        currentPassword,
        newPassword,
      });
      setPasswordSuccess(res.data?.message || "Đổi mật khẩu thành công!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
    } catch (err) {
      setPasswordError(err.response?.data?.message || "Đổi mật khẩu thất bại");
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="a-modal-backdrop" onClick={onClose}>
      <div className="a-modal" onClick={(e) => e.stopPropagation()}>
        <div className="a-modal-header">
          <h3 className="a-modal-title">
            <User size={18} color="#4f46e5" />
            Hồ Sơ Cá Nhân
          </h3>
          <button type="button" className="a-icon-btn" onClick={onClose} title="Đóng">
            <X size={16} />
          </button>
        </div>

        <div className="a-modal-body a-scroll">
          {/* Tabs chuyển giữa Thông tin và Đổi mật khẩu */}
          <div className="a-segmented">
            <button
              type="button"
              className={`a-segmented-btn ${activeTab === "profile" ? "active" : ""}`}
              onClick={() => setActiveTab("profile")}
            >
              <User size={14} />
              Thông tin cá nhân
            </button>
            <button
              type="button"
              className={`a-segmented-btn ${activeTab === "password" ? "active" : ""}`}
              onClick={() => {
                setActiveTab("password");
                setPasswordError("");
                setPasswordSuccess("");
              }}
            >
              <KeyRound size={14} />
              Đổi mật khẩu
            </button>
          </div>

          {activeTab === "profile" ? (
            fetching ? (
              <div className="a-empty">Đang tải thông tin...</div>
            ) : (
              <form id="a-profile-form" onSubmit={handleSave}>
                <div className="a-profile-banner">
                  <div className="a-avatar a-avatar-lg">
                    {profile.avatar ? (
                      <img
                        src={profile.avatar}
                        alt="Avatar"
                        onError={(e) => { e.currentTarget.style.display = "none"; }}
                      />
                    ) : (
                      (user?.username || "U").charAt(0).toUpperCase()
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="a-user-name" style={{ fontSize: 15 }}>{user?.username}</div>
                    <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                      Cập nhật ảnh đại diện và thông tin giới thiệu của bạn
                    </div>
                  </div>
                </div>

                <div className="a-field">
                  <label className="a-label">
                    <ImageIcon size={14} />
                    Ảnh đại diện (URL ảnh)
                  </label>
                  <input
                    type="text"
                    className="a-input"
                    placeholder="https://example.com/avatar.png"
                    value={profile.avatar}
                    onChange={(e) => setProfile({ ...profile, avatar: e.target.value })}
                  />
                </div>

                <div className="a-field">
                  <label className="a-label">
                    <FileText size={14} />
                    Tiểu sử (Bio)
                  </label>
                  <textarea
                    rows={3}
                    className="a-textarea"
                    placeholder="Giới thiệu đôi nét về bản thân..."
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  />
                </div>

                <div className="a-field">
                  <label className="a-label">
                    <Calendar size={14} />
                    Ngày sinh
                  </label>
                  <input
                    type="date"
                    className="a-input"
                    value={profile.birthday}
                    onChange={(e) => setProfile({ ...profile, birthday: e.target.value })}
                  />
                </div>

                <div className="a-field" style={{ marginBottom: 4 }}>
                  <label className="a-label">
                    <Sparkles size={14} />
                    Sở thích
                  </label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      type="text"
                      className="a-input"
                      placeholder="VD: Đọc sách, Chơi game, Du lịch..."
                      value={hobbyInput}
                      onChange={(e) => setHobbyInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddHobby();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="a-btn a-btn-secondary"
                      onClick={handleAddHobby}
                    >
                      <Plus size={15} />
                      Thêm
                    </button>
                  </div>
                  <div className="a-tags">
                    {profile.hobbies.length === 0 ? (
                      <span style={{ fontSize: 12, color: "#94a3b8" }}>Chưa có sở thích nào</span>
                    ) : (
                      profile.hobbies.map((hobby) => (
                        <span key={hobby} className="a-tag">
                          {hobby}
                          <button
                            type="button"
                            className="a-tag-remove"
                            onClick={() => handleRemoveHobby(hobby)}
                            title="Xóa sở thích"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))
                    )}
                  </div>
                </div>
              </form>
            )
          ) : (
            <form id="a-password-form" onSubmit={handleChangePassword}>
              {passwordError && (
                <div className="a-alert a-alert-error">
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{passwordError}</span>
                </div>
              )}
              {passwordSuccess && (
                <div className="a-alert a-alert-success">
                  <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              <div className="a-field">
                <label className="a-label">
                  <Lock size={14} />
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  className="a-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="a-field">
                <label className="a-label">
                  <KeyRound size={14} />
                  Mật khẩu mới (tối thiểu 6 ký tự)
                </label>
                <input
                  type="password"
                  className="a-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="a-field" style={{ marginBottom: 4 }}>
                <label className="a-label">
                  <ShieldCheck size={14} />
                  Xác nhận mật khẩu mới
                </label>
                <input
                  type="password"
                  className="a-input"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  required
                />
              </div>
            </form>
          )}
        </div>

        <div className="a-modal-footer">
          <button type="button" className="a-btn a-btn-secondary" onClick={onClose}>
            Đóng
          </button>
          {activeTab === "profile" ? (
            <button
              type="submit"
              form="a-profile-form"
              disabled={loading || fetching}
              className="a-btn a-btn-primary"
            >
              <Save size={15} />
              {loading ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          ) : (
            <button
              type="submit"
              form="a-password-form"
              disabled={passwordLoading}
              className="a-btn a-btn-primary"
            >
              <KeyRound size={15} />
              {passwordLoading ? "Đang cập nhật..." : "Đổi mật khẩu"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
