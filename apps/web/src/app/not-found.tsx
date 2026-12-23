import { Button, Logo } from "@ctv/ui";
import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center px-6">
      <div className="text-center">
        <Logo />
        <h1 className="mt-8 text-2xl font-semibold">This page is off the air</h1>
        <p className="mt-2 text-ink-2">The address may be wrong, or the page may have moved.</p>
        <Button asChild className="mt-6">
          <Link href="/">Go to the home page</Link>
        </Button>
      </div>
    </main>
  );
}
