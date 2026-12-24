import { redirect } from "next/navigation";

import { LogInForm } from "../../components/auth-forms";
import { Welcome } from "../../components/welcome";
import { currentUser } from "../../db/auth";

export default async function Page() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <Welcome current="/login" next="">
      <LogInForm next="" />
    </Welcome>
  );
}
