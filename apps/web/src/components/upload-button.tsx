"use client";
import { UPLOAD_LIMITS, type Asset } from "@ctv/contracts";
import { Button, toast, type ButtonProps } from "@ctv/ui";
import { useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { uploadAsset } from "@/services";
import { errorMessage } from "@/services/queries";

interface UploadButtonProps extends Omit<ButtonProps, "onClick"> {
  kinds: Asset["kind"][];
  multiple?: boolean;
  onUploaded: (asset: Asset) => void;
  children: ReactNode;
}
export function UploadButton({ kinds, multiple, onUploaded, children, ...props }: UploadButtonProps) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  async function handle(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    for (const file of files) {
      const kind = kinds.length > 1 && file.type.startsWith("video/") ? "video" : kinds[0]!;
      try {
        const asset = await uploadAsset(kind, file);
        await qc.invalidateQueries({ queryKey: ["assets"] });
        onUploaded(asset);
      } catch (e) {
        toast.error(errorMessage(e));
      }
    }
    setBusy(false);
    if (input.current) input.current.value = "";
  }
  return (
    <>
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        multiple={multiple}
        accept={kinds.flatMap((k) => [...UPLOAD_LIMITS[k].mimeTypes]).join(",")}
        onChange={(e) => void handle(e.target.files)}
      />
      <Button variant="secondary" {...props} loading={busy} onClick={() => input.current?.click()}>
        {!busy && <Upload />} {children}
      </Button>
    </>
  );
}
