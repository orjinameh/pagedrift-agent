import Image from "next/image"

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <h1 className="heading-3 font-light tracking-wide">
        PageDrift
      </h1>
      <p className="mt-4 text-lg">
        Finds and fixes pagination bugs where rows repeat or vanish when
        new data arrives mid-scroll
      </p>
    </main>
  )
}