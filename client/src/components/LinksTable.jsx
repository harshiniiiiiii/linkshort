import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteShortLink,
  fetchLinkAnalytics,
  fetchLinkQr,
  fetchUserLinks,
} from "../api/linkApi";
import { API_BASE_URL } from "../utils/httpClient";

function BreakdownList({ title, items }) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
        {title}
      </h4>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400">No data yet</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li key={item.name} className="flex items-center justify-between text-sm">
              <span className="text-slate-700 truncate pr-2">{item.name}</span>
              <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-xs">
                {item.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function LinksTable() {
  const { data: links = [], isLoading, isError, error } = useQuery({
    queryKey: ["userLinks"],
    queryFn: fetchUserLinks,
    refetchInterval: 30000,
    staleTime: 0,
  });

  const queryClient = useQueryClient();
  const [copiedId, setCopiedId] = useState(null);
  const [qrModal, setQrModal] = useState(null);
  const [analyticsModal, setAnalyticsModal] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: deleteShortLink,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["userLinks"] }),
  });

  const origin = API_BASE_URL || window.location.origin;

  const handleCopy = (shortCode, id) => {
    navigator.clipboard.writeText(`${origin}/${shortCode}`);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenQr = async (shortCode) => {
    const data = await fetchLinkQr(shortCode);
    setQrModal({ shortCode, ...data });
  };

  const handleOpenAnalytics = async (shortCode) => {
    setAnalyticsLoading(true);
    try {
      const data = await fetchLinkAnalytics(shortCode);
      setAnalyticsModal(data);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-md text-sm">
        Failed to load links: {error.message}
      </div>
    );
  }

  if (links.length === 0) {
    return (
      <div className="text-center py-8 px-4 bg-slate-50 border border-slate-200 rounded-lg text-slate-500">
        <p className="font-medium text-slate-700">No links yet</p>
        <p className="text-sm mt-1">Create your first shortened URL above.</p>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto border border-slate-200 rounded-lg">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">
                Original URL
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">
                Short Link
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">
                Clicks
              </th>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase">
                Expires
              </th>
              <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {links.map((item) => {
              const fullShort = `${origin}/${item.shortCode}`;
              const isExpired =
                item.expiresAt && new Date(item.expiresAt) <= new Date();

              return (
                <tr key={item._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-sm text-slate-700 max-w-xs truncate">
                    {item.originalUrl}
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <a
                      href={fullShort}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 hover:underline font-medium"
                    >
                      /{item.shortCode}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-sm">
                    <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-50 text-indigo-700">
                      {item.clicks} {item.clicks === 1 ? "click" : "clicks"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {isExpired ? (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-medium">
                        Expired
                      </span>
                    ) : item.expiresAt ? (
                      <span className="text-slate-600">
                        {new Date(item.expiresAt).toLocaleDateString()}
                      </span>
                    ) : (
                      <span className="text-slate-400">Never</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => handleCopy(item.shortCode, item._id)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        copiedId === item._id
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                      }`}
                    >
                      {copiedId === item._id ? "Copied!" : "Copy"}
                    </button>
                    {!isExpired && (
                      <button
                        onClick={() => handleOpenQr(item.shortCode)}
                        className="px-2.5 py-1 text-xs font-medium rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 cursor-pointer"
                      >
                        QR
                      </button>
                    )}
                    <button
                      onClick={() => handleOpenAnalytics(item.shortCode)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer"
                    >
                      {analyticsLoading ? "..." : "Stats"}
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(item.shortCode)}
                      className="px-2.5 py-1 text-xs font-medium rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {qrModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
          onClick={() => setQrModal(null)}
        >
          <div
            className="bg-white rounded-xl p-6 max-w-xs w-full text-center space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-semibold text-slate-900">QR Code for /{qrModal.shortCode}</h3>
            <img
              src={qrModal.qrDataUrl}
              alt={`QR for ${qrModal.shortCode}`}
              className="w-48 h-48 mx-auto border border-slate-200 rounded-lg p-2"
            />
            <div className="flex justify-center gap-3">
              <a
                href={qrModal.qrDataUrl}
                download={`qr-${qrModal.shortCode}.png`}
                className="px-4 py-2 text-sm font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-md"
              >
                Download PNG
              </a>
              <button
                onClick={() => setQrModal(null)}
                className="px-4 py-2 text-sm font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {analyticsModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50"
          onClick={() => setAnalyticsModal(null)}
        >
          <div
            className="bg-white rounded-xl p-6 max-w-2xl w-full space-y-5 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Analytics for /{analyticsModal.link.shortCode}
                </h3>
                <p className="text-xs text-slate-500 truncate max-w-md mt-0.5">
                  {analyticsModal.link.originalUrl}
                </p>
              </div>
              <button
                onClick={() => setAnalyticsModal(null)}
                className="px-3 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="flex items-center gap-4 bg-indigo-50 border border-indigo-100 rounded-lg p-4">
              <div>
                <p className="text-xs font-medium text-indigo-700 uppercase">Total Clicks</p>
                <p className="text-2xl font-bold text-indigo-900">
                  {analyticsModal.link.clicks}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <BreakdownList title="Devices" items={analyticsModal.breakdown.devices} />
              <BreakdownList title="Browsers" items={analyticsModal.breakdown.browsers} />
              <BreakdownList title="Referrers" items={analyticsModal.breakdown.referrers} />
              <BreakdownList title="Countries" items={analyticsModal.breakdown.countries} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
