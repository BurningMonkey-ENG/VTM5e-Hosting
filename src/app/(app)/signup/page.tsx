import type { Metadata } from "next";

import { SignUpForm } from "../../../components/auth-forms";
import { FormPage, queryValue } from "../../../components/form-page";

export const metadata: Metadata = { title: "Create account" };

export default async function Page({ searchParams }: PageProps<"/signup">) {
  return (
    <FormPage title="Create account">
      <SignUpForm next={await queryValue(searchParams, "next")} />
    </FormPage>
  );
}
