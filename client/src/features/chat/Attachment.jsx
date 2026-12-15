import { useEffect, useMemo, useState } from "react";
import { FileText } from "lucide-react";
import { fromBase64 } from "../../utils/crypto";

const rasterType = /^image\/(?:png|jpeg|gif|webp|avif|bmp|x-icon)$/i;

export function isRasterImage(type) {
  return rasterType.test(type);
}

export default function Attachment({ file, image }) {
  const [download, setDownload] = useState(null);
  const safeImage = typeof image === "string" &&
    /^(?:https?:\/\/|data:image\/(?:png|jpeg|gif|webp|avif|bmp|x-icon);base64,)/i.test(image) ? image : null;
  const isRaster = Boolean(file && isRasterImage(file.type));
  const blob = useMemo(() => {
    if (!file) return null;
    try {
      return new Blob([fromBase64(file.data)], { type: isRaster ? file.type : "application/octet-stream" });
    } catch {
      return null;
    }
  }, [file, isRaster]);

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setDownload({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  const fileUrl = download?.blob === blob ? download?.url : null;
  if (fileUrl) {
    return (
      <a href={fileUrl} download={file.name} className="chat-attachment">
        {isRaster && <img src={fileUrl} alt={file.name} className="message-image" />}
        <span className="chat-attachment-name">
          {!isRaster && <FileText size={15} style={{ flexShrink: 0 }} />}
          <span>{file.name}</span>
        </span>
      </a>
    );
  }
  return safeImage ? (
    <a href={safeImage} download="anh" target="_blank" rel="noreferrer" className="chat-attachment">
      <img src={safeImage} alt="Ảnh được gửi" className="message-image" />
    </a>
  ) : null;
}
