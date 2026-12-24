import type { Metadata } from "next";

import { ResetForm } from "@/components/auth/auth-forms";
import { FormPage } from "@/components/ui/form-page";

export const metadata: Metadata = { title: "New password" };

export default function Page() {
  return (
    <FormPage title="New password">
      <ResetForm />
    </FormPage>
  );
}
