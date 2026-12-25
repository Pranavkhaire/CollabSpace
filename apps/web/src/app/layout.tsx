import "./style.css";
export const metadata = {
  title: "CollabSpace • One workspace. Endless collaboration.",
  description: "Chat, write, sketch and code with your team in real time.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
