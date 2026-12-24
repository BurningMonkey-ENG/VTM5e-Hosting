import type { Metadata } from "next";

import { LogInForm } from "../../../components/auth-forms";
import { FormPage, queryValue } from "../../../components/form-page";

export const metadata: Metadata = { title: "Log in" };

export default async function Page({ searchParams }: PageProps<"/login">) {
  return (
    <FormPage title="Log in">
      <LogInForm next={await queryValue(searchParams, "next")} />
    </FormPage>
  );
}
