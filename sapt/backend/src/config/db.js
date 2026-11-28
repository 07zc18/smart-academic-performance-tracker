import dotenv from 'dotenv';
import { createClient } from '@libsql/client';

dotenv.config();

if (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN) {
  throw new Error(
    'TURSO_DATABASE_URL and TURSO_AUTH_TOKEN must be configured.'
  );
}

const client = createClient({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN
});

function mapError(error) {
  const message = error?.message || 'Database operation failed.';

  if (/UNIQUE constraint failed:\s*users\.email/i.test(message)) {
    const duplicateError = new Error(message);
    duplicateError.code = 'ER_DUP_ENTRY';
    return duplicateError;
  }

  return error;
}

function normalizeArgs(args = []) {
  if (Array.isArray(args)) {
    return args.map(value => value === undefined ? null : value);
  }

  return args;
}

function convertResult(result) {
  if (result.columns.length > 0) {
    const rows = result.rows.map(row =>
      Object.fromEntries(
        result.columns.map(column => [column, row[column]])
      )
    );

    return [rows, []];
  }

  return [{
    insertId: result.lastInsertRowid === undefined
      ? undefined
      : Number(result.lastInsertRowid),
    affectedRows: result.rowsAffected
  }, []];
}

async function executeWith(target, sql, args = []) {
  try {
    const result = await target.execute({
      sql,
      args: normalizeArgs(args)
    });

    return convertResult(result);
  } catch (error) {
    throw mapError(error);
  }
}

export const pool = {
  execute(sql, args = []) {
    return executeWith(client, sql, args);
  },

  query(sql, args = []) {
    return executeWith(client, sql, args);
  },

  async getConnection() {
    let transaction = null;

    return {
      async beginTransaction() {
        if (transaction) {
          throw new Error('A transaction is already active.');
        }

        transaction = await client.transaction('write');
      },

      async execute(sql, args = []) {
        if (!transaction) {
          throw new Error('No active database transaction.');
        }

        return executeWith(transaction, sql, args);
      },

      async query(sql, args = []) {
        if (!transaction) {
          throw new Error('No active database transaction.');
        }

        return executeWith(transaction, sql, args);
      },

      async commit() {
        if (!transaction) return;

        const current = transaction;
        transaction = null;
        await current.commit();
      },

      async rollback() {
        if (!transaction) return;

        const current = transaction;
        transaction = null;
        await current.rollback();
      },

      release() {
        if (transaction) {
          const current = transaction;
          transaction = null;
          void current.rollback().catch(() => {});
        }
      }
    };
  }
};
