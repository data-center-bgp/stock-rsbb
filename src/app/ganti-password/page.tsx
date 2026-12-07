import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { MUST_CHANGE_PASSWORD } from "@/lib/passwords";
import { FullLogo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ChangePasswordForm } from "@/components/login/ChangePasswordForm";
import { UserMenu } from "@/components/shell/UserMenu";

export const metadata: Metadata = { title: "Buat password baru — Stock RSBB" };

// Outside the (app) group on purpose: that layout sends everyone who still has a one-time
// password here, so this page must not be wrapped by it.
export default async function ChangePasswordPage() {
  const { user, profile } = await getSession();
  if (!user) redirect("/login");
  if (user.app_metadata?.[MUST_CHANGE_PASSWORD] !== true) redirect("/dashboard");

  return (
    <main className="flex flex-1 flex-col bg-background">
      <header className="flex items-center justify-end gap-2 px-4 py-4 sm:px-6">
        <ThemeToggle />
        <UserMenu name={profile?.full_name ?? null} email={user.email ?? ""} />
      </header>
      <div className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-surface px-6 py-8 sm:px-8">
          <FullLogo className="mx-auto mb-6 w-40" />
          <h1 className="text-balance text-center text-xl font-semibold tracking-tight">Buat password baru</h1>
          <p className="mb-6 mt-2 text-balance text-center text-sm leading-relaxed text-muted">
            Anda masuk dengan password sementara. Buat password Anda sendiri untuk melanjutkan. Password ini akan dipakai
            seterusnya sampai Anda meminta reset ke admin.
          </p>
          <ChangePasswordForm />
        </div>
      </div>
    </main>
  );
}
