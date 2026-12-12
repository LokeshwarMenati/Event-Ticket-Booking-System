import { env } from './config/env';
import app from './app';

app.listen(env.port, () => {
  console.log(`Eventora API server running on http://localhost:${env.port}`);
});
