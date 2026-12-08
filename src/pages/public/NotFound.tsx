import { Home } from 'lucide-react';
import { PageHero } from '../../components/public/shared';
import { Button } from '../../components/ui';

export default function NotFound() {
  return (
    <PageHero eyebrow="Page not found" title="We could not find that page" description="The link may have changed, or the listing may no longer be available. Here is where you can go next." image="/images/oltepesi.jpg">
      <div className="flex flex-wrap gap-3">
        <Button to="/" variant="primary" icon={<Home className="h-4 w-4" />}>
          Back to home
        </Button>
        <Button to="/land" variant="light">
          Browse land
        </Button>
        <Button to="/contact" variant="light">
          Contact us
        </Button>
      </div>
    </PageHero>
  );
}
