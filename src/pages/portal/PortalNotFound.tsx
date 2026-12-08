import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Button, Card } from '../../components/ui';

export default function PortalNotFound() {
  return (
    <Card className="py-16 text-center">
      <Compass className="mx-auto h-10 w-10 text-navy" />
      <h1 className="mt-3 text-xl font-bold text-ink">That page is not in the staff portal</h1>
      <p className="mt-2 text-sm text-ink-muted">It may have moved, or your role does not include it.</p>
      <div className="mt-5 flex justify-center gap-2">
        <Button to="/portal">Back to overview</Button>
        <Link to="/" className="inline-flex h-11 items-center rounded-lg px-4 text-sm font-semibold text-navy ring-1 ring-line hover:bg-mist">Public website</Link>
      </div>
    </Card>
  );
}
