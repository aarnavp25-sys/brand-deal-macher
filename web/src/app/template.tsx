/** Every page fades in when it opens (redesign 2026-12-11, page-transition-animation skill: template.tsx re-mounts on
 *  each navigation, unlike layout.tsx). Opacity only: a transform here would turn this wrapper into the containing
 *  block of fixed elements (the chat frame, the landing nav) for the length of the animation. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
