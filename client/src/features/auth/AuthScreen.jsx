/**
 * @file AuthScreen.jsx
 * @description Màn hình Đăng ký / Đăng nhập
 * @assigned_to Thành viên A
 */

import { useState } from "react";
import {
  MessageCircle,
  User,
  Lock,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  LogIn,
  UserPlus,
  Sun,
  Moon,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "../../styles/memberA.css";

export default function AuthScreen({ theme = "dark", onToggleTheme }) {
  const { login, register, loading } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Vui lòng điền đầy đủ tên đăng nhập và mật khẩu");
      return;
    }

    if (isRegister) {
      if (password.length < 6) {
        setError("Mật khẩu phải có ít nhất 6 ký tự");
        return;
      }
      if (password !== confirmPassword) {
        setError("Xác nhận mật khẩu không khớp");
        return;
      }

      const res = await register(username.trim(), password);
      if (res.success) {
        alert("Đăng ký thành công! Hãy đăng nhập.");
        setIsRegister(false);
        setPassword("");
        setConfirmPassword("");
      } else {
        setError(res.error);
      }
    } else {
      const res = await login(username.trim(), password);
      if (!res.success) {
        setError(res.error);
      }
    }
  };

  return (
    <div className="a-auth-page">
      {onToggleTheme && (
        <div className="a-auth-theme-toggle">
          <button
            type="button"
            className="a-btn a-btn-secondary a-btn-sm"
            onClick={onToggleTheme}
            title={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
          >
            {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            {theme === "dark" ? "Chế độ sáng" : "Chế độ tối"}
          </button>
        </div>
      )}
      <div className="a-auth-card">
        <div className="a-auth-brand">
          <div className="a-auth-logo">
            <MessageCircle size={26} strokeWidth={2.2} />
          </div>
          <h2 className="a-auth-title">
            {isRegister ? "Tạo tài khoản mới" : "Chào mừng trở lại"}
          </h2>
          <p className="a-auth-subtitle">
            {isRegister
              ? "Đăng ký để bắt đầu nhắn tin và gọi video thời gian thực"
              : "Đăng nhập để tiếp tục cuộc trò chuyện của bạn"}
          </p>
        </div>

        {error && (
          <div className="a-alert a-alert-error">
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="a-field">
            <label className="a-label">Tên đăng nhập</label>
            <div className="a-input-wrap">
              <span className="a-input-icon">
                <User size={16} />
              </span>
              <input
                type="text"
                className="a-input has-icon"
                placeholder="Nhập tên đăng nhập..."
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
              />
            </div>
          </div>

          <div className="a-field">
            <label className="a-label">Mật khẩu</label>
            <div className="a-input-wrap">
              <span className="a-input-icon">
                <Lock size={16} />
              </span>
              <input
                type={showPassword ? "text" : "password"}
                className="a-input has-icon has-icon-right"
                placeholder="Nhập mật khẩu..."
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={isRegister ? "new-password" : "current-password"}
              />
              <button
                type="button"
                className="a-input-right-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                title={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {isRegister && (
            <div className="a-field">
              <label className="a-label">Xác nhận mật khẩu</label>
              <div className="a-input-wrap">
                <span className="a-input-icon">
                  <ShieldCheck size={16} />
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  className="a-input has-icon"
                  placeholder="Nhập lại mật khẩu..."
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="a-btn a-btn-primary"
            style={{ width: "100%", padding: "11px 16px", marginTop: 6, fontSize: 14 }}
          >
            {isRegister ? <UserPlus size={17} /> : <LogIn size={17} />}
            {loading ? "Đang xử lý..." : isRegister ? "Tạo tài khoản" : "Đăng nhập"}
          </button>
        </form>

        <div className="a-auth-switch">
          {isRegister ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
          <button
            type="button"
            className="a-link-btn"
            onClick={() => {
              setIsRegister(!isRegister);
              setConfirmPassword("");
              setError("");
            }}
          >
            {isRegister ? "Đăng nhập ngay" : "Đăng ký tại đây"}
          </button>
        </div>
      </div>
    </div>
  );
}
