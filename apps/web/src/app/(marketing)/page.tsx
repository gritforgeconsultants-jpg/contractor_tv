import { Accordion, Button, ProvenanceIcon } from "@ctv/ui";
import { ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { CommercialDemo, HeroTv } from "@/features/marketing/commercial-demo";
import { Pricing } from "@/features/marketing/pricing";
import { TargetingSection } from "@/features/marketing/targeting-section";
import { faq, glossary, industries, steps } from "@/features/marketing/content";
import dashboard from "../../../public/product-dashboard.png";

export const metadata = {
  title: { absolute: "ContractorTV: put your contracting business on streaming TV" },
};

function Section({
  id,
  title,
  intro,
  children,
  className = "",
}: {
  id: string;
  title: string;
  intro?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={className}>
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
        <h2 id={`${id}-title`} className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">
          {title}
        </h2>
        {intro && <p className="mt-3 max-w-2xl text-lg text-ink-2">{intro}</p>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <section className="on-navy bg-navy-950 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:py-20">
          <div>
            <h1 className="text-4xl leading-[1.08] font-bold tracking-tight sm:text-5xl xl:text-6xl">
              Put Your Contracting Business on Streaming TV.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-navy-200">
              Create your commercial, target your service area, and reach potential customers on the biggest
              screen in their home.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/signup">
                  Create your commercial <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="onNavy">
                <Link href="/book-demo">Book a demo</Link>
              </Button>
            </div>
          </div>
          <HeroTv />
        </div>
      </section>

      <Section id="how" title="From job site to living room in four steps" className="bg-surface">
        <ol className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([title, body], i) => (
            <li key={title} className="border-t-2 border-navy-950 pt-4">
              <span className="font-display text-sm font-semibold text-brand tabular-nums">Step {i + 1}</span>
              <h3 className="mt-1 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        id="commercial"
        title="Your commercial, without a film crew"
        intro="Pick your trade and we draft the script, scenes and end card. Change any word before it runs."
      >
        <CommercialDemo />
      </Section>

      <Section
        id="targeting"
        title="Pay for the area you actually serve"
        intro="Choose a radius, a city, a county or single ZIP codes, and leave out the places you do not want to drive to."
        className="bg-surface"
      >
        <TargetingSection />
      </Section>

      <Section
        id="results"
        title="Know which numbers to trust"
        intro="TV is harder to measure than a click. We label every number with how it was produced."
      >
        <figure>
          <Image
            src={dashboard}
            alt="The ContractorTV dashboard with spend, leads, booked jobs and revenue, each labeled actual, estimated or modeled."
            sizes="(min-width: 1280px) 1232px, 100vw"
            placeholder="blur"
            className="w-full rounded-xl border border-line shadow-raised"
          />
          <figcaption className="mt-3 text-sm text-ink-3">
            A demo account with invented numbers. These are not customer results.
          </figcaption>
        </figure>
        <dl className="mt-10 grid gap-8 sm:grid-cols-3">
          {(
            [
              ["actual", "Counted by a system of record, like a call to your tracking number."],
              ["estimated", "A provider estimate, like how many homes you reached."],
              ["modeled", "Worked out from partial signals. A useful direction, not proof."],
            ] as const
          ).map(([kind, text]) => (
            <div key={kind}>
              <dt className="flex items-center gap-2 font-display text-lg font-semibold capitalize">
                <ProvenanceIcon kind={kind} /> {kind}
              </dt>
              <dd className="mt-2 text-ink-2">{text}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <section aria-labelledby="storm-title" className="on-navy bg-navy-950 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div>
            <h2 id="storm-title" className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Ready before the storm. In control after it.
            </h2>
            <p className="mt-4 max-w-xl text-lg text-navy-200">
              StormWatch watches hail, wind, freezes, heat and floods in your counties. When a trigger
              matches, your approved commercial is ready to go.
            </p>
          </div>
          <dl className="divide-y divide-white/12">
            {[
              ["You decide", "Every storm campaign waits for your approval unless you choose otherwise."],
              [
                "Spending has a ceiling",
                "Set a cap for each event and each month. One button pauses everything.",
              ],
              [
                "No scare tactics",
                "A weather warning is not damage. Our review turns away ads that say it is.",
              ],
            ].map(([t, d]) => (
              <div key={t} className="py-5 first:pt-0">
                <dt className="font-display text-lg font-semibold">{t}</dt>
                <dd className="mt-1 text-navy-200">{d}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Section
        id="streaming"
        title="Streaming TV, in plain English"
        intro="The industry loves abbreviations. These are the ones that matter to you."
        className="bg-surface"
      >
        <dl className="grid gap-x-12 lg:grid-cols-2">
          {glossary.map(([term, meaning]) => (
            <div key={term} className="grid gap-1 border-t border-line py-4 sm:grid-cols-[11rem_1fr]">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-ink-2">{meaning}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section id="industries" title="Built only for people who fix, build and maintain homes">
        <ul className="grid border-t border-line sm:grid-cols-2 lg:grid-cols-3 sm:gap-x-10">
          {industries.map(([name, idea]) => (
            <li key={name} className="border-b border-line py-4">
              <h3 className="font-semibold">{name}</h3>
              <p className="text-ink-2">{idea}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        id="pricing"
        title="See every dollar before you spend it"
        intro="Move the budget to compare plans. Fees are never folded into your ad spend."
        className="bg-surface"
      >
        <Pricing />
      </Section>

      <Section id="faq" title="Questions contractors ask first">
        <div className="max-w-3xl">
          <Accordion items={faq.map(([title, body]) => ({ title, body }))} />
        </div>
      </Section>

      <section className="on-navy bg-navy-950 text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:px-6">
          <h2 className="max-w-xl text-3xl font-semibold tracking-tight">
            See your company on TV before you spend a dollar on ads.
          </h2>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link href="/signup">Create your commercial</Link>
            </Button>
            <Button asChild size="lg" variant="onNavy">
              <Link href="/book-demo">Book a demo</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
