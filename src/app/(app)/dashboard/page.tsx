import { redirect } from "next/navigation";

/** The old address of the characters and chronicles, kept for bookmarks. */
export default function Page() {
  redirect("/characters");
}
