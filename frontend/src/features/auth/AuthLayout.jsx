export default function AuthLayout({ children }) {
  return (
    <div className="grid min-h-screen grid-cols-1 text-slate-900 md:grid-cols-2">
      <aside className="flex flex-col justify-between bg-indigo-600 p-6 text-white md:p-14">
        <div className="text-2xl font-bold text-white">WorkSphere</div>
        <div className="hidden md:block">
          <h1 className="mb-3.5 max-w-[12em] text-5xl font-bold leading-tight text-white">
            Projects, teams and deadlines in one place.
          </h1>
          <p className="text-lg text-white">Each organization sees only its own data.</p>
        </div>
        <small className="hidden text-sm text-white md:block">Admin, Manager and Member access</small>
      </aside>
      <main className="flex items-start bg-white p-6 md:items-center md:p-14">
        <div className="w-full max-w-md">{children}</div>
      </main>
    </div>
  );
}