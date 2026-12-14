const express = require("express");
const { isObjectIdOrHexString } = require("mongoose");
const { authMiddleware } = require("../middleware/auth");
const { Message, Room } = require("../models");
const { withRoomAccess } = require("../utils/roomAccess");

const router = express.Router();

router.get("/:roomId", authMiddleware, async (req, res) => {
  const { roomId } = req.params;
  const { before } = req.query;
  if (!isObjectIdOrHexString(roomId) || !isObjectIdOrHexString(before)) return res.sendStatus(400);
  const membership = { _id: roomId, members: req.user.id };
  try {
    if (!await Room.exists(membership)) return res.sendStatus(403);
    const cursor = await Message.findOne({ _id: before, roomID: roomId }).select("createdAt").lean();
    if (!cursor) return res.sendStatus(404);
    const query = { roomID: roomId, $or: [
      { createdAt: { $lt: cursor.createdAt } },
      { createdAt: cursor.createdAt, _id: { $lt: cursor._id } },
    ] };
    const page = await Message.find(query).sort({ createdAt: -1, _id: -1 }).limit(21).lean();
    return await withRoomAccess(roomId, async () => {
      if (!await Room.exists(membership)) return res.sendStatus(403);
      return res.json({ messages: page.slice(0, 20).reverse(), hasMore: page.length > 20 });
    });
  } catch {
    return res.status(500).json({ message: "Không thể tải tin nhắn cũ." });
  }
});

router.get("/:roomId/media", authMiddleware, async (req, res) => {
  const { roomId } = req.params;
  const { before } = req.query;
  if (!isObjectIdOrHexString(roomId) || (before && !isObjectIdOrHexString(before))) {
    return res.status(400).json({ message: "Thông tin hội thoại không hợp lệ" });
  }

  const membership = { _id: roomId, members: req.user.id };
  try {
    if (!(await Room.exists(membership))) {
      return res.status(403).json({ message: "Bạn không có quyền xem ảnh và tệp của hội thoại này" });
    }
    const media = await Message.find({
      roomID: roomId,
      deleted: { $ne: true },
      ...(before ? { _id: { $lt: before } } : {}),
      $or: [
        { hasAttachment: true },
        { "attachment.data": { $type: "string" } },
        { image: { $type: "string", $ne: "" } },
      ],
    }).select("roomID sender senderId createdAt image attachment encrypted")
      .sort({ _id: -1 }).limit(5).lean();

    return await withRoomAccess(roomId, async () => {
      if (!(await Room.exists(membership))) {
        return res.status(403).json({ message: "Bạn không còn quyền xem hội thoại này" });
      }
      const items = media.slice(0, 4);
      return res.json({ items, next: media.length > 4 ? items.at(-1)._id : null });
    });
  } catch (error) {
    console.error("Lỗi tải danh sách ảnh và tệp:", error);
    return res.status(500).json({ message: "Không thể tải danh sách ảnh và tệp" });
  }
});

module.exports = router;
