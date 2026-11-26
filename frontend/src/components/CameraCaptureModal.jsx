import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Camera, RefreshCw, X, AlertCircle } from "lucide-react";

export function CameraCaptureModal({ open, onCapture, onClose }) {
  const dialogRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const titleId = useId();

  const [facingMode, setFacingMode] = useState("environment");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setReady(false);
  }, []);

  const startCamera = useCallback(
    async (mode) => {
      stopStream();
      setError("");

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setError(
          "Camera capture is not supported in this browser or requires HTTPS/localhost."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch (err) {
        if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
          setError(
            "Camera permission was denied. Please allow camera access in your browser settings and try again."
          );
        } else if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
          setError("No camera device was detected on this system.");
        } else {
          setError(`Unable to start camera: ${err.message || "Unknown error"}`);
        }
      }
    },
    [stopStream]
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
      startCamera(facingMode);
    } else {
      stopStream();
      if (dialog.open) dialog.close();
    }
    return () => {
      stopStream();
    };
  }, [open, facingMode, startCamera, stopStream]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = "";
      stopStream();
      onClose?.();
    };
    dialog.addEventListener("close", handleClose);
    return () => dialog.removeEventListener("close", handleClose);
  }, [onClose, stopStream]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !ready) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Failed to capture frame from camera.");
          return;
        }
        const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
        const file = new File([blob], `camera-capture-${timestamp}.jpg`, {
          type: "image/jpeg",
        });
        stopStream();
        onCapture?.(file);
        onClose?.();
      },
      "image/jpeg",
      0.92
    );
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="closerequest"
      aria-labelledby={titleId}
      className="w-full max-w-xl"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[#E2ECE6] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#D1FAE5] text-[#14532D]">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 id={titleId} className="text-base font-bold text-[#17251E]">
                Capture Waste Image
              </h1>
              <p className="text-xs text-slate-500">
                Center the waste item in frame and capture a clear photo
              </p>
            </div>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => dialogRef.current?.close()}
            aria-label="Close camera modal"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-[#E2ECE6] bg-slate-950">
          {error ? (
            <div className="flex min-h-64 flex-col items-center justify-center p-6 text-center text-white">
              <AlertCircle className="h-10 w-10 text-amber-400" aria-hidden="true" />
              <p className="mt-3 max-w-sm text-sm text-slate-200">{error}</p>
              <button
                type="button"
                onClick={() => startCamera(facingMode)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry Camera Access
              </button>
            </div>
          ) : (
            <div className="relative aspect-video w-full">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {!ready && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/70 text-xs font-medium text-slate-200">
                  Requesting camera stream...
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))
            }
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Switch Camera
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="min-h-10 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!ready || Boolean(error)}
              onClick={handleCapture}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F3F22] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Take Snapshot
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
