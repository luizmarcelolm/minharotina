"use server";

import { redirect } from "next/navigation";
import { INVALID_INVITE_MESSAGE } from "../../lib/invite";
import { registerWithInvite } from "../signup";

export type SignupFormState = { error?: string };

export async function signupAction(
  token: string,
  _prev: SignupFormState,
  formData: FormData,
): Promise<SignupFormState> {
  const result = await registerWithInvite(token, {
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!result.ok) {
    return { error: result.error === "INVALID_INVITE" ? INVALID_INVITE_MESSAGE : result.error };
  }
  redirect("/hoje");
}
