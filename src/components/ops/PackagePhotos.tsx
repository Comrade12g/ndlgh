import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addPackagePhotos, signedPhotoUrls } from "@/lib/package-photos";
import { getErrorMessage } from "@/lib/errors";

/** Camera button for one parcel: shows its goods photos and lets staff add more. */
export function PackagePhotos({ packageId, paths, label, onChanged }: { packageId: string; paths: string[]; label: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const urls = useQuery({
    queryKey: ["package-photos", packageId, paths],
    enabled: open && paths.length > 0,
    queryFn: () => signedPhotoUrls(paths),
  });

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      await addPackagePhotos(packageId, paths, [...files]);
      toast.success("Photo saved");
      onChanged();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Photos for ${label}${paths.length ? ` (${paths.length})` : ""}`}
        className={`inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs ${paths.length ? "font-semibold text-brand-navy" : "text-muted-foreground"} hover:bg-muted`}
      >
        <Camera className="h-4 w-4" />
        {paths.length > 0 && paths.length}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Goods photos — {label}</DialogTitle>
          </DialogHeader>
          {paths.length === 0 ? (
            <p className="text-sm text-muted-foreground">No photo yet for this parcel.</p>
          ) : urls.isError ? (
            <p role="alert" className="text-sm text-destructive">Photos could not be loaded.</p>
          ) : (
            <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto">
              {(urls.data ?? []).map((u, i) => (
                <a key={u} href={u} target="_blank" rel="noreferrer">
                  <img src={u} alt={`Goods photo ${i + 1} for ${label}`} className="aspect-square w-full rounded-md object-cover" />
                </a>
              ))}
            </div>
          )}
          <input ref={input} type="file" accept="image/*" multiple className="hidden" onChange={(e) => add(e.target.files)} />
          <Button type="button" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
            <Camera className="mr-2 h-4 w-4" /> {busy ? "Saving…" : "Add photo"}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
