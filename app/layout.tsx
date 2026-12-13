import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "Nexora · Аналитика бизнеса",
  description: "Демонстрационная платформа аналитики и прогнозов",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
