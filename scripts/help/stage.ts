/* One sample school to record in: its own database and its own server. */
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { join, resolve } from "node:path";
import { sleep } from "./browser";

/** A school day, so there are lessons, tasks, and attendance to show. */
export const NOW = process.env.FAKE_NOW ?? "2026-11-17T09:10:00+07:00";
type Mode = "saas" | "self_host" | "demo";
/** The built copies of the app that prepare.sh made. The mode is baked in, so there is one for each. */
const APPS = process.env.HELP_APPS ?? "";
const CONTAINER = process.env.HELP_DB_CONTAINER ?? "schoolio_help_db";
const DB_PORT = process.env.HELP_DB_PORT ?? "55439";
const TEMPLATE = "schoolio";

export const sql = (database: string, text: string) =>
  execFileSync(
    "docker",
    ["exec", "-i", CONTAINER, "psql", "-U", "schoolio", "-d", database, "-AtqX", "-v", "ON_ERROR_STOP=1"],
    { input: text, encoding: "utf8" },
  ).trim();

/**
 * Prisma dates new rows with the real clock. In the sample school it is another
 * day, so a trigger moves those dates along with it.
 */
export const addClock = () => {
  const tables = sql(
    TEMPLATE,
    `select table_name || ' ' || string_agg(column_name, ',') from information_schema.columns
     where table_schema = 'public' and column_name in ('createdAt','updatedAt','publishedAt','recordedAt') group by table_name`,
  ).split("\n");
  const stamps = tables.map((row) => {
    const [table, columns] = row.split(" ");
    const lines = columns
      .split(",")
      .map((c) => `if new."${c}" > now() - interval '2 hours' then new."${c}" := new."${c}" - gap; end if;`);
    return `create or replace function help_stamp_${table}() returns trigger language plpgsql as $f$
      declare gap interval := (select gap from help_clock); begin ${lines.join(" ")} return new; end $f$;
      drop trigger if exists help_stamp on "${table}";
      create trigger help_stamp before insert or update on "${table}" for each row execute function help_stamp_${table}();`;
  });
  sql(
    TEMPLATE,
    `set client_min_messages to error; create table if not exists help_clock (gap interval); delete from help_clock;
     insert into help_clock values (interval '0'); ${stamps.join("\n")}`,
  );
};

export class Stage {
  private server: ChildProcess | null = null;
  private mode = "";
  private isClean = false;
  readonly url: string;
  readonly db: string;

  constructor(readonly index: number) {
    this.url = `http://localhost:${3290 + index}`;
    this.db = `help_${index}`;
  }

  /** The school as it was at the start, unless nothing changed since. */
  async ready(mode: Mode, setup = "") {
    if (this.isClean && this.mode === mode && !setup) return;
    await this.stop();
    sql("postgres", `set client_min_messages to error; drop database if exists ${this.db} with (force);`);
    sql("postgres", `create database ${this.db} template ${TEMPLATE};`);
    const gap = Date.now() - new Date(NOW).getTime();
    sql(this.db, `update help_clock set gap = interval '${gap} milliseconds'; ${setup}`);
    if (await fetch(this.url).then(() => true, () => false)) throw new Error(`${this.url} sudah dipakai program lain`);
    this.server = spawn(
      process.execPath,
      [
        "--require",
        resolve("scripts/help/fake-date.cjs"),
        "node_modules/next/dist/bin/next",
        "start",
        "-p",
        String(3290 + this.index),
      ],
      {
        cwd: join(APPS, mode),
        stdio: ["ignore", "ignore", "inherit"],
        env: {
          ...process.env,
          NODE_ENV: "production",
          APP_MODE: mode === "self_host" ? mode : "saas",
          APP_BASE_URL: this.url,
          DATABASE_URL: `postgresql://schoolio:schoolio@localhost:${DB_PORT}/${this.db}?schema=public&connection_limit=5`,
          FAKE_NOW: NOW,
          /* The reset page only answers when email is set up. The address a guide
             types has no account, so nothing is ever sent. */
          RESEND_API_KEY: mode === "saas" ? "contoh" : "",
          RESEND_FROM_EMAIL: mode === "saas" ? "contoh@contoh.sch.id" : "",
        },
      },
    );
    const { server } = this;
    for (let i = 0; i < 200; i += 1) {
      await sleep(100);
      if (server.exitCode !== null) throw new Error(`server ${this.url} berhenti sendiri`);
      if (await fetch(`${this.url}/robots.txt`).then((r) => r.ok, () => false)) break;
      if (i === 199) throw new Error(`server ${this.url} tidak menyala`);
    }
    this.mode = mode;
    this.isClean = !setup;
  }

  spoil() {
    this.isClean = false;
  }

  kill() {
    this.server?.kill();
  }

  async stop() {
    const { server } = this;
    if (!server) return;
    this.server = null;
    if (server.exitCode !== null || server.signalCode) return;
    const gone = new Promise((done) => server.once("exit", done));
    server.kill();
    const force = setTimeout(() => server.kill("SIGKILL"), 3000);
    await gone;
    clearTimeout(force);
  }

  async close() {
    await this.stop();
    sql("postgres", `set client_min_messages to error; drop database if exists ${this.db} with (force);`);
  }
}
