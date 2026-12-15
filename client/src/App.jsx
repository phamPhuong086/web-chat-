
/**
 * @file App.jsx
 * @description Root Component kết nối các Module tính năng của A, B, C
 */

import { useState, useEffect } from "react";
import {
  User,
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
import { getIdentity } from "./utils/crypto";

// Module Thành viên A
import AuthScreen from "./features/auth/AuthScreen";
import ProfileModal from "./features/profile/ProfileModal";
import FriendList from "./features/friends/FriendList";
import FriendRequests from "./features/friends/FriendRequests";
import RoomList from "./features/rooms/RoomList";
import CreateGroupModal from "./features/rooms/CreateGroupModal";
import GroupSettingsModal from "./features/rooms/GroupSettingsModal";

// Module Thành viên B
import ChatWindow from "./features/chat/ChatWindow";

// Module Thành viên C
import CallOverlay from "./features/calls/CallOverlay";
import CallIncomingModal from "./features/calls/CallIncomingModal";

// ========================================
// DỮ LIỆU GIẢ DÙNG ĐỂ XEM THỬ GIAO DIỆN
// ========================================

const DEMO_USER = {
  id: "demo-user-1",
  username: "Phuong",
  avatar: "",
};

const DEMO_ROOM = {
  _id: "demo-room-1",
  name: "Minh Anh",
  isGroup: false,
  members: ["demo-user-1", "demo-user-2"],
};

export default function App() {
  const { user: realUser, token, logout } = useAuth();
  const { socket } = useSocket();

  // Chỉ bật chế độ xem thử khi URL có ?demo=true
  const isDemo =
    new URLSearchParams(window.location.search).get("demo") === "true";

  // Ưu tiên tài khoản thật nếu đã đăng nhập
  const user = realUser || (isDemo ? DEMO_USER : null);

  // Tab bên trái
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

  // Phòng chat đang chọn
  const [selectedRoom, setSelectedRoom] = useState(
    isDemo && !realUser ? DEMO_ROOM : null
  );

  // Quản lý Modal
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isGroupSettingsOpen, setIsGroupSettingsOpen] = useState(false);
  const [encryption, setEncryption] = useState(null);
  const userId = realUser?.id;

  useEffect(() => {
    if (!userId || !token) return;
    let active = true;
    async function registerDevice() {
      try {
        const identity = await getIdentity(userId);
        if (!active) return;
        const { keyId, publicKey } = identity;
        await api.put("/users/public-key", { keyId, publicKey }, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) setEncryption({ userId, identity });
      } catch (error) {
        if (active) setEncryption({ userId, error: error.response?.data?.message || error.message });
      }
    }
    registerDevice();
    socket?.on("connect", registerDevice);
    return () => {
      active = false;
      socket?.off("connect", registerDevice);
    };
  }, [userId, token, socket]);

  useEffect(() => {
    if (!socket) return;
    const updateRoom = (room) => {
      setSelectedRoom((current) => current?._id === room._id ? room : current);
    };
    const removeRoom = ({ roomId }) => {
      setSelectedRoom((current) => current?._id === roomId ? null : current);
      setIsGroupSettingsOpen(false);
    };
    socket.on("room_changed", updateRoom);
    socket.on("room_removed", removeRoom);
    return () => {
      socket.off("room_changed", updateRoom);
      socket.off("room_removed", removeRoom);
    };
  }, [socket]);

  // Hook WebRTC của thành viên C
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

  // Chưa đăng nhập và không bật chế độ demo
  if (!user) {
    return <AuthScreen theme={theme} onToggleTheme={toggleTheme} />;
  }

  // Xử lý gọi điện
  const handleStartCall = (type) => {
    if (isDemo) {
      alert("Chế độ xem thử không hỗ trợ gọi điện.");
      return;
    }

    if (!selectedRoom) return;

    // Chỉ hỗ trợ gọi điện trong phòng có đúng 2 thành viên
    if (selectedRoom.isGroup || selectedRoom.members?.length !== 2) {
      alert("Chỉ hỗ trợ gọi P2P cho cuộc trò chuyện 1-1");
      return;
    }

    // Chuẩn hóa ID người dùng hiện tại
    const currentUserId = String(user.id);

    // Tìm ID của người còn lại
    const target = selectedRoom.members.find(
      (m) => String(m._id || m) !== currentUserId
    );

    const targetId = target?._id || target;

    // Kiểm tra ID người nhận trước khi gọi
    if (targetId && String(targetId) !== currentUserId) {
      startCall(String(targetId), type, selectedRoom._id);
    } else {
      alert("Không tìm thấy người nhận cuộc gọi");
    }
  };

  // Đăng xuất
  const handleLogout = () => {
    if (!isDemo) {
      logout();
    }

    setSelectedRoom(null);
    window.history.replaceState({}, "", "/");
    window.location.reload();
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

    } catch (err) {
      alert(
        "Lỗi khi mở phòng chat: " +
          (err.response?.data?.message || err.message)
      );
    }
  };

  // Xử lý khi nhóm mới được tạo
  const handleGroupCreated = (newGroup) => {
    setSelectedRoom(newGroup);
    setActiveTab("rooms");

  };

  return (
    <div className={selectedRoom ? "app-container room-open" : "app-container"}>

      {/* ================================= */}
      {/* SIDEBAR - THÀNH VIÊN A */}
      {/* ================================= */}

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

        {/* Các tab */}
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
            isDemo ? (
              <div style={{ padding: 12 }}>
                <button
                  style={{
                    width: "100%",
                    textAlign: "left",
                    background: "#e0e7ff",
                    padding: 14,
                  }}
                  onClick={() => setSelectedRoom(DEMO_ROOM)}
                >
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <User size={15} />
                    Minh Anh
                  </strong>

                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    Cuộc trò chuyện mẫu
                  </div>
                </button>
              </div>
            ) : (
              <RoomList
                currentUserId={user.id}
                selectedRoomId={selectedRoom?._id}
                onSelectRoom={(room) => setSelectedRoom(room)}
                onOpenCreateGroup={() => setIsCreateGroupOpen(true)}
              />
            )
          )}

          {activeTab === "friends" && (
            isDemo ? (
              <p style={{ padding: 16, color: "#64748b" }}>
                Danh sách bạn bè sẽ hiển thị tại đây.
              </p>
            ) : (
              <FriendList
                onSelectFriendToChat={handleSelectFriendToChat}
              />
            )
          )}

          {activeTab === "requests" && (
            isDemo ? (
              <p style={{ padding: 16, color: "#64748b" }}>
                Danh sách lời mời sẽ hiển thị tại đây.
              </p>
            ) : (
              <FriendRequests />
            )
          )}

        </div>
      </div>

      {/* ================================= */}
      {/* CHAT WINDOW - THÀNH VIÊN B */}
      {/* ================================= */}

      <div className="main-chat-area">
        <ChatWindow
          key={selectedRoom?._id}
          room={selectedRoom}
          onBack={() => setSelectedRoom(null)}
          encryption={encryption?.userId === userId ? encryption : null}
          currentUserId={user.id}
          currentUsername={user.username}
          onStartCall={handleStartCall}
          onOpenGroupSettings={() =>
            setIsGroupSettingsOpen(true)
          }
          onRoomUpdated={(updated) => setSelectedRoom(updated)}
          onRoomRemoved={() => {
            setSelectedRoom(null);
            setIsGroupSettingsOpen(false);
          }}
        />
      </div>


      {/* MODAL - THÀNH VIÊN A */}
      {/* ================================= */}

      {!isDemo && (
        <>
          <ProfileModal
            isOpen={isProfileOpen}
            onClose={() => setIsProfileOpen(false)}
          />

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
            onGroupUpdated={(updated) =>
              setSelectedRoom(updated)
            }
            onGroupRemoved={() => {
              setSelectedRoom(null);
              setIsGroupSettingsOpen(false);
            }}
          />
        </>
      )}

      {/* ================================= */}
      {/* WEBRTC - THÀNH VIÊN C */}
      {/* ================================= */}

      {!isDemo && (
        <>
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
        </>
      )}

    </div>
  );
}
