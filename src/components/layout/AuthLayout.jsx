export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen bg-primary-950">
      <div className="hidden w-1/2 flex-col justify-between p-10 lg:flex">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-500 font-bold text-primary-950">
            S
          </span>
          <span className="text-xl font-semibold text-white">StockWise</span>
        </div>
        <div>
          <h2 className="max-w-md text-3xl font-semibold leading-tight text-white">
            Know your stock. Grow your business.
          </h2>
          <p className="mt-4 max-w-md text-primary-200">
            Stock and sales management built for small retail businesses. Track inventory, record
            sales, and see what is selling — all in one place.
          </p>
        </div>
        <p className="text-sm text-primary-400">Built for small shops. No spreadsheets needed.</p>
      </div>
      <div className="flex w-full items-center justify-center bg-slate-100 p-4 lg:w-1/2 lg:p-10">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-card sm:p-8">
          <div className="mb-6 lg:hidden">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-500 font-bold text-primary-950">
                S
              </span>
              <span className="text-lg font-semibold text-primary-950">StockWise</span>
            </div>
          </div>
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  )
}
