import Timer from "./components/timer";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-black px-6 py-16">
      <h1 className="mb-12 text-sm font-medium uppercase tracking-[0.4em] text-zinc-500">
        Timer
      </h1>
      <Timer />
    </main>
  );
}
