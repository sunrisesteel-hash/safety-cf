import { connect } from '@tidbcloud/serverless';
export const db = env => connect({ url: env.TIDB_DATABASE_URL });
export const json = (o, s = 200) => Response.json(o, { status: s });
