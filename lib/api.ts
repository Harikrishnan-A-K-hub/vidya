// Shared client-side helper for calling our API routes.
// Never throws cryptic JSON-parse errors: an empty or non-JSON reply
// (interrupted request, dev-server reload, timeout) becomes a friendly
// message instead.
export async function apiRequest<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new Error(
      "Couldn't reach Vidya's server — check that it's running, then try again."
    );
  }

  let data: { error?: string } = {};
  try {
    data = await res.json();
  } catch {
    // Empty or non-JSON body — fall through to the status check.
  }

  if (!res.ok) {
    throw new Error(
      data.error ??
        `The server had a hiccup (${res.status}) — please try that again.`
    );
  }
  return data as T;
}
