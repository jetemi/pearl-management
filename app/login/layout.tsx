import { Bricolage_Grotesque } from "next/font/google";

const display = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`${display.variable} font-sans`}>{children}</div>;
}
