// YouTube Data API v3 client (server-only; YOUTUBE_API_KEY never leaves the server).

const API_BASE = "https://www.googleapis.com/youtube/v3";

export interface PlaylistMeta {
  playlistId: string;
  title: string;
}

export interface ImportedLesson {
  youtube_video_id: string;
  title: string;
  position: number;
  duration_seconds: number;
  made_for_kids: boolean;
}

export interface ImportResult {
  playlist: PlaylistMeta;
  lessons: ImportedLesson[];
  skippedCount: number;
  totalVideos: number;
}

export class YouTubeError extends Error {
  constructor(
    message: string,
    public readonly code: "not_found" | "private" | "quota" | "invalid" | "unknown",
  ) {
    super(message);
    this.name = "YouTubeError";
  }
}

/** Parse a playlist URL or raw playlist id into a playlist id. */
export function parsePlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{10,}$/.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    const list = url.searchParams.get("list");
    if (list && /^[A-Za-z0-9_-]{10,}$/.test(list)) return list;
  } catch {
    // not a URL
  }
  return null;
}

function apiKey(): string {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new YouTubeError("YouTube API key is not configured", "unknown");
  return key;
}

async function ytFetch<T>(path: string, params: Record<string, string>): Promise<T> {
  const url = new URL(`${API_BASE}/${path}`);
  url.searchParams.set("key", apiKey());
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const reason = body?.error?.errors?.[0]?.reason as string | undefined;
    const message = body?.error?.message ?? `YouTube API error ${res.status}`;
    if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
      throw new YouTubeError("YouTube API quota exceeded", "quota");
    }
    if (reason === "playlistNotFound" || res.status === 404) {
      throw new YouTubeError("Playlist not found or is private", "not_found");
    }
    if (reason === "forbidden" || reason === "playlistItemsNotAccessible") {
      throw new YouTubeError("Playlist is private", "private");
    }
    if (reason === "invalid" || reason === "badRequest") {
      throw new YouTubeError("Invalid playlist", "invalid");
    }
    throw new YouTubeError(message, "unknown");
  }
  return res.json() as Promise<T>;
}

interface PlaylistItemsResponse {
  nextPageToken?: string;
  items: {
    snippet: {
      title: string;
      position: number;
      resourceId: { videoId?: string };
    };
  }[];
}

interface VideosResponse {
  items: {
    id: string;
    snippet: { title: string; liveBroadcastContent?: string };
    status: { privacyStatus?: string; embeddable?: boolean; uploadStatus?: string; madeForKids?: boolean };
    contentDetails: { duration: string };
  }[];
}

export function parseIsoDuration(iso: string): number {
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(iso);
  if (!match) return 0;
  const days = Number(match[1] ?? 0);
  const hours = Number(match[2] ?? 0);
  const minutes = Number(match[3] ?? 0);
  const seconds = Number(match[4] ?? 0);
  return Math.round(days * 86400 + hours * 3600 + minutes * 60 + seconds);
}

async function fetchPlaylistMeta(playlistId: string): Promise<PlaylistMeta> {
  const data = await ytFetch<{ items?: { snippet: { title: string } }[] }>("playlists", {
    part: "snippet",
    id: playlistId,
  });
  const item = data.items?.[0];
  if (!item) throw new YouTubeError("Playlist not found or is private", "not_found");
  return { playlistId, title: item.snippet.title };
}

async function fetchAllPlaylistItems(playlistId: string) {
  const items: PlaylistItemsResponse["items"] = [];
  let pageToken: string | undefined;
  do {
    const data = await ytFetch<PlaylistItemsResponse>("playlistItems", {
      part: "snippet",
      playlistId,
      maxResults: "50",
      ...(pageToken ? { pageToken } : {}),
    });
    items.push(...(data.items ?? []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return items;
}

async function fetchVideoDetails(videoIds: string[]): Promise<VideosResponse["items"]> {
  const results: VideosResponse["items"] = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50);
    const data = await ytFetch<VideosResponse>("videos", {
      part: "snippet,status,contentDetails",
      id: batch.join(","),
    });
    results.push(...(data.items ?? []));
  }
  return results;
}

/** Import a public playlist: all pages, durations in batches of 50, skip unavailable. */
export async function importPlaylist(playlistId: string): Promise<ImportResult> {
  const playlist = await fetchPlaylistMeta(playlistId);
  const items = await fetchAllPlaylistItems(playlistId);

  // Keep playlist order; positions come from the API snippet.
  const ordered = items
    .filter((item) => item.snippet.resourceId.videoId)
    .map((item) => ({
      videoId: item.snippet.resourceId.videoId!,
      position: item.snippet.position,
      title: item.snippet.title,
    }));

  const details = await fetchVideoDetails(ordered.map((o) => o.videoId));
  const detailById = new Map(details.map((d) => [d.id, d]));

  const lessons: ImportedLesson[] = [];
  let skipped = 0;

  for (const item of ordered) {
    const d = detailById.get(item.videoId);
    const unavailable =
      !d ||
      d.status.privacyStatus === "private" ||
      d.status.privacyStatus === "pruned" ||
      d.status.uploadStatus === "deleted" ||
      d.status.uploadStatus === "rejected" ||
      d.status.embeddable === false ||
      d.snippet.liveBroadcastContent === "live" ||
      d.snippet.liveBroadcastContent === "upcoming";
    const duration = d ? parseIsoDuration(d.contentDetails.duration) : 0;

    if (unavailable || duration <= 0) {
      skipped += 1;
      continue;
    }

    lessons.push({
      youtube_video_id: item.videoId,
      title: d.snippet.title,
      position: lessons.length + 1,
      duration_seconds: duration,
      made_for_kids: d.status.madeForKids ?? false,
    });
  }

  return {
    playlist,
    lessons,
    skippedCount: skipped,
    totalVideos: ordered.length,
  };
}

export interface VideoStatus {
  available: boolean;
  title?: string;
  durationSeconds?: number;
  madeForKids?: boolean;
}

/** Re-check a batch of videos for the daily refresh job (Section 5). */
export async function fetchVideoStatuses(videoIds: string[]): Promise<Map<string, VideoStatus>> {
  const result = new Map<string, VideoStatus>();
  if (videoIds.length === 0) return result;

  const details = await fetchVideoDetails(videoIds);
  const byId = new Map(details.map((d) => [d.id, d]));

  for (const id of videoIds) {
    const d = byId.get(id);
    const available =
      !!d &&
      d.status.privacyStatus === "public" &&
      d.status.uploadStatus === "processed" &&
      d.status.embeddable !== false &&
      d.snippet.liveBroadcastContent !== "live" &&
      d.snippet.liveBroadcastContent !== "upcoming";
    if (available && d) {
      result.set(id, {
        available: true,
        title: d.snippet.title,
        durationSeconds: parseIsoDuration(d.contentDetails.duration),
        madeForKids: d.status.madeForKids ?? false,
      });
    } else {
      result.set(id, { available: false });
    }
  }
  return result;
}
