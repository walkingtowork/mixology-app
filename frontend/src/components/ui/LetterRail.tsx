interface Props {
  letters: string[];
  active: string | undefined;
  onJump: (letter: string) => void;
}

/** The A–Z rail beside a long list (see useCurrentLetter). */
export default function LetterRail({ letters, active, onJump }: Props) {
  return (
    <nav className="library-rail" aria-label="Jump to letter">
      {letters.map(letter => (
        <button
          key={letter}
          type="button"
          aria-label={`Jump to ${letter}`}
          aria-current={active === letter ? 'true' : undefined}
          onClick={() => onJump(letter)}
        >
          {letter}
        </button>
      ))}
    </nav>
  );
}
