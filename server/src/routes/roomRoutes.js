/**
 * @file roomRoutes.js
 * @description API Quản lý phòng chat cá nhân và nhóm chat (vai trò, rời/giải tán, ghim tin nhắn, thông báo hệ thống)
 * @assigned_to Thành viên A
 */

const express = require("express");
const router = express.Router();
const { isObjectIdOrHexString: isValidId } = require("mongoose");
const { authMiddleware } = require("../middleware/auth");
const { Room, User, Message } = require("../models");
const { withRoomAccess } = require("../utils/roomAccess");

const MEMBER_FIELDS = "username avatar isOnline bio hobbies birthday";
const PINNED_FIELDS = "sender senderId text attachment image deleted createdAt";

function populateRoom(query) {
  return query
    .populate("members", MEMBER_FIELDS)
    .populate("pinnedMessages", PINNED_FIELDS);
}

async function emitSystemMessage(io, room, text) {
  if (!room || !text) return null;
  const sysMsg = await Message.create({
    roomID: room._id,
    type: "system",
    sender: "Hệ thống",
    senderId: "system",
    text,
  });
  const memberIds = (room.members || []).map((m) => String(m._id || m));
  if (memberIds.length) {
    io?.to(memberIds).emit("receive_message", sysMsg);
  }
  return sysMsg;
}

function isCreatorOf(room, userId) {
  return Boolean(room?.creator && String(room.creator._id || room.creator) === String(userId));
}

function isAdminOf(room, userId) {
  return Boolean(
    Array.isArray(room?.admins) &&
      room.admins.some((a) => String(a._id || a) === String(userId))
  );
}

// GET /api/rooms - Lấy danh sách các phòng mà user hiện tại đang tham gia
router.get("/", authMiddleware, async (req, res) => {
  try {
    const rooms = await populateRoom(
      Room.find({
        members: req.user.id,
        $nor: [
          {
            requestRecipient: req.user.id,
            requestState: { $in: ["draft", "declined"] },
          },
        ],
      })
    ).sort({ updatedAt: -1, createdAt: -1 });

    return res.json(rooms);
  } catch (error) {
    console.error("Lỗi lấy danh sách phòng:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi lấy danh sách phòng: " + error.message });
  }
});

// POST /api/rooms - Tạo phòng chat 1-1 hoặc nhóm chat mới
router.post("/", authMiddleware, async (req, res) => {
  try {
    const { isGroup, name, memberIds } = req.body;
    const myId = req.user.id;

    // 1. Xử lý tạo / mở phòng chat cá nhân (1-1)
    if (!isGroup) {
      const targetId = Array.isArray(memberIds) ? memberIds[0] : memberIds;

      if (!targetId) {
        return res
          .status(400)
          .json({ message: "Thiếu ID người nhận để tạo cuộc trò chuyện 1-1" });
      }

      if (targetId.toString() === myId.toString()) {
        return res
          .status(400)
          .json({ message: "Không thể tạo phòng chat với chính mình" });
      }

      const targetUser = await User.findById(targetId);
      if (!targetUser) {
        return res
          .status(404)
          .json({ message: "Không tìm thấy người dùng mục tiêu" });
      }

      const existingRoom = await populateRoom(
        Room.findOne({
          isGroup: false,
          members: { $all: [myId, targetId], $size: 2 },
        })
      );

      if (existingRoom) {
        if (existingRoom.requestState === "declined")
          return res.status(403).json({ message: "Lời nhắn đã bị từ chối." });
        return res.json(existingRoom);
      }

      const newRoom = new Room({
        isGroup: false,
        members: [myId, targetId],
        requestState: targetUser.friends.some((id) => String(id) === myId)
          ? "accepted"
          : "draft",
        requestRecipient: targetId,
      });
      await newRoom.save();
      await newRoom.populate("members", MEMBER_FIELDS);
      req.app
        .get("io")
        ?.to(
          newRoom.requestState === "draft"
            ? myId
            : newRoom.members.map((member) => String(member._id))
        )
        .emit("room_changed", newRoom);

      return res.status(201).json(newRoom);
    }

    // 2. Xử lý tạo nhóm chat (chỉ cho phép thêm bạn bè)
    if (!name || !name.trim()) {
      return res.status(400).json({ message: "Tên nhóm không được để trống" });
    }

    const me = await User.findById(myId).select("friends").lean();
    const myFriendSet = new Set((me?.friends || []).map(String));
    const requestedOthers = (Array.isArray(memberIds) ? memberIds : [])
      .map(String)
      .filter((id) => id !== String(myId));

    const nonFriends = requestedOthers.filter((id) => !myFriendSet.has(id));
    if (nonFriends.length > 0) {
      return res.status(400).json({
        message: "Chỉ có thể thêm bạn bè vào nhóm chat",
      });
    }

    const uniqueMembers = [...new Set([String(myId), ...requestedOthers])];

    const group = new Room({
      name: name.trim(),
      isGroup: true,
      creator: myId,
      admins: [],
      members: uniqueMembers,
      pinnedMessages: [],
    });
    await group.save();
    await group.populate("members", MEMBER_FIELDS);

    const io = req.app.get("io");
    io?.to(group.members.map((member) => String(member._id))).emit(
      "room_changed",
      group
    );
    await emitSystemMessage(
      io,
      group,
      `${req.user.username} đã tạo nhóm "${group.name}"`
    );

    return res.status(201).json(group);
  } catch (error) {
    console.error("Lỗi tạo phòng chat:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi tạo phòng: " + error.message });
  }
});

// POST /api/rooms/:roomId/request - Chấp nhận / từ chối tin nhắn chờ
router.post("/:roomId/request", authMiddleware, async (req, res) => {
  const { decision } = req.body;
  if (!["accepted", "declined"].includes(decision)) return res.sendStatus(400);
  try {
    const room = await populateRoom(
      Room.findOneAndUpdate(
        {
          _id: req.params.roomId,
          isGroup: false,
          members: req.user.id,
          requestState: "pending",
          requestRecipient: req.user.id,
        },
        { requestState: decision },
        { new: true }
      )
    );
    if (!room)
      return res
        .status(409)
        .json({ message: "Lời nhắn không còn chờ bạn xử lý." });
    const io = req.app.get("io");
    for (const member of room.members) {
      const id = String(member._id);
      if (id === req.user.id && decision === "declined")
        io?.to(id).emit("room_removed", { roomId: String(room._id) });
      else io?.to(id).emit("room_changed", room);
    }
    return res.json(room);
  } catch {
    return res.status(500).json({ message: "Không thể xử lý lời nhắn." });
  }
});

// PUT /api/rooms/:roomId - Cập nhật thông tin nhóm chat (Trưởng nhóm hoặc Phó nhóm)
router.put("/:roomId", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { name, description, avatar, memberIds } = req.body;

    return await withRoomAccess(roomId, async () => {
      const room = await Room.findById(roomId).populate("members", "username");
      if (!room) {
        return res.status(404).json({ message: "Không tìm thấy phòng chat" });
      }

      if (!room.isGroup) {
        return res
          .status(400)
          .json({ message: "Chỉ có thể chỉnh sửa thông tin cho nhóm chat" });
      }

      const creator = isCreatorOf(room, req.user.id);
      const admin = isAdminOf(room, req.user.id);

      if (!creator && !admin) {
        return res.status(403).json({
          message:
            "Chỉ Trưởng nhóm hoặc Phó nhóm mới có quyền chỉnh sửa thông tin nhóm",
        });
      }

      const oldName = room.name;
      const oldMembersMap = new Map(
        room.members.map((m) => [String(m._id), m.username])
      );
      const oldMemberIds = [...oldMembersMap.keys()];
      const creatorIdStr = String(room.creator);
      const adminIdSet = new Set((room.admins || []).map(String));

      const updateFields = {};
      if (name !== undefined && name.trim()) updateFields.name = name.trim();
      if (description !== undefined)
        updateFields.description = description.trim();
      if (avatar !== undefined) updateFields.avatar = avatar;

      let addedIds = [];
      let removedIds = [];

      if (Array.isArray(memberIds)) {
        const nextSet = new Set([creatorIdStr, ...memberIds.map(String)]);
        // Phó nhóm không được xóa Trưởng nhóm hoặc Phó nhóm khác
        if (!creator) {
          for (const aId of adminIdSet) {
            if (oldMemberIds.includes(aId)) nextSet.add(aId);
          }
        }
        const nextMembers = [...nextSet];
        addedIds = nextMembers.filter((id) => !oldMemberIds.includes(id));
        removedIds = oldMemberIds.filter((id) => !nextMembers.includes(id));

        if (addedIds.length > 0) {
          const actor = await User.findById(req.user.id).select("friends").lean();
          const actorFriendSet = new Set((actor?.friends || []).map(String));
          const invalidAdded = addedIds.filter((id) => !actorFriendSet.has(id));
          if (invalidAdded.length > 0) {
            return res.status(400).json({
              message: "Chỉ có thể thêm bạn bè vào nhóm chat",
            });
          }
        }

        updateFields.members = nextMembers;
        updateFields.admins = (room.admins || [])
          .map(String)
          .filter((id) => nextSet.has(id) && id !== creatorIdStr);
      }

      const updatedRoom = await populateRoom(
        Room.findByIdAndUpdate(roomId, { $set: updateFields }, { new: true })
      );

      const io = req.app.get("io");
      const currentMembers = updatedRoom.members.map((m) => String(m._id));
      if (removedIds.length) {
        io?.to(removedIds).emit("room_removed", { roomId });
      }
      io?.to(currentMembers).emit("room_changed", updatedRoom);

      // Tạo thông báo hệ thống
      if (updateFields.name && updateFields.name !== oldName) {
        await emitSystemMessage(
          io,
          updatedRoom,
          `${req.user.username} đã đổi tên nhóm thành "${updateFields.name}"`
        );
      }
      if (addedIds.length) {
        const addedNames = updatedRoom.members
          .filter((m) => addedIds.includes(String(m._id)))
          .map((m) => m.username)
          .join(", ");
        if (addedNames) {
          await emitSystemMessage(
            io,
            updatedRoom,
            `${req.user.username} đã thêm ${addedNames} vào nhóm`
          );
        }
      }
      if (removedIds.length) {
        const removedNames = removedIds
          .map((id) => oldMembersMap.get(id))
          .filter(Boolean)
          .join(", ");
        if (removedNames) {
          await emitSystemMessage(
            io,
            updatedRoom,
            `${req.user.username} đã xóa ${removedNames} khỏi nhóm`
          );
        }
      }

      return res.json(updatedRoom);
    });
  } catch (error) {
    console.error("Lỗi cập nhật nhóm:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi cập nhật nhóm: " + error.message });
  }
});

// POST /api/rooms/:roomId/leave - Thành viên rời khỏi nhóm
router.post("/:roomId/leave", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const myId = String(req.user.id);

    return await withRoomAccess(roomId, async () => {
      const room = await Room.findById(roomId).populate("members", "username");
      if (!room || !room.isGroup) {
        return res.status(404).json({ message: "Không tìm thấy nhóm chat" });
      }

      const isMember = room.members.some((m) => String(m._id) === myId);
      if (!isMember) {
        return res
          .status(403)
          .json({ message: "Bạn không phải là thành viên của nhóm này" });
      }

      const io = req.app.get("io");
      const remainingMembers = room.members.filter((m) => String(m._id) !== myId);

      // Nếu là thành viên cuối cùng -> xóa luôn nhóm
      if (remainingMembers.length === 0) {
        await Message.deleteMany({ roomID: roomId });
        await Room.findByIdAndDelete(roomId);
        io?.to(myId).emit("room_removed", { roomId });
        return res.json({ message: "Đã rời và giải tán nhóm trống", deleted: true });
      }

      const remainingIds = remainingMembers.map((m) => String(m._id));
      let nextCreator = room.creator ? String(room.creator) : remainingIds[0];
      let nextAdmins = (room.admins || [])
        .map(String)
        .filter((id) => id !== myId && remainingIds.includes(id));

      let promotedUsername = null;
      if (nextCreator === myId) {
        // Ưu tiên chuyển quyền cho Phó nhóm đầu tiên, nếu không có thì thành viên tiếp theo
        nextCreator = nextAdmins[0] || remainingIds[0];
        nextAdmins = nextAdmins.filter((id) => id !== nextCreator);
        const promotedMember = remainingMembers.find(
          (m) => String(m._id) === nextCreator
        );
        promotedUsername = promotedMember?.username || "thành viên mới";
      }

      const updatedRoom = await populateRoom(
        Room.findByIdAndUpdate(
          roomId,
          {
            $set: {
              members: remainingIds,
              creator: nextCreator,
              admins: nextAdmins,
            },
          },
          { new: true }
        )
      );

      io?.to(myId).emit("room_removed", { roomId });
      io?.to(remainingIds).emit("room_changed", updatedRoom);

      await emitSystemMessage(
        io,
        updatedRoom,
        promotedUsername
          ? `${req.user.username} đã rời khỏi nhóm. ${promotedUsername} trở thành Trưởng nhóm mới.`
          : `${req.user.username} đã rời khỏi nhóm`
      );

      return res.json({ message: "Đã rời khỏi nhóm thành công" });
    });
  } catch (error) {
    console.error("Lỗi rời nhóm:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi rời nhóm: " + error.message });
  }
});

// DELETE /api/rooms/:roomId - Giải tán nhóm (chỉ Trưởng nhóm)
router.delete("/:roomId", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;

    return await withRoomAccess(roomId, async () => {
      const room = await Room.findById(roomId);
      if (!room || !room.isGroup) {
        return res.status(404).json({ message: "Không tìm thấy nhóm chat" });
      }

      if (!isCreatorOf(room, req.user.id)) {
        return res
          .status(403)
          .json({ message: "Chỉ Trưởng nhóm mới có quyền giải tán nhóm" });
      }

      const memberIds = room.members.map(String);
      await Message.deleteMany({ roomID: roomId });
      await Room.findByIdAndDelete(roomId);

      const io = req.app.get("io");
      io?.to(memberIds).emit("room_removed", { roomId });

      return res.json({ message: "Đã giải tán nhóm thành công" });
    });
  } catch (error) {
    console.error("Lỗi giải tán nhóm:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi giải tán nhóm: " + error.message });
  }
});

// POST /api/rooms/:roomId/admins - Bổ nhiệm / gỡ Phó nhóm (chỉ Trưởng nhóm)
router.post("/:roomId/admins", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { userId, isAdmin } = req.body;
    if (!userId || !isValidId(userId)) {
      return res.status(400).json({ message: "ID thành viên không hợp lệ" });
    }

    return await withRoomAccess(roomId, async () => {
      const room = await Room.findById(roomId).populate("members", "username");
      if (!room || !room.isGroup) {
        return res.status(404).json({ message: "Không tìm thấy nhóm chat" });
      }
      if (!isCreatorOf(room, req.user.id)) {
        return res
          .status(403)
          .json({ message: "Chỉ Trưởng nhóm mới có quyền phân quyền Phó nhóm" });
      }

      const targetMember = room.members.find(
        (m) => String(m._id) === String(userId)
      );
      if (!targetMember) {
        return res
          .status(400)
          .json({ message: "Người dùng này không có trong nhóm" });
      }
      if (String(userId) === String(room.creator)) {
        return res
          .status(400)
          .json({ message: "Trưởng nhóm đã có toàn quyền quản trị" });
      }

      const update = isAdmin
        ? { $addToSet: { admins: userId } }
        : { $pull: { admins: userId } };

      const updatedRoom = await populateRoom(
        Room.findByIdAndUpdate(roomId, update, { new: true })
      );

      const io = req.app.get("io");
      io?.to(updatedRoom.members.map((m) => String(m._id))).emit(
        "room_changed",
        updatedRoom
      );
      await emitSystemMessage(
        io,
        updatedRoom,
        isAdmin
          ? `${req.user.username} đã bổ nhiệm ${targetMember.username} làm Phó nhóm`
          : `${req.user.username} đã gỡ quyền Phó nhóm của ${targetMember.username}`
      );

      return res.json(updatedRoom);
    });
  } catch (error) {
    console.error("Lỗi phân quyền phó nhóm:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi phân quyền: " + error.message });
  }
});

// POST /api/rooms/:roomId/transfer-owner - Chuyển quyền Trưởng nhóm (chỉ Trưởng nhóm)
router.post("/:roomId/transfer-owner", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { newOwnerId } = req.body;
    if (!newOwnerId || !isValidId(newOwnerId)) {
      return res.status(400).json({ message: "ID thành viên không hợp lệ" });
    }

    return await withRoomAccess(roomId, async () => {
      const room = await Room.findById(roomId).populate("members", "username");
      if (!room || !room.isGroup) {
        return res.status(404).json({ message: "Không tìm thấy nhóm chat" });
      }
      if (!isCreatorOf(room, req.user.id)) {
        return res.status(403).json({
          message: "Chỉ Trưởng nhóm mới có quyền chuyển quyền Trưởng nhóm",
        });
      }

      const targetMember = room.members.find(
        (m) => String(m._id) === String(newOwnerId)
      );
      if (!targetMember) {
        return res
          .status(400)
          .json({ message: "Người dùng này không có trong nhóm" });
      }
      if (String(newOwnerId) === String(req.user.id)) {
        return res.status(400).json({ message: "Bạn đã là Trưởng nhóm" });
      }

      const nextAdmins = (room.admins || [])
        .map(String)
        .filter((id) => id !== String(newOwnerId));

      const updatedRoom = await populateRoom(
        Room.findByIdAndUpdate(
          roomId,
          { $set: { creator: newOwnerId, admins: nextAdmins } },
          { new: true }
        )
      );

      const io = req.app.get("io");
      io?.to(updatedRoom.members.map((m) => String(m._id))).emit(
        "room_changed",
        updatedRoom
      );
      await emitSystemMessage(
        io,
        updatedRoom,
        `${req.user.username} đã chuyển quyền Trưởng nhóm cho ${targetMember.username}`
      );

      return res.json(updatedRoom);
    });
  } catch (error) {
    console.error("Lỗi chuyển quyền trưởng nhóm:", error);
    return res.status(500).json({
      message: "Lỗi hệ thống khi chuyển quyền trưởng nhóm: " + error.message,
    });
  }
});

// POST /api/rooms/:roomId/pin - Ghim / bỏ ghim tin nhắn trong nhóm
router.post("/:roomId/pin", authMiddleware, async (req, res) => {
  try {
    const { roomId } = req.params;
    const { messageId, pinned = true } = req.body;
    if (!messageId || !isValidId(messageId)) {
      return res.status(400).json({ message: "ID tin nhắn không hợp lệ" });
    }

    return await withRoomAccess(roomId, async () => {
      const room = await Room.findById(roomId);
      if (!room || !room.isGroup) {
        return res
          .status(400)
          .json({ message: "Chỉ hỗ trợ ghim tin nhắn trong nhóm chat" });
      }
      if (!room.members.some((m) => String(m) === String(req.user.id))) {
        return res
          .status(403)
          .json({ message: "Bạn không phải thành viên của nhóm này" });
      }

      const msg = await Message.findOne({ _id: messageId, roomID: roomId });
      if (!msg || msg.deleted || msg.type === "system") {
        return res
          .status(404)
          .json({ message: "Không thể ghim tin nhắn này" });
      }

      const currentPinned = (room.pinnedMessages || []).map(String);
      let nextPinned;
      if (pinned) {
        nextPinned = [
          String(messageId),
          ...currentPinned.filter((id) => id !== String(messageId)),
        ].slice(0, 5);
      } else {
        nextPinned = currentPinned.filter((id) => id !== String(messageId));
      }

      const updatedRoom = await populateRoom(
        Room.findByIdAndUpdate(
          roomId,
          { $set: { pinnedMessages: nextPinned } },
          { new: true }
        )
      );

      const io = req.app.get("io");
      io?.to(updatedRoom.members.map((m) => String(m._id))).emit(
        "room_changed",
        updatedRoom
      );
      await emitSystemMessage(
        io,
        updatedRoom,
        pinned
          ? `${req.user.username} đã ghim một tin nhắn`
          : `${req.user.username} đã bỏ ghim một tin nhắn`
      );

      return res.json(updatedRoom);
    });
  } catch (error) {
    console.error("Lỗi ghim tin nhắn:", error);
    return res
      .status(500)
      .json({ message: "Lỗi hệ thống khi ghim tin nhắn: " + error.message });
  }
});

module.exports = router;
