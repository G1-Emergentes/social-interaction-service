import { body } from '../../shared/interfaces/httpSupport.js';

export function profileController(router, { commands, queries }) {
  router.get('/me', async (req, res) => res.json(await queries.get(req.userId, req.userId)));

  router.put('/me', async (req, res) => {
    await commands.update(req.userId, body(req));
    res.json(await queries.get(req.userId, req.userId));
  });

  router.get('/people', async (req, res) => res.json({ items: await queries.search(req.userId, req.query.q) }));

  router.get('/people/:id', async (req, res) => res.json(await queries.get(req.userId, req.params.id)));

  router.put('/people/:id/follow', async (req, res) => {
    await commands.follow(req.userId, req.params.id);
    res.status(204).end();
  });

  router.delete('/people/:id/follow', async (req, res) => {
    await commands.unfollow(req.userId, req.params.id);
    res.status(204).end();
  });
}
