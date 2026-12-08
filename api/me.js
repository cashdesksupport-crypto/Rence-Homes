import { authenticate, withHandler } from './helpers.js';

export default withHandler(async (req) => {
  const ctx = await authenticate(req);
  return { user: { id: ctx.user.id, email: ctx.user.email }, profile: ctx.profile };
});
