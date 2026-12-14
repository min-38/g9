import Link from "next/link";
import { t } from "@/i18n";

export default function Home() {
  return (
    <main>
      <h1>{t("title")}</h1>
      <Link href="/play">{t("enter")}</Link>
    </main>
  );
}
