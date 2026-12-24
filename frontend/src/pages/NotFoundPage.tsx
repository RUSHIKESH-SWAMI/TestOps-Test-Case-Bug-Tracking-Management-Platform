import { Link } from "react-router-dom";
import { Button } from "../components/Button";

export function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <h1 className="text-4xl font-bold text-slate-900">404</h1>
      <p className="mt-2 text-sm text-slate-500">The page you requested could not be found.</p>
      <Link to="/" className="mt-4">
        <Button>Back to Dashboard</Button>
      </Link>
    </div>
  );
}
