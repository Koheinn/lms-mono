import { learningSteps } from "@/lib/mock/client-data";

export function HowItWorks() {
  return (
    <section className="border-y bg-muted/40">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            How it works
          </h2>
          <p className="mt-1 text-muted-foreground">
            A clear path from student registration to deep learning—and optional
            teaching after admin approval.
          </p>
        </div>
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {learningSteps.map((item) => (
            <li
              key={item.step}
              className="rounded-2xl border bg-card p-5 shadow-sm"
            >
              <p className="text-sm font-semibold text-primary">{item.step}</p>
              <h3 className="mt-2 text-base font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {item.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
