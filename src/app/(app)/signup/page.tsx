import type { Metadata } from "next";

import { SignUpForm } from "../../../components/auth-forms";
import { queryValue } from "../../../components/form-page";
import { Welcome } from "../../../components/welcome";

export const metadata: Metadata = { title: "Create account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  const next = await queryValue(searchParams, "next");
  return (
    <Welcome current="/signup" next={next}>
      <SignUpForm next={next} />
    </Welcome>
  );
}
