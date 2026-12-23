import React from 'react';

const VARIANT_CLASSES = {
  primary:
    'bg-sidebar text-cream hover:bg-charcoal-deep border border-sidebar shadow-sm focus-visible:ring-teal-accent',
  secondary:
    'bg-ivory text-charcoal hover:bg-cream border border-beige hover:border-beige-strong focus-visible:ring-teal-accent',
  ghost:
    'bg-transparent text-warm-gray hover:text-charcoal hover:bg-cream-subtle border border-transparent focus-visible:ring-teal-accent',
};

const SIZE_CLASSES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-cream disabled:pointer-events-none disabled:opacity-50 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
