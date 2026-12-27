const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test((value || "").trim());
}

export function getSongPath(song: { id?: string; song_id?: string; slug?: string | null }): string {
  const key = song.slug || song.id || song.song_id || "";
  return `/songs/${encodeURIComponent(key)}`;
}
