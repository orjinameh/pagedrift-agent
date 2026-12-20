import "./globals.css"

export const metadata = {
  title: "PageDrift",
  description: "Finds and fixes pagination bugs where rows repeat or vanish when new data arrives mid-scroll",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}