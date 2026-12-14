import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import { authRouter } from './routes/auth';
import { transactionsRouter } from './routes/transactions';
import { budgetsRouter } from './routes/budgets';
import { statsRouter } from './routes/stats';
import { syncRouter } from './routes/sync';
import { notFound, errorHandler } from './middleware/error';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from './constants';

export function createApp() {
  const app = express();

  app.use(helmet());
  // Mobile apps send no Origin header, so requests without one are allowed.
  app.use(cors({ origin: env.corsOrigins, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true, time: Date.now() }));
  app.get('/api/categories', (_req, res) =>
    res.json({ expense: EXPENSE_CATEGORIES, income: INCOME_CATEGORIES }),
  );

  app.use('/api/auth', authRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/budgets', budgetsRouter);
  app.use('/api/stats', statsRouter);
  app.use('/api/sync', syncRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
