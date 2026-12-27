export default function SeismoWave({ width = 120, height = 34, loop = false, className = '' }) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 34"
      fill="none"
      aria-hidden="true"
      className={`seismo-svg ${className}`}
    >
      <path
        pathLength="1"
        d="M2 17h20l5-6 5 12 6-18 7 24 6-15 5 8 4-5h58"
        className={`seismo-path ${loop ? 'seismo-path--loop' : ''}`}
      />
    </svg>
  );
}
