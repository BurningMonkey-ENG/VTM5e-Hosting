import { redirect } from "next/navigation";

import { LogInForm } from "@/components/auth/auth-forms";
import { Welcome } from "@/components/auth/welcome";
import { currentUser } from "@/db/auth";

export default async function Page() {
  if (await currentUser()) redirect("/characters");
  return (
    <Welcome current="/login" next="">
      <LogInForm next="" />
    </Welcome>
  );
}
