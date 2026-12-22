// Every call to the backend goes through here. transport() is fetch() in the
// desktop app and the in-browser backend in the web demo (see transport.js).
import { transport } from "./transport";

export async function api(path, { method = "GET", body, signal } = {}) {
  const opts = { method, signal, headers: {} };
  if (body instanceof FormData) {
    opts.body = body;
  } else if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }

  const res = await transport(`/api${path}`, opts);
  if (res.status === 204) return null;

  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  const data = isJson ? await res.json() : null;
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data;
}

// Downloads a file response (e.g. an .xlsx export) and saves it.
export async function apiDownload(path, { method = "GET", body, filename } = {}) {
  const opts = { method, headers: {} };
  if (body !== undefined) {
    opts.headers["Content-Type"] = "application/json";
    opts.body = JSON.stringify(body);
  }
  const res = await transport(`/api${path}`, opts);
  if (!res.ok) throw new Error(`Download failed (${res.status})`);

  const disposition = res.headers.get("content-disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename || (match ? match[1] : "download");
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
