import {
  Briefcase,
  Cpu,
  GraduationCap,
  Medal,
  Palette,
  Sparkles,
  Stethoscope,
} from "lucide-react";

const PROFESSIONS = [
  {
    title: "Doctor",
    subtitle: "Healing & Leading",
    icon: Stethoscope,
    floatClass: "empowerment-float",
    accent: "bg-blush/15 text-blush",
  },
  {
    title: "Engineer",
    subtitle: "Building the Future",
    icon: Cpu,
    floatClass: "empowerment-float-delayed",
    accent: "bg-navy/10 text-navy",
  },
  {
    title: "Teacher",
    subtitle: "Inspiring Minds",
    icon: GraduationCap,
    floatClass: "empowerment-float",
    accent: "bg-blush/15 text-blush",
  },
  {
    title: "Entrepreneur",
    subtitle: "Creating Impact",
    icon: Briefcase,
    floatClass: "empowerment-float-delayed",
    accent: "bg-navy/10 text-navy",
  },
  {
    title: "Artist",
    subtitle: "Expressing Boldly",
    icon: Palette,
    floatClass: "empowerment-float",
    accent: "bg-blush/15 text-blush",
  },
  {
    title: "Athlete",
    subtitle: "Breaking Limits",
    icon: Medal,
    floatClass: "empowerment-float-delayed",
    accent: "bg-navy/10 text-navy",
  },
];

export default function EmpowermentSection() {
  return (
    <section
      aria-labelledby="empowerment-heading"
      className="relative overflow-hidden bg-gradient-to-br from-lavender via-pure-white to-blush/10 py-14 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          <div className="empowerment-pulse inline-flex items-center gap-2 rounded-full bg-pure-white px-4 py-1.5 text-xs font-semibold text-blush shadow-sm ring-1 ring-blush/20">
            <Sparkles className="h-3.5 w-3.5" />
            Celebrating Every Woman
          </div>
          <h2
            id="empowerment-heading"
            className="mt-4 text-2xl font-bold tracking-tight text-navy sm:text-4xl"
          >
            For Every Woman. For Every Journey. For Every You.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink/75 sm:text-base">
            From hospital wards and tech labs to classrooms, studios, boardrooms,
            and stadiums—HappiHer supports your comfort every single day of the
            month.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {PROFESSIONS.map((prof) => {
            const Icon = prof.icon;
            return (
              <div
                key={prof.title}
                className={`${prof.floatClass} flex flex-col items-center rounded-2xl border border-blush/15 bg-pure-white p-5 text-center shadow-sm transition-shadow hover:shadow-md`}
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl ${prof.accent}`}
                >
                  <Icon className="h-7 w-7" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-navy">
                  {prof.title}
                </h3>
                <p className="mt-1 text-xs text-ink/65">{prof.subtitle}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
