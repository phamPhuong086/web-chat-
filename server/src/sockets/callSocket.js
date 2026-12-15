/**
 * @file callSocket.js
 * @description Xử lý WebRTC Signaling phục vụ cuộc gọi thoại và gọi video P2P + tự động lưu lịch sử cuộc gọi vào phòng chat
 * @assigned_to Thành viên C
 */

const mongoose = require("mongoose");
const { Room, Message } = require("../models");

const activeCalls = new Map();

function callPairKey(a, b) {
  return [String(a), String(b)].sort().join(":");
}

function formatCallSummary(callType, status, duration) {
  const label = callType === "video" ? "Cuộc gọi video" : "Cuộc gọi thoại";
  if (status === "missed") return `${label} nhỡ`;
  if (status === "rejected") return `${label} bị từ chối`;
  const mins = Math.floor(duration / 60);
  const secs = duration % 60;
  const durText = mins > 0 ? `${mins} phút ${secs} giây` : `${secs} giây`;
  return `${label} · ${durText}`;
}

async function saveCallHistory(io, call, status) {
  if (!call || mongoose.connection.readyState !== 1) return;
  try {
    const duration =
      status === "completed" && call.answeredAt
        ? Math.max(1, Math.round((Date.now() - call.answeredAt) / 1000))
        : 0;

    let roomId = call.roomId;
    if (!roomId || !mongoose.isObjectIdOrHexString(roomId)) {
      const room = await Room.findOne({
        isGroup: false,
        members: { $all: [call.callerId, call.targetId], $size: 2 },
      })
        .select("_id")
        .lean();
      roomId = room?._id;
    }

    if (!roomId) return;

    const callMsg = await Message.create({
      roomID: roomId,
      type: "call",
      sender: call.callerName || "Người dùng",
      senderId: String(call.callerId),
      text: formatCallSummary(call.callType, status, duration),
      callInfo: {
        callType: call.callType,
        status,
        duration,
      },
    });

    await Room.findByIdAndUpdate(roomId, { updatedAt: new Date() });

    io?.to([String(call.callerId), String(call.targetId)]).emit(
      "receive_message",
      callMsg
    );
  } catch (error) {
    console.error("Lỗi lưu lịch sử cuộc gọi:", error);
  }
}

function registerCallSocket(io, socket) {
  const { id: myId, username: myUsername } = socket.userData || {};

  // 1. Người gọi gửi WebRTC Offer
  socket.on("call_offer", (data) => {
    if (!data || typeof data !== "object") return;

    const { targetId, offer, callType, roomId } = data;

    if (!myId || !targetId || !offer) {
      console.warn("call_offer: Thiếu thông tin cuộc gọi");
      return;
    }

    if (callType !== "audio" && callType !== "video") {
      console.warn("call_offer: Loại cuộc gọi không hợp lệ");
      return;
    }

    const key = callPairKey(myId, targetId);
    activeCalls.set(key, {
      callerId: String(myId),
      callerName: myUsername || "Người dùng",
      targetId: String(targetId),
      callType,
      roomId: roomId || null,
      startedAt: Date.now(),
      answeredAt: null,
    });

    socket.to(targetId).emit("incoming_call", {
      callerId: myId,
      callerName: myUsername,
      offer,
      callType,
      roomId,
    });
  });

  // 2. Người nhận trả lời WebRTC Answer
  socket.on("call_answer", (data) => {
    if (!data || typeof data !== "object") return;

    const { callerId, answer } = data;

    if (!myId || !callerId || !answer) {
      console.warn("call_answer: Thiếu thông tin trả lời cuộc gọi");
      return;
    }

    const key = callPairKey(myId, callerId);
    const active = activeCalls.get(key);
    if (active && !active.answeredAt) {
      active.answeredAt = Date.now();
    }

    socket.to(callerId).emit("call_answered", {
      answer,
      answererId: myId,
    });
  });

  // 3. Trao đổi ứng viên ICE (ICE Candidates)
  socket.on("ice_candidate", (data) => {
    if (!data || typeof data !== "object") return;

    const { targetId, candidate } = data;

    if (!myId || !targetId || !candidate) {
      console.warn("ice_candidate: Thiếu thông tin ICE Candidate");
      return;
    }

    socket.to(targetId).emit("ice_candidate", {
      candidate,
      from: myId,
    });
  });

  // 4. Từ chối cuộc gọi hoặc hết thời gian 30s
  socket.on("call_rejected", (data) => {
    if (!data || typeof data !== "object") return;

    const { callerId, reason } = data;

    if (!myId || !callerId) {
      console.warn("call_rejected: Thiếu thông tin người gọi");
      return;
    }

    const key = callPairKey(myId, callerId);
    const active = activeCalls.get(key);
    if (active) {
      activeCalls.delete(key);
      const status = reason === "timeout" ? "missed" : "rejected";
      void saveCallHistory(io, active, status);
    }

    socket.to(callerId).emit("call_rejected", {
      rejectorId: myId,
      rejectorName: myUsername,
    });
  });

  // 5. Kết thúc cuộc gọi
  socket.on("end_call", (data) => {
    if (!data || typeof data !== "object") return;

    const { targetId } = data;

    if (!myId || !targetId) {
      console.warn("end_call: Thiếu thông tin kết thúc cuộc gọi");
      return;
    }

    const key = callPairKey(myId, targetId);
    const active = activeCalls.get(key);
    if (active) {
      activeCalls.delete(key);
      const status = active.answeredAt ? "completed" : "missed";
      void saveCallHistory(io, active, status);
    }

    socket.to(targetId).emit("call_ended");
  });

  // 6. Lưu lịch sử nếu một bên mất kết nối đột ngột giữa cuộc gọi
  socket.on("disconnect", () => {
    if (!myId) return;
    const myIdStr = String(myId);
    for (const [key, active] of activeCalls.entries()) {
      if (active.callerId === myIdStr || active.targetId === myIdStr) {
        activeCalls.delete(key);
        const peerId =
          active.callerId === myIdStr ? active.targetId : active.callerId;
        socket.to(peerId).emit("call_ended");
        const status = active.answeredAt ? "completed" : "missed";
        void saveCallHistory(io, active, status);
      }
    }
  });
}

module.exports = { registerCallSocket };
