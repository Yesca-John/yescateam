// The logo and camp title artwork are white PNGs made for dark backgrounds.
// On the light theme we use them as a mask and paint them in the camp ink.
export function InkImage({
  src,
  label,
  className = '',
  color = 'var(--ink)',
}: {
  src: string;
  label: string;
  className?: string;
  color?: string;
}) {
  return (
    <span
      role="img"
      aria-label={label}
      className={`block ${className}`}
      style={{
        backgroundColor: color,
        WebkitMaskImage: `url(${src})`,
        maskImage: `url(${src})`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
      }}
    />
  );
}
