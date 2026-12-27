export interface SarahApiErrorSnapshot {
  method?: string;
  path?: string;
  status?: number;
  message?: string;
  at?: string;
}

export interface SarahPageContextSnapshot {
  pageTitle?: string;
  openSongId?: string;
  visibleErrors?: string[];
  formHints?: string[];
  lastApiError?: SarahApiErrorSnapshot;
}

let lastApiError: SarahApiErrorSnapshot | null = null;

/** Strip query strings and secrets before storing an API error snapshot. */
export function recordSarahApiError(error: any) {
  try {
    const method = String(error?.config?.method || "GET").toUpperCase();
    const rawUrl = String(error?.config?.url || "");
    const path = rawUrl.split("?")[0].slice(0, 180);

    // Avoid recording Sarah AI's own error recursively
    if (path.includes("/sarah-ai/")) return;

    const status =
      typeof error?.response?.status === "number"
        ? error.response.status
        : undefined;
    const serverMsg = error?.response?.data?.message;
    const message = Array.isArray(serverMsg)
      ? serverMsg.join(", ").slice(0, 260)
      : typeof serverMsg === "string"
        ? serverMsg.slice(0, 260)
        : String(error?.message || "Request failed").slice(0, 260);

    lastApiError = {
      method,
      path,
      status,
      message,
      at: new Date().toISOString(),
    };
  } catch {
    // never break API requests
  }
}

export function clearSarahApiError() {
  lastApiError = null;
}

/**
 * Collects a strictly sanitized snapshot of the current page.
 * NEVER reads password fields, tokens, emails, cookies, or localStorage secrets.
 */
export function collectSanitizedPageContext(
  pathname: string
): SarahPageContextSnapshot {
  const snapshot: SarahPageContextSnapshot = {
    pageTitle: (document.title || "").slice(0, 160),
  };

  // Detect open song UUID or slug on /songs/:idOrSlug
  const songMatch = pathname.match(/^\/songs\/([^/?#]+)/i);
  if (songMatch?.[1] && songMatch[1].toLowerCase() !== "categories") {
    snapshot.openSongId = decodeURIComponent(songMatch[1]).slice(0, 100);
  }

  // Capture visible alert/error banner messages (excluding Sarah's own dialog)
  const visibleErrors: string[] = [];
  const alertEls = document.querySelectorAll('[role="alert"]');
  alertEls.forEach((el) => {
    if (el.closest('[aria-label="Sarah AI Chat"]')) return;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (text && text.length > 2 && !visibleErrors.includes(text)) {
      visibleErrors.push(text.slice(0, 260));
    }
  });
  if (visibleErrors.length > 0) {
    snapshot.visibleErrors = visibleErrors.slice(0, 3);
  }

  // On /dashboard/upload or /upload, report ONLY which required fields are empty (no raw values)
  if (pathname.includes("/upload")) {
    const hints: string[] = [];
    const requiredFields = [
      { name: "name", label: "Song Name" },
      { name: "artist", label: "Artist / Composer" },
      { name: "category", label: "Category" },
      { name: "album", label: "Album" },
      { name: "description", label: "Description" },
    ];
    for (const f of requiredFields) {
      const el = document.querySelector(
        `[name="${f.name}"]`
      ) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (el && !(el.value || "").trim()) {
        hints.push(`Missing required field: ${f.label}`);
      }
    }
    const pdfInput = document.querySelector(
      'input[type="file"][accept*="pdf"]'
    ) as HTMLInputElement | null;
    if (pdfInput && (!pdfInput.files || pdfInput.files.length === 0)) {
      hints.push("PDF music sheet not selected yet");
    }
    if (hints.length > 0) {
      snapshot.formHints = hints.slice(0, 8);
    }
  }

  // Include last failed API error if it occurred in the last 10 minutes
  if (lastApiError?.at) {
    const ageMs = Date.now() - new Date(lastApiError.at).getTime();
    if (ageMs < 10 * 60 * 1000) {
      snapshot.lastApiError = lastApiError;
    }
  }

  return snapshot;
}
