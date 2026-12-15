import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Crown,
  Download,
  FileText,
  Image as ImageIcon,
  Lock,
  LogOut,
  Phone,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  User,
  Users,
  Video,
  X,
} from "lucide-react";
import api from "../../config/api";
import { fromBase64 } from "../../utils/crypto";
import { isRasterImage } from "./Attachment";

const SAFE_IMAGE_RE = /^(?:https?:\/\/|data:image\/(?:png|jpeg|gif|webp|avif|bmp|x-icon);base64,)/i;

function MediaThumb({ item }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const file = item.attachment;
  const isRasterFile = Boolean(file && isRasterImage(file.type));

  const blob = useMemo(() => {
    if (!isRasterFile) return null;
    try {
      return new Blob([fromBase64(file.data)], { type: file.type });
    } catch {
      return null;
    }
  }, [file, isRasterFile]);

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  const safeImage =
    typeof item.image === "string" && SAFE_IMAGE_RE.test(item.image)
      ? item.image
      : null;

  const src = blobUrl || safeImage;
  if (!src) return null;

  return (
    <a
      href={src}
      download={file?.name || "anh"}
      target="_blank"
      rel="noreferrer"
      className="chat-info-photo-item"
      title={`${file?.name || "Hình ảnh"} · ${item.sender}`}
    >
      <img src={src} alt={file?.name || "Ảnh đã gửi"} loading="lazy" />
    </a>
  );
}

function FileRow({ item }) {
  const [blobUrl, setBlobUrl] = useState(null);
  const file = item.attachment;

  const blob = useMemo(() => {
    if (!file) return null;
    try {
      return new Blob([fromBase64(file.data)], {
        type: "application/octet-stream",
      });
    } catch {
      return null;
    }
  }, [file]);

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  if (!file || !blobUrl) return null;

  return (
    <a
      href={blobUrl}
      download={file.name}
      className="chat-info-file-item"
      title={`Tải xuống ${file.name}`}
    >
      <div className="chat-info-file-icon">
        <FileText size={18} />
      </div>
      <div className="chat-info-file-meta">
        <span className="chat-info-file-name">{file.name}</span>
        <span className="chat-info-file-sub">
          {item.sender} · {new Date(item.createdAt).toLocaleDateString("vi-VN")}
        </span>
      </div>
      <Download size={15} className="chat-info-file-dl" />
    </a>
  );
}

export default function RoomMedia({
  room,
  roomId,
  currentUserId,
  isEncrypted,
  messages = [],
  hasOlder = false,
  onLoadOlder,
  onJumpToMessage,
  onViewProfile,
  onLeaveGroup,
  onDissolveGroup,
  decode,
  onStartCall,
  onOpenGroupSettings,
  onClose,
}) {
  const [items, setItems] = useState([]);
  const [next, setNext] = useState(null);
  const [request, setRequest] = useState({ before: null });
  const [pending, setPending] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef(null);

  // Accordion open states (Messenger-style)
  const [openSections, setOpenSections] = useState({
    search: false,
    members: false,
    photos: true,
    files: true,
    privacy: false,
  });

  const toggleSection = (key) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openSearchSection = () => {
    setOpenSections((prev) => ({ ...prev, search: true }));
    setTimeout(() => searchInputRef.current?.focus(), 0);
  };

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setPending(true);
      setError("");
      try {
        const { data } = await api.get(`/messages/${roomId}/media`, {
          signal: controller.signal,
          params: request.before ? { before: request.before } : {},
        });
        const decoded = await Promise.all(data.items.map(decode));
        if (controller.signal.aborted) return;
        setItems((previous) => {
          if (!request.before) return decoded;
          const byId = new Map(
            [...previous, ...decoded].map((item) => [item._id, item])
          );
          return [...byId.values()];
        });
        setNext(data.next);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err.response?.data?.message ||
              "Không thể tải danh sách ảnh và tệp."
          );
        }
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }
    load();
    return () => controller.abort();
  }, [roomId, request, decode]);

  const peer = !room?.isGroup
    ? room?.members?.find((m) => String(m._id || m) !== String(currentUserId))
    : null;
  const displayName = room?.isGroup
    ? room.name
    : peer?.username || room?.name || "Cuộc trò chuyện";
  const avatarUrl = room?.isGroup ? room?.avatar : peer?.avatar;
  const isOnline = Boolean(!room?.isGroup && peer?.isOnline);
  const creatorId = room?.creator?._id || room?.creator;
  const adminIdSet = new Set((room?.admins || []).map((a) => String(a._id || a)));
  const isCreator = Boolean(creatorId && String(creatorId) === String(currentUserId));

  const { photos, files, unreadableCount } = useMemo(() => {
    const nextPhotos = [];
    const nextFiles = [];
    let unreadable = 0;

    for (const item of items) {
      if (item.unreadable) {
        unreadable += 1;
        continue;
      }
      if (item.attachment && isRasterImage(item.attachment.type)) {
        nextPhotos.push(item);
      } else if (item.attachment) {
        nextFiles.push(item);
      } else if (typeof item.image === "string" && SAFE_IMAGE_RE.test(item.image)) {
        nextPhotos.push(item);
      }
    }
    return { photos: nextPhotos, files: nextFiles, unreadableCount: unreadable };
  }, [items]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const matched = [];
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const msg = messages[i];
      if (msg.deleted || msg.unreadable) continue;
      const text = msg.text || "";
      const attachmentName = msg.attachment?.name || "";
      if (
        text.toLowerCase().includes(q) ||
        attachmentName.toLowerCase().includes(q)
      ) {
        matched.push({
          ...msg,
          matchedText: text || attachmentName,
        });
      }
    }
    return matched;
  }, [messages, searchQuery]);

  const renderHighlighted = (text, query) => {
    const q = query.trim();
    if (!q) return text;
    const lowerText = text.toLowerCase();
    const lowerQ = q.toLowerCase();
    const idx = lowerText.indexOf(lowerQ);
    if (idx === -1) return text;
    const start = Math.max(0, idx - 24);
    const end = Math.min(text.length, idx + q.length + 40);
    const prefix = start > 0 ? "…" : "";
    const suffix = end < text.length ? "…" : "";
    const before = text.slice(start, idx);
    const match = text.slice(idx, idx + q.length);
    const after = text.slice(idx + q.length, end);
    return (
      <>
        {prefix}
        {before}
        <mark className="chat-search-mark">{match}</mark>
        {after}
        {suffix}
      </>
    );
  };

  return (
    <aside className="room-media chat-info-panel" aria-label="Thông tin đoạn chat">
      <div className="room-media-heading">
        <h3>Thông tin đoạn chat</h3>
        <button
          type="button"
          className="chat-action-btn"
          aria-label="Đóng thông tin đoạn chat"
          title="Đóng"
          onClick={onClose}
        >
          <X size={18} />
        </button>
      </div>

      {/* Hero: Avatar, Name, Status & Quick Actions (Messenger-style) */}
      <div className="chat-info-hero">
        <div className={`chat-info-avatar ${room?.isGroup ? "" : "is-direct"}`}>
          {avatarUrl ? (
            <img src={avatarUrl} alt={displayName} />
          ) : room?.isGroup ? (
            <Users size={28} />
          ) : (
            displayName.charAt(0).toUpperCase()
          )}
          {!room?.isGroup && (
            <span className={`chat-info-status-dot ${isOnline ? "online" : ""}`} />
          )}
        </div>

        <h4 className="chat-info-name">{displayName}</h4>

        <p className="chat-info-status">
          {room?.isGroup
            ? `${room.members?.length || 0} thành viên`
            : isOnline
            ? "Đang hoạt động"
            : "Ngoại tuyến"}
        </p>

        {isEncrypted && (
          <div className="chat-info-e2ee-badge">
            <Lock size={11} />
            <span>Được mã hóa đầu cuối</span>
          </div>
        )}

        {!room?.isGroup && peer?.bio?.trim() && (
          <p className="chat-info-desc">{peer.bio}</p>
        )}

        {room?.isGroup && room?.description && (
          <p className="chat-info-desc">{room.description}</p>
        )}

        <div className="chat-info-quick-actions">
          {!room?.isGroup ? (
            <>
              <button
                type="button"
                className="chat-info-quick-btn"
                onClick={() => peer && onViewProfile?.(peer)}
              >
                <span className="chat-info-quick-circle">
                  <User size={18} />
                </span>
                <span>Trang cá nhân</span>
              </button>
              <button
                type="button"
                className="chat-info-quick-btn"
                onClick={() => onStartCall?.("audio")}
              >
                <span className="chat-info-quick-circle">
                  <Phone size={18} />
                </span>
                <span>Gọi thoại</span>
              </button>
              <button
                type="button"
                className="chat-info-quick-btn"
                onClick={() => onStartCall?.("video")}
              >
                <span className="chat-info-quick-circle">
                  <Video size={18} />
                </span>
                <span>Gọi video</span>
              </button>
              <button
                type="button"
                className="chat-info-quick-btn"
                onClick={openSearchSection}
              >
                <span className="chat-info-quick-circle">
                  <Search size={18} />
                </span>
                <span>Tìm kiếm</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="chat-info-quick-btn"
                onClick={onOpenGroupSettings}
              >
                <span className="chat-info-quick-circle">
                  <Settings size={18} />
                </span>
                <span>Cài đặt nhóm</span>
              </button>
              <button
                type="button"
                className="chat-info-quick-btn"
                onClick={openSearchSection}
              >
                <span className="chat-info-quick-circle">
                  <Search size={18} />
                </span>
                <span>Tìm kiếm</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Accordion Sections */}
      <div className="chat-info-sections">
        {/* Tìm kiếm trong cuộc trò chuyện */}
        <div className="chat-info-section">
          <button
            type="button"
            className="chat-info-section-toggle"
            aria-expanded={openSections.search}
            onClick={() => toggleSection("search")}
          >
            <span className="chat-info-section-label">
              <Search size={16} />
              <span>Tìm kiếm trong cuộc trò chuyện</span>
            </span>
            {openSections.search ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
          </button>

          {openSections.search && (
            <div className="chat-info-section-body">
              <div className="chat-info-search-box">
                <Search size={14} className="chat-info-search-icon" />
                <input
                  ref={searchInputRef}
                  type="text"
                  className="chat-info-search-input"
                  placeholder="Nhập từ khóa tin nhắn..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="chat-info-search-clear"
                    title="Xóa từ khóa"
                    aria-label="Xóa từ khóa"
                    onClick={() => setSearchQuery("")}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {searchQuery.trim() && (
                <>
                  <div className="chat-info-search-count">
                    {searchResults.length > 0
                      ? `Tìm thấy ${searchResults.length} kết quả`
                      : "Không tìm thấy tin nhắn nào khớp."}
                  </div>

                  {searchResults.length > 0 && (
                    <div className="chat-info-search-results">
                      {searchResults.map((msg) => (
                        <button
                          key={msg._id}
                          type="button"
                          className="chat-info-search-item"
                          onClick={() => onJumpToMessage?.(msg._id)}
                        >
                          <div className="chat-info-search-item-head">
                            <strong>{msg.sender || "Người dùng"}</strong>
                            <span>
                              {new Date(msg.createdAt).toLocaleString("vi-VN", {
                                day: "2-digit",
                                month: "2-digit",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                          <div className="chat-info-search-item-text">
                            {renderHighlighted(msg.matchedText, searchQuery)}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {hasOlder && onLoadOlder && (
                    <button
                      type="button"
                      className="chat-info-load-btn"
                      style={{ marginTop: 8 }}
                      onClick={onLoadOlder}
                    >
                      Tải thêm tin nhắn cũ để tìm
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {/* Thành viên nhóm */}
        {room?.isGroup && (
          <div className="chat-info-section">
            <button
              type="button"
              className="chat-info-section-toggle"
              aria-expanded={openSections.members}
              onClick={() => toggleSection("members")}
            >
              <span className="chat-info-section-label">
                <Users size={16} />
                <span>Thành viên đoạn chat ({room.members?.length || 0})</span>
              </span>
              {openSections.members ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
            </button>

            {openSections.members && (
              <div className="chat-info-section-body">
                <ul className="chat-info-member-list">
                  {(room.members || []).map((m) => {
                    const memberId = m._id || m;
                    const memberName = m.username || "Người dùng";
                    const isMemberCreator =
                      creatorId && String(memberId) === String(creatorId);
                    const isMemberAdmin = adminIdSet.has(String(memberId));
                    return (
                      <li
                        key={memberId}
                        className="chat-info-member-item clickable"
                        role="button"
                        tabIndex={0}
                        title="Xem thông tin thành viên"
                        onClick={() => onViewProfile?.(typeof m === "object" ? m : { _id: memberId, username: memberName })}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            onViewProfile?.(typeof m === "object" ? m : { _id: memberId, username: memberName });
                          }
                        }}
                      >
                        <div className="chat-info-member-avatar">
                          {m.avatar ? (
                            <img src={m.avatar} alt={memberName} />
                          ) : (
                            String(memberName).charAt(0).toUpperCase()
                          )}
                        </div>
                        <span className="chat-info-member-name">
                          {memberName}
                        </span>
                        {isMemberCreator && (
                          <span className="chat-info-creator-tag" title="Trưởng nhóm">
                            <Crown size={12} />
                          </span>
                        )}
                        {!isMemberCreator && isMemberAdmin && (
                          <span className="chat-info-admin-tag" title="Phó nhóm">
                            <Shield size={12} />
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* File phương tiện (Ảnh) */}
        <div className="chat-info-section">
          <button
            type="button"
            className="chat-info-section-toggle"
            aria-expanded={openSections.photos}
            onClick={() => toggleSection("photos")}
          >
            <span className="chat-info-section-label">
              <ImageIcon size={16} />
              <span>File phương tiện ({photos.length})</span>
            </span>
            {openSections.photos ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
          </button>

          {openSections.photos && (
            <div className="chat-info-section-body">
              {photos.length > 0 ? (
                <div className="chat-info-photo-grid">
                  {photos.map((item) => (
                    <MediaThumb key={item._id} item={item} />
                  ))}
                </div>
              ) : !pending && !error ? (
                <p className="chat-info-empty-note">Chưa có ảnh nào được chia sẻ.</p>
              ) : null}
            </div>
          )}
        </div>

        {/* Tệp đã gửi */}
        <div className="chat-info-section">
          <button
            type="button"
            className="chat-info-section-toggle"
            aria-expanded={openSections.files}
            onClick={() => toggleSection("files")}
          >
            <span className="chat-info-section-label">
              <FileText size={16} />
              <span>Tệp đã gửi ({files.length})</span>
            </span>
            {openSections.files ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
          </button>

          {openSections.files && (
            <div className="chat-info-section-body">
              {files.length > 0 ? (
                <div className="chat-info-file-list">
                  {files.map((item) => (
                    <FileRow key={item._id} item={item} />
                  ))}
                </div>
              ) : !pending && !error ? (
                <p className="chat-info-empty-note">Chưa có tệp nào được chia sẻ.</p>
              ) : null}
            </div>
          )}
        </div>

        {/* Quyền riêng tư & hỗ trợ */}
        <div className="chat-info-section">
          <button
            type="button"
            className="chat-info-section-toggle"
            aria-expanded={openSections.privacy}
            onClick={() => toggleSection("privacy")}
          >
            <span className="chat-info-section-label">
              <ShieldCheck size={16} />
              <span>Quyền riêng tư & bảo mật</span>
            </span>
            {openSections.privacy ? (
              <ChevronDown size={16} />
            ) : (
              <ChevronRight size={16} />
            )}
          </button>

          {openSections.privacy && (
            <div className="chat-info-section-body">
              <p className="chat-info-privacy-note">
                {isEncrypted
                  ? "Tin nhắn và tệp trong cuộc trò chuyện 1-1 này được mã hóa đầu cuối trên thiết bị của bạn."
                  : room?.isGroup
                  ? "Đây là nhóm trò chuyện. Trưởng nhóm có thể quản lý thành viên và thông tin nhóm."
                  : "Cuộc trò chuyện cá nhân."}
              </p>
              {unreadableCount > 0 && (
                <p className="chat-info-empty-note">
                  Có {unreadableCount} tệp không thể giải mã trên thiết bị này.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Trạng thái tải / phân trang */}
      <div className="chat-info-footer">
        {pending && (
          <p role="status" className="chat-info-empty-note">
            Đang tải ảnh và tệp…
          </p>
        )}
        {error && (
          <div className="chat-info-error">
            <p role="alert">{error}</p>
            <button
              type="button"
              className="chat-info-load-btn"
              onClick={() => setRequest({ before: request.before })}
            >
              Thử lại
            </button>
          </div>
        )}
        {!pending && next && !error && (
          <button
            type="button"
            className="chat-info-load-btn"
            onClick={() => setRequest({ before: next })}
          >
            Xem thêm ảnh & tệp cũ hơn
          </button>
        )}

        {room?.isGroup && (
          <div className="chat-info-danger-actions">
            {onLeaveGroup && (
              <button
                type="button"
                className="chat-info-danger-btn"
                onClick={onLeaveGroup}
              >
                <LogOut size={15} />
                <span>Rời khỏi nhóm</span>
              </button>
            )}
            {isCreator && onDissolveGroup && (
              <button
                type="button"
                className="chat-info-danger-btn"
                onClick={onDissolveGroup}
              >
                <Trash2 size={15} />
                <span>Giải tán nhóm</span>
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
