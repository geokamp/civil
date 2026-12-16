import Logo from "@/components/Logo";
import Year from "@/components/Year";
import type { Dictionary } from "@/lib/i18n";

type Props = { name: string; t: Dictionary["footer"]; children?: React.ReactNode };

export default function Footer({ name, t, children }: Props) {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-steel sm:flex-row sm:items-end sm:justify-between sm:px-8">
        <div className="space-y-6">
          <Logo className="h-12 w-auto text-graphite" />
          {children}
        </div>
        <p>
          © <Year buildYear={new Date().getFullYear()} /> {name}. {t.rights}
        </p>
      </div>
    </footer>
  );
}
