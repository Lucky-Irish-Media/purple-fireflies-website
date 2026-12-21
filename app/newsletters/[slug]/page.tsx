import Link from "next/link";
import { notFound } from "next/navigation";
import { getNewsletterBySlug } from "@/app/lib/db";
import { normalizeQuillLists } from "@/app/lib/html";

export const dynamic = "force-dynamic";

function formatFileSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function NewsletterDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const newsletter = await getNewsletterBySlug(slug);
  if (!newsletter || (newsletter.status !== "published" && newsletter.status !== "sent")) {
    notFound();
  }

  return (
    <div className="flex flex-col flex-1 font-sans">
      <section
        style={{ background: "linear-gradient(160deg, #3b0764 0%, #5B21B6 45%, #7C3AED 100%)" }}
      >
        <div className="px-4 py-12 text-center">
          <div className="max-w-2xl mx-auto">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight mb-3">
              {newsletter.title}
            </h1>
            {newsletter.published_at && (
              <p className="text-sm" style={{ color: "rgba(255,255,255,0.75)" }}>
                {new Date(newsletter.published_at.includes("T") ? newsletter.published_at : newsletter.published_at + "T00:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
              </p>
            )}
          </div>
        </div>
      </section>

      <section className="px-4 py-12 bg-white">
        <div className="max-w-3xl mx-auto">
          <div
            className="prose max-w-none text-foreground"
            dangerouslySetInnerHTML={{ __html: normalizeQuillLists(newsletter.body || "") }}
          />
          {newsletter.attachment_key && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/10 bg-primary/5 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-foreground">Attachment</p>
                <p className="text-xs text-text-secondary">
                  {newsletter.attachment_name || "Download file"}
                  {formatFileSize(newsletter.attachment_size) ? ` (${formatFileSize(newsletter.attachment_size)})` : ""}
                </p>
              </div>
              <a
                href={`/newsletter-images/${newsletter.attachment_key.split("/").map(encodeURIComponent).join("/")}`}
                download={newsletter.attachment_name || undefined}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-primary-dark"
              >
                Download
              </a>
            </div>
          )}
          <div className="mt-8">
            <Link href="/news" className="text-primary hover:underline">
              ← Back to News & Updates
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}