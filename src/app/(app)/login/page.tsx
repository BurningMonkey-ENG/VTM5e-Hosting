import type { Metadata } from "next";

import { LogInForm } from "../../../components/auth-forms";
import { queryValue } from "../../../components/form-page";
import { Welcome } from "../../../components/welcome";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  const next = await queryValue(searchParams, "next");
  return (
    <Welcome current="/login" next={next}>
      <LogInForm next={next} />
    </Welcome>
  );
}
