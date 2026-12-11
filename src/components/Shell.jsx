import NavRail from "./NavRail";

export default function Shell({ children }) {
  return (
    <div className="min-h-screen bg-background">
      <NavRail />
      <div className="lg:pl-[224px]">
        <main className="mx-auto w-full max-w-[1120px] px-5 pb-16 pt-7 sm:px-8 lg:px-10 lg:pt-10">
          {children}
        </main>
      </div>
    </div>
  );
}