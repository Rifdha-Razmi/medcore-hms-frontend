import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ROLE_HOME } from "@/constants/roles";
import { SESSION_COOKIE } from "@/constants/routes";
import { Role } from "@/types";

export default async function Home() {
  const role = (await cookies()).get(SESSION_COOKIE)?.value as Role | undefined;
  redirect(role && ROLE_HOME[role] ? ROLE_HOME[role] : "/login");
}
