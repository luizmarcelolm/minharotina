import { connect, schema } from "../db/connect";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL não configurada.");

export const db = connect(url);
export { schema };
