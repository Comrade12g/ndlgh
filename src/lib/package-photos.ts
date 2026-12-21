import { supabase } from "@/integrations/supabase/client";

const BUCKET = "package-photos";
const MAX_SIDE = 1600;

/** Shrinks a phone photo to a small JPEG so uploads stay fast on warehouse Wi-Fi. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.8));
    if (blob) return blob;
  } catch {
    // fall through to the original file
  }
  return file;
}

/** Uploads photos for one parcel and saves their paths on it. Returns the parcel's full photo list. */
export async function addPackagePhotos(packageId: string, existing: string[], files: File[]): Promise<string[]> {
  const added: string[] = [];
  for (const file of files) {
    const blob = await shrink(file);
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
    const path = `${packageId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: blob.type || "image/jpeg" });
    if (error) throw error;
    added.push(path);
  }
  const all = [...existing, ...added];
  const { error } = await supabase.from("packages").update({ photos_urls: all }).eq("id", packageId);
  if (error) throw error;
  return all;
}

export async function signedPhotoUrls(paths: string[]): Promise<string[]> {
  if (paths.length === 0) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600);
  if (error) throw error;
  return (data ?? []).flatMap((d) => (d.signedUrl ? [d.signedUrl] : []));
}
