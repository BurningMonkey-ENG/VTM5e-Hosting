import type { Metadata } from "next";

import { ResetForm } from "../../../components/auth-forms";
import { FormPage } from "../../../components/form-page";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <FormPage title="New password">
      <ResetForm />
    </FormPage>
  );
}
