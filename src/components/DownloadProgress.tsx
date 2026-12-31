import React, { useEffect } from "react";
import { Button } from "./ui/button";

interface DownloadProgressProps {
  progress: number;
  onClose: () => void;
}

const DownloadProgress: React.FC<DownloadProgressProps> = ({
  progress,
  onClose,
}) => {
  useEffect(() => {
    if (progress >= 100) {
      setTimeout(onClose, 2000); // Close after 2 seconds when download is complete
    }
  }, [progress, onClose]);

  return (
    <div className="floating fixed bottom-3 left-1/2 z-[100] w-72 -translate-x-1/2 rounded-panel p-4 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-medium tabular-nums">
          Downloading: {progress}%
        </span>
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      </div>
      <progress
        value={progress}
        max="100"
        aria-label="Download progress"
        className="mt-3 w-full accent-foreground"
      ></progress>
    </div>
  );
};

export default DownloadProgress;
