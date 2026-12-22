export function AmbientMesh({ id }: { id: string }) {
  return (
    <svg className="hero-mesh" aria-hidden="true" viewBox="0 0 800 400" preserveAspectRatio="none">
      <defs>
        <radialGradient id={`${id}-warm`} cx="0%" cy="0%" r="80%">
          <stop offset="0%" stopColor="#F59E0B" stopOpacity=".55" />
          <stop offset="100%" stopColor="#F59E0B" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-deep`} cx="100%" cy="100%" r="80%">
          <stop offset="0%" stopColor="#C2410C" stopOpacity=".55" />
          <stop offset="100%" stopColor="#C2410C" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="800" height="400" fill={`url(#${id}-warm)`} />
      <rect width="800" height="400" fill={`url(#${id}-deep)`} />
    </svg>
  );
}
