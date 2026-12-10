import { Link } from "react-router-dom";
export function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-4 text-center">
      <div>
        <p className="text-sm font-semibold text-brand-700">404</p>
        <h1 className="mt-2 text-2xl font-bold">Page not found</h1>
        <Link to="/" className="mt-6 inline-block font-semibold text-brand-700">Back to home</Link>
      </div>
    </div>
  );
}
