import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { auth } from "@/auth";
import { isStaffRole } from "@/lib/permissions";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const user = session?.user;

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader
        session={
          user
            ? {
                name: user.name ?? "Account",
                dashboardHref: isStaffRole(user.systemRole) ? "/admin" : "/portal",
              }
            : null
        }
      />
      <main className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
