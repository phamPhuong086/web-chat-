const pendingByRoom = new Map();

// Keep membership changes and the final permission check for each delivery ordered
// within the server process.
async function withRoomAccess(roomId, action) {
  const id = String(roomId).toLowerCase();
  const previous = pendingByRoom.get(id) || Promise.resolve();
  const pending = previous.then(action, action);
  pendingByRoom.set(id, pending);
  try {
    return await pending;
  } finally {
    if (pendingByRoom.get(id) === pending) pendingByRoom.delete(id);
  }
}

module.exports = { withRoomAccess };
