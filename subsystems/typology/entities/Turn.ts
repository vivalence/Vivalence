import { EntitySchema, EntityRepositoryType, Collection, types, type Opt, type Rel } from "@mikro-orm/core";
import { v } from "../schematics/index.js";

import { DataRepository, DataEntity, DataSchema } from "./index.ts";
import { ModeEntity } from "./index.ts";
import { ThreadEntity } from "./index.ts";
import { BufferEntity, FileEntity, LiteralEntity, NoteEntity, SymbolEntity } from "./index.ts";

export class TurnRepository extends DataRepository {
  async create({ thread, ...fields }: any, options?) {
    const owner = await this.em.findOneOrFail(ThreadEntity, thread);
    return super.create({ ...fields, thread: owner }, options);
  }

  history(where, opts?) {
    return this.find(where, { ...opts, orderBy: { createdAt: "ASC" } });
  }

  async chain(data, opts?) {
    const parent = data.parent ?? (await this.history({ thread: data.thread }, opts)).at(-1) ?? null;
    const turn = await this.create({ ...data, parent });
    await this.em.flush();
    return turn;
  }

  // history() ana, fold() cata — the same round trip as Signature/Vector/Connection's
  // own pairs. judge renders a verdict on `tract` (replacement data) or a falsy value
  // (pure prune); the anchor reuses tract's last turn in place, so a real compaction
  // never lands a fresh row with a createdAt between a live prompt and its own reply.
  // Re-chaining anything outside `tract` (a surviving tail) is the caller's job — fold
  // only ever touches the span it was handed.
  async fold(tract, judge) {
    const verdict = await judge(tract);
    let anchor = null;
    if (verdict) {
      anchor = tract.at(-1);
      Object.assign(anchor, verdict);
      anchor.parent = null;
    }
    const drop = verdict ? tract.slice(0, -1) : tract;
    for (const turn of drop) this.em.remove(turn);
    await this.em.flush();
    return anchor;
  }
}

export class TurnEntity extends DataEntity {
  role!: string;
  parts: any[] & Opt = [];
  meta?: any & Opt;

  parent?: Rel<TurnEntity>;
  children = new Collection<TurnEntity>(this);

  thread!: Rel<ThreadEntity>;
  mode?: Rel<ModeEntity>;
  buffers = new Collection<BufferEntity>(this);
  files = new Collection<FileEntity>(this);
  literals = new Collection<LiteralEntity>(this);
  symbols = new Collection<SymbolEntity>(this);
  notes = new Collection<NoteEntity>(this);

  [EntityRepositoryType]?: TurnRepository;
}

export const TurnSchema = new EntitySchema<TurnEntity, DataEntity>({
  class: TurnEntity,
  extends: DataSchema,
  tableName: "Turn",
  repository: () => TurnRepository,
  filters: {
    user: {
      cond: (args: any) => ({ thread: { user: args.user } }),
      default: true,
    },
    mode: { cond: (args: any) => (args?.mode ? { mode: args.mode } : {}), default: true, args: false },
    thread: { cond: (args: any) => (args?.thread ? { thread: args.thread } : {}), default: true, args: false },
  },
  hooks: {
    onLoad: [
      (args: any) => {
        args.entity.parts = v.primitives.hallucination.Parts.decode(args.entity.parts);
        if (args.entity.meta === null || args.entity.meta === undefined) return;
        args.entity.meta = v.primitives.hallucination.Meta.decode(args.entity.meta);
      },
    ],
  },
  properties: {
    role: { type: types.string },
    parts: { type: types.json, defaultRaw: `'[]'` },
    meta: { type: types.json, nullable: true },

    parent: {
      kind: "m:1",
      entity: () => TurnEntity,
      fieldName: "parent",
      nullable: true,
    },

    children: {
      kind: "1:m",
      entity: () => TurnEntity,
      mappedBy: (turn) => turn.parent,
    },

    thread: {
      kind: "m:1",
      entity: () => ThreadEntity,
      fieldName: "thread",
      updateRule: "cascade",
      deleteRule: "cascade",
    },

    mode: {
      kind: "m:1",
      entity: () => ModeEntity,
      fieldName: "mode",
      nullable: true,
      updateRule: "cascade",
      deleteRule: "set null",
    },

    buffers: { kind: "m:n", entity: () => BufferEntity, mappedBy: (buffer) => buffer.turns },
    files: {
      kind: "m:n",
      entity: () => FileEntity,
      owner: true,
      pivotTable: "turn_files",
      joinColumns: ["turn_id"],
      inverseJoinColumns: ["file_id"],
    },
    literals: {
      kind: "m:n",
      entity: () => LiteralEntity,
      owner: true,
      pivotTable: "turn_literals",
      joinColumns: ["turn_id"],
      inverseJoinColumns: ["literal_id"],
    },
    symbols: {
      kind: "m:n",
      entity: () => SymbolEntity,
      owner: true,
      pivotTable: "turn_symbols",
      joinColumns: ["turn_id"],
      inverseJoinColumns: ["symbol_id"],
    },
    notes: {
      kind: "m:n",
      entity: () => NoteEntity,
      owner: true,
      pivotTable: "turn_notes",
      joinColumns: ["turn_id"],
      inverseJoinColumns: ["note_id"],
    },
  },
});

export default {
  type: "turn",
  schema: TurnSchema,
  entity: TurnEntity,
  repository: TurnRepository,
};
