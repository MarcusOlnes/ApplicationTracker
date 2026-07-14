import { BrowserRouter, Link, NavLink, Outlet, Route, Routes } from "react-router-dom";
import Dashboard from "./Dashboard";
import Applications from "./Applications";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
  }`;

function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold tracking-tight">
            Application Tracker
          </Link>
          <nav className="flex gap-1">
            <NavLink to="/" end className={linkClass}>
              Dashboard
            </NavLink>
            <NavLink to="/applications" className={linkClass}>
              Applications
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="applications" element={<Applications />} />
          <Route
            path="*"
            element={
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <h1 className="text-xl font-semibold">Page not found</h1>
                <Link to="/" className="mt-4 inline-block text-sm text-slate-500 underline hover:text-slate-900">
                  Back to the dashboard
                </Link>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
