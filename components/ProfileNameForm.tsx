"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ToastProvider";

interface Props {
  initialName: string;
  email: string;
}

export function ProfileNameForm({ initialName, email }: Props) {
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const trimmed = name.trim();
  const dirty = trimmed !== initialName;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!trimmed) {
      setError("Name can't be empty.");
      return;
    }
    if (trimmed.length > 40) {
      setError("Name must be 40 characters or fewer.");
      return;
    }
    if (!dirty) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ display_name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save your name.");
        return;
      }
      toast("Name updated.", "success");
      setEditing(false);
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="truncate font-display text-2xl leading-tight tracking-tight">
            {initialName}
          </h2>
          <button
            type="button"
            onClick={() => {
              setName(initialName);
              setEditing(true);
              setError(null);
            }}
            aria-label="Edit name"
            title="Edit name"
            className="btn btn-ghost btn-sm -mr-2 shrink-0 px-2"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
              <path d="M13.5 6.5l3 3" />
            </svg>
            Edit
          </button>
        </div>
        <p className="mt-0.5 truncate text-xs text-muted">{email}</p>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="min-w-0 flex-1">
      <label htmlFor="display-name" className="sr-only">
        Display name
      </label>
      <div className="flex flex-wrap gap-2">
        <input
          id="display-name"
          className="input min-w-0 flex-1 basis-40"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          maxLength={40}
          autoFocus
          autoComplete="name"
          placeholder="Your name"
          disabled={saving}
          aria-invalid={!!error}
        />
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
          {saving ? (
            <>
              <span className="spinner" aria-hidden="true" /> Saving…
            </>
          ) : (
            "Save"
          )}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setName(initialName);
            setEditing(false);
            setError(null);
          }}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
      <p className="mt-1.5 text-[11px] text-muted">{email}</p>
      {error && (
        <p className="mt-1.5 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
