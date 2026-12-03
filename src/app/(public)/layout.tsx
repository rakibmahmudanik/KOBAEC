import { PublicHeader } from "@/components/layout/public-header";
import { PublicFooter } from "@/components/layout/public-footer";
import { getCurrentUser } from "@/lib/session";
import { isStaffRole } from "@/lib/permissions";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader
        session={
          user
            ? {
                name: user.name,
                dashboardHref: isStaffRole(user.systemRole) ? "/admin" : "/portal",
              }
            : null
        }
      />
      <main id="main" className="flex-1">{children}</main>
      <PublicFooter />
    </div>
  );
}
