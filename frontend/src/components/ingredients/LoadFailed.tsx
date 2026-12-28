import Button from '../ui/Button';

/** The page couldn't load: why, and a way to try again. */
export default function LoadFailed({ error, retry }: { error: string; retry: () => void }) {
  return (
    <div className="library-message">
      <p role="alert">Couldn't load your ingredients: {error}</p>
      <Button variant="secondary" size="sm" onClick={retry}>Try again</Button>
    </div>
  );
}
