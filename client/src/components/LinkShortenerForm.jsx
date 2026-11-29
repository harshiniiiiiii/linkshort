import { useState } from "react";
import { useSelector } from "react-redux";
import { useQueryClient } from "@tanstack/react-query";
import { createShortLink, fetchLinkQr } from "../api/linkApi";

export default function LinkShortenerForm() {
  const [url, setUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [expiresIn, setExpiresIn] = useState("never");
  const [shortUrl, setShortUrl] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { isAuthenticated } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setQrDataUrl("");
    setSubmitting(true);
    try {
      const result = await createShortLink({
        url,
        slug: customSlug.trim() || undefined,
        expiresIn,
      });
      setShortUrl(result.shortUrl);
      setShortCode(result.link.shortCode);
      setCustomSlug("");
      queryClient.invalidateQueries({ queryKey: ["userLinks"] });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleToggleQr = async () => {
    if (qrDataUrl) {
      setQrDataUrl("");
      return;
    }
    try {
      const data = await fetchLinkQr(shortCode);
      setQrDataUrl(data.qrDataUrl);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="long-url" className="block text-sm font-medium text-slate-700 mb-1">
          Destination URL
        </label>
        <input
          id="long-url"
          type="url"
          required
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/very/long/path"
          className="w-full px-3.5 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div className={`grid gap-4 ${isAuthenticated ? "sm:grid-cols-2" : "grid-cols-1"}`}>
        {isAuthenticated && (
          <div>
            <label htmlFor="custom-slug" className="block text-sm font-medium text-slate-700 mb-1">
              Custom Slug (optional)
            </label>
            <input
              id="custom-slug"
              type="text"
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              placeholder="my-custom-link"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}

        <div>
          <label htmlFor="expires-in" className="block text-sm font-medium text-slate-700 mb-1">
            Link Expiration
          </label>
          <select
            id="expires-in"
            value={expiresIn}
            onChange={(e) => setExpiresIn(e.target.value)}
            className="w-full px-3.5 py-2 border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="never">Never expires</option>
            <option value="1h">1 Hour</option>
            <option value="24h">24 Hours</option>
            <option value="7d">7 Days</option>
            <option value="30d">30 Days</option>
          </select>
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 cursor-pointer"
      >
        {submitting ? "Shortening..." : "Shorten URL"}
      </button>

      {error && (
        <div className="p-3 text-sm bg-rose-50 border border-rose-200 text-rose-700 rounded-md">
          {error}
        </div>
      )}

      {shortUrl && (
        <div className="pt-2 space-y-3">
          <p className="text-sm font-medium text-slate-700">Your shortened link:</p>
          <div className="flex items-center">
            <input
              type="text"
              readOnly
              value={shortUrl}
              className="flex-1 px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-l-md"
            />
            <button
              type="button"
              onClick={handleCopy}
              className={`px-4 py-2 text-sm font-medium border border-l-0 border-slate-300 transition-colors cursor-pointer ${
                copied
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
              }`}
            >
              {copied ? "Copied!" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleToggleQr}
              className="px-3.5 py-2 text-sm font-medium rounded-r-md border border-l-0 border-slate-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition-colors cursor-pointer"
            >
              {qrDataUrl ? "Hide QR" : "QR"}
            </button>
          </div>

          {qrDataUrl && (
            <div className="flex flex-col items-center p-4 bg-slate-50 border border-slate-200 rounded-lg">
              <img src={qrDataUrl} alt={`QR code for ${shortUrl}`} className="w-40 h-40" />
              <a
                href={qrDataUrl}
                download={`qr-${shortCode}.png`}
                className="mt-2 text-xs font-medium text-indigo-600 hover:underline"
              >
                Download PNG
              </a>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
