import { useState } from "react";
import { ChevronLeft, ChevronRight, Quote, Star } from "lucide-react";

const SAMPLE_REVIEWS = [
  {
    name: "Ananya S.",
    city: "Bengaluru",
    rating: 5,
    quote:
      "The Organic Cotton Day Pads are genuinely rash-free, and the Deluxe Box with dark chocolate felt like a warm hug.",
  },
  {
    name: "Meera R.",
    city: "Mumbai",
    rating: 5,
    quote:
      "Partial COD (50/50) made it super easy to try HappiHer for the first time. Packaging is discreet, thoughtful, and fast.",
  },
  {
    name: "Priya K.",
    city: "Pune",
    rating: 5,
    quote:
      "I love customizing my monthly box with cramp patches and chamomile tea. The monthly reminder keeps me stocked on time.",
  },
];

export default function ReviewsCarousel() {
  const [index, setIndex] = useState(0);

  const prev = () =>
    setIndex((i) => (i === 0 ? SAMPLE_REVIEWS.length - 1 : i - 1));
  const next = () =>
    setIndex((i) => (i === SAMPLE_REVIEWS.length - 1 ? 0 : i + 1));

  const current = SAMPLE_REVIEWS[index];

  return (
    <section className="bg-pure-white py-14 sm:py-16">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="text-center">
          <span className="text-xs font-semibold uppercase tracking-widest text-blush">
            Community Love
          </span>
          <h2 className="mt-2 text-2xl font-bold text-navy sm:text-3xl">
            Trusted by Women Across India
          </h2>
        </div>

        <div className="mt-8 rounded-3xl border border-blush/20 bg-lavender/60 p-6 sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous review"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pure-white text-navy shadow-sm hover:text-blush"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex-1 text-center">
              <Quote className="mx-auto h-7 w-7 text-blush/60" />
              <div className="mt-3 flex justify-center gap-1">
                {Array.from({ length: current.rating }).map((_, idx) => (
                  <Star
                    key={idx}
                    className="h-4 w-4 fill-blush text-blush"
                  />
                ))}
              </div>
              <p className="mt-4 text-base font-medium leading-relaxed text-navy sm:text-lg">
                &ldquo;{current.quote}&rdquo;
              </p>
              <p className="mt-4 text-sm font-semibold text-blush">
                {current.name} &bull; {current.city}
              </p>
            </div>

            <button
              type="button"
              onClick={next}
              aria-label="Next review"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-pure-white text-navy shadow-sm hover:text-blush"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-6 flex justify-center gap-2">
            {SAMPLE_REVIEWS.map((rev, idx) => (
              <button
                key={rev.name}
                type="button"
                aria-label={`View review by ${rev.name}`}
                onClick={() => setIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === index ? "w-6 bg-blush" : "w-2 bg-blush/30"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
