import './globals.css';

export const metadata = {
  title: 'NextGen Interview Platform',
  description: 'AI-monitored, secure WebRTC interview platform',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
