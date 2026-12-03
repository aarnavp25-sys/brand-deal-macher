import { CreatorShell } from "@/components/creator/CreatorShell";

/** Shared frame for the legal pages. The contact email comes from PUBLIC_CONTACT_EMAIL (kept out of the public repo). */
export function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  const contact = process.env.PUBLIC_CONTACT_EMAIL;
  return (
    <CreatorShell>
      <article className="max-w-2xl leading-relaxed [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-semibold [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="display text-3xl font-extrabold md:text-4xl">{title}</h1>
        <p className="text-sm text-muted">Last updated 4 December 2026</p>
        {children}
        <h2>Contact</h2>
        <p>{contact ? <>Write to <a className="underline" href={`mailto:${contact}`}>{contact}</a>.</> : "Use the contact on this website's home page."}</p>
      </article>
    </CreatorShell>
  );
}
