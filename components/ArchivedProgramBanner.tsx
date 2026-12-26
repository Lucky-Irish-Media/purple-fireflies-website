import Link from "next/link";

export default function ArchivedProgramBanner({
  programName,
}: {
  programName: string;
}) {
  return (
    <div
      className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-amber-900"
      role="status"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-sm">
        <span className="font-semibold">{programName} has ended.</span>
        <span>This program is archived and no longer accepting submissions.</span>
        <Link
          href="/programs#past-programs"
          className="font-semibold underline hover:no-underline"
        >
          See all past programs
        </Link>
      </div>
    </div>
  );
}
