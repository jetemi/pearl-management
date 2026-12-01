import { displayFont } from "@/lib/fonts";
import { InteractionFeedback } from "@/components/shell/interaction-feedback";

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`${displayFont.variable} estate-theme`}>
      {children}
      <InteractionFeedback />
    </div>
  );
}
