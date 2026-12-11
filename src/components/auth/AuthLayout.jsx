import { Link } from "@tanstack/react-router";

export function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <main className="min-h-screen bg-background px-5 py-10 text-foreground sm:py-16">
      <div className="mx-auto w-full max-w-sm">
        <Link to="/" className="font-heading text-base font-semibold tracking-tight underline-offset-4 hover:underline">
          TokenEconomizer
        </Link>
        {title && (
          <header className="mt-10">
            <h1 className="font-heading text-2xl font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>}
          </header>
        )}
        <div className={title ? "mt-6" : "mt-10"}>{children}</div>
        {footer && <div className="mt-6 text-sm text-muted-foreground">{footer}</div>}
      </div>
    </main>
  );
}
