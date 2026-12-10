import { redirect } from "next/navigation";

// Editing the profile now lives in Settings.
export default function EditProfileRedirect() { redirect("/settings?tab=profile"); }
