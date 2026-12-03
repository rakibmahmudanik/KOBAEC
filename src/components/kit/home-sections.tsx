import Link from "next/link";
import { buttonClass } from "./button";
import { Container, Section } from "./layout";
import { VerifyForm } from "./verify-form";

export function HomeHero() {
  return (
    <section className="border-b bg-card py-14 md:py-24">
      <Container>
        <h1 className="max-w-[16ch] text-display font-semibold">Check an agency before you pay</h1>
        <p className="mt-4 mb-8 max-w-xl text-muted-foreground">KOBAEC is the association of Bangladeshi education consultancies working on study in Korea. Confirm any member&apos;s status by membership ID.</p>
        <VerifyForm />
        <p className="mt-6 text-small"><Link href="/apply" className="text-primary underline underline-offset-4">Apply for membership</Link></p>
      </Container>
    </section>
  );
}

const pillars = [
  ["Published standards", "Members accept written rules. Each acceptance is recorded against the exact policy version."],
  ["Verifiable membership", "Anyone can confirm an agency's ID, status and good standing before money changes hands."],
  ["Real consequences", "Complaints follow a formal process, up to suspension or termination of membership."],
] as const;

export function Accountability() {
  return (
    <Section title="How accountability works" muted>
      <div className="grid gap-8 md:grid-cols-3 md:gap-0 md:divide-x">
        {pillars.map(([title, text]) => (
          <div key={title} className="md:px-6 md:first:pl-0">
            <h3 className="text-h3 font-semibold">{title}</h3>
            <p className="mt-2 text-small text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}

const steps = [
  ["Submit the application", "Agency and owner details, supporting documents and the fee receipt."],
  ["Review and interview", "The secretariat checks documents and may ask for clarification or an interview."],
  ["Approval and onboarding", "You receive a membership ID, certificate and access to the member portal."],
] as const;

export function JoinSteps({ fee, reviewTime }: { fee: string; reviewTime: string }) {
  return (
    <Section title="Joining KOBAEC">
      <ol className="max-w-reading">
        {steps.map(([title, text], i) => (
          <li key={title} className="grid grid-cols-[2rem_1fr] gap-3 border-t py-4">
            <span className="font-mono text-small text-muted-foreground">{i + 1}</span>
            <div><h3 className="text-h3 font-semibold">{title}</h3><p className="text-small text-muted-foreground">{text}</p></div>
          </li>
        ))}
      </ol>
      <p className="my-4 text-small text-muted-foreground">Annual fee {fee}. Typical review {reviewTime}.</p>
      <Link href="/apply" className={buttonClass({ variant: "secondary" })}>Start an application</Link>
    </Section>
  );
}
