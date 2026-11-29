import LinkShortenerForm from "../components/LinkShortenerForm";
import LinksTable from "../components/LinksTable";

export default function DashboardPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Create Short Link</h1>
        <LinkShortenerForm />
      </div>

      <div className="bg-white p-6 sm:p-8 rounded-xl shadow-sm border border-slate-200">
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Your Links</h2>
        <LinksTable />
      </div>
    </div>
  );
}
