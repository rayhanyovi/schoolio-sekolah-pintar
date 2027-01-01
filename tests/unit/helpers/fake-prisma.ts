/**
 * Database tiruan di memori untuk unit test.
 *
 * Relasi dan nama kolom dibaca dari skema Prisma asli (`Prisma.dmmf`), jadi
 * filter seperti `{ subject: { schoolId } }` benar-benar dievaluasi dan salah
 * ketik nama kolom langsung melempar error. Foreign key tidak ditegakkan.
 */
import { Prisma } from "@prisma/client";

export type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Field = Prisma.DMMF.Field;
type Args = {
  where?: Where;
  select?: Row;
  include?: Row;
  data?: unknown;
  orderBy?: unknown;
  skip?: number;
  take?: number;
  skipDuplicates?: boolean;
  create?: Row;
  update?: Row;
};

const models = new Map(
  Prisma.dmmf.datamodel.models.map((model) => [model.name, model])
);

const getModel = (name: string) => {
  const model = models.get(name);
  if (!model) throw new Error(`Model tidak dikenal: ${name}`);
  return model;
};

const isPlainObject = (value: unknown): value is Row =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Date);

const toArray = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : [value];

const comparable = (value: unknown) =>
  value instanceof Date ? value.getTime() : value;

const isEqual = (left: unknown, right: unknown) =>
  comparable(left) === comparable(right);

const SCALAR_OPERATORS: Record<
  string,
  (value: unknown, operand: unknown, condition: Row) => boolean
> = {
  in: (value, operand) =>
    (operand as unknown[]).some((item) => isEqual(value, item)),
  notIn: (value, operand) =>
    value !== null && !(operand as unknown[]).some((item) => isEqual(value, item)),
  // Seperti SQL: baris NULL tidak ikut cocok untuk `not: "x"`.
  not: (value, operand) =>
    value !== null && (operand === null || !isEqual(value, operand)),
  gt: (value, operand) =>
    value !== null && (comparable(value) as number) > (comparable(operand) as number),
  gte: (value, operand) =>
    value !== null && (comparable(value) as number) >= (comparable(operand) as number),
  lt: (value, operand) =>
    value !== null && (comparable(value) as number) < (comparable(operand) as number),
  lte: (value, operand) =>
    value !== null && (comparable(value) as number) <= (comparable(operand) as number),
  equals: (value, operand, condition) =>
    condition.mode === "insensitive" && typeof value === "string"
      ? value.toLowerCase() === String(operand).toLowerCase()
      : isEqual(value, operand),
  contains: (value, operand, condition) => {
    if (typeof value !== "string") return false;
    return condition.mode === "insensitive"
      ? value.toLowerCase().includes(String(operand).toLowerCase())
      : value.includes(String(operand));
  },
  mode: () => true,
};

const matchesScalar = (value: unknown, condition: unknown): boolean => {
  if (!isPlainObject(condition)) {
    return condition === null ? value === null : isEqual(value, condition);
  }
  return Object.entries(condition).every(([operator, operand]) => {
    if (operand === undefined) return true;
    const run = SCALAR_OPERATORS[operator];
    if (!run) throw new Error(`Operator belum didukung: ${operator}`);
    return run(value, operand, condition);
  });
};

export class FakeDatabase {
  private tables = new Map<string, Row[]>();
  private sequence = 0;

  reset() {
    this.tables = new Map();
    this.sequence = 0;
  }

  rows(model: string): Row[] {
    getModel(model);
    const existing = this.tables.get(model);
    if (existing) return existing;
    const created: Row[] = [];
    this.tables.set(model, created);
    return created;
  }

  /** Salinan seluruh isi database, untuk membuktikan tidak ada yang berubah. */
  snapshot() {
    return structuredClone(
      Object.fromEntries(
        Array.from(this.tables.entries()).filter(([, rows]) => rows.length > 0)
      )
    );
  }

  insert(modelName: string, data: Row): Row {
    const model = getModel(modelName);
    const row: Row = {};
    for (const field of model.fields) {
      if (field.kind === "object") continue;
      row[field.name] = this.defaultValue(modelName, field);
    }
    this.assign(modelName, row, data);
    this.rows(modelName).push(row);
    return row;
  }

  private defaultValue(modelName: string, field: Field): unknown {
    if (field.isUpdatedAt) return new Date();
    if (field.hasDefaultValue) {
      const value = field.default;
      if (isPlainObject(value)) {
        if (value.name === "now") return new Date();
        this.sequence += 1;
        return `new-${modelName}-${this.sequence}`;
      }
      return value;
    }
    return field.isList ? [] : null;
  }

  private assign(modelName: string, row: Row, data: Row) {
    const model = getModel(modelName);
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined) continue;
      const field = model.fields.find((item) => item.name === key);
      if (!field || field.kind === "object") {
        throw new Error(`Kolom ${modelName}.${key} tidak bisa ditulis`);
      }
      row[key] =
        isPlainObject(value) && typeof value.increment === "number"
          ? Number(row[key]) + value.increment
          : value;
    }
  }

  private related(field: Field, row: Row): Row[] {
    const from = field.relationFromFields ?? [];
    const to = field.relationToFields ?? [];
    if (from.length) {
      return this.rows(field.type).filter((target) =>
        from.every((name, index) => row[name] !== null && target[to[index]] === row[name])
      );
    }
    const opposite = getModel(field.type).fields.find(
      (item) =>
        item.relationName === field.relationName &&
        (item.relationFromFields ?? []).length > 0
    );
    if (!opposite) throw new Error(`Relasi ${field.name} tidak ditemukan`);
    return this.rows(field.type).filter((target) =>
      (opposite.relationFromFields ?? []).every(
        (name, index) => target[name] === row[(opposite.relationToFields ?? [])[index]]
      )
    );
  }

  private matchesRelation(field: Field, row: Row, condition: unknown): boolean {
    const related = this.related(field, row);
    if (field.isList) {
      return Object.entries(condition as Row).every(([operator, nested]) => {
        if (nested === undefined) return true;
        const test = (item: Row) => this.matches(field.type, item, nested as Where);
        if (operator === "some") return related.some(test);
        if (operator === "every") return related.every(test);
        if (operator === "none") return !related.some(test);
        throw new Error(`Operator relasi belum didukung: ${operator}`);
      });
    }
    const target = related[0];
    if (condition === null) return !target;
    const nested =
      isPlainObject(condition) && "is" in condition ? condition.is : condition;
    if (nested === null) return !target;
    return Boolean(target) && this.matches(field.type, target, nested as Where);
  }

  matches(modelName: string, row: Row, where: Where | undefined): boolean {
    if (!where) return true;
    const model = getModel(modelName);
    return Object.entries(where).every(([key, condition]) => {
      if (condition === undefined) return true;
      if (key === "AND") {
        return toArray(condition).every((item) => this.matches(modelName, row, item as Where));
      }
      if (key === "OR") {
        return toArray(condition).some((item) => this.matches(modelName, row, item as Where));
      }
      if (key === "NOT") {
        return !toArray(condition).some((item) => this.matches(modelName, row, item as Where));
      }
      const field = model.fields.find((item) => item.name === key);
      if (field?.kind === "object") return this.matchesRelation(field, row, condition);
      if (field) return matchesScalar(row[key], condition);
      const compoundKeys = [
        ...(model.primaryKey ? [model.primaryKey.fields] : []),
        ...model.uniqueFields,
      ].map((fields) => fields.join("_"));
      if (compoundKeys.includes(key)) {
        return this.matches(modelName, row, condition as Where);
      }
      throw new Error(`Kolom ${modelName}.${key} tidak ada di skema`);
    });
  }

  private project(modelName: string, row: Row, args: Args): Row {
    const model = getModel(modelName);
    const picked = args.select ?? args.include ?? {};
    const result: Row = {};
    for (const key of Object.keys(picked)) {
      if (!model.fields.some((field) => field.name === key)) {
        throw new Error(`Kolom ${modelName}.${key} tidak ada di skema`);
      }
    }
    for (const field of model.fields) {
      const option = picked[field.name];
      if (field.kind !== "object") {
        if (!args.select || option) result[field.name] = row[field.name];
        continue;
      }
      if (!option) continue;
      const nestedArgs = (isPlainObject(option) ? option : {}) as Args;
      const related = this.related(field, row)
        .filter((item) => this.matches(field.type, item, nestedArgs.where))
        .map((item) => this.project(field.type, item, nestedArgs));
      result[field.name] = field.isList ? related : related[0] ?? null;
    }
    return structuredClone(result);
  }

  private sort(rows: Row[], orderBy: unknown): Row[] {
    const orders = toArray(orderBy ?? []).filter(isPlainObject);
    return [...rows].sort((left, right) => {
      for (const order of orders) {
        for (const [key, direction] of Object.entries(order)) {
          if (typeof direction !== "string") continue;
          const a = comparable(left[key]) as number;
          const b = comparable(right[key]) as number;
          if (a === b) continue;
          return (a < b ? -1 : 1) * (direction === "desc" ? -1 : 1);
        }
      }
      return 0;
    });
  }

  /** Seperti Postgres: baris yang masih dirujuk ditolak, dilepas, atau ikut terhapus. */
  private remove(modelName: string, targets: Row[]) {
    if (!targets.length) return;
    const after: (() => void)[] = [];
    for (const [name, model] of models) {
      for (const field of model.fields) {
        const from = field.relationFromFields ?? [];
        if (field.type !== modelName || !from.length) continue;
        const to = field.relationToFields ?? [];
        const linked = this.rows(name).filter((row) =>
          targets.some((target) =>
            from.every((key, index) => row[key] !== null && row[key] === target[to[index]])
          )
        );
        if (!linked.length) continue;
        if (field.relationOnDelete === "Cascade") {
          after.push(() => this.remove(name, linked));
        } else if (!field.isRequired) {
          after.push(() => linked.forEach((row) => from.forEach((key) => (row[key] = null))));
        } else if (!(name === modelName && linked.every((row) => targets.includes(row)))) {
          throw new Prisma.PrismaClientKnownRequestError(
            `Foreign key constraint violated: ${name}.${field.name}`,
            { code: "P2003", clientVersion: "test" }
          );
        }
      }
    }
    after.forEach((run) => run());
    this.tables.set(
      modelName,
      this.rows(modelName).filter((row) => !targets.includes(row))
    );
  }

  delegate(modelName: string) {
    const find = (args: Args = {}) =>
      this.sort(
        this.rows(modelName).filter((row) => this.matches(modelName, row, args.where)),
        args.orderBy
      );
    const findOne = async (args: Args) => {
      const row = find(args)[0];
      return row ? this.project(modelName, row, args) : null;
    };
    const mustFind = (args: Args) => {
      const row = find(args)[0];
      if (!row) {
        throw new Prisma.PrismaClientKnownRequestError("Record not found", {
          code: "P2025",
          clientVersion: "test",
        });
      }
      return row;
    };
    const remove = (targets: Row[]) => this.remove(modelName, targets);

    return {
      findUnique: findOne,
      findFirst: findOne,
      findMany: async (args: Args = {}) => {
        const start = args.skip ?? 0;
        const end = args.take === undefined ? undefined : start + args.take;
        return find(args)
          .slice(start, end)
          .map((row) => this.project(modelName, row, args));
      },
      count: async (args: Args = {}) => find(args).length,
      create: async (args: Args) =>
        this.project(modelName, this.insert(modelName, args.data as Row), args),
      createMany: async (args: Args) => {
        const items = toArray(args.data) as Row[];
        for (const item of items) {
          const keys = getModel(modelName).primaryKey?.fields;
          const duplicate =
            keys &&
            this.rows(modelName).some((row) => keys.every((key) => row[key] === item[key]));
          if (!duplicate) this.insert(modelName, item);
        }
        return { count: items.length };
      },
      update: async (args: Args) => {
        const row = mustFind(args);
        this.assign(modelName, row, args.data as Row);
        return this.project(modelName, row, args);
      },
      updateMany: async (args: Args) => {
        const targets = find(args);
        targets.forEach((row) => this.assign(modelName, row, args.data as Row));
        return { count: targets.length };
      },
      upsert: async (args: Args) => {
        const existing = find(args)[0];
        if (existing) {
          this.assign(modelName, existing, args.update ?? {});
          return this.project(modelName, existing, args);
        }
        return this.project(modelName, this.insert(modelName, args.create ?? {}), args);
      },
      delete: async (args: Args) => {
        const row = mustFind(args);
        remove([row]);
        return this.project(modelName, row, args);
      },
      deleteMany: async (args: Args = {}) => {
        const targets = find(args);
        remove(targets);
        return { count: targets.length };
      },
    };
  }
}

export const db = new FakeDatabase();

const createFakePrisma = () => {
  const client: Record<string, unknown> = {};
  for (const name of models.keys()) {
    client[name[0].toLowerCase() + name.slice(1)] = db.delegate(name);
  }
  client.$transaction = async (work: unknown) =>
    typeof work === "function" ? work(client) : Promise.all(work as Promise<unknown>[]);
  return client;
};

export const fakePrisma = createFakePrisma();
