import { useState, useRef, useCallback } from "react";
import ReactCrop, {
  centerCrop,
  makeAspectCrop,
  type Crop,
  type PixelCrop,
} from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Crop as CropIcon, X } from "lucide-react";

function centerAspectCrop(mediaWidth: number, mediaHeight: number): Crop {
  return centerCrop(
    makeAspectCrop({ unit: "%", width: 80 }, 1, mediaWidth, mediaHeight),
    mediaWidth,
    mediaHeight
  );
}

function getCroppedDataUrl(
  image: HTMLImageElement,
  pixelCrop: PixelCrop,
  maxPx = 400
): string {
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  const size = Math.min(Math.round(pixelCrop.width * scaleX), maxPx);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(
    image,
    pixelCrop.x * scaleX,
    pixelCrop.y * scaleY,
    pixelCrop.width * scaleX,
    pixelCrop.height * scaleY,
    0,
    0,
    size,
    size
  );
  return canvas.toDataURL("image/jpeg", 0.85);
}

interface Props {
  open: boolean;
  imageSrc: string;
  onCancel: () => void;
  onCrop: (dataUrl: string) => void;
}

export function ImageCropDialog({ open, imageSrc, onCancel, onCrop }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [crop, setCrop] = useState<Crop>();
  const [completedCrop, setCompletedCrop] = useState<PixelCrop>();

  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
      setCrop(centerAspectCrop(w, h));
    },
    []
  );

  const handleConfirm = () => {
    if (!imgRef.current || !completedCrop?.width) return;
    onCrop(getCroppedDataUrl(imgRef.current, completedCrop));
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CropIcon size={16} className="text-[#1e3a5f]" /> Crop Photo
          </DialogTitle>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3">
          <p className="text-xs text-muted-foreground">
            Drag the handles to adjust the crop area. The photo will be saved as a circle.
          </p>
          <div className="overflow-auto max-h-[58vh] flex items-center justify-center w-full">
            <ReactCrop
              crop={crop}
              onChange={(_, pct) => setCrop(pct)}
              onComplete={(c) => setCompletedCrop(c)}
              aspect={1}
              circularCrop
              minWidth={50}
              minHeight={50}
              keepSelection
            >
              <img
                ref={imgRef}
                src={imageSrc}
                onLoad={onImageLoad}
                alt="Crop"
                style={{ maxHeight: "55vh", maxWidth: "100%", objectFit: "contain", display: "block" }}
              />
            </ReactCrop>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            <X size={14} className="mr-1" /> Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!completedCrop?.width}
            className="bg-[#1e3a5f] hover:bg-[#162d4a]"
          >
            <CropIcon size={14} className="mr-1" /> Crop & Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
