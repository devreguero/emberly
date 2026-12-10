import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { authMethods } from "@/auth-methods";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if ((await auth())?.user) redirect("/");
  return <LoginForm mode="login" googleEnabled={authMethods.google} emailEnabled={authMethods.email} />;
}
