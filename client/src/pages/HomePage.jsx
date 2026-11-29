import LinkShortenerForm from "../components/LinkShortenerForm";

export default function HomePage() {
  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-200 w-full max-w-md">
        <h1 className="text-2xl font-bold text-center text-slate-900 mb-2">
          Shorten Your Links
        </h1>
        <p className="text-sm text-center text-slate-500 mb-6">
          Paste a long URL below to generate a clean, shareable short link.
        </p>
        <LinkShortenerForm />
      </div>
    </div>
  );
}
