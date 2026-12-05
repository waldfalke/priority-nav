import type { ReactNode } from 'react';
import { cn } from './utils';

export type BadgeTone = 'glass' | 'default' | 'muted' | 'accent';
export type BadgeSize = 'sm' | 'md';

type BadgeProps = React.HTMLAttributes<HTMLSpanElement> & {
  tone?: BadgeTone;
  size?: BadgeSize;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
  metric?: ReactNode;
  truncation?: boolean;
  minWidth?: number | 'auto';
  maxWidth?: number | 'auto';
  bg?: string;
};

export function Badge({
  tone = 'glass',
  size = 'sm',
  leadingIcon,
  trailingIcon,
  metric,
  truncation = false,
  minWidth,
  maxWidth,
  bg,
  className,
  children,
  ...props
}: BadgeProps) {
  const resolvedFontSize =
    size === 'sm' ? 'var(--ds-chip-font-size-sm)' : 'var(--ds-chip-font-size-md)';

  return (
    <span
      data-tone={tone}
      data-size={size}
      className={cn(
        'inline-flex items-center border',
        'bg-[var(--ds-badge-bg)] text-[var(--ds-badge-fg)] border-[var(--ds-badge-border)]',
        'shadow-[var(--ds-badge-shadow)]',
        'rounded-[var(--ds-chip-radius)]',
        'font-[var(--ds-chip-font-weight)]',
        'tracking-[var(--ds-chip-letter-spacing)]',
        'leading-[var(--ds-chip-line-height)]',
        typeof minWidth === 'number' ? 'min-w-[var(--ds-chip-min-width)]' : null,
        typeof maxWidth === 'number' ? 'max-w-[var(--ds-chip-max-width)]' : null,
        truncation && 'overflow-hidden',
        'data-[size=sm]:px-[var(--ds-chip-pad-x-sm)] data-[size=sm]:py-[var(--ds-chip-pad-y-sm)] data-[size=sm]:text-[var(--ds-chip-font-size-sm)]',
        'data-[size=md]:px-[var(--ds-chip-pad-x-md)] data-[size=md]:py-[var(--ds-chip-pad-y-md)] data-[size=md]:text-[var(--ds-chip-font-size-md)]',
        'data-[tone=default]:[--ds-badge-bg:var(--ds-badge-default-bg)] data-[tone=default]:[--ds-badge-fg:var(--ds-badge-default-fg)] data-[tone=default]:[--ds-badge-border:var(--ds-badge-default-border)] data-[tone=default]:[--ds-badge-shadow:var(--ds-badge-default-shadow)]',
        'data-[tone=muted]:[--ds-badge-bg:var(--ds-badge-muted-bg)] data-[tone=muted]:[--ds-badge-fg:var(--ds-badge-muted-fg)] data-[tone=muted]:[--ds-badge-border:var(--ds-badge-muted-border)] data-[tone=muted]:[--ds-badge-shadow:var(--ds-badge-muted-shadow)]',
        'data-[tone=accent]:[--ds-badge-bg:var(--ds-badge-accent-bg)] data-[tone=accent]:[--ds-badge-fg:var(--ds-badge-accent-fg)] data-[tone=accent]:[--ds-badge-border:var(--ds-badge-accent-border)] data-[tone=accent]:[--ds-badge-shadow:var(--ds-badge-accent-shadow)]',
        'data-[tone=glass]:[--ds-badge-bg:var(--ds-badge-glass-bg)] data-[tone=glass]:[--ds-badge-fg:var(--ds-badge-glass-fg)] data-[tone=glass]:[--ds-badge-border:var(--ds-badge-glass-border)] data-[tone=glass]:[--ds-badge-shadow:var(--ds-badge-glass-shadow)]',
        'gap-[var(--ds-chip-gap)]',
        truncation && 'max-w-full',
        className
      )}
      style={{
        ...props.style,
        fontSize: resolvedFontSize,
        lineHeight: 'var(--ds-chip-line-height)',
        ...(typeof minWidth === 'number'
          ? { ['--ds-chip-min-width' as any]: `${minWidth}px` }
          : null),
        ...(typeof maxWidth === 'number'
          ? { ['--ds-chip-max-width' as any]: `${maxWidth}px` }
          : null),
        ...(bg ? { ['--ds-badge-bg' as any]: bg } : null),
      }}
      {...props}
    >
      {leadingIcon && (
        <span
          data-slot="badge-icon"
          className="inline-flex items-center justify-center [&_svg]:h-[var(--ds-chip-icon-size)] [&_svg]:w-[var(--ds-chip-icon-size)]"
        >
          {leadingIcon}
        </span>
      )}
      <span
        data-slot="badge-text"
        className={cn(
          'inline-flex min-w-0',
          truncation && 'truncate'
        )}
      >
        {children}
      </span>
      {metric && (
        <span
          data-slot="badge-metric"
          className={cn(
            'inline-flex items-center font-[var(--ds-chip-font-weight)] text-[var(--ds-chip-metric-fg)] text-[length:var(--ds-chip-metric-font-size)] leading-[var(--ds-chip-metric-line-height)]',
            truncation && 'truncate'
          )}
        >
          {metric}
        </span>
      )}
      {trailingIcon && (
        <span
          data-slot="badge-icon"
          className="inline-flex items-center justify-center [&_svg]:h-[var(--ds-chip-icon-size)] [&_svg]:w-[var(--ds-chip-icon-size)]"
        >
          {trailingIcon}
        </span>
      )}
    </span>
  );
}
