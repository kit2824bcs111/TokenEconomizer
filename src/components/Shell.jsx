import NavRail from "./NavRail";

export default function Shell({ children }) {
  return (
    <div className="min-h-screen bg-background">
      <NavRail />
      <div className="lg:pl-[236px]">
        <div className="pointer-events-none fixed inset-x-0 top-0 h-[420px] grid-backdrop opacity-60" aria-hidden />
        <main className="relative mx-auto w-full max-w-[1240px] px-5 pb-24 pt-7 sm:px-8 lg:px-10 lg:pt-10">
          {children}
        </main>
      </div>
    </div>
  );
}