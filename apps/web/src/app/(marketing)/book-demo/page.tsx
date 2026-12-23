import { Providers } from "@/components/providers";
import { BookDemoForm } from "@/features/marketing/book-demo";
export const metadata = { title: "Book a demo", description: "Walk through ContractorTV with a person." };
export default function Page() {
  return (
    <Providers>
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:py-20">
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">Book a demo</h1>
          <p className="mt-4 text-lg text-ink-2">Thirty minutes with a person. We will:</p>
          <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-2">
            <li>Build a sample commercial for your trade</li>
            <li>Look at your service area on the map</li>
            <li>Work out whether TV makes sense at your budget, and say so if it does not</li>
          </ul>
        </div>
        <BookDemoForm />
      </div>
    </Providers>
  );
}
