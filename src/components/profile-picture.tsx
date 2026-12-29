import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MAX_PROFILE_PICTURE_BYTES,
  PROFILE_PICTURE_TYPES,
  removeProfilePicture,
  uploadProfilePicture,
} from "@/lib/profile-picture";

export function UserAvatar({
  url,
  name,
  className = "",
}: {
  url?: string | null | undefined;
  name?: string | null | undefined;
  className?: string | undefined;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  if (url && !failed) {
    return (
      <img
        src={url}
        alt={`${name?.trim() || "User"} profile picture`}
        onError={() => setFailed(true)}
        className={`object-cover ${className}`}
      />
    );
  }
  return <span>{(name?.trim().charAt(0) || "A").toUpperCase()}</span>;
}

export function ProfilePictureEditor({
  userId,
  currentUrl,
  onChange,
}: {
  userId: string;
  currentUrl: string;
  onChange: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const choose = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    setMessage("");
    const result = await uploadProfilePicture(userId, file, currentUrl);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    onChange(result.url);
    setMessage("Profile picture updated.");
  };

  const remove = async () => {
    if (!confirm("Remove your profile picture?")) return;
    setBusy(true);
    setError("");
    setMessage("");
    const result = await removeProfilePicture(userId, currentUrl);
    setBusy(false);
    if (!result.ok) return setError(result.error);
    onChange("");
    setMessage("Profile picture removed.");
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-border bg-secondary text-primary">
          {currentUrl ? (
            <img
              src={currentUrl}
              alt="Profile picture preview"
              className="h-full w-full object-cover"
            />
          ) : (
            <UserRound className="h-8 w-8" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <ImagePlus className="h-5 w-5 text-primary" />
            Profile picture
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Upload a clear JPG, PNG or WebP picture up to{" "}
            {Math.round(MAX_PROFILE_PICTURE_BYTES / (1024 * 1024))}MB.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              ref={inputRef}
              type="file"
              accept={PROFILE_PICTURE_TYPES.join(",")}
              aria-label="Choose profile picture"
              className="hidden"
              disabled={busy}
              onChange={choose}
            />
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <ImagePlus />
              {busy ? "Uploading…" : currentUrl ? "Change picture" : "Upload picture"}
            </Button>
            {currentUrl && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={remove}
              >
                <Trash2 />
                Remove
              </Button>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="mt-2 text-xs text-muted-foreground">
              {message}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
