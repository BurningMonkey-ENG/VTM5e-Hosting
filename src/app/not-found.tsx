import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <h1 className="font-display text-5xl leading-none font-bold">Not found</h1>
      <p className="text-lg">This page does not exist, or it belongs to someone else.</p>
      <Link href="/dashboard" className="font-bold underline">
        Go to my characters
      </Link>
    </main>
  );
}
