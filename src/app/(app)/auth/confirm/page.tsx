import type { Metadata } from "next";

import { ConfirmForm } from "../../../../components/auth-forms";
import { FormPage, queryValue } from "../../../../components/form-page";

export const metadata: Metadata = { title: "Confirm", referrer: "no-referrer" };

/** Where the links in our emails lead. See supabase/templates. */
export default async function Page({ searchParams }: PageProps<"/auth/confirm">) {
  const type = await queryValue(searchParams, "type");
  return (
    <FormPage title={type === "recovery" ? "Reset password" : "Almost done"}>
      <ConfirmForm token={await queryValue(searchParams, "token_hash")} type={type} />
    </FormPage>
  );
}
