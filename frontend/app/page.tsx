import { redirect } from "next/navigation";

/**
 * Root route. Authenticated users are sent to the dashboard (middleware already redirects
 * unauthenticated users to /login before this runs).
 */
export default function Home() {
  redirect("/dashboard");
}
