import Link from "next/link";
import { getActivePrograms, getArchivedPrograms } from "@/app/lib/programs";

export const dynamic = "force-dynamic";

export default async function ProgramsPage() {
  const [activePrograms, archivedPrograms] = await Promise.all([
    getActivePrograms(),
    getArchivedPrograms(),
  ]);

  return (
    <div className="flex flex-col flex-1 font-sans">
      {/* Hero */}
      <section
        style={{ background: "linear-gradient(160deg, #3b0764 0%, #5B21B6 45%, #7C3AED 100%)" }}
      >
        <div className="px-4 pt-16 pb-12 text-center">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white leading-tight mb-4">
              Our Programs
            </h1>
            <p className="text-lg leading-8" style={{ color: "rgba(255,255,255,0.75)", maxWidth: 560, margin: "0 auto" }}>
              We believe that strong communities are built when every neighbor has what they
              need to thrive. Our programs are designed to bridge gaps, connect resources,
              and create lasting change — one relationship at a time.
            </p>
          </div>
        </div>
      </section>

      {/* Programs */}
      <section className="px-4 py-16 bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="grid gap-6 sm:grid-cols-2">
            {activePrograms.map((p) => (
              <div
                key={p.slug}
                className="rounded-xl p-6 flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
                style={{
                  background: "#fff",
                  border: "1px solid rgba(124,58,237,0.12)",
                  boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                }}
              >
                <div
                  className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl text-xl"
                  style={{ background: "rgba(124,58,237,0.08)" }}
                >
                  {p.icon}
                </div>
                <h3 className="text-lg font-bold text-foreground mb-2">{p.publicLabel}</h3>
                <p className="text-text-secondary leading-relaxed flex-1 text-sm">{p.publicDescription}</p>
                <Link
                  href={p.href}
                  className="mt-5 inline-flex items-center gap-1 text-sm font-semibold transition-colors hover:opacity-80"
                  style={{ color: "#7C3AED" }}
                >
                  Learn more →
                </Link>
              </div>
            ))}
          </div>

          {archivedPrograms.length > 0 && (
            <div id="past-programs" className="scroll-mt-20 pt-16">
              <h2 className="text-2xl font-bold text-foreground mb-2">Past Programs</h2>
              <p className="text-sm text-text-secondary mb-8">
                These programs have ended. Their pages remain online for reference.
              </p>
              <div className="grid gap-6 sm:grid-cols-2">
                {archivedPrograms.map((p) => (
                  <div
                    key={p.slug}
                    className="rounded-xl p-6 flex flex-col"
                    style={{
                      background: "#fff",
                      border: "1px solid rgba(124,58,237,0.12)",
                      boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                    }}
                  >
                    <div
                      className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl text-xl opacity-70"
                      style={{ background: "rgba(124,58,237,0.08)" }}
                    >
                      {p.icon}
                    </div>
                    <h3 className="text-lg font-bold text-foreground mb-2">{p.publicLabel}</h3>
                    <p className="text-text-secondary leading-relaxed flex-1 text-sm">{p.publicDescription}</p>
                    <Link
                      href={p.href}
                      className="mt-5 inline-flex items-center gap-1 text-sm font-semibold transition-colors hover:opacity-80"
                      style={{ color: "#7C3AED" }}
                    >
                      View program page →
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
