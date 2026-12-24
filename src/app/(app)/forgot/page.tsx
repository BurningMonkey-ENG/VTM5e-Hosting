import type { Metadata } from "next";

import { ForgotForm } from "@/components/auth/auth-forms";
import { FormPage } from "@/components/ui/form-page";

export const metadata: Metadata = { title: "Reset password" };

export default function Page() {
  return (
    <FormPage title="Reset password">
      <ForgotForm />
    </FormPage>
  );
}
