import { cn } from '../lib/cn'
import { institution } from '../lib/institution'

interface BrandMarkProps {
  compact?: boolean
  className?: string
  showDepartment?: boolean
}

export function BrandMark({ compact = false, className, showDepartment = true }: BrandMarkProps) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-[0_18px_48px_rgba(0,0,0,0.35)]">
        {institution.logoUrl ? (
          <img src={institution.logoUrl} alt={`${institution.name} logo`} className="h-full w-full object-contain p-1.5" loading="eager" />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-sm font-black text-slate-950">CC</div>
        )}
      </div>
      {!compact ? (
        <div className="min-w-0">
          <p className="text-[0.65rem] uppercase tracking-[0.38em] text-amber-300/90">{institution.name}</p>
          <p className="mt-1 text-lg font-semibold text-white">CampusConnect</p>
          {showDepartment ? <p className="text-sm text-slate-300">{institution.tagline}</p> : null}
        </div>
      ) : null}
    </div>
  )
}
