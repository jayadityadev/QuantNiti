import React from "react";
import { ModalSheet, PrimaryButton } from "../ui";
import type { VideoFacadeMetadata } from "../../api/types";

export interface VideoSheetProps {
  video: VideoFacadeMetadata | null;
  onClose: () => void;
}

/** An embedded explainer video in a sheet. */
export const VideoSheet: React.FC<VideoSheetProps> = ({ video, onClose }) => {
  return (
    <ModalSheet
      isOpen={Boolean(video)}
      onClose={onClose}
      title={video?.video_title || "Concept Video Explainer"}
    >
      {video && (
        <div className="flex flex-col gap-3 py-1">
          <div className="relative w-full aspect-video rounded-card overflow-hidden bg-graphite">
            <iframe
              title={video.video_title}
              src={
                video.embed_url ||
                `https://www.youtube-nocookie.com/embed/${video.video_id}?autoplay=1&rel=0`
              }
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
          <p className="text-xs text-ink-muted leading-relaxed">
            Video explainer covering {video.video_title}. Duration:{" "}
            <span className="font-mono font-tabular num">{video.video_duration}</span>.
          </p>
          <PrimaryButton fullWidth onClick={onClose}>
            Close Video
          </PrimaryButton>
        </div>
      )}
    </ModalSheet>
  );
};
