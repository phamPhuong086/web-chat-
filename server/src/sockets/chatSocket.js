const { isObjectIdOrHexString: isValidId } = require("mongoose");
const { Message, Room, User } = require("../models");
const { withRoomAccess } = require("../utils/roomAccess");

const MAX_TEXT = 20_000;
const MAX_FILE_DATA = Math.ceil(5 * 1024 * 1024 / 3) * 4;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

function readEnvelope(value, maxLength) {
  if (!value || value.v !== 1 ||
      typeof value.iv !== "string" || !/^[A-Za-z0-9+/]{16}$/.test(value.iv) ||
      typeof value.data !== "string" || value.data.length > maxLength ||
      value.data.length < 24 || !BASE64.test(value.data) ||
      !Array.isArray(value.keys) || value.keys.length < 2 || value.keys.length > 128) {
    return null;
  }
  if (!value.keys.every((key) => key && typeof key.id === "string" &&
      /^[a-f0-9]{64}$/.test(key.id) && typeof key.data === "string" &&
      /^[A-Za-z0-9+/]{342}==$/.test(key.data))) {
    return null;
  }
  return { v: 1, iv: value.iv, data: value.data, keys: value.keys.map(({ id, data }) => ({ id, data })) };
}

function readAttachment(value) {
  if (!value || typeof value.name !== "string" || !value.name.length || value.name.length > 255 ||
      typeof value.type !== "string" || value.type.length > 127 ||
      typeof value.data !== "string" || value.data.length > MAX_FILE_DATA || !BASE64.test(value.data)) {
    return null;
  }
  return { name: value.name, type: value.type, data: value.data };
}

function registerChatSocket(io, socket) {
  const { id: myId, username: myUsername } = socket.userData;
  const findRoom = (roomId) => isValidId(roomId)
    ? Room.findOne({ _id: roomId, members: myId }).select("isGroup members requestState requestRecipient").lean()
    : null;

  // Personal Socket.IO rooms contain only authenticated sockets for that user.
  async function broadcast(roomId, event, data) {
    await withRoomAccess(roomId, async () => {
      const room = await findRoom(roomId);
      if (room?.members.length) io.to(room.members.map(String)).emit(event, data);
    });
  }

  socket.on("join_room", async ({ roomId } = {}) => {
    try {
      if (!(await findRoom(roomId))) {
        socket.emit("chat_error", { roomId, forbidden: true, message: "Bạn không có quyền tham gia phòng chat này" });
        return;
      }

      const history = [];
      let hasMore = false;
      let bytes = 0;
      const messages = Message.find({ roomID: roomId })
        .sort({ createdAt: -1, _id: -1 }).limit(101).lean().cursor({ batchSize: 4 });

      for await (const message of messages) {
        bytes += (message.encrypted?.data.length || 0) + (message.attachment?.data?.length || 0) +
          (message.image?.length || 0);
        if (history.length === 100 || (history.length && bytes > 12_000_000)) {
          hasMore = true;
          break;
        }
        history.push(message);
      }

      await withRoomAccess(roomId, async () => {
        if (await findRoom(roomId)) {
          socket.emit("load_history", { roomId, messages: history.reverse(), hasMore });
        }
      });
    } catch (error) {
      console.error("Lỗi tải lịch sử:", error);
      socket.emit("chat_error", { roomId, message: "Không thể tải lịch sử tin nhắn" });
    }
  });

  socket.on("send_message", async ({
    roomId, text = "", image = null, attachment, replyTo, encrypted, hasAttachment,
  } = {}, acknowledge) => {
    const respond = typeof acknowledge === "function" ? acknowledge : () => {};
    try {
      const room = await findRoom(roomId);
      if (!room) return respond({ error: "Bạn không có quyền gửi tin vào phòng này" });
      const content = {};

      if (room.isGroup) {
        const file = readAttachment(attachment);
        if (encrypted || typeof text !== "string" || text.length > MAX_TEXT ||
            (attachment && !file) ||
            (image && (typeof image !== "string" || image.length > MAX_FILE_DATA + 128)) ||
            (!text.trim() && !image && !file)) {
          return respond({ error: "Tin nhắn hoặc tệp đính kèm không hợp lệ" });
        }
        Object.assign(content, { text, image, attachment: file, hasAttachment: Boolean(file || image) });
        if (replyTo && isValidId(replyTo._id)) {
          content.replyTo = {
            _id: replyTo._id,
            sender: String(replyTo.sender || "").slice(0, 255),
            text: String(replyTo.text || "").slice(0, MAX_TEXT),
          };
        }
      } else {
        const envelope = readEnvelope(encrypted, 10_000_000);
        if (!envelope || text || image || attachment || replyTo) {
          return respond({ error: "Tin nhắn cá nhân phải được mã hóa" });
        }
        Object.assign(content, { encrypted: envelope, hasAttachment: hasAttachment === true });
      }

      const message = await withRoomAccess(roomId, async () => {
        const current = await findRoom(roomId);
        if (!current || ["pending", "declined"].includes(current.requestState)) return null;
        const fields = { roomID: roomId, sender: myUsername, senderId: myId, ...content };
        if (current.isGroup || current.requestState === "accepted") return Message.create(fields);
        const peer = current.members.find((id) => String(id) !== myId);
        const friends = await User.exists({ _id: myId, friends: peer });
        const saved = await Message.create(fields);
        try {
          const updated = await Room.findByIdAndUpdate(roomId, {
            requestState: friends ? "accepted" : "pending", requestRecipient: peer,
          }, { new: true }).populate("members", "username avatar isOnline bio");
          io.to(current.members.map(String)).emit("room_changed", updated);
        } catch (error) {
          await Message.deleteOne({ _id: saved._id });
          throw error;
        }
        return saved;
      });
      if (!message) return respond({ error: "Bạn chỉ có thể nhắn tiếp khi lời nhắn được chấp nhận." });
      await broadcast(roomId, "receive_message", message);
      respond({ ok: true });
    } catch (error) {
      console.error("Lỗi gửi tin nhắn:", error);
      respond({ error: "Không thể gửi tin nhắn" });
    }
  });

  socket.on("edit_message", async ({ messageId, roomId, newText, encryptedEdit } = {}, acknowledge) => {
    const respond = typeof acknowledge === "function" ? acknowledge : () => {};
    try {
      const room = await findRoom(roomId);
      if (!room || !isValidId(messageId)) return respond({ error: "Bạn không có quyền sửa tin nhắn" });
      if (["pending", "declined"].includes(room.requestState)) return respond({ error: "Hội thoại chưa được chấp nhận." });

      const envelope = room.isGroup ? null : readEnvelope(encryptedEdit, 180_000);
      if (room.isGroup
        ? encryptedEdit || typeof newText !== "string" || !newText.trim() || newText.length > MAX_TEXT
        : !envelope || newText !== undefined) {
        return respond({ error: "Nội dung chỉnh sửa không hợp lệ" });
      }

      const updated = await Message.findOneAndUpdate(
        { _id: messageId, roomID: roomId, senderId: myId, deleted: false },
        { text: room.isGroup ? newText.trim() : "", encryptedEdit: envelope, edited: true, editedAt: new Date() },
        { new: true, projection: "text encryptedEdit editedAt" }
      );
      if (!updated) return respond({ error: "Không tìm thấy tin nhắn hoặc bạn không có quyền sửa" });

      await broadcast(roomId, "message_edited", {
        roomId, messageId, newText: updated.text, encryptedEdit: updated.encryptedEdit, editedAt: updated.editedAt,
      });
      respond({ ok: true });
    } catch (error) {
      console.error("Lỗi chỉnh sửa tin nhắn:", error);
      respond({ error: "Không thể chỉnh sửa tin nhắn" });
    }
  });

  socket.on("delete_message", async ({ messageId, roomId } = {}) => {
    try {
      if (!isValidId(messageId) || !(await findRoom(roomId))) return;

      const result = await Message.updateOne(
        { _id: messageId, roomID: roomId, senderId: myId, deleted: false },
        {
          $set: { deleted: true, text: "", image: null, hasAttachment: false },
          $unset: { attachment: "", encrypted: "", encryptedEdit: "", replyTo: "" },
        }
      );
      if (!result.modifiedCount) {
        socket.emit("chat_error", { roomId, message: "Không tìm thấy tin nhắn hoặc bạn không có quyền thu hồi" });
        return;
      }

      await broadcast(roomId, "message_deleted", { roomId, messageId });
    } catch (error) {
      console.error("Lỗi thu hồi tin nhắn:", error);
      socket.emit("chat_error", { roomId, message: "Không thể thu hồi tin nhắn" });
    }
  });

  socket.on("react_message", async ({ messageId, roomId, emoji } = {}) => {
    try {
      if (!isValidId(messageId) || typeof emoji !== "string" ||
          !/^[^.$]{1,32}$/u.test(emoji) || !(await findRoom(roomId))) return;

      const message = await Message.findOne({ _id: messageId, roomID: roomId, deleted: false });
      if (!message) return;
      const users = message.reactions.get(emoji) || [];
      const remaining = users.filter((id) => id !== myId);
      if (remaining.length === users.length) remaining.push(myId);

      if (remaining.length) {
        message.reactions.set(emoji, remaining);
      } else {
        message.reactions.delete(emoji);
      }
      await message.save();
      await broadcast(roomId, "reaction_update", { roomId, messageId, reactions: Object.fromEntries(message.reactions) });
    } catch (error) {
      console.error("Lỗi cập nhật reaction:", error);
      socket.emit("chat_error", { roomId, message: "Không thể cập nhật reaction" });
    }
  });
}

module.exports = { registerChatSocket };
