import { AppNav } from "@/components/AppNav";
import { NamePopup } from "@/components/NamePopup";
import { requireBrand } from "@/lib/auth";
import { AppWorld } from "@/components/world/AppWorld";

/** Shell for every signed-in page (Google sign-in required). Checks the login with Supabase Auth before rendering. */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const brand = await requireBrand();
  return (
    <div className="min-h-[100dvh]">
      <AppWorld />
      <AppNav name={brand.name} email={brand.email} avatar={brand.avatar} />
      <main className="mx-auto max-w-6xl px-5 py-8 md:px-8 md:py-12">{children}</main>
      {/* Right after Google sign-in: "What is your name?" until the brand answers it (user, 2026-11-27). */}
      {!brand.chatName && <NamePopup />}
    </div>
  );
}
