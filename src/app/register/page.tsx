import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { authMethods } from "@/auth-methods";
import { LoginForm } from "../login/login-form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  if ((await auth())?.user) redirect("/");
  return <LoginForm mode="register" googleEnabled={authMethods.google} emailEnabled={authMethods.email} />;
}
