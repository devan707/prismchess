import { uploadArt } from "@/lib/art.functions";

export interface UploadedAvatar {
  /** Path inside the bucket. */
  path: string;
  /** Address to save on the profile. Others see it once it is approved. */
  signedUrl: string;
}

/** Send a finished profile picture. It replaces and deletes the one before it. */
export async function uploadAvatar(blob: Blob): Promise<UploadedAvatar> {
  const form = new FormData();
  form.set("kind", "avatar");
  form.set("own", "yes"); // ticked in the editor
  form.set("file", blob, "avatar.jpg");
  const res = await uploadArt({ data: form });
  return { path: res.url.replace(/^\/api\/public\/piece-img\//, ""), signedUrl: `${window.location.origin}${res.url}` };
}
