/**
 * @file App.jsx
 * @description Root Component kết nối các Module tính năng của A, B, C
 * @assigned_to Bộ khung điều phối (Thành viên A phụ trách cấu trúc)
 */

import { useState, useEffect } from "react";
import {
  UserCog,
  LogOut,
  MessageSquare,
  Users,
  UserPlus,
  Sun,
  Moon,
} from "lucide-react";
import "./App.css";
import "./styles/memberA.css";
import api from "./config/api";
import { useAuth } from "./context/AuthContext";
import { useSocket } from "./context/SocketContext";
import useWebRTC from "./hooks/useWebRTC";

// Module Thành viên A:
import AuthScreen from "./features/auth/AuthScreen";
import ProfileModal from "./features/profile/ProfileModal";
import FriendList from "./features/friends/FriendList";
import FriendRequests from "./features/friends/FriendRequests";
import RoomList from "./features/rooms/RoomList";
import CreateGroupModal from "./features/rooms/CreateGroupModal";
import GroupSettingsModal from "./features/rooms/GroupSettingsModal";

// Module Thành viên B:
import ChatWindow from "./features/chat/ChatWindow";

// Module Thành viên C:
import CallOverlay from "./features/calls/CallOverlay";
import CallIncomingModal from "./features/calls/CallIncomingModal";

export default function App() {
  const { user, logout } = useAuth();
  const { socket } = useSocket();

  // Chế độ màu tối / sáng (mặc định tối, lưu vào localStorage)
  const [theme, setTheme] = useState(() => localStorage.getItem("chat_theme") || "dark");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("chat_theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  // Tab chuyển đổi ở thanh bên: "rooms" | "friends" | "requests" (Của A)
  const [activeTab, setActiveTab] = useState("rooms");

  // Quản lý phòng đang chọn (Của A truyền cho B)
  const [selectedRoom, setSelectedRoom] = useState(null);

  // Trạng thái mở các Modal của A
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isGroupSettingsOpen, setIsGroupSettingsOpen] = useState(false);

  // Hook WebRTC của C
  const {
    callActive,
    callType,
    incomingCall,
    localStream,
    remoteStream,
    isMuted,
    isVideoOff,
    startCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleVideo,
  } = useWebRTC(socket, user?.id);

  // 1. Nếu chưa đăng nhập -> Hiển thị Màn hình Auth (Do A phụ trách)
  if (!user) {
    return <AuthScreen theme={theme} onToggleTheme={toggleTheme} />;
  }

  // 2. Kích hoạt cuộc gọi WebRTC tới thành viên trong phòng (Do C phụ trách)
  const handleStartCall = (type) => {
    if (!selectedRoom) return;
    // Tìm đối phương trong phòng chat 1-1
    const target = selectedRoom.members?.find((m) => (m._id || m) !== user.id);
    const targetId = target?._id || target;
    if (targetId) {
      startCall(targetId, type);
    } else {
      alert("Chỉ hỗ trợ gọi P2P cho cuộc trò chuyện 1-1");
    }
  };

  // Mở phòng chat 1-1 với bạn bè
  const handleSelectFriendToChat = async (friendId) => {
    try {
      const res = await api.post("/rooms", {
        isGroup: false,
        memberIds: [friendId],
      });
      setSelectedRoom(res.data);
      setActiveTab("rooms");
      if (socket) {
        socket.emit("join_created_room", { roomId: res.data._id });
      }
    } catch (err) {
      alert("Lỗi khi mở phòng chat: " + (err.response?.data?.message || err.message));
    }
  };

  // Xử lý khi nhóm mới được tạo
  const handleGroupCreated = (newGroup) => {
    setSelectedRoom(newGroup);
    setActiveTab("rooms");
    if (socket) {
      socket.emit("join_created_room", { roomId: newGroup._id });
    }
  };

  return (
    <div className="app-container">
      {/* CỘT BÊN TRÁI: Thanh điều hướng, bạn bè và danh sách phòng (Module A) */}
      <div className="sidebar">
        <div className="sidebar-header">
          <div className="a-user-chip">
            <div className="a-avatar">
              {user.avatar ? (
                <img src={user.avatar} alt={user.username} />
              ) : (
                user.username?.charAt(0).toUpperCase()
              )}
              <span className="a-status-dot online" />
            </div>
            <div className="a-user-meta">
              <div className="a-user-name">{user.username}</div>
              <div className="a-user-status">
                <span className="a-user-status-dot" />
                Trực tuyến
              </div>
            </div>
          </div>

          <div className="a-icon-actions">
            <button
              type="button"
              className="a-icon-btn"
              onClick={toggleTheme}
              title={theme === "dark" ? "Chuyển sang chế độ sáng" : "Chuyển sang chế độ tối"}
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              className="a-icon-btn"
              onClick={() => setIsProfileOpen(true)}
              title="Hồ sơ cá nhân"
            >
              <UserCog size={17} />
            </button>
            <button
              type="button"
              className="a-icon-btn danger"
              onClick={logout}
              title="Đăng xuất"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>

        {/* Tab chuyển đổi tính năng của A */}
        <div className="sidebar-tabs">
          <button
            type="button"
            className={`sidebar-tab-btn ${activeTab === "rooms" ? "active" : ""}`}
            onClick={() => setActiveTab("rooms")}
          >
            <MessageSquare size={15} />
            Chat
          </button>
          <button
            type="button"
            className={`sidebar-tab-btn ${activeTab === "friends" ? "active" : ""}`}
            onClick={() => setActiveTab("friends")}
          >
            <Users size={15} />
            Bạn Bè
          </button>
          <button
            type="button"
            className={`sidebar-tab-btn ${activeTab === "requests" ? "active" : ""}`}
            onClick={() => setActiveTab("requests")}
          >
            <UserPlus size={15} />
            Lời Mời
          </button>
        </div>

        {/* Nội dung thanh bên theo Tab */}
        <div className="sidebar-content a-scroll">
          {activeTab === "rooms" && (
            <RoomList
              currentUserId={user.id}
              selectedRoomId={selectedRoom?._id}
              onSelectRoom={(room) => setSelectedRoom(room)}
              onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
            />
          )}

          {activeTab === "friends" && (
            <FriendList
              onSelectFriendToChat={handleSelectFriendToChat}
            />
          )}

          {activeTab === "requests" && <FriendRequests />}
        </div>
      </div>

      {/* KHUNG CHÍNH Ở GIỮA: Cửa sổ Chat thời gian thực (Module B) */}
      <div className="main-chat-area">
        <ChatWindow
          room={selectedRoom}
          currentUserId={user.id}
          onStartCall={handleStartCall}
          onOpenGroupSettings={() => setIsGroupSettingsOpen(true)}
        />
      </div>

      {/* CÁC MODAL HỖ TRỢ CỦA A */}
      <ProfileModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
      <CreateGroupModal
        isOpen={isCreateGroupOpen}
        onClose={() => setIsCreateGroupOpen(false)}
        onGroupCreated={handleGroupCreated}
      />
      <GroupSettingsModal
        isOpen={isGroupSettingsOpen}
        onClose={() => setIsGroupSettingsOpen(false)}
        room={selectedRoom}
        currentUserId={user.id}
        onGroupUpdated={(updated) => setSelectedRoom(updated)}
      />

      {/* CÁC COMPONENT GỌI WEBRTC CỦA C */}
      <CallIncomingModal
        incomingCall={incomingCall}
        onAcceptCall={acceptCall}
        onRejectCall={rejectCall}
      />
      <CallOverlay
        callActive={callActive}
        callType={callType}
        localStream={localStream}
        remoteStream={remoteStream}
        onEndCall={endCall}
        isMuted={isMuted}
        onToggleMute={toggleMute}
        isVideoOff={isVideoOff}
        onToggleVideo={toggleVideo}
      />
    </div>
  );
}
