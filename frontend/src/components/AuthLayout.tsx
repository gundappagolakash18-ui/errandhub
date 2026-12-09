import type { ReactNode } from 'react';
import { ArrowUpRight, BadgeCheck, Clock3, MapPin } from 'lucide-react';
import Logo from './Logo';

interface AuthLayoutProps {
  children: ReactNode;
  eyebrow: string;
  title: string;
  subtitle: string;
}

const AuthLayout = ({ children, eyebrow, title, subtitle }: AuthLayoutProps) => (
  <div className="auth-scene min-h-screen px-4 py-5 sm:px-6 sm:py-8 lg:px-10">
    <div className="mx-auto flex max-w-[1380px] items-center justify-between pb-6 sm:pb-8">
      <Logo />
      <div className="hidden items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-primary-800 sm:flex">
        <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_5px_rgba(16,185,129,0.12)]" />
        Your neighborhood, on demand
      </div>
    </div>

    <main className="auth-shell mx-auto grid max-w-[1380px] overflow-hidden rounded-[2rem] lg:grid-cols-[1.04fr_0.96fr]">
      <section className="relative min-h-[270px] overflow-hidden lg:min-h-[720px]" aria-label="ErrandHub local delivery service">
        <img
          src="/images/errandhub-hero.png"
          alt="An ErrandHub runner delivering groceries on a teal scooter"
          className="absolute inset-0 h-full w-full object-cover object-[52%_45%] max-lg:object-[50%_38%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-primary-950/95 via-primary-950/15 to-transparent max-lg:bg-gradient-to-t max-lg:from-primary-950/90 max-lg:via-primary-950/20" />
        <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-9 lg:p-12">
          <div className="mb-5 hidden w-fit items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-2 text-xs font-semibold backdrop-blur-xl sm:flex">
            <BadgeCheck className="h-4 w-4 text-mint-200" />
            Trusted help, right around the corner
          </div>
          <h2 className="max-w-lg text-3xl font-extrabold leading-[1.08] tracking-[-0.045em] sm:text-4xl lg:text-[3.25rem]">
            More time for you.<br />Less running around.
          </h2>
          <p className="mt-4 hidden max-w-md text-sm leading-6 text-white/75 sm:block lg:text-base">
            From groceries to pickups, get everyday tasks done by verified runners in your community.
          </p>
          <div className="mt-7 hidden flex-wrap gap-3 lg:flex">
            <div className="hero-stat">
              <Clock3 className="h-4 w-4 text-mint-200" />
              <span>Real-time tracking</span>
            </div>
            <div className="hero-stat">
              <MapPin className="h-4 w-4 text-mint-200" />
              <span>Local runners</span>
            </div>
          </div>
        </div>
        <div className="absolute right-6 top-6 hidden h-12 w-12 place-items-center rounded-full border border-white/30 bg-white/15 text-white backdrop-blur-xl lg:grid">
          <ArrowUpRight className="h-5 w-5" />
        </div>
      </section>

      <section className="flex items-center bg-white/55 p-6 backdrop-blur-2xl sm:p-10 lg:p-12 xl:p-16">
        <div className="mx-auto w-full max-w-[500px] py-2">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-primary-600">{eyebrow}</p>
          <h1 className="text-[2.15rem] font-extrabold leading-tight tracking-[-0.045em] text-primary-950 sm:text-[2.65rem]">{title}</h1>
          <p className="mb-8 mt-3 text-sm leading-6 text-slate-600 sm:text-base">{subtitle}</p>
          {children}
        </div>
      </section>
    </main>

    <p className="mx-auto max-w-[1380px] pt-6 text-center text-xs text-slate-500">
      Secure authentication powered by Supabase · Your data stays protected
    </p>
  </div>
);

export default AuthLayout;
