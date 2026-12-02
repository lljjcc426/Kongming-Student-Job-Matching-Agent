import { Camera, CameraOff, Video } from "lucide-react";
import type { RefObject } from "react";
import type { CameraStatus } from "./useStudentCamera";

type StudentCameraPreviewProps = {
  status: CameraStatus;
  videoRef: RefObject<HTMLVideoElement | null>;
  onStart: () => void;
  onStop: () => void;
};

const cameraLabel: Record<CameraStatus, string> = {
  idle: "摄像头未开启",
  requesting: "正在请求权限",
  ready: "摄像头已开启",
  denied: "权限未授权",
  error: "摄像头不可用",
  unsupported: "浏览器不支持",
};

export default function StudentCameraPreview({ status, videoRef, onStart, onStop }: StudentCameraPreviewProps) {
  const ready = status === "ready";

  return (
    <section className={`student-camera-card ${ready ? "ready" : ""}`} aria-label="候选人视频预览卡片">
      <header className="student-camera-card-head">
        <div>
          <span className="student-camera-title">
            <Video size={15} />
            <strong>候选人摄像头</strong>
          </span>
          <small className={`student-camera-status ${status}`}>{cameraLabel[status]}</small>
        </div>
        <button
          type="button"
          className={`student-camera-toggle ${ready ? "active" : ""}`}
          onClick={ready ? onStop : onStart}
          disabled={status === "requesting"}
        >
          {ready ? <CameraOff size={14} /> : <Camera size={14} />}
          {ready ? "关闭摄像头" : "开启摄像头"}
        </button>
      </header>
      <div className="student-camera-video">
        <video ref={videoRef} muted playsInline autoPlay aria-label="学生摄像头预览" />
        {!ready ? (
          <div className="student-camera-fallback">
            <Camera size={24} />
            <span>{status === "denied" ? "请在浏览器地址栏允许摄像头权限" : "可随时开启本地画面用于仪态自检"}</span>
          </div>
        ) : null}
      </div>
    </section>
  );
}
