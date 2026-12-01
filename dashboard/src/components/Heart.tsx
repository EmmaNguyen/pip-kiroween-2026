export function Heart({ filled }: { filled: boolean }) {
  return (
    <svg className={`heart ${filled ? "full" : "empty"}`} viewBox="0 0 24 22" aria-hidden="true">
      <path
        d="M12 21 C4 14 1.5 10 1.5 6.5 C1.5 3.5 4 1.5 6.5 1.5 C9 1.5 11 3 12 5 C13 3 15 1.5 17.5 1.5 C20 1.5 22.5 3.5 22.5 6.5 C22.5 10 20 14 12 21Z"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
