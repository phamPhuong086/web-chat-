/**
 * @file userSocket.js
 * @description Xử lý theo dõi trạng thái Online/Offline của người dùng và tham gia các room chat
 * @assigned_to Thành viên A
 */

const { User } = require("../models");

// Map lưu trữ userId -> Set các socket.id đang hoạt động
const onlineUsers = new Map();

async function registerUserSocket(io, socket) {
  const userId = socket.userData?.id;
  if (!userId) return;

  // Thêm socket id vào danh sách online của user
  if (!onlineUsers.has(userId)) {
    onlineUsers.set(userId, new Set());
  }
  const userSockets = onlineUsers.get(userId);
  userSockets.add(socket.id);

  // Cho socket join vào room cá nhân mang chính userId để nhận thông báo riêng
  socket.join(userId);

  // Xử lý khi ngắt kết nối
  socket.on("disconnect", async () => {
    userSockets.delete(socket.id);
    if (userSockets.size === 0) {
      onlineUsers.delete(userId);
      try {
        await User.findByIdAndUpdate(userId, { isOnline: false });
        io.emit("user_status_change", { userId, isOnline: false });
      } catch (error) {
        console.error("❌ Lỗi khi cập nhật offline user:", error.message);
      }
    }
  });

  if (userSockets.size === 1) {
    try {
      await User.findByIdAndUpdate(userId, { isOnline: true });
      if (userSockets.size) io.emit("user_status_change", { userId, isOnline: true });
    } catch (error) {
      console.error("Lỗi khi cập nhật trạng thái kết nối:", error.message);
    }
  }
}

module.exports = { registerUserSocket, onlineUsers };
