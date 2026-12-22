import "@fontsource-variable/inter";
import "./globals.css";
export const metadata = {
  title: "Forma · Surface Studio",
  description: "Explore materials in your space.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
