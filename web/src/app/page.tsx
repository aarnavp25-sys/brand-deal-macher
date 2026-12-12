import { cookies } from "next/headers";
import { Landing } from "@/components/Landing";

// Home page (public). The 3D gate stands in front of the thread world until the visitor presses "Enter experience"
// once in this browser session (session cookie k_entered); after that every home link opens the thread world
// directly (user, 2026-12-12: "home button dabake ... woh page pe aau jo gate dabane ke baad khulta hai").
export default async function Home() {
  const entered = (await cookies()).get("k_entered")?.value === "1";
  return <Landing gate={!entered} />;
}
