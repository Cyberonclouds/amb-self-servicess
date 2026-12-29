import { supabase } from "@/integrations/supabase/client";

export const PROFILE_PICTURE_BUCKET = "profile-pictures";
export const MAX_PROFILE_PICTURE_BYTES = 5 * 1024 * 1024;
export const PROFILE_PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ProfilePictureType = (typeof PROFILE_PICTURE_TYPES)[number];

const EXTENSIONS: Record<ProfilePictureType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isProfilePictureType(value: string): value is ProfilePictureType {
  return (PROFILE_PICTURE_TYPES as readonly string[]).includes(value);
}

export function validateProfilePicture(file: Pick<File, "size" | "type">): string | null {
  if (!isProfilePictureType(file.type)) return "Choose a JPG, PNG or WebP image.";
  if (file.size <= 0) return "Choose a valid image file.";
  if (file.size > MAX_PROFILE_PICTURE_BYTES) return "Profile picture must be 5MB or smaller.";
  return null;
}

export function profilePicturePathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const marker = `/storage/v1/object/public/${PROFILE_PICTURE_BUCKET}/`;
  const start = url.indexOf(marker);
  if (start < 0) return null;
  const raw = url.slice(start + marker.length).split(/[?#]/)[0] ?? "";
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function profilePictureUrlFromPath(path: string): string {
  return supabase.storage.from(PROFILE_PICTURE_BUCKET).getPublicUrl(path).data.publicUrl;
}

function uniqueFileName(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function uploadError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("bucket") || lower.includes("not found")) {
    return "Profile picture upload is not available yet. Please contact AMB Tech.";
  }
  if (lower.includes("row-level security") || lower.includes("policy")) {
    return "You can only upload your own profile picture.";
  }
  return "Profile picture could not be uploaded. Please try again.";
}

export type ProfilePictureUploadResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

export async function uploadProfilePicture(
  userId: string,
  file: File,
  currentUrl?: string | null,
): Promise<ProfilePictureUploadResult> {
  if (!userId) return { ok: false, error: "Please sign in again to upload a picture." };
  const invalid = validateProfilePicture(file);
  if (invalid) return { ok: false, error: invalid };

  const extension = EXTENSIONS[file.type as ProfilePictureType];
  const path = `${userId}/avatar-${uniqueFileName()}.${extension}`;
  const { error: storageError } = await supabase.storage
    .from(PROFILE_PICTURE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });
  if (storageError) return { ok: false, error: uploadError(storageError.message) };

  const url = profilePictureUrlFromPath(path);
  const { error: userError } = await supabase.auth.updateUser({ data: { avatar_url: url } });
  if (userError) {
    await supabase.storage.from(PROFILE_PICTURE_BUCKET).remove([path]);
    return { ok: false, error: "Your profile picture could not be saved. Please try again." };
  }

  const oldPath = profilePicturePathFromUrl(currentUrl);
  if (oldPath && oldPath !== path && oldPath.startsWith(`${userId}/`)) {
    await supabase.storage.from(PROFILE_PICTURE_BUCKET).remove([oldPath]);
  }
  return { ok: true, url };
}

export async function removeProfilePicture(
  userId: string,
  currentUrl?: string | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase.auth.updateUser({ data: { avatar_url: null } });
  if (error) {
    return { ok: false, error: "Your profile picture could not be removed. Please try again." };
  }
  const path = profilePicturePathFromUrl(currentUrl);
  if (path && path.startsWith(`${userId}/`)) {
    await supabase.storage.from(PROFILE_PICTURE_BUCKET).remove([path]);
  }
  return { ok: true };
}
