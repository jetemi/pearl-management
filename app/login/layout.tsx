import { displayFont } from "@/lib/fonts";

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${displayFont.variable} estate-theme`}>{children}</div>
  );
}
