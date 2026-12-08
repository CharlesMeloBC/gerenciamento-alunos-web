import { redirect } from "next/navigation";

// A raiz do site leva direto para a tela de login.
export default function Home() {
  redirect("/login");
}
