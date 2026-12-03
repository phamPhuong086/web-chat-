/**
 * @file ProfileModal.jsx
 * @description Modal xem và cập nhật hồ sơ cá nhân (Avatar, ngày sinh, sở thích, tiểu sử) và đổi mật khẩu
 * @assigned_to Thành viên A
 */

import { useState, useEffect } from "react";
import api from "../../config/api";
import { useAuth } from "../../context/AuthContext";

export default function ProfileModal({ isOpen, onClose }) {
  const { updateUser } = useAuth();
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
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: "#fff", padding: 24, borderRadius: 8, width: 420, maxHeight: "90vh", overflowY: "auto" }}>
        <h3 style={{ margin: "0 0 12px 0", fontSize: 18 }}>Hồ Sơ Cá Nhân</h3>

        {/* Tabs chuyển giữa Thông tin và Đổi mật khẩu */}
        <div style={{ display: "flex", gap: 8, marginBottom: 16, borderBottom: "1px solid #e5e7eb", paddingBottom: 8 }}>
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            style={{
              padding: "6px 12px",
              fontSize: 13,
              cursor: "pointer",
              border: "none",
              borderRadius: 4,
              background: activeTab === "profile" ? "#4f46e5" : "#f3f4f6",
              color: activeTab === "profile" ? "#fff" : "#374151",
              fontWeight: 600,
            }}
          >
            Thông tin cá nhân
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("password");
              setPasswordError("");
              setPasswordSuccess("");
            }}
            style={{
              padding: "6px 12px",
              fontSize: 13,
              cursor: "pointer",
              border: "none",
              borderRadius: 4,
              background: activeTab === "password" ? "#4f46e5" : "#f3f4f6",
              color: activeTab === "password" ? "#fff" : "#374151",
              fontWeight: 600,
            }}
          >
            Đổi mật khẩu
          </button>
        </div>

        {activeTab === "profile" ? (
          fetching ? (
            <p style={{ textAlign: "center", color: "#888" }}>Đang tải thông tin...</p>
          ) : (
            <form onSubmit={handleSave}>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Ảnh đại diện (URL ảnh):</label>
                <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
                  {profile.avatar && (
                    <img
                      src={profile.avatar}
                      alt="Avatar preview"
                      style={{ width: 40, height: 40, borderRadius: "50%", objectFit: "cover", border: "1px solid #e5e7eb", flexShrink: 0 }}
                      onError={(e) => { e.currentTarget.style.display = "none"; }}
                    />
                  )}
                  <input
                    type="text"
                    placeholder="https://example.com/avatar.png"
                    value={profile.avatar}
                    onChange={(e) => setProfile({ ...profile, avatar: e.target.value })}
                    style={{ width: "100%", padding: 8, boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Tiểu sử (Bio):</label>
                <textarea
                  rows={3}
                  placeholder="Giới thiệu đôi nét về bản thân..."
                  value={profile.bio}
                  onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                  style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Ngày sinh:</label>
                <input
                  type="date"
                  value={profile.birthday}
                  onChange={(e) => setProfile({ ...profile, birthday: e.target.value })}
                  style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
                />
              </div>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 13, fontWeight: 600 }}>Sở thích:</label>
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  <input
                    type="text"
                    placeholder="VD: Đọc sách, Chơi game, Du lịch..."
                    value={hobbyInput}
                    onChange={(e) => setHobbyInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddHobby();
                      }
                    }}
                    style={{ flex: 1, padding: 8, boxSizing: "border-box" }}
                  />
                  <button
                    type="button"
                    onClick={handleAddHobby}
                    style={{ padding: "8px 12px", background: "#f3f4f6", border: "1px solid #d1d5db", cursor: "pointer" }}
                  >
                    + Thêm
                  </button>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                  {profile.hobbies.length === 0 ? (
                    <span style={{ fontSize: 12, color: "#9ca3af" }}>Chưa có sở thích nào</span>
                  ) : (
                    profile.hobbies.map((hobby) => (
                      <span
                        key={hobby}
                        style={{
                          background: "#e0e7ff",
                          color: "#3730a3",
                          padding: "3px 8px",
                          borderRadius: 12,
                          fontSize: 12,
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        {hobby}
                        <button
                          type="button"
                          onClick={() => handleRemoveHobby(hobby)}
                          style={{ border: "none", background: "none", cursor: "pointer", color: "#4338ca", padding: 0, fontWeight: "bold" }}
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <button type="button" onClick={onClose} style={{ padding: "8px 16px", cursor: "pointer" }}>
                  Đóng
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  style={{ padding: "8px 16px", background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }}
                >
                  {loading ? "Đang lưu..." : "Lưu thay đổi"}
                </button>
              </div>
            </form>
          )
        ) : (
          <form onSubmit={handleChangePassword}>
            {passwordError && (
              <p style={{ color: "#dc2626", background: "#fee2e2", padding: 8, borderRadius: 4, fontSize: 13, marginTop: 0 }}>
                {passwordError}
              </p>
            )}
            {passwordSuccess && (
              <p style={{ color: "#15803d", background: "#dcfce7", padding: 8, borderRadius: 4, fontSize: 13, marginTop: 0 }}>
                {passwordSuccess}
              </p>
            )}
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Mật khẩu hiện tại:</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
                required
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Mật khẩu mới (tối thiểu 6 ký tự):</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
                required
              />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontSize: 13, fontWeight: 600 }}>Xác nhận mật khẩu mới:</label>
              <input
                type="password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                style={{ width: "100%", padding: 8, marginTop: 4, boxSizing: "border-box" }}
                required
              />
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
              <button type="button" onClick={onClose} style={{ padding: "8px 16px", cursor: "pointer" }}>
                Đóng
              </button>
              <button
                type="submit"
                disabled={passwordLoading}
                style={{ padding: "8px 16px", background: "#4f46e5", color: "#fff", border: "none", cursor: "pointer" }}
              >
                {passwordLoading ? "Đang cập nhật..." : "Đổi mật khẩu"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
