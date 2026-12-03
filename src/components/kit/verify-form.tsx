import { buttonClass } from "./button";
import { cn } from "./cn";
import { controlClass } from "./field";

/** Plain GET form: works without JavaScript. Agent: match `name` to the param /verify already reads. */
export function VerifyForm({ defaultValue, action = "/verify", name = "id" }: { defaultValue?: string; action?: string; name?: string }) {
  return (
    <form action={action} method="get" className="max-w-form">
      <label htmlFor="membership-id" className="mb-1.5 block text-small font-medium">Membership ID</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input id="membership-id" name={name} required defaultValue={defaultValue} placeholder="KOBAEC-2026-001" autoCapitalize="characters" autoComplete="off" spellCheck={false} className={cn(controlClass, "h-12 font-mono sm:flex-1")} />
        <button type="submit" className={buttonClass({ size: "lg" })}>Verify membership</button>
      </div>
      <p className="mt-2 text-small text-muted-foreground">The ID is printed on the agency&apos;s certificate.</p>
    </form>
  );
}
