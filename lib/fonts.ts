import { Bricolage_Grotesque } from "next/font/google";

/**
 * Display face for the estate app (sign-in, shells, page titles).
 * Imported only by estate layouts so the CBAP app doesn't preload it.
 */
export const displayFont = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  display: "swap",
});
