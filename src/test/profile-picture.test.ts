import { describe, expect, it } from "vitest";
import {
  MAX_PROFILE_PICTURE_BYTES,
  PROFILE_PICTURE_BUCKET,
  isProfilePictureType,
  profilePicturePathFromUrl,
  validateProfilePicture,
} from "@/lib/profile-picture";

describe("profile pictures", () => {
  it("accepts JPG, PNG and WebP formats", () => {
    expect(isProfilePictureType("image/jpeg")).toBe(true);
    expect(isProfilePictureType("image/png")).toBe(true);
    expect(isProfilePictureType("image/webp")).toBe(true);
    expect(isProfilePictureType("image/gif")).toBe(false);
    expect(isProfilePictureType("application/pdf")).toBe(false);
  });

  it("rejects empty, unsupported and oversized files", () => {
    expect(validateProfilePicture({ type: "image/png", size: 0 })).toBeTruthy();
    expect(validateProfilePicture({ type: "image/gif", size: 100 })).toBeTruthy();
    expect(
      validateProfilePicture({ type: "image/jpeg", size: MAX_PROFILE_PICTURE_BYTES + 1 }),
    ).toBeTruthy();
    expect(
      validateProfilePicture({ type: "image/jpeg", size: MAX_PROFILE_PICTURE_BYTES }),
    ).toBeNull();
  });

  it("extracts the storage path from a profile picture public URL", () => {
    const path = "user-123/avatar-photo.jpg";
    const url = `https://example.supabase.co/storage/v1/object/public/${PROFILE_PICTURE_BUCKET}/${path}`;
    expect(profilePicturePathFromUrl(url)).toBe(path);
    expect(profilePicturePathFromUrl(`${url}?t=123`)).toBe(path);
    expect(profilePicturePathFromUrl("https://example.com/photo.jpg")).toBeNull();
    expect(profilePicturePathFromUrl("")).toBeNull();
  });
});
