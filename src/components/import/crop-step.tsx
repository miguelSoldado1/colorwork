import { useRef, useState } from "react";
import Check from "@/assets/icons/check.svg?react";
import { type CropDraft, ImageCropEditor } from "@/components/import/image-crop-editor";
import { ImportDialogBody, ImportDialogFooter } from "@/components/import/import-dialog-layout";
import { Button } from "@/components/ui/button";
import { type CropSize, DEFAULT_IMAGE_CROP, type ImageCrop } from "@/image-import/image-crop";
import type { ImageImportSource } from "@/image-import/import-image";

export interface CropSettings {
  aspect: CropSize;
  crop?: ImageCrop;
  original: boolean;
}

interface CropStepProps {
  grid: CropSize;
  onApply: (draft: CropDraft) => void;
  onCancel: () => void;
  settings: CropSettings;
  source: ImageImportSource;
}

export function CropStep({ grid, onApply, onCancel, settings, source }: CropStepProps) {
  const [draft, setDraft] = useState<CropDraft>();
  const latestDraftRef = useRef<CropDraft>(undefined);

  const resultGrid = draft?.grid ?? grid;

  function changeDraft(nextDraft: CropDraft) {
    latestDraftRef.current = nextDraft;
    setDraft(nextDraft);
  }

  function applyLatestDraft() {
    if (!latestDraftRef.current) {
      return onCancel();
    }

    onApply(latestDraftRef.current);
  }

  return (
    <>
      <ImportDialogBody className="h-full">
        <ImageCropEditor
          grid={grid}
          initialAspect={settings.aspect}
          initialCrop={settings.crop ?? DEFAULT_IMAGE_CROP}
          initialOriginal={settings.original}
          onDraftChange={changeDraft}
          source={source}
        />
      </ImportDialogBody>
      <ImportDialogFooter>
        <p className="self-center text-muted-foreground text-xs tabular-nums max-sm:basis-full sm:mr-auto">
          Result{" "}
          <strong className="font-medium text-foreground">
            {resultGrid.width} × {resultGrid.height} cells
          </strong>
        </p>
        <Button onClick={onCancel} variant="ghost">
          Cancel
        </Button>
        <Button onClick={applyLatestDraft} variant="primary">
          <Check className="block shrink-0" height={24} width={24} />
          Apply crop
        </Button>
      </ImportDialogFooter>
    </>
  );
}
