import {
  ArrowDownRight,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  GraduationCap,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

interface LandingViewProps {
  onSignIn: () => void
  onRegister: () => void
}

const roles = [
  {
    title: 'Students',
    description:
      'Apply with frozen PDF resumes, track real-time status updates, manage interview schedules, and polish your CV with Atlas AI.',
    icon: GraduationCap,
    accent: 'from-cyan-100/90 to-sky-50/60 text-cyan-800',
  },
  {
    title: 'Employers',
    description:
      'Publish verified internship postings, inspect candidate CVs in-app, advance hiring stages, and schedule interviews effortlessly.',
    icon: BriefcaseBusiness,
    accent: 'from-indigo-100/90 to-blue-50/60 text-indigo-800',
  },
  {
    title: 'Placement Officers',
    description:
      'Govern company authenticity and posting quality before publication with full audit visibility.',
    icon: ShieldCheck,
    accent: 'from-teal-100/90 to-emerald-50/60 text-teal-800',
  },
]

const highlights = [
  'Immutable CV Snapshots',
  'Role-Based Access Control',
  'AI Career Assistant',
]

export function LandingView({ onSignIn, onRegister }: LandingViewProps) {
  return (
    <main className="min-h-screen px-5 pb-10 pt-5 sm:px-8 sm:pt-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex items-center justify-between gap-4">
          <a href="#" className="flex items-center gap-3" aria-label="Internship Atlas home">
            <span className="grid h-11 w-11 place-items-center rounded-2xl border border-white/80 bg-white/70 text-sm font-bold tracking-tight text-[#0f766e] shadow-sm backdrop-blur-xl">
              IA
            </span>
            <span>
              <span className="block text-sm font-bold tracking-tight text-[#0f2133] sm:text-base">
                Internship Atlas
              </span>
              <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#64829e] sm:text-[11px]">
                BUKC Career Portal
              </span>
            </span>
          </a>
          <nav className="flex items-center gap-2 sm:gap-3" aria-label="Account">
            <button
              type="button"
              onClick={onSignIn}
              className="quiet-transition rounded-full px-3 py-2 text-sm font-semibold text-[#3b556e] hover:bg-white/50 hover:text-[#0f2133] sm:px-4"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={onRegister}
              className="quiet-transition inline-flex items-center gap-2 rounded-full border border-[#0f766e]/15 bg-[#0f766e] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_rgba(15,118,110,0.18)] hover:bg-[#115e59] sm:px-5"
            >
              Get started <ArrowRight size={15} aria-hidden="true" />
            </button>
          </nav>
        </header>

        <section className="glass-panel relative mt-8 overflow-hidden rounded-[30px] px-6 py-10 sm:mt-12 sm:px-10 sm:py-14 lg:px-16 lg:py-[4.5rem]">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-cyan-200/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-36 left-1/3 h-72 w-72 rounded-full bg-indigo-200/30 blur-3xl" />
          <div className="relative max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#0f766e]/15 bg-white/60 px-3 py-1.5 text-[10px] font-bold tracking-[0.13em] text-[#0f766e] shadow-sm sm:text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#14b8a6]" />
              SEN 311 · INTERNSHIP MANAGEMENT PLATFORM
            </div>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-[1.12] tracking-[-0.045em] text-[#0f2133] sm:text-5xl lg:text-[3.7rem]">
              From application to offer, every stage clearly held.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-[#3b556e] sm:text-lg sm:leading-8">
              Internship Atlas connects students, verified employers, and placement officers in one clear career workspace. Keep every application grounded in a frozen CV snapshot, and get thoughtful support from AI career guidance.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onRegister}
                className="quiet-transition inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#0f766e] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,118,110,0.2)] hover:bg-[#115e59]"
              >
                Create free account <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onSignIn}
                className="quiet-transition inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#8da9bd]/35 bg-white/50 px-6 text-sm font-semibold text-[#24435b] hover:border-[#0f766e]/30 hover:bg-white/75"
              >
                Sign in to workspace <ArrowDownRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <div className="relative mt-11 hidden max-w-3xl items-center gap-3 border-t border-[#8da9bd]/20 pt-6 sm:flex">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/80 bg-white/70 text-[#0f766e]">
              <Sparkles size={17} aria-hidden="true" />
            </span>
            <p className="text-sm leading-6 text-[#3b556e]">
              One trusted place to move from searching to starting your career.
            </p>
          </div>
        </section>

        <section className="mt-12 sm:mt-16" aria-labelledby="roles-title">
          <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">
                Built around your journey
              </p>
              <h2 id="roles-title" className="mt-2 text-2xl font-semibold tracking-tight text-[#0f2133] sm:text-3xl">
                Every role, moving forward.
              </h2>
            </div>
            <span className="hidden pb-1 text-sm text-[#64829e] sm:block">A clearer path, together</span>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {roles.map(({ title, description, icon: Icon, accent }) => (
              <article key={title} className="glass-panel rounded-[22px] p-5 sm:p-6">
                <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${accent}`}>
                  <Icon size={21} strokeWidth={1.8} aria-hidden="true" />
                </span>
                <h3 className="mt-5 text-lg font-semibold tracking-tight text-[#0f2133]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#3b556e]">{description}</p>
              </article>
            ))}
          </div>
        </section>

        <footer className="mt-9 flex flex-wrap items-center justify-center gap-x-7 gap-y-3 rounded-2xl border border-white/70 bg-white/35 px-5 py-5 text-xs font-medium text-[#3b556e] backdrop-blur-lg sm:mt-10 sm:gap-x-10 sm:text-sm">
          {highlights.map((highlight) => (
            <span key={highlight} className="inline-flex items-center gap-2">
              <Check size={15} className="text-[#0f766e]" aria-hidden="true" />
              {highlight}
            </span>
          ))}
        </footer>
      </div>
    </main>
  )
}
